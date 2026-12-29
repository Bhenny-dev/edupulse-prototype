import { expect, type Page } from '@playwright/test'
import { baselineUI, baselineWorkspace } from './baseline-fixture'
import { providerFixture } from './browser/provider-fixture'
import type { Evidence } from '../src/lib/rag/types'

const weekDates = (laterYears: number) => [1, 2, 3, 9].map(week => ({ week, opens_at: new Date(Date.UTC(2026 + (week > 1 ? laterYears : 0), 10, 6 + (week - 1) * 7, 23, 30)).toISOString(), closes_at: null }))

// UI transport fixtures only. No real accounts, inference, or learner achievement is claimed.
export async function instructorCourseUI(page: Page, options: { demo?: boolean; model?: string } = {}) {
  const fixture = await baselineUI(page, 'instructor', Boolean(options.demo))
  const syllabus = { ...structuredClone(baselineWorkspace.syllabi[0]), courseDescription: 'Introduces programming concepts, problem solving and structured code.', books: [], onlineReferences: [{ title: 'Programming source', url: 'https://example.invalid/programming' }], courseOutline: [
    { week: 1, ilos: 'Explain named values.', contents: ['Variables and named values'], activities: 'Read the worked example and trace its values.', assessments: 'Check variable naming and assignment.', assessmentTypes: ['True or false'], sections: [{ id: 'variables', ilos: 'Explain named values.', contents: ['Variables and named values'], activities: 'Read the worked example and trace its values.', assessments: 'Check variable naming and assignment.', assessmentTypes: ['True or false'], resources: [] }] },
    { week: 2, ilos: 'Explain function parameters.', contents: ['Functions and parameters'], activities: 'Trace function calls.', assessments: 'Identify parameters.' },
    { week: 3, ilos: 'Compare array elements.', contents: ['Arrays and indexes'], activities: 'Trace a list.', assessments: 'Check valid indexes.' },
    { week: 9, ilos: '', contents: [], activities: '', assessments: 'Midterm Examination' },
  ] }
  const material = { syllabusId: syllabus.id, week: 1, type: 'material', status: 'published', position: 1024, content: { title: 'Variables lesson', courseItemId: 'lesson', courseTopicId: 'variables', sections: [{ heading: 'Named values', body: 'A variable stores a value. Choose a descriptive name for each value. Assignment updates the stored value.' }] } }
  const quiz = { syllabusId: syllabus.id, week: 1, type: 'assessment', status: 'draft', position: 2048, content: { title: 'Variable check', courseItemId: 'quiz', courseTopicId: 'variables', overallAssessment: false, coverage: { materialIds: ['lesson'] }, questions: [1, 2, 3].map(i => ({ id: `q${i}`, type: 'true_false', responseFormat: 'true_false', text: `Variable statement ${i}`, options: ['True', 'False'], correctIndex: 0, topic: 'Variables and named values' })) } }
  fixture.setWorkspace({ syllabi: [syllabus], content: { lesson: material, quiz }, registrations: [] })
  fixture.records.courses[0].syllabus_id = syllabus.id
  fixture.records.publications.splice(1)
  fixture.records.deliverySchedules = [{ course_id:fixture.records.courses[0].id,instructor_id:fixture.records.courses[0].instructor_id!,syllabus_id:syllabus.id,block_section:'BSIT-1A',revision:1,updated_at:'2026-11-01T00:00:00Z',windows:weekDates(10) }]
  fixture.records.publications[0].content = material.content
  fixture.records.accesses = [{ publication_id: fixture.records.publications[0].id, student_email: 'ui.fixture@example.invalid', first_opened_at: '2026-11-01T00:00:00Z' }]
  fixture.records.institutional!.push({ kind: 'courses', record_key: 'IT 201', data: { CourseCode: 'IT 201', CourseTitle: 'Algorithms', Units: '3', YearLevel: '2', Semester: '1' } }, { kind: 'loads', record_key: 'IT 201|BSIT-2A|1', data: { CourseCode: 'IT 201', InstructorID: fixture.records.courses[0].instructor_id!, Block: 'BSIT-2A', Semester: '1',AcademicYear:'2026-2027' } })
  const commands: { action: string; body: any }[] = [], forbidden: string[] = [], threads = new Map<string, any[]>()
  let failSave = false, denySource = false, providerReady = true
  await page.route('**/api/ai?*', async route => {
    const action = new URL(route.request().url()).searchParams.get('action')!, method = route.request().method(), body = method === 'POST' ? route.request().postDataJSON() : null
    if (action === 'health') return route.fulfill({ json: {
      version: 'synthetic-ui', ready: providerReady, provider: 'controlled test provider', model: options.model || 'test model',
      message: providerReady ? 'Controlled provider available.' : 'Connect a provider in AI settings, then try again.',
      identity: { mode: 'account', role: 'instructor' }, database: { ready: true, kind: 'synthetic' },
    } })
    if (['chat', 'operator', 'courseware', 'web-search'].includes(action)) { forbidden.push(action); return route.fulfill({ status: 500, json: { error: { code: 'UNEXPECTED_INFERENCE', message: 'No model call permitted in this fixture.' } } }) }
    if (action === 'conversations') {
      if (body?.operation === 'create' && !threads.has(body.id)) threads.set(body.id, [])
      if (body?.operation === 'append') { const old = threads.get(body.id) || []; threads.set(body.id, [...old, ...body.messages.filter((message: any) => !old.some(existing => existing.id === message.id))]) }
      const id = new URL(route.request().url()).searchParams.get('id')
      return route.fulfill({ json: { threads: [...threads.keys()].map(id => ({ id, title: 'Variable source', updated_at: '2026-11-01T00:00:00Z' })), messages: id ? threads.get(id) || [] : [], memories: [], automaticMemory: true, mode: 'cloud' } })
    }
    if (action === 'system-chat') {
      const [{lookupAnswer},{chatInput}]=await Promise.all([import('../server/systemLookup'),import('../server/contracts')])
      commands.push({ action, body })
      const source: Evidence = { id: `release:${fixture.records.publications[0].id}`, documentId: null, title: material.content.title, text: material.content.sections[0].body, page: null, section: 'Named values', flagged: false, origin: 'account', method: 'keyword', relevance: null, rrf: 1, query: body.message, destination: { path: `/courseware?course=${syllabus.id}&publication=${fixture.records.publications[0].id}&week=1`, label: 'Open teaching material' } }
      return route.fulfill({ json: await lookupAnswer(chatInput.parse(body), denySource ? [] : [source], AbortSignal.timeout(3000), 'system') })
    }
    if (action === 'syllabus-sources') return route.fulfill({ json: { sources: [{ key: 'programming', reference: { kind: 'online', title: 'Programming source', url: 'https://example.invalid/programming', authors: '', year: '', publisher: '' }, status: 'unread', message: 'Attach a readable copy for teaching context.' }] } })
    return route.fallback()
  })
  await page.route('**/api/ai?action=workspace', async route => {
    if (route.request().method() === 'PUT') {
      commands.push({ action: 'workspace', body: route.request().postDataJSON() })
      if (failSave) return route.fulfill({ status: 409, json: { error: { code: 'WORKSPACE_CONFLICT', message: 'Current teaching content changed in another session.' } } })
    }
    return route.fallback()
  })
  await page.route('**/api/ai?action=academic',async route=>{
    const body=route.request().method()==='POST'?route.request().postDataJSON():null
    if(body?.operation!=='delivery-schedule')return route.fallback()
    commands.push({action:'academic',body})
    const current=fixture.records.deliverySchedules!.find(row=>row.syllabus_id===body.syllabus&&row.block_section===body.block)
    if(failSave||body.revision!==(current?.revision||0))return route.fulfill({status:409,json:{error:{code:'DELIVERY_CHANGED',message:'This block schedule changed. Reopen it before saving.'}}})
    const saved={course_id:fixture.records.courses[0].id,instructor_id:fixture.records.courses[0].instructor_id!,syllabus_id:body.syllabus,block_section:body.block,revision:body.revision+1,updated_at:'2026-11-16T00:00:00Z',windows:body.windows.map((row:any)=>({week:row.week,opens_at:new Date(`${row.date}T${row.start}:00+08:00`).toISOString(),closes_at:row.end?new Date(`${row.date}T${row.end}:00+08:00`).toISOString():null}))}
    fixture.records.deliverySchedules=[...fixture.records.deliverySchedules!.filter(row=>row!==current),saved]
    return route.fulfill({json:saved})
  })
  // Week 1 stays the running week unless a test asks for the term's real dates and sets the clock with them.
  const useTermDates = async (now: string) => { await page.clock.setFixedTime(new Date(now)); fixture.records.deliverySchedules![0].windows = weekDates(0) }
  return { ...fixture, useTermDates, syllabus, commands, forbidden, threads, failSave: (value: boolean) => { failSave = value }, denySource: () => { denySource = true }, setProviderReady: (value: boolean) => { providerReady = value } }
}

export const SPEND_LIMIT = 'Your Claude account has reached its spend limit. Saved drafts are kept. Raise the limit in Claude Console, wait until it resets, or use another key.'
/** The same class for an account with two saved Claude keys. The first one is in use. */
export async function twoClaudeKeys(page: Page) {
  const fixture = await instructorCourseUI(page)
  const provider = await providerFixture(page, { version: 'synthetic-ui', identity: { mode: 'account', role: 'instructor' }, database: { ready: true, kind: 'synthetic' } }, { models: { anthropic: [{ id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }] } })
  const first = provider.save('anthropic'), second = provider.save('anthropic', { accountName: 'Synthetic College Console', active: false })
  return { fixture, provider, first, second }
}

export async function openTopicAssessmentGeneration(page: Page, syllabusId: string, total: string) {
  await page.goto(`/#/courseware?course=${syllabusId}&tab=materials`)
  const topic = page.locator('[data-topic="variables"]')
  await topic.locator('summary').click()
  await expect(topic).toHaveAttribute('open', '', { timeout: 20_000 })
  await topic.getByRole('button', { name: 'Add overall assessment', exact: true }).click()
  const form = page.getByRole('form', { name: 'Add overall assessment' })
  await form.getByRole('combobox', { name: 'Add as' }).selectOption('generate')
  await form.getByLabel('Number of questions').fill(total)
  return form
}

export function holdTopicRequest() {
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  return { pending, release }
}

export async function routeTopicAssessmentBatches(page: Page, beforeBatch = async (_batch: number) => {}, failBatch?: number) {
  const counts: number[] = []
  await page.route('**/api/ai?action=courseware', async route => {
    const request = route.request().postDataJSON()
    const batch = counts.push(request.questionCount)
    await beforeBatch(batch)
    if (batch === failBatch) return route.fulfill({ status: 502, json: { error: { code: 'MODEL_UNAVAILABLE', message: 'The model did not answer.' } } })
    const { draftCoursewareStep } = await import('../src/lib/rag/courseware')
    const result = await draftCoursewareStep(request, AbortSignal.timeout(10_000), {
      provider: 'controlled batch fixture', search: async () => ({ evidence: [] }),
      generate: async () => JSON.stringify({ assessment: { title: 'Variables check', questions: Array.from({ length: request.questionCount }, (_, index) => ({
        sourceQuote: 'A variable stores a value.', text: `Batch ${batch} item ${index + 1}: a variable stores a value that later steps read.`,
        type: 'true_false', topic: 'Variables and named values', options: ['True', 'False'], correctIndex: 0, explanation: 'A variable stores a value for later steps.',
      })) } }),
    })
    await route.fulfill({ json: result })
  })
  return counts
}

const lesson = Array.from({ length: 12 }, (_, n) => `Functions and parameters keep a task in one place; call ${n + 1} passes a value to the parameter, runs the body and returns the result.`).join(' ')
export const draftQuote = 'Functions and parameters keep a task in one place'
/** What the controlled model writes: week 1 is about variables, every other week about functions. */
const variables = Array.from({ length: 12 }, (_, n) => `Variables and named values keep a result for later steps; step ${n + 1} assigns a value to a name, reads it again and prints the result.`).join(' ')
const written = (week: number) => week === 1 ? { title: 'Variables and named values', quote: 'Variables and named values keep a result for later steps', text: variables } : { title: 'Functions and parameters', quote: draftQuote, text: lesson }

/** Answers each part with the real pipeline checks behind a controlled model. */
export async function routeTopicDrafts(page: Page, before: (request: any, count: number) => Promise<{ status: number; code: string; message: string } | void> = async () => {}) {
  const requests: any[] = []
  await page.route('**/api/ai?action=syllabus-sources', route => route.fulfill({ json: { sources: (route.request().postDataJSON().references || []).map((reference: any, index: number) => ({ key: `read-${index}`, reference, status: 'retained', snapshot: { id: `99999999-0000-4000-8000-00000000000${index}`, reference, versions: 1, status: 'retained', name: 'programming.txt', mime: 'text/plain', sha256: 'a'.repeat(64), readAt: '2026-11-01T00:00:00.000Z', truncated: false } })) } }))
  await page.route('**/api/ai?action=courseware', async route => {
    const request = route.request().postDataJSON(), count = requests.push(request)
    const refusal = await before(request, count)
    if (refusal) return route.fulfill({ status: refusal.status, json: { error: { code: refusal.code, message: refusal.message } } })
    const { draftCoursewareStep } = await import('../src/lib/rag/courseware')
    const { title, quote, text } = written(request.week)
    const evidence = [{ id: 'reference-1', documentId: null, title: 'Programming source', text, page: null, section: 'Functions', flagged: false, origin: 'reference', method: 'keyword', relevance: null, rrf: 1, query: '' }] as any
    const result = await draftCoursewareStep(request, AbortSignal.timeout(20_000), {
      provider: 'controlled drafting fixture', search: async () => ({ evidence }), sourceEvidence: async () => ({ evidence }),
      generate: async () => JSON.stringify(request.questionCount
        ? { assessment: { title: 'Functions check', questions: Array.from({ length: request.questionCount }, (_, index) => ({ sourceQuote: draftQuote, text: `Request ${count} item ${index + 1}: a function keeps a task in one place for its callers.`, type: 'true_false', topic: 'Functions and parameters', options: ['True', 'False'], correctIndex: 0, explanation: 'A function keeps a task in one place.' })) } }
        : { material: { title, sections: [{ sourceQuote: quote, heading: title, body: text }, { heading: 'Practice', body: text }] } }),
    })
    await route.fulfill({ json: result })
  })
  return requests
}

/** Answers "Change with AI" with the real checks behind a controlled model. `reply` returns the model's edits, or a refusal of the server. */
export async function routeContentChanges(page: Page, reply: (request: any, count: number) => Promise<object[] | { status: number; code: string; message: string }>) {
  const requests: any[] = []
  await page.route('**/api/ai?action=operator', async route => {
    const request = route.request().postDataJSON(), values = await reply(request, requests.push(request))
    if (!Array.isArray(values)) return route.fulfill({ status: values.status, json: { error: { code: values.code, message: values.message } } })
    const { operatorInput, planValidatedTool } = await import('../src/agents/toolPlanner')
    const evidence = [{ id: 'reference-1', documentId: null, title: 'Programming source', text: lesson, page: null, section: 'Functions', flagged: false, origin: 'reference', method: 'keyword', relevance: null, rrf: 1, query: '' }] as any
    try {
      const result = await planValidatedTool(operatorInput.parse(request), { id: 'fixture', role: 'instructor', local: true }, AbortSignal.timeout(20_000), async () => JSON.stringify({ edits: values.map((value, index) => ({ target: index + 1, value })) }), 48_000, undefined, undefined, async () => ({ evidence }))
      return route.fulfill({ json: result })
    } catch (error: any) { return route.fulfill({ status: error.status || 500, json: { error: { code: error.code || 'FAILED', message: error.message } } }) }
  })
  return requests
}
