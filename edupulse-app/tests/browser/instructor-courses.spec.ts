import type { Page } from '@playwright/test'
import { test, expect } from '../snapshots/fixtures'
import { holdTopicRequest, instructorCourseUI, openTopicAssessmentGeneration, routeContentChanges, routeTopicAssessmentBatches, routeTopicDrafts, SPEND_LIMIT } from '../instructor-course-fixture'
import { teachingSetsUI } from '../teaching-sets-fixture'

test.setTimeout(60_000)

test('exact assigned class selection wins when its course and block load rows coexist, including reload', async ({ page }) => {
  const fixture = await teachingSetsUI(page)
  const writes: string[] = []
  page.on('request', request => {
    if (request.method() !== 'POST') return
    const action = new URL(request.url()).searchParams.get('action')
    if (['academic', 'courseware', 'operator'].includes(action || '')) writes.push(action!)
  })
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open course WMAD303 - BSIT-1A', exact: true }).click()
  const classroom = page.getByRole('dialog', { name: 'Class WMAD303 block BSIT-1A', exact: true })
  await expect(classroom).toBeVisible()
  const sections = classroom.getByRole('navigation', { name: 'Class sections' })
  await sections.getByRole('button', { name: 'Drafting', exact: true }).click()
  await expect(sections.getByRole('button', { name: 'Drafting', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(classroom.locator('[data-week="1"]')).toBeVisible()
  const route = new URL(page.url()).hash
  expect(new URLSearchParams(route.slice(route.indexOf('?') + 1)).get('block')).toBe('BSIT-1A')
  await page.reload()
  const restored = page.getByRole('dialog', { name: 'Class WMAD303 block BSIT-1A', exact: true })
  await expect(restored).toBeVisible()
  await expect(restored.getByRole('navigation', { name: 'Class sections' }).getByRole('button', { name: 'Drafting', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(writes).toEqual([])
  expect(fixture.records.courses.some(row => row.course_code === 'WMAD303')).toBe(true)
})

test('an unassigned Courseware link keeps its URL during a failed teaching-load check and retries safely', async ({ page }) => {
  await instructorCourseUI(page)
  let failedReads = 0, allowReads = false
  await page.route(/\/api\/ai\?.*/, async route => {
    const requestUrl = new URL(route.request().url())
    if (requestUrl.searchParams.get('action') === 'academic' && route.request().method() === 'GET' && !allowReads) {
      failedReads++
      return route.fulfill({ status: 503, json: { error: { code: 'TEMPORARY_UNAVAILABLE', message: 'Teaching-load verification is temporarily unavailable.' } } })
    }
    return route.fallback()
  })

  await page.goto('/#/courseware?course=UNKNOWN-COURSE')
  await expect.poll(() => failedReads).toBeGreaterThan(0)
  await expect(page.getByRole('heading', { name: 'Could not verify your current teaching load', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/#\/courseware\?course=UNKNOWN-COURSE/)
  allowReads = true
  await page.getByRole('button', { name: 'Retry course access', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Class unavailable' })).toContainText('This course is not in your current teaching load.')
  await expect(page).toHaveURL(/#\/dashboard\?course=UNKNOWN-COURSE/)
})

test('assigned-only course cards, separate syllabus and an empty assigned course intake work on reload', async ({ page, isMobile }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto('/#/dashboard')
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible({timeout:20000})
  if (isMobile) await page.getByRole('button', { name: 'Open menu', exact: true }).click()
  await expect(page.getByRole('navigation', { name: isMobile ? 'Mobile navigation' : 'Main navigation' }).getByRole('link', { name: 'Syllabus', exact: true })).toBeVisible()
  if (isMobile) await page.getByRole('button', { name: 'Close menu', exact: true }).click()
  // Home lists each assigned block: IT 102 has two sections and IT 201 has one.
  await expect(page.locator('.instructor-course-card')).toHaveCount(3)
  await page.goto('/#/courseware')
  await expect(page.getByRole('heading', { name: 'Course', exact: true })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Courseware courses', exact: true })).toContainText('IT 102')
  await page.goto('/#/dashboard')
  await expect(page.locator('.instructor-course-card')).toHaveCount(3)
  await page.locator('.instructor-course-card').filter({ hasText: 'IT 201' }).click()
  await expect(page.getByRole('heading', { name: 'Add the approved syllabus', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Upload approved syllabus', exact: true }).click()
  // The empty class accepts an approved file directly; drafts remain on the Syllabus page.
  await expect(page.getByRole('heading', { name: 'Upload syllabi', exact: true })).toBeVisible()
  await page.reload(); await expect(page.getByRole('heading', { name: 'Upload syllabi', exact: true })).toBeVisible({ timeout: 20000 })
  await expect(page.getByLabel('Upload approved syllabus PDF or DOCX')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /shared syllabus/i })).toHaveCount(0)
  await page.goto(`/#/syllabus?tab=mine&course=${fixture.syllabus.id}`)
  await expect(page).toHaveURL(/syllabus\?tab=mine/)
  await expect(page.getByRole('navigation', { name: 'Syllabus sections' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Class sections' })).toHaveCount(0)
  expect(fixture.forbidden).toEqual([])
})

test('Drafting uses the assigned class plan and restores the selected topic after reload', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  const sections = page.getByRole('navigation', { name: 'Class sections' })
  await expect(sections.getByRole('button', { name: 'Drafting', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('heading', { name: 'Drafting', exact: true })).toBeVisible()
  const topic = page.locator('[data-topic="variables"]')
  await expect(topic).toBeVisible()
  await expect(topic).toContainText('Variables and named values')
  await topic.locator('summary').click()
  await expect(topic.getByRole('button', { name: 'Generate teaching material with AI', exact: true })).toBeVisible()
  await expect(topic.getByRole('button', { name: 'Add overall assessment', exact: true })).toBeVisible()
  expect(new URL(page.url()).hash).toContain(`course=${fixture.syllabus.id}`)
  expect(new URL(page.url()).hash).toContain('tab=drafting')
  await page.reload()
  await expect(sections.getByRole('button', { name: 'Drafting', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 })
  await expect(topic).toHaveAttribute('open', '', { timeout: 20_000 })
  await expect(topic.getByRole('button', { name: 'Generate teaching material with AI', exact: true })).toBeVisible()
  expect(fixture.forbidden).toEqual([])
})

test('legacy Courseware materials links open the assigned Drafting class and keep the selected week', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials&week=1`)
  await expect(page.getByRole('navigation', { name: 'Class sections' }).getByRole('button', { name: 'Drafting', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const route = new URL(page.url()).hash
  expect(route.startsWith('#/dashboard?')).toBe(true)
  const query = new URLSearchParams(route.slice(route.indexOf('?') + 1))
  expect(query.get('block')).toBe('BSIT-1A')
  expect(query.get('tab')).toBe('drafting')
  expect(query.get('week')).toBe('1')
  await expect(page.getByRole('heading', { name: 'IT 102 Computer Programming 1', exact: true })).toBeVisible()
  await expect(page.locator('[data-week="1"]')).toBeInViewport()
  expect(fixture.forbidden).toEqual([])
})

test('an assigned Courseware Stream link retains its tab and selected block through reload', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&block=BSIT-1B&tab=stream&week=1`)
  const tabs = page.getByRole('navigation', { name: 'Class sections' })
  await expect(tabs.getByRole('button', { name: 'Stream', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const readRoute = () => new URLSearchParams(new URL(page.url()).hash.split('?')[1] || '')
  await expect.poll(() => readRoute().get('block')).toBe('BSIT-1B')
  expect(readRoute().get('tab')).toBe('stream')
  expect(readRoute().get('week')).toBe('1')
  await page.reload()
  await expect(tabs.getByRole('button', { name: 'Stream', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(readRoute().get('block')).toBe('BSIT-1B')
  expect(fixture.forbidden).toEqual([])
})

test('legacy announcements tabs resolve to Stream from Courseware and class routes', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  for (const path of [
    `/#/courseware?course=${fixture.syllabus.id}&block=BSIT-1B&tab=announcements&week=1`,
    `/#/dashboard?course=${fixture.syllabus.id}&block=BSIT-1B&tab=announcements&week=1`,
  ]) {
    await page.goto(path)
    const tabs = page.getByRole('navigation', { name: 'Class sections' })
    await expect(tabs.getByRole('button', { name: 'Stream', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(/tab=stream/)
    await expect(page).toHaveURL(/block=BSIT-1B/)
    await page.reload()
    await expect(tabs.getByRole('button', { name: 'Stream', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page).toHaveURL(/tab=stream/)
  }
  expect(fixture.forbidden).toEqual([])
})

test('topic form saves actual material, preserves content metadata when editing and rejects an incomplete assessment', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  const topic = page.locator('[data-topic="variables"]')
  await topic.locator('summary').click()
  await expect(topic).toHaveAttribute('open', '')
  await expect.poll(() => page.evaluate(() => {
    const key = Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)).find(item => item?.startsWith('edupulse-view-v1:'))
    return key ? sessionStorage.getItem(key) : null
  })).toContain('1:variables')
  await page.reload()
  await expect(topic).toHaveAttribute('open', '', { timeout: 20000 })
  await topic.getByRole('button', { name: 'Add teaching material', exact: true }).click()
  const form = page.getByRole('form', { name: 'Add teaching material' })
  await form.getByLabel('Title', { exact: true }).fill('Worked assignment example')
  await form.getByLabel('Teaching content', { exact: true }).fill('Begin with count = 1. Assign count = count + 1. The stored result is 2.')
  await form.getByRole('button', { name: 'Save material draft' }).click()
  await expect(page.getByRole('dialog', { name: 'Worked assignment example' })).toBeVisible()
  await expect.poll(() => Object.values((fixture.getWorkspace() as any).content).some((item: any) => item.content.title === 'Worked assignment example')).toBe(true)
  await page.getByRole('button', { name: 'Close course content' }).click()
  await topic.getByRole('button', { name: 'Add overall assessment', exact: true }).click()
  await page.getByLabel('Assessment type', { exact: true }).selectOption('true_false')
  await page.getByRole('button', { name: 'Write assessment questions', exact: true }).click()
  await page.getByRole('button', { name: 'Save Assessment', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Complete every assessment question' }).first()).toBeVisible()
  for (let i = 1; i <= 3; i++) await page.getByLabel(`Question ${i} text`, { exact: true }).fill(`Statement ${i}: a variable stores a value.`)
  await page.getByRole('button', { name: 'Save Assessment', exact: true }).click()
  await expect.poll(() => Object.values((fixture.getWorkspace() as any).content).filter((item: any) => item.content.overallAssessment).length).toBe(1)
  const overall = Object.values((fixture.getWorkspace() as any).content).find((item: any) => item.content.overallAssessment) as any
  expect(overall.content.coverage.materialIds).toHaveLength(2); expect(overall.content.questions).toHaveLength(3)
  expect(fixture.forbidden).toEqual([])
})

test('week move confirms release withdrawal, keeps chronological labels and never repeats on reload', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  await page.getByRole('button', { name: 'Move week 1 down', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Move delivered teaching week' })).toBeVisible()
  expect(fixture.commands.filter(row => row.action === 'workspace')).toHaveLength(0)
  await page.reload(); await expect(page.getByRole('dialog', { name: 'Move delivered teaching week' })).toBeVisible()
  await page.getByRole('button', { name: 'Move weeks and prepare drafts' }).click()
  await expect(page.getByRole('dialog', { name: 'Move delivered teaching week' })).toHaveCount(0)
  const saved = fixture.getWorkspace() as any
  expect(saved.syllabi[0].courseOutline.map((row: any) => row.week)).toEqual([1, 2, 3, 9]); expect(saved.content.lesson.week).toBe(2); expect(saved.content.lesson.status).toBe('draft')
  const writes = fixture.commands.filter(row => row.action === 'workspace').length
  await page.reload(); await expect(page.locator('[data-week="2"] [data-topic="variables"]')).toBeVisible()
  expect(fixture.commands.filter(row => row.action === 'workspace')).toHaveLength(writes)
})

test('topic AI assessment reads the covered teaching file before drafting and never reruns on reload', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const workspace = fixture.getWorkspace() as any
  const file = { name: 'loop-notes.txt', path: 'owner/course/loop-notes.txt', mime: 'text/plain', size: 80 }
  const teaching = 'In the supplied example, marker 99 ends the loop before the count changes.'
  workspace.content.lesson.content = { ...workspace.content.lesson.content, readableTeaching: false, sections: [{ heading: 'File', body: 'Open the attached files.' }], attachments: [file] }
  fixture.setWorkspace(workspace)
  let readable = false, downloads = 0, generations = 0
  await page.route('**/api/ai?action=teaching-files', async route => {
    expect(route.request().postDataJSON()).toEqual({ operation: 'download', path: file.path })
    downloads++
    await route.fulfill({ json: { url: 'https://files.example.invalid/loop-notes.txt' } })
  })
  await page.route('https://files.example.invalid/loop-notes.txt', route => route.fulfill({ body: teaching, contentType: 'text/plain', headers: { 'access-control-allow-origin': '*' } }))
  await page.route('**/api/ai?action=extract', route => route.fulfill({ json: { kind: 'text', text: readable ? teaching : '' } }))
  await page.route('**/api/ai?action=courseware', async route => {
    generations++
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ topicAssessment: true, stepKey: 'assessment', questionCount: 3 })
    expect(request.generatedTeaching).toContain(teaching)
    expect(request.generatedTeaching).not.toContain('Open the attached files.')
    const { draftCoursewareStep } = await import('../../src/lib/rag/courseware')
    const result = await draftCoursewareStep(request, AbortSignal.timeout(10000), {
      provider: 'controlled teaching fixture',
      search: async () => { throw new Error('Unexpected unrelated research') },
      generate: async () => JSON.stringify({ assessment: { title: 'Source-based check', questions: [1, 2, 3].map(index => ({ sourceQuote: teaching, text: `Trace ${index} stops when marker 99 appears.`, type: 'true_false', topic: 'Variables and named values', options: ['True', 'False'], correctIndex: 0, explanation: 'Marker 99 ends the loop before the count changes.' })) } }),
    })
    await route.fulfill({ json: result })
  })

  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  const topic = page.locator('[data-topic="variables"]')
  await topic.locator('summary').click()
  await topic.getByRole('button', { name: 'Add overall assessment', exact: true }).click()
  const form = page.getByRole('form', { name: 'Add overall assessment' })
  await form.getByRole('combobox', { name: 'Add as' }).selectOption('generate')
  await form.getByRole('button', { name: 'Generate draft' }).click()
  await expect(form.getByRole('alert')).toContainText('Add readable teaching text or a readable teaching file')
  expect(generations).toBe(0)
  expect(downloads).toBe(1)
  await page.reload()
  await expect(form).toBeVisible({ timeout: 20000 })
  expect(downloads).toBe(1)
  readable = true
  await form.getByRole('combobox', { name: 'Add as' }).selectOption('generate')
  await form.getByRole('combobox', { name: 'Assessment type' }).selectOption('true_false')
  await form.getByLabel('Number of questions').fill('3')
  await form.getByRole('button', { name: 'Generate draft' }).click()
  const assessment = () => Object.values((fixture.getWorkspace() as { content: Record<string, { status: string; content: { overallAssessment?: boolean; ai: {passages: {quote:string;location:string}[]}; coverage: { materialIds: string[] }; questions: { text: string }[] } }> }).content).find(item => item.content.overallAssessment)
  await expect.poll(() => assessment()?.status, { timeout: 20000 }).toBe('draft')
  const saved = assessment()!
  expect(saved.content.coverage.materialIds).toEqual(['lesson'])
  expect(saved.content.questions[0].text).toContain('marker 99')
  expect(saved.content.ai.passages[0]).toMatchObject({quote:teaching, location:'loop-notes.txt'})
  expect(saved.content.questions[0]).not.toHaveProperty('sourceQuote')
  expect(generations).toBe(1)
  // The fixture observes its workspace write before React has necessarily
  // processed the response. Wait for the actual saved-reader transition before
  // testing deliberate reload restoration.
  await expect(form).toHaveCount(0)
  const savedReader = page.getByRole('dialog', { name: /overall assessment/i })
  await expect(savedReader).toBeVisible()
  await expect(savedReader).toContainText('marker 99')
  await page.reload()
  await expect(page.getByRole('dialog', { name: /overall assessment/i })).toBeVisible()
  expect(downloads).toBe(2)
  expect(generations).toBe(1)
})

test('system citations restore after reload and open readonly material without an inference or academic mutation', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto('/#/courseware')
  await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
  await page.getByLabel('Ask Pulse', { exact: true }).fill('What does the variable lesson say about named values?')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Open source 1', exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Open source 1', exact: true }).first().click()
  const sourceReference=page.getByRole('dialog', { name: 'System source reference' })
  await expect(sourceReference).toContainText('A variable stores a value')
  await expect(sourceReference).not.toHaveClass(/page-modal-fullscreen/)
  await expect(page.getByRole('dialog', { name: 'System source reference' })).toContainText('Authorized EduPulse record · Section: Named values')
  await expect(page.locator('.pulse-context-status')).toHaveText('Conversation saved')
  const sourceHint = await page.evaluate(() => Object.values(sessionStorage).flatMap(value => { try { return JSON.parse(value).entries || [] } catch { return [] } }).find(entry => entry[0] === 'pulse-source')?.[1])
  expect(sourceHint?.threadId).toBeTruthy()
  expect(fixture.threads.get(sourceHint.threadId)?.some(message => message.id === sourceHint.messageId)).toBe(true)
  await page.reload(); await expect(page.getByRole('dialog', { name: 'System source reference' })).toContainText('A variable stores a value')
  await page.getByRole('link', { name: 'Open teaching material', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Variables lesson' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Variables lesson' }).getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)
  expect(fixture.forbidden).toEqual([]); expect(fixture.commands.filter(row => row.action === 'workspace')).toHaveLength(0)
})

test('checked topic content is explicitly delivered and failed saves do not claim success', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  await page.locator('[data-topic="variables"] > summary').click()
  const quiz = page.locator('.instructor-sequence-item').filter({ has: page.getByText('Variable check', { exact: true }) })
  fixture.failSave(true)
  await quiz.getByRole('button', { name: 'Mark checked', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Current teaching content changed' }).first()).toBeVisible()
  expect((fixture.getWorkspace() as any).content.quiz.status).toBe('draft')
})

test('the Deliver dialog says why a class whose syllabus is not active cannot deliver', async ({ page }) => {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any
  fixture.setWorkspace({ ...workspace, syllabi: [{ ...fixture.syllabus, status: 'approved_uploaded' }], content: { ...workspace.content, quiz: { ...workspace.content.quiz, status: 'checked' } } })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.locator('[data-topic="variables"] > summary').click()
  const quiz = page.locator('.instructor-sequence-item').filter({ has: page.getByText('Variable check', { exact: true }) })
  await quiz.getByRole('button', { name: 'Deliver to students', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Deliver course content' })
  await expect(dialog).toContainText('The syllabus of this class is not active, so nothing can be delivered. Activate it on the Syllabus page.')
  await expect(dialog.getByRole('button', { name: 'Deliver checked content', exact: true })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Open Syllabus', exact: true }).click()
  await expect(page).toHaveURL(/syllabus\?tab=mine/)
  expect(fixture.forbidden).toEqual([])
})

test('delivery requires a checked save and is not repeated by reload', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  await page.locator('[data-topic="variables"] > summary').click()
  const quiz = page.locator('.instructor-sequence-item').filter({ has: page.getByText('Variable check', { exact: true }) })
  await quiz.getByRole('button', { name: 'Mark checked', exact: true }).click()
  await quiz.getByRole('button', { name: 'Deliver to students', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Deliver course content' })).toBeVisible()
  await page.reload(); await expect(page.getByRole('dialog', { name: 'Deliver course content' })).toBeVisible()
  expect((fixture.getWorkspace() as any).content.quiz.status).toBe('checked')
  await page.getByRole('button', { name: 'Deliver checked content', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Deliver course content' })).toHaveCount(0)
  expect((fixture.getWorkspace() as any).content.quiz.status).toBe('published')
  expect(fixture.forbidden).toEqual([])
})

test('advanced reading is marked when a material is created and switched on its draft, and the marker persists', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const saved = () => Object.values((fixture.getWorkspace() as any).content).find((item: any) => item.content.title === 'Beyond the lesson') as any
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  const topic = page.locator('[data-topic="variables"]')
  await topic.locator('summary').click(); await expect(topic).toHaveAttribute('open', '', { timeout: 20000 })
  await topic.getByRole('button', { name: 'Add teaching material', exact: true }).click()
  const form = page.getByRole('form', { name: 'Add teaching material' })
  await form.getByLabel('Title', { exact: true }).fill('Beyond the lesson')
  await form.getByLabel('Teaching content', { exact: true }).fill('Constants keep one value for the whole run; a variable may be reassigned many times.')
  await form.getByLabel('Advanced reading (students can take a mock quiz from it)', { exact: true }).check()
  await form.getByRole('button', { name: 'Save material draft' }).click()
  await expect.poll(() => saved()?.content.advancedReading).toBe(true)
  const reader = page.getByRole('dialog', { name: 'Beyond the lesson' })
  const marker = reader.getByLabel('Advanced reading', { exact: true })
  await expect(marker).toBeChecked(); await expect(marker).toBeEnabled()
  await marker.uncheck()
  await expect.poll(() => saved()?.content.advancedReading).toBe(false)
  await expect(marker).not.toBeChecked()
  expect(fixture.forbidden).toEqual([])
})

test('insufficient sources is a choice: the form names the topic and generates from what is available only when asked', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const requests: any[] = []
  const body = Array.from({ length: 12 }, (_, n) => `Variables and named values keep data for later steps; trace ${n + 1} assigns a value, reads it and explains why the name makes the program easier to read.`).join(' ')
  await page.route('**/api/ai?action=courseware', async route => {
    const request = route.request().postDataJSON(); requests.push(request)
    if (!request.allowLimitedSources) return route.fulfill({ status: 422, json: { error: { code: 'SOURCE_NOT_READY', message: 'No matching retained reference passage was available for this section. Read or attach its source before generation.' } } })
    const { draftCoursewareStep } = await import('../../src/lib/rag/courseware')
    const result = await draftCoursewareStep(request, AbortSignal.timeout(10000), {
      provider: 'controlled limited-source fixture',
      search: async () => ({ evidence: [] }),
      sourceEvidence: async () => ({ evidence: [] }),
      generate: async () => JSON.stringify({ material: { title: 'Variables and named values', sections: [{ heading: 'Variables and named values', body }, { heading: 'Practice', body }] } }),
    })
    await route.fulfill({ json: result })
  })
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  const topic = page.locator('[data-topic="variables"]')
  await topic.locator('summary').click(); await expect(topic).toHaveAttribute('open', '', { timeout: 20000 })
  await topic.getByRole('button', { name: 'Add teaching material', exact: true }).click()
  const form = page.getByRole('form', { name: 'Add teaching material' })
  await form.getByRole('combobox', { name: 'Add as' }).selectOption('generate')
  await form.getByRole('button', { name: 'Generate draft' }).click()
  const notice = form.getByRole('alert', { name: 'Not enough source context' })
  await expect(notice).toContainText('Not enough source context for Variables and named values.')
  await expect(notice.getByRole('button', { name: 'Attach more sources', exact: true })).toBeVisible()
  expect(requests.every(request => !request.allowLimitedSources)).toBe(true)
  const before = Object.keys((fixture.getWorkspace() as any).content).length
  await notice.getByRole('button', { name: 'Generate from what is available', exact: true }).click()
  await expect.poll(() => Object.keys((fixture.getWorkspace() as any).content).length, { timeout: 30_000 }).toBe(before + 1)
  expect(requests.at(-1).allowLimitedSources).toBe(true)
  const created = Object.values((fixture.getWorkspace() as any).content).find((item: any) => item.status === 'draft' && item.type === 'material' && item.content.ai) as any
  expect(created.content.ai.warning).toContain('no saved reference passage covered this topic')
  expect(fixture.forbidden).toEqual([])
})

test('Find source for selection shows the cited passage highlighted and offers the retained original', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const retained = '11111111-2222-4333-8444-555555555555', sourceText = 'Programs keep data in variables. A variable stores a value that later steps can read.'
  const workspace = fixture.getWorkspace() as any
  workspace.content.lesson.content = { ...workspace.content.lesson.content, ai: { sources: [{ citation: 1, title: 'Programming source', text: sourceText, retained: { id: retained, reference: { kind: 'link', title: 'Programming source' } } }] } }
  fixture.setWorkspace(workspace)
  const located: any[] = []
  await page.route('**/api/ai?action=syllabus-sources', async route => {
    const input = route.request().postDataJSON?.()
    if (input?.operation !== 'locate') return route.fallback()
    located.push(input)
    const start = sourceText.indexOf('A variable stores a value')
    await route.fulfill({ json: { matches: [{ id: retained, title: 'Programming source', text: sourceText, page: 1, exact: true, highlight: { start, end: start + 'A variable stores a value'.length } }] } })
  })
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials&item=lesson`)
  const reader = page.getByRole('dialog', { name: 'Variables lesson' })
  await expect(reader).toBeVisible({ timeout: 20000 })
  const quote = await reader.locator('.doc-viewer-text').first().evaluate(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), node = walker.nextNode()!, range = document.createRange()
    range.setStart(node, 0); range.setEnd(node, Math.min(25, node.textContent!.length)); window.getSelection()!.removeAllRanges(); window.getSelection()!.addRange(range); return range.toString()
  })
  await reader.locator('.doc-viewer-text').first().dispatchEvent('mouseup')
  await page.getByRole('button', { name: 'Find source for selection', exact: true }).click()
  const popup = page.getByRole('dialog', { name: 'Source basis for selected passage', exact: true })
  await expect(popup.locator('blockquote')).toHaveText(quote)
  await expect(popup.locator('mark')).toHaveText('A variable stores a value')
  await expect(popup.getByRole('button', { name: 'Open retained copy' }).first()).toBeVisible()
  expect(located).toEqual([{ operation: 'locate', ids: [retained], text: quote }])
  expect(fixture.forbidden).toEqual([])
})

test('an unreadable reference offers other pages and saves a chosen page under the same citation', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const reference = { kind: 'online', title: 'Programming source', url: 'https://example.invalid/programming', authors: '', year: '', publisher: '' }
  let attached: any = null
  const calls: any[] = []
  await page.route('**/api/ai?action=syllabus-sources', async route => {
    const input = route.request().postDataJSON(); calls.push(input)
    if (input.operation === 'candidates') return route.fulfill({ json: { candidates: [{ title: 'Programming notes', url: 'https://notes.example.edu/programming', snippet: 'Variables, assignment and tracing.' }, { title: 'Intro to programs', url: 'https://course.example.net/intro', snippet: '' }] } })
    if (input.operation === 'attach-link') { attached = input; return route.fulfill({ json: { sources: [] } }) }
    const snapshot = attached ? { id: '11111111-2222-4333-8444-555555555555', url: attached.url, reference, created_at: '2026-11-27T00:00:00Z', versions: 1, truncated: false, status: 'retained' } : undefined
    return route.fulfill({ json: { sources: [{ key: 'programming', reference, status: attached ? 'retained' : 'unavailable', ...(snapshot ? { snapshot } : { message: 'The source could not be read.' }) }] } })
  })
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  await page.getByRole('button', { name: 'Source actions for Programming source', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Find other pages', exact: true }).click()
  const region = page.getByRole('region', { name: 'Other pages for Programming source', exact: true })
  await expect(region.getByRole('link', { name: 'Open' }).first()).toHaveAttribute('href', 'https://notes.example.edu/programming')
  await expect(region.getByRole('listitem')).toHaveCount(2)
  await region.getByRole('button', { name: 'Use this page' }).first().click()
  await expect(region).toHaveCount(0)
  expect(attached).toEqual({ operation: 'attach-link', reference: expect.objectContaining({ title: 'Programming source' }), url: 'https://notes.example.edu/programming' })
  await expect(page.locator('.syllabus-source-list')).toContainText('Retained')
  expect(calls.filter(call => call.operation === 'candidates')).toHaveLength(1)
  expect(fixture.forbidden).toEqual([])
})

const batchRun = async (page: Parameters<typeof instructorCourseUI>[0], total: string, failSecond: boolean) => {
  const fixture = await instructorCourseUI(page)
  const batchGate = holdTopicRequest(), saveGate = holdTopicRequest()
  const counts = await routeTopicAssessmentBatches(page, async batch => { if (batch === 2) await batchGate.pending }, failSecond ? 2 : undefined)
  await page.route('**/api/ai?action=workspace', async route => {
    if (route.request().method() === 'PUT') await saveGate.pending
    await route.fallback()
  })
  const form = await openTopicAssessmentGeneration(page, fixture.syllabus.id, total)
  const modal = page.getByRole('dialog', { name: 'Add assessment', exact: true })
  const close = modal.getByRole('button', { name: 'Close content form' })
  const draft = () => Object.values((fixture.getWorkspace() as any).content).find((item: any) => item.type === 'assessment' && item.content.overallAssessment && item.content.ai) as any
  try {
    await form.getByRole('button', { name: 'Generate draft' }).click()
    await expect(form.getByRole('button', { name: 'Generating questions…' })).toBeDisabled()
    await expect(form.getByRole('progressbar', { name: `10 of ${total} questions validated` })).toHaveAttribute('value', '10', { timeout: 30_000 })
    expect(draft()).toBeUndefined()
    await page.keyboard.press('Escape')
    const confirm = page.getByRole('dialog', { name: 'Stop generation and close?' })
    await expect(confirm.getByRole('button', { name: 'Keep working' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(confirm).toHaveCount(0)
    await expect(form.getByRole('button', { name: 'Stop generation', exact: true })).toBeVisible()
    batchGate.release()
    await expect(form.getByRole('button', { name: 'Saving draft…' })).toBeDisabled()
    await expect(close).toBeDisabled()
    await expect(form.getByRole('button', { name: 'Stop generation', exact: true })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(modal).toBeVisible()
    expect(draft()).toBeUndefined()
    saveGate.release()
    await expect.poll(() => Boolean(draft()), { timeout: 30_000 }).toBe(true)
  } finally {
    batchGate.release()
    saveGate.release()
  }
  return { fixture, counts, draft: draft() }
}

test('a generated assessment reaches the requested size in checked batches of up to 10 (R-I7)', async ({ page }) => {
  const { fixture, counts, draft } = await batchRun(page, '12', false)
  expect(counts).toEqual([10, 3])
  expect(draft.content.questions).toHaveLength(12)
  expect(new Set(draft.content.questions.map((q: any) => q.id)).size).toBe(12)
  expect(draft.content.ai.warning || '').not.toContain('Generated')
  expect(fixture.forbidden).toEqual([])
})

test('retrying a generated assessment save reuses the validated questions without inference', async ({ page }) => {
  test.setTimeout(60_000)
  const fixture = await instructorCourseUI(page)
  const counts = await routeTopicAssessmentBatches(page)
  const writes: unknown[] = []
  await page.route('**/api/ai?action=workspace', async route => {
    if (route.request().method() !== 'PUT') return route.fallback()
    writes.push(route.request().postDataJSON())
    if (writes.length === 1) return route.fulfill({
      status: 503,
      json: { error: { code: 'WORKSPACE_UNAVAILABLE', message: 'The workspace save was not confirmed.' } },
    })
    return route.fallback()
  })
  const form = await openTopicAssessmentGeneration(page, fixture.syllabus.id, '12')
  await form.getByRole('button', { name: 'Generate draft', exact: true }).click()
  await expect(form.getByRole('alert')).toContainText('The workspace save was not confirmed.', { timeout: 30_000 })
  await expect(form.getByRole('status')).toContainText('The generated draft is still in this form.')
  await expect(form.getByLabel('Number of questions')).toBeDisabled()
  expect(counts).toEqual([10, 3])
  expect(writes).toHaveLength(1)

  await form.getByRole('button', { name: 'Retry save', exact: true }).click()
  await expect(page.getByRole('dialog', { name: /overall assessment/i })).toContainText('Questions: 12')
  expect(counts).toEqual([10, 3])
  expect(writes).toHaveLength(2)
  expect(writes[1]).toEqual(writes[0])

  await page.reload()
  await expect(page.getByRole('dialog', { name: /overall assessment/i })).toContainText('Questions: 12')
  expect(counts).toEqual([10, 3])
  expect(writes).toHaveLength(2)
})

test('a 50-question assessment counts each completed batch before saving', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const batches = Array.from({ length: 5 }, holdTopicRequest)
  const counts = await routeTopicAssessmentBatches(page, batch => batches[batch - 1].pending)
  const form = await openTopicAssessmentGeneration(page, fixture.syllabus.id, '50')
  await form.getByRole('button', { name: 'Generate draft' }).click()
  try {
    for (const [index, gate] of batches.entries()) {
      const validated = index * 10
      const progress = form.getByRole('progressbar', { name: `${validated} of 50 questions validated` })
      await expect(progress).toHaveAttribute('max', '50', { timeout: 30_000 })
      await expect(progress).toHaveAttribute('value', String(validated))
      expect(fixture.commands).toEqual([])
      gate.release()
    }
  } finally {
    batches.forEach(gate => gate.release())
  }
  const reader = page.getByRole('dialog', { name: /overall assessment/i })
  await expect(reader).toContainText('Questions: 50', { timeout: 30_000 })
  expect(counts).toEqual([10, 10, 10, 10, 10])
  expect(fixture.commands.filter(command => command.action === 'workspace')).toHaveLength(1)
})

test('a failed batch keeps the checked items already generated and says how many', async ({ page }) => {
  const { fixture, counts, draft } = await batchRun(page, '20', true)
  expect(counts.slice(0, 2)).toEqual([10, 10])
  expect(draft.content.questions).toHaveLength(10)
  expect(draft.content.ai.warning).toContain('Generated 10 of 20 questions before an error')
  const reader = page.getByRole('dialog', { name: /overall assessment/i })
  await expect(reader.getByText('Partial assessment draft', { exact: true })).toBeVisible()
  await expect(reader).toContainText('10 of 20 requested questions')
  const writes = fixture.commands.length
  await page.reload()
  await expect(reader.getByText('Partial assessment draft', { exact: true })).toBeVisible()
  expect(counts).toHaveLength(2)
  expect(fixture.commands).toHaveLength(writes)
  expect(fixture.forbidden).toEqual([])
})

test('provider preflight refuses generation and explicit stop keeps form entries without saving', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  fixture.setProviderReady(false)
  const held = holdTopicRequest()
  let inferenceRequests = 0
  await page.route('**/api/ai?action=courseware', async route => {
    inferenceRequests++
    await held.pending
    await route.abort().catch(() => {})
  })
  const form = await openTopicAssessmentGeneration(page, fixture.syllabus.id, '12')
  const title = form.getByRole('textbox', { name: 'Title', exact: true })
  await title.fill('Review variables')
  const generate = form.getByRole('button', { name: 'Generate draft' })
  await generate.click()
  await expect(form.getByRole('alert')).toContainText('Connect a provider in AI settings')
  expect(inferenceRequests).toBe(0)
  fixture.setProviderReady(true)
  try {
    await generate.click()
    await expect.poll(() => inferenceRequests).toBe(1)
    await form.getByRole('button', { name: 'Stop generation', exact: true }).click()
    await expect(form.getByRole('alert')).toContainText('Generation stopped before saving')
    await expect(title).toHaveValue('Review variables')
  } finally { held.release() }
  await page.keyboard.press('Escape')
  const confirm = page.getByRole('dialog', { name: 'Discard unsaved work?' })
  await confirm.getByRole('button', { name: 'Keep working' }).click()
  await expect(title).toHaveValue('Review variables')
  await page.keyboard.press('Escape')
  await confirm.getByRole('button', { name: 'Discard changes' }).click()
  await expect(form).toHaveCount(0)
  expect(fixture.commands).toEqual([])
})

test('an earlier version of a delivered item is read, confirmed and brought back as a draft, also after a reload', async ({ page }) => {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any, delivered = workspace.content.lesson.content
  workspace.content.lesson.versions = [{ id: 'before-simpler', savedAt: '2026-12-29T02:00:00.000Z', note: 'Before “Simpler words” on section 1', title: 'Variables, first wording', content: { ...delivered, title: 'Variables, first wording', sections: [{ heading: 'Named values', body: 'The first wording of this lesson.' }] } }]
  fixture.setWorkspace(workspace)
  const saved = () => (fixture.getWorkspace() as any).content.lesson
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  const topic = page.locator('[data-topic="variables"]')
  await expect(topic).toBeVisible({ timeout: 20_000 })
  if (await topic.getAttribute('open') === null) await topic.locator('summary').click()
  await topic.locator('.instructor-sequence-item').filter({ hasText: 'Variables lesson' }).getByRole('button', { name: 'Earlier versions', exact: true }).click()
  const versions = page.getByRole('dialog', { name: 'Earlier versions', exact: true }), ask = page.getByRole('dialog', { name: 'Prepare draft revision', exact: true })
  await expect(versions.getByRole('listitem')).toHaveCount(1)
  await expect(versions).toContainText('Before “Simpler words” on section 1')
  await versions.getByRole('button', { name: /^View the version of/ }).click()
  await expect(versions).toContainText('The first wording of this lesson.')
  await page.reload()
  await expect(versions).toContainText('The first wording of this lesson.', { timeout: 20_000 })
  await versions.getByRole('button', { name: 'Back to earlier versions', exact: true }).click()
  await versions.getByRole('button', { name: /^Restore the version of/ }).click()
  await expect(ask).toContainText('will be unavailable to students while you revise and check it')
  await ask.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(ask).toHaveCount(0)
  expect(saved().status).toBe('published')
  expect(fixture.commands).toEqual([])
  await versions.getByRole('button', { name: /^Restore the version of/ }).click()
  await ask.getByRole('button', { name: 'Restore as draft revision', exact: true }).click()
  await expect(versions.getByRole('status').filter({ hasText: 'Restored as a draft.' })).toBeVisible()
  expect([saved().status, saved().title, saved().content.sections[0].body]).toEqual(['draft', 'Variables, first wording', 'The first wording of this lesson.'])
  expect(saved().versions.map((version: any) => [version.note, version.content.sections[0].body])).toEqual([['Replaced by an earlier version', delivered.sections[0].body]])
  expect(fixture.forbidden).toEqual([])
})

/** The class with a fourth question, sources for the quiz, and the topic open in Drafting. */
async function changeableQuiz(page: Page) {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any, quiz = workspace.content.quiz.content
  quiz.questions = [1, 2, 3, 4].map(n => ({ ...quiz.questions[0], id: `q${n}`, text: `Variable statement ${n}`, explanation: `Statement ${n} is true.` })); quiz.totalPoints = 4
  fixture.setWorkspace(workspace)
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  const topic = page.locator('[data-topic="variables"]')
  await expect(topic).toBeVisible({ timeout: 20_000 })
  if (await topic.getAttribute('open') === null) await topic.locator('summary').click()
  return { fixture, topic, saved: () => (fixture.getWorkspace() as any).content.quiz }
}
const corrected = { sourceQuote: 'Assignment updates the stored value.', text: 'Assignment updates the value a variable stores.', explanation: 'Assignment replaces the stored value with a new one.' }

test('Change with AI corrects one question while its editor is open, and the editor shows the new text', async ({ page }) => {
  const { fixture, topic, saved } = await changeableQuiz(page), requests = await routeContentChanges(page, async () => [corrected])
  await topic.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' }).getByRole('button', { name: 'Open', exact: true }).click()
  const reader = page.getByRole('dialog', { name: 'Variable check', exact: true }), change = reader.getByRole('button', { name: 'Change with AI', exact: true }), dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  const text = (number: number) => page.getByRole('textbox', { name: `Question ${number} text`, exact: true })
  // Unsaved edits come first: they are saved or cancelled before the AI writes anything.
  await text(1).fill('My own wording')
  await expect(change).toBeDisabled()
  await expect(reader.getByText('Save or cancel your edits first.')).toBeVisible()
  await reader.getByRole('button', { name: 'Cancel edits' }).click()
  await expect(text(1)).toHaveValue('Variable statement 1')
  await change.click()
  await expect(dialog.getByRole('button', { name: 'Prepare preview' })).toBeDisabled()
  await page.reload()
  await expect(dialog.getByRole('status').filter({ hasText: '0 of 4 chosen' })).toBeVisible({ timeout: 20_000 })
  await dialog.getByRole('checkbox', { name: /^Question 2/ }).check()
  await dialog.getByRole('button', { name: 'Prepare preview' }).click()
  const before = dialog.getByRole('group', { name: 'Question 2 before the change' }), after = dialog.getByRole('group', { name: 'Question 2 after the change' })
  await expect(before).toContainText('Variable statement 2')
  await expect(after).toContainText(corrected.text)
  await expect(dialog.getByRole('heading', { name: 'Before and after' })).toBeFocused()
  await after.getByRole('button', { name: 'Source passage of question 2 after the change' }).click()
  const source = page.getByRole('dialog', { name: 'Source of question 2 after the change' })
  await expect(source.locator('mark')).toHaveText(corrected.sourceQuote)
  await expect(source).toContainText('Variables lesson')
  await page.keyboard.press('Escape')
  await expect(source).toHaveCount(0)
  expect(fixture.commands.filter(row => row.action === 'workspace')).toEqual([])
  await dialog.getByRole('button', { name: 'Save change' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(text(2)).toHaveValue(corrected.text)
  await expect(text(1)).toHaveValue('Variable statement 1')
  await expect(reader.getByText('1 of 4 questions has a source passage')).toBeVisible()
  expect(saved()).toMatchObject({ status: 'draft', content: { questions: [{ text: 'Variable statement 1' }, { id: 'q2', text: corrected.text }, { text: 'Variable statement 3' }, {}] }, versions: [{ note: 'Before “Correct” on question 2' }] })
  expect(saved().content.questions[1].sourceQuote).toBeUndefined()
  // The next save of the editor keeps the change instead of writing the old questions over it.
  await text(1).fill('My own wording')
  await reader.getByRole('button', { name: 'Save Assessment' }).click()
  await expect.poll(() => saved().content.questions.map((question: any) => question.text)).toEqual(['My own wording', corrected.text, 'Variable statement 3', 'Variable statement 4'])
  expect(requests).toHaveLength(1)
  expect(requests[0]).toMatchObject({ operation: 'revise', change: { command: 'rewrite', list: 'questions', targets: [1] }, grounding: { kind: 'teaching' } })
})

test('Change with AI removes questions without a request, never below three, and an earlier version brings them back', async ({ page }) => {
  const { fixture, topic, saved } = await changeableQuiz(page), dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  await topic.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' }).getByRole('button', { name: 'Change with AI', exact: true }).click()
  for (const number of [1, 2]) await dialog.getByRole('checkbox', { name: new RegExp(`^Question ${number}`) }).check()
  await dialog.getByRole('radio', { name: 'Remove' }).check()
  await dialog.getByRole('button', { name: 'Prepare preview' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('An assessment needs at least 3 questions. Nothing changed.')
  await expect(dialog.getByRole('checkbox', { name: /^Question 1/ })).toBeChecked()
  await dialog.getByRole('checkbox', { name: /^Question 1/ }).uncheck()
  await dialog.getByRole('button', { name: 'Prepare preview' }).click()
  await expect(dialog.getByRole('region', { name: 'Question 2' })).toContainText('will be removed')
  await expect(dialog.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Save change' }).click()
  await expect(dialog).toHaveCount(0)
  expect(saved().content.questions.map((question: any) => question.id)).toEqual(['q1', 'q3', 'q4'])
  expect(saved().content.totalPoints).toBe(3)
  await topic.getByRole('button', { name: 'Earlier versions' }).click()
  const versions = page.getByRole('dialog', { name: 'Earlier versions', exact: true })
  await expect(versions).toContainText('Before removing question 2')
  await versions.getByRole('button', { name: /^Restore the version of/ }).click()
  await expect.poll(() => saved().content.questions.length).toBe(4)
  expect(fixture.forbidden).toEqual([])
})

test('a refused or stopped change keeps the chosen questions and the words, and another key can be used right there', async ({ page }) => {
  const { fixture, topic, saved } = await changeableQuiz(page), held = holdTopicRequest(), dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  const requests = await routeContentChanges(page, async (_request, count) => {
    if (count === 1) return { status: 422, code: 'SOURCE_MISMATCH', message: 'The change could not be matched to the teaching material. Nothing changed. Reword your request, or change the teaching material first.' }
    if (count === 2) return { status: 429, code: 'PROVIDER_QUOTA', message: 'The key “Claude key 1”: ' + SPEND_LIMIT }
    await held.pending
    return [corrected]
  })
  await topic.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' }).getByRole('button', { name: 'Change with AI', exact: true }).click()
  await dialog.getByRole('checkbox', { name: /^Question 3/ }).check()
  await dialog.getByRole('radio', { name: 'Tell the AI what to change' }).check()
  await expect(dialog.getByRole('button', { name: 'Prepare preview' })).toBeDisabled()
  await dialog.getByRole('textbox', { name: 'What should change?' }).fill('Use an example from a small store.')
  const prepare = dialog.getByRole('button', { name: 'Prepare preview' }), kept = async () => {
    await expect(dialog.getByRole('checkbox', { name: /^Question 3/ })).toBeChecked()
    await expect(dialog.getByRole('textbox', { name: 'What should change?' })).toHaveValue('Use an example from a small store.')
  }
  await prepare.click()
  await expect(dialog.getByRole('alert')).toContainText('The change could not be matched to the teaching material.')
  await expect(prepare).toBeFocused()
  await kept()
  await prepare.click()
  await expect(dialog.getByRole('alert')).toContainText('has reached its spend limit')
  await expect(dialog.getByRole('button', { name: /^(?:Switch key|Choose a saved key)$/ })).toBeVisible()
  await kept()
  await prepare.click()
  await expect(dialog.getByText('Preparing the change…')).toBeVisible()
  await dialog.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Stopped. Nothing changed.')
  await kept()
  held.release()
  expect(requests).toHaveLength(3)
  expect(requests[2].message).toBe('Use an example from a small store.')
  expect(saved().versions).toBeUndefined()
  expect(fixture.commands.filter(row => row.action === 'workspace')).toEqual([])
})

test('Change with AI adds questions after the saved ones, written from the covered lesson', async ({ page }) => {
  const { topic, saved } = await changeableQuiz(page), counts = await routeTopicAssessmentBatches(page), dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  await topic.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' }).getByRole('button', { name: 'Change with AI', exact: true }).click()
  await dialog.getByRole('radio', { name: 'Add', exact: true }).check()
  const count = dialog.getByRole('spinbutton', { name: 'New questions' }), prepare = dialog.getByRole('button', { name: 'Prepare preview' })
  await expect(count).toHaveValue('5')
  await expect(dialog.getByRole('checkbox')).toHaveCount(0)
  await count.fill('51')
  await expect(prepare).toBeDisabled()
  await expect(dialog.getByText('Choose 1 to 50 questions.')).toBeVisible()
  await count.fill('25')
  await expect(dialog.getByText(/^About 3 AI requests\./)).toBeVisible()
  await count.fill('2')
  await expect(dialog.getByText(/^About 1 AI request\./)).toBeVisible()
  await prepare.click()
  await expect(dialog.getByRole('group', { name: 'Question 5 after the change' })).toContainText('Batch 1 item 1')
  await expect(dialog.getByRole('group', { name: 'Question 6 after the change' })).toContainText('Batch 1 item 2')
  await expect(dialog.getByRole('group', { name: /before the change$/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Save change' }).click()
  await expect(dialog).toHaveCount(0)
  expect(saved()).toMatchObject({ status: 'draft', versions: [{ note: 'Before adding 2 questions' }], content: { title: 'Variable check', totalPoints: 6 } })
  expect(saved().content.questions.map((question: any) => question.id)).toEqual(['q1', 'q2', 'q3', 'q4', 'q5', 'q6'])
  expect(saved().content.ai.passages).toHaveLength(2)
  // One request writes at least three questions; only the wanted two are kept.
  expect(counts).toEqual([3])
})

test('a delivered material is written again as a whole, compared, and saved under its own title', async ({ page }) => {
  const fixture = await instructorCourseUI(page), lesson = () => (fixture.getWorkspace() as any).content.lesson, old = structuredClone(lesson())
  const requests = await routeTopicDrafts(page, async request => request.allowLimitedSources ? undefined : { status: 422, code: 'SOURCE_NOT_READY', message: 'No matching retained reference passage was available for this section.' })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting&change=lesson`)
  const dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  await dialog.getByRole('radio', { name: 'Write it all again' }).check({ timeout: 20_000 })
  await expect(dialog.getByRole('spinbutton')).toHaveCount(0)
  await dialog.getByRole('textbox', { name: 'Instructions (optional)' }).fill('Use an example from a small store.')
  await dialog.getByRole('button', { name: 'Prepare preview' }).click()
  await expect(dialog.getByRole('alert')).toContainText('No matching retained reference passage')
  await expect(dialog.getByRole('textbox', { name: 'Instructions (optional)' })).toHaveValue('Use an example from a small store.')
  await dialog.getByRole('button', { name: 'Generate from what is available' }).click()
  const versions = dialog.getByRole('group', { name: 'Version shown' })
  await expect(versions.getByRole('button', { name: 'After' })).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 })
  await expect(dialog.getByRole('heading', { name: 'Variables and named values' }).first()).toBeVisible()
  await versions.getByRole('button', { name: 'Before' }).click()
  await expect(dialog.getByText(old.content.sections[0].body).first()).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Variables and named values' })).toHaveCount(0)
  await expect(dialog.getByText('Variables lesson will be unavailable to students while you revise and check it.')).toBeVisible()
  expect(fixture.commands.filter(row => row.action === 'workspace')).toEqual([])
  await dialog.getByRole('button', { name: 'Replace with this version' }).click()
  await expect(dialog).toHaveCount(0)
  expect(lesson()).toMatchObject({ status: 'draft', week: old.week, position: old.position, content: { title: old.content.title, courseItemId: 'lesson', courseTopicId: 'variables' }, versions: [{ note: 'Before writing it all again', content: { sections: old.content.sections } }] })
  expect(lesson().content.sections[0].heading).toBe('Variables and named values')
  expect(JSON.stringify(requests.at(-1))).toContain('Use an example from a small store.')
})
