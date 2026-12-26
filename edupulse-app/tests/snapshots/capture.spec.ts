import { test, expect, type Page, type Locator } from './fixtures.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chatInput } from '../../server/contracts'
import { findReferences } from '../../server/external/references'
import { runAgents } from '../../src/lib/rag/agents'
import type { Evidence } from '../../src/lib/rag/types'

// Captures the System Manual screenshots for feature-documentation/system-manual.
// Captures use the production build. Source-answer scenes retain real text extraction and
// agent verification with explicitly labelled synthetic search/writer transports.
const ROOT = '../feature-documentation/system-manual'
test.describe.configure({ mode: 'serial' })

const problems: string[] = []
async function shot(target: Page | Locator, folder: string, name: string) {
  if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(`${folder}/${name}`)) return
  await mkdir(`${ROOT}/${folder}`, { recursive: true })
  // Component shots: the sticky top bar is made static only while capturing, so it never covers the component.
  const component = !('goto' in target)
  await target.screenshot({ path: `${ROOT}/${folder}/${name}.png`, animations: 'disabled', ...(component ? { style: '.app-topbar{position:static !important}' } : {}) })
}
async function signIn(page: Page) {
  page.on('pageerror', error => problems.push(`pageerror: ${error.message}`))
  page.on('console', message => { if (message.type() === 'error' && /Content Security Policy|Refused to/.test(message.text())) problems.push(`csp: ${message.text()}`) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/)
}
async function ask(page: Page, question: string) {
  const dialog = page.getByRole('dialog', { name: 'Pulse', exact: true })
  if (!await dialog.isVisible()) await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  await page.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(question)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  const answer = dialog.locator('.connected-pulse-message').last()
  await expect(dialog.getByRole('button', { name: 'Send', exact: true })).toBeVisible({ timeout: 540_000 })
  return answer
}

test('AI pipeline status and free providers', async ({ page }) => {
  await signIn(page)
  await page.goto('/#/settings?tab=ai-provider')
  const diagnostics = page.locator('.ai-status-diagnostics')
  await expect(diagnostics.locator('summary')).toHaveText('Pipeline diagnostics')
  await expect(diagnostics).not.toHaveAttribute('open', '')
  await expect(diagnostics.getByText('Last checked:')).toBeHidden()
  await expect(page.getByText('PostgreSQL full-text search', { exact: true })).toBeVisible()
  await expect(page.getByText(/no on-device models/i).first()).toBeVisible()
  await expect(page.getByText('Hosted generation', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Agent activity', exact: true })).toBeVisible()
  await expect(page.locator('.ai-agent-status-card')).toHaveCount(9)
  await expect(page.getByText('No agent run has been observed in this page session.')).toBeVisible()
  await shot(page.locator('[data-pulse-target="AI pipeline status"]'), '08-ai-connections', '01-pipeline-status')
  await page.getByLabel('AI provider', { exact: true }).selectOption('openrouter')
  await shot(page.locator('[data-pulse-target="AI connection"]'), '08-ai-connections', '02-free-provider-options')
  await page.getByLabel('AI provider', { exact: true }).selectOption('gemini')
  await shot(page.locator('[data-pulse-target="AI connection"]'), '08-ai-connections', '03-hosted-provider')
})

test('agentic answer with verification, citations and agent timeline', async ({ page, request }) => {
  await signIn(page)
  // The removed settings upload scene no longer seeds this source. Keep the
  // retained answer scene independently usable in a fresh local capture workspace.
  const health = await (await request.get('/api/ai?action=health')).json()
  expect(health.identity.mode).toBe('local-workspace')
  const { documents } = await (await request.get('/api/ai?action=documents')).json()
  const extracted = await request.post('/api/ai?action=extract', { data: await readFile('.data/eval-corpus/Blooms_taxonomy.pdf'), headers: { 'Content-Type': 'application/pdf', 'X-File-Name': 'Blooms_taxonomy.pdf' } })
  expect(extracted.status()).toBe(200)
  const report = await extracted.json()
  const sourceText = String(report.text).replace(/\[\[Page \d+\]\]\s*/g, ' ').replace(/\s+/g, ' ').trim()
  const chairSentence = sourceText.match(/[^.!?]*[.!?]/g)?.find((sentence: string) => /\bBenjamin(?:\s+S\.)?\s+Bloom\b/i.test(sentence) && /\bchair\w*\b/i.test(sentence))
  const committeeClause = chairSentence?.match(/committee of educators chaired by [^.!?]+/i)?.[0]
  const levelStart = sourceText.search(/\bRemember\b/i)
  const levelEnd = levelStart < 0 ? -1 : sourceText.slice(levelStart).search(/\bCreate\b/i)
  expect(chairSentence, 'the real extracted PDF text contains the committee chair').toBeTruthy()
  expect(committeeClause, 'the real extracted PDF text contains the chair in the committee context').toBeTruthy()
  expect(levelEnd, 'the real extracted PDF text contains the revised cognitive-domain levels').toBeGreaterThan(0)
  const levelText = sourceText.slice(levelStart, levelStart + levelEnd + 'Create'.length)
  const levels = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create']
  let levelOffset = 0
  for (const level of levels) {
    const found = levelText.slice(levelOffset).search(new RegExp(`\\b${level}\\b`, 'i'))
    expect(found, `the extracted sequence contains ${level}`).toBeGreaterThanOrEqual(0)
    levelOffset += found + level.length
  }
  if (!documents.some((document: { file_name: string }) => document.file_name === 'Blooms_taxonomy.pdf')) {
    const indexed = await request.post('/api/ai?action=documents', { data: { title: "Bloom's taxonomy", text: report.text, sourceType: 'pdf', fileName: 'Blooms_taxonomy.pdf' } })
    expect(indexed.status()).toBe(201)
  }
  const retained = await (await request.get('/api/ai?action=documents')).json()
  const source = retained.documents.find((document: { file_name: string }) => document.file_name === 'Blooms_taxonomy.pdf')
  expect(source?.id).toBeTruthy()
  const evidence: Evidence = { id: source.id, documentId: source.id, title: source.title || source.file_name, text: sourceText, page: null, section: null, flagged: false, origin: 'private', method: 'keyword', rrf: 1, relevance: 1, query: 'Bloom taxonomy committee revised cognitive domain' }
  const answerText = `Bloom's taxonomy was developed by a ${committeeClause}. [1]\nThe revised cognitive-domain levels are Remember, Understand, Apply, Analyze, Evaluate, and Create. [1]`
  // Keep the real extracted source, citation and Guardian/Planner/Ranker/Verifier
  // flow while using a labelled deterministic writer transport for the capture.
  await page.route('**/api/ai?action=chat**', async route => {
    const input = chatInput.parse({ ...route.request().postDataJSON(), documentIds: [source.id], task: 'answer', grounding: 'sources' })
    const answer = await runAgents(input, { id: 'capture', role: 'instructor', local: true }, AbortSignal.timeout(10_000), {
      provider: 'Synthetic source-backed capture',
      search: async (_query, options) => ({ evidence: options.documentIds?.includes(source.id) ? [evidence] : [] }),
      generate: async () => answerText,
    })
    await route.fulfill({ json: answer })
  })
  await page.goto('/#/settings?tab=ai-provider')
  const answer = await ask(page, "Draft a short educational summary from my Bloom's taxonomy document in the knowledge library, naming its committee chair and listing the revised cognitive-domain levels. Cite that source.")
  await expect(answer.locator('.aa-source').first()).toBeAttached({ timeout: 30_000 })
  await answer.getByText('Verification details', { exact: true }).click()
  await expect(answer.locator('.aa-badges')).toBeVisible()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await shot(panel, '05-ask-pulse', '01-verified-answer')
  const cite = answer.getByRole('button', { name: /Open source \d/ }).first()
  if (await cite.count()) { await cite.click(); await expect(answer.locator('.aa-source.is-open')).toBeVisible() }
  else await answer.getByText(/^Sources \(/).click()
  await shot(panel, '05-ask-pulse', '02-citation-opens-source')
  await answer.getByText(/How Pulse worked on this/).click()
  await answer.locator('.aa-timeline').scrollIntoViewIfNeeded()
  await shot(panel, '05-ask-pulse', '03-agent-timeline')
  if (await answer.getByText('Response actions', { exact: true }).count()) await answer.getByText('Response actions', { exact: true }).click()
  const revise = answer.getByRole('button', { name: 'Request a revision' })
  if (await revise.count()) {
    await revise.click()
    await page.getByRole('textbox', { name: 'Revision request' }).fill('Keep it to two sentences and name the year of the revision.')
    await shot(panel, '05-ask-pulse', '04-revision-request')
    await page.getByRole('button', { name: 'Revise', exact: true }).click()
    await expect(panel.getByRole('button', { name: 'Send', exact: true })).toBeVisible({ timeout: 540_000 })
    await shot(panel, '05-ask-pulse', '05-revised-answer')
  }
})

test('Pulse model proposal: revision controls with labelled synthetic transport', async ({ page }) => {
  test.setTimeout(60_000)
  await signIn(page)
  await page.goto('/#/settings?tab=ai-provider')
  await page.route('**/api/ai?*', async route => {
    if (new URL(route.request().url()).searchParams.get('action') !== 'chat') return route.fallback()
    const message = String(route.request().postDataJSON()?.message || '')
    const revised = message.startsWith('Revise your previous answer:')
    await route.fulfill({ json: { requestId: crypto.randomUUID(), mode: 'generated', task: 'general', answer: revised ? 'Revised synthetic preview: a variable names a stored value. This response demonstrates the revision controls only.' : 'Synthetic preview for interface validation: a variable names a stored value. This response demonstrates the revision controls only.', sources: [], agents: ['Writer'], trace: [{ agent: 'Writer', action: 'Synthetic UI validation', detail: 'Labelled fixture; no live inference or factual verification is claimed.', status: 'done', ms: 0 }] } })
  })
  const answer = await ask(page, 'Draft a brief educational explanation of what a variable is.')
  await answer.getByText('Response actions', { exact: true }).click()
  await answer.getByRole('button', { name: 'Request a revision', exact: true }).click()
  await page.getByRole('textbox', { name: 'Revision request', exact: true }).fill('Keep this explanation to two sentences.')
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await shot(panel, '05-ask-pulse', '04-revision-request')
  await page.getByRole('button', { name: 'Revise', exact: true }).click()
  await expect(panel).toContainText('Revised synthetic preview:')
  await shot(panel, '05-ask-pulse', '05-revised-answer')
})

test('find real references in open catalogs', async ({ page }) => {
  await signIn(page)
  await page.route('**/api/ai?action=system-chat', async route => {
    const input = chatInput.parse(route.request().postDataJSON())
    const transport: typeof fetch = async url => new URL(String(url)).hostname === 'openlibrary.org'
      ? Response.json({ docs: [{ key: '/works/OL45804W', title: 'Introduction to Algorithms', author_name: ['Thomas H. Cormen', 'Charles E. Leiserson', 'Ronald L. Rivest'], first_publish_year: 1990, publisher: ['MIT Press'] }] })
      : Response.json({ results: [] })
    const answer = await runAgents(input, { id: 'capture', role: 'instructor', local: true }, AbortSignal.timeout(5000), {
      provider: 'system-search', search: async () => ({ evidence: [] }), references: (topic, signal) => findReferences(topic, signal, transport),
    })
    await route.fulfill({ json: answer })
  })
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  const references = await ask(page, 'Find books about algorithms.')
  await expect(references.locator('.aa-refs')).toBeVisible()
  await expect(references.locator('.aa-refs')).toContainText('Open Library')
  await references.evaluate(el => el.scrollIntoView({ block: 'start' }))
  await shot(panel, '06-compare-and-references', '04-open-catalog-references')
})

test('Pulse guidance: drag, focus, perch, section tour and rejection', async ({ page }) => {
  test.setTimeout(60_000)
  await signIn(page)
  await page.goto('/#/syllabus?tab=builder')
  const mascot = page.locator('[data-pulse-ui="mascot"]')
  const control = page.getByRole('combobox', { name: 'Course', exact: true })
  await control.scrollIntoViewIfNeeded()
  let from = (await mascot.boundingBox())!, to = (await control.boundingBox())!
  await page.mouse.move(from.x + 30, from.y + 30); await page.mouse.down()
  await page.mouse.move(to.x + 40, to.y + 15, { steps: 20 })
  await expect(page.locator('.pulse-drag-hint')).toContainText('Help with')
  await shot(page, '07-pulse-guidance', '01-dragging-over-component')
  await page.mouse.up()
  await expect(page.locator('.pulse-focus-heading strong')).toHaveText('Course')
  await page.waitForTimeout(400)
  await shot(page, '07-pulse-guidance', '02-focused-component-brief')
  await page.getByRole('button', { name: 'Exit focused help', exact: true }).click()
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  const heading = page.locator('[data-section="1"] h3')
  await heading.evaluate(element => window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 110 }))
  from = (await mascot.boundingBox())!; to = (await heading.boundingBox())!
  await page.mouse.move(from.x + 30, from.y + 30); await page.mouse.down(); await page.mouse.move(to.x + 20, to.y + 10, { steps: 15 }); await page.mouse.up()
  await page.getByRole('button', { name: 'Pulse options', exact: true }).click(); await page.getByRole('button', { name: 'Guide selected component', exact: true }).click()
  await page.getByRole('button', { name: 'Walk me through Course Information', exact: true }).click()
  await expect(page.getByText(/Step 1 of \d+/)).toBeVisible()
  await page.waitForTimeout(400)
  await shot(page, '07-pulse-guidance', '03-section-tour-waits-for-input')
  await control.selectOption('IT 102')
  await page.getByRole('button', { name: 'Next step' }).click()
  await page.waitForTimeout(400)
  await shot(page, '07-pulse-guidance', '04-section-tour-next-control')
  await page.getByRole('button', { name: 'Exit walkthrough' }).click()
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  from = (await mascot.boundingBox())!
  await page.mouse.move(from.x + 30, from.y + 30); await page.mouse.down(); await page.mouse.move(20, 20, { steps: 15 }); await page.mouse.up()
  await expect(page.locator('.pulse-reject-bubble')).toBeVisible()
  await shot(page, '07-pulse-guidance', '05-drop-rejected-with-reason')
})

test.afterAll(async () => {
  await mkdir(ROOT, { recursive: true })
  await writeFile(`${ROOT}/capture-log.json`, `${JSON.stringify({ capturedAt: new Date().toISOString(), problems }, null, 2)}\n`)
  expect(problems, 'The production build must run without page errors or CSP violations').toEqual([])
})
