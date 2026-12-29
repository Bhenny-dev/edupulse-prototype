import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { passageFinder } from '../src/lib/rag/draftPassages.js'
import { spread, teachingWindows } from '../src/utils/teachingWindows.js'
import { weekTopics } from '../src/utils/instructorCourses.js'

// The browser's sign-in client reads build settings that do not exist here; no test below signs in.
const browserOnly = registerHooks({ load: (url, context, next) => /\/supabaseClient\.js(?:\?|$)/.test(url) ? { format: 'module', source: 'export const supabase = null', shortCircuit: true } : next(url, context) })
const { appendDraft, collectQuestions, draftTasks, draftTopics, generateTopicAssessment, generateTopicMaterial, topicItems } = await import(new URL('../src/utils/topicGeneration.js', import.meta.url).href)
const { pagesWithoutText } = await import(new URL('../src/utils/teachingFiles.js', import.meta.url).href)
browserOnly.deregister()

const signal = new AbortController().signal
const failure = (code: string, status = 502, extra = {}) => Object.assign(new Error(`${code} happened.`), { code, status, ...extra })
const page = (number: number) => `[[Page ${number}]]\nPage ${number} explains concept ${number}. ${`Detail ${number} keeps its own wording for the reader. `.repeat(40)}`

test('short materials stay in one piece with every section addressable', () => {
  const [window, ...rest] = teachingWindows([{ title: 'Loops', parts: [{ label: 'notes.txt', text: 'A loop repeats a block.', attachment: { path: 'a/b/notes.txt', name: 'notes.txt' } }, { label: 'Tracing', text: 'Trace each pass by hand.' }] }], 5)
  assert.equal(rest.length, 0)
  assert.equal(window!.text, 'Loops\n\nnotes.txt\nA loop repeats a block.\n\nTracing\nTrace each pass by hand.')
  assert.deepEqual(window!.locations.map(loc => [loc.section, window!.text.slice(loc.start, loc.end), loc.attachment?.name]), [['notes.txt', 'A loop repeats a block.', 'notes.txt'], ['Tracing', 'Trace each pass by hand.', undefined]])
})

test('a long file is used to its last page, and quotations still resolve to the right page', () => {
  const pages = Array.from({ length: 60 }, (_, index) => page(index + 1)), materials = [{ title: 'Handbook', parts: [{ label: 'handbook.pdf', text: pages.join('\n\n'), attachment: { path: 'a/b/handbook.pdf', name: 'handbook.pdf' } }] }, { title: 'Exercises', parts: [{ label: 'Practice', text: 'Solve the last exercise in pairs.' }] }]
  const windows = teachingWindows(materials, 5)
  assert.ok(windows.length > 5)
  for (const window of windows) {
    assert.ok(window.text.length <= 18_000, `${window.text.length}`)
    assert.ok(window.locations.every(loc => loc.end <= 18_000 && loc.start < loc.end))
    assert.match(window.text, /^(?:Handbook\n\nhandbook\.pdf\n\[\[Page \d+\]\]|Exercises\n\nPractice\n)/)
  }
  const all = windows.map(window => window.text).join('\n')
  for (let number = 1; number <= 60; number++) assert.ok(all.includes(`Page ${number} explains concept ${number}.`), `page ${number}`)
  assert.ok(all.includes('Solve the last exercise in pairs.'))
  const last = windows.findLast(window => window.text.includes('Page 60 explains'))!
  const passage = passageFinder([], last.text, last.locations)({ text: 'What does page 60 explain?', sourceQuote: 'Detail 60 keeps its own wording for the reader.' })
  assert.deepEqual([passage?.title, passage?.page, passage?.attachment?.name], ['Handbook', 60, 'handbook.pdf'])
  // More pieces than a small quiz can use are sampled from the whole file, not from its beginning.
  assert.deepEqual(spread([1, 2, 3, 4, 5, 6, 7, 8, 9], 3), [2, 5, 8])
  assert.deepEqual(spread([1, 2], 3), [1, 2])
})

test('text without any break is still cut to size and nothing is lost', () => {
  const text = 'x'.repeat(50_000), windows = teachingWindows([{ title: 'Raw', parts: [{ label: '', text }] }], 1)
  assert.equal(windows.map(window => window.locations.map(loc => window.text.slice(loc.start, loc.end)).join('')).join('').replace(/\s/g, ''), text)
  assert.deepEqual(teachingWindows([], 3), [])
})

test('only pages without any text are reported', () => {
  assert.deepEqual(pagesWithoutText('[[Page 1]]\nText\n\n[[Page 2]]\n\n[[Page 3]]\nQ&A here'), [2])
  assert.deepEqual(pagesWithoutText('No page markers at all'), [])
})

const windowsOf = (count: number) => Array.from({ length: count }, (_, index) => ({ text: `piece ${index + 1}`, locations: [] }))
const NOUNS = ['queue', 'stack', 'tree', 'graph', 'array', 'record', 'pointer', 'buffer', 'packet', 'socket', 'thread', 'token', 'cursor', 'schema', 'vector', 'matrix', 'filter', 'router', 'kernel', 'driver']
let serial = 0
const fresh = () => { serial++; return { text: `Which rule number ${serial} describes how a ${NOUNS[serial % NOUNS.length]} behaves during step ${serial}?`, options: ['Yes', 'No'], correctIndex: 0, explanation: `Rule ${serial}.` } }
const reply = (questions: unknown[]) => ({ id: 'draft', type: 'assessment', content: { title: 'Quiz', questions, ai: { passages: [] } } })

test('questions are collected in batches of ten until the requested number is reached', async () => {
  for (const [target, expected] of [[50, [10, 10, 10, 10, 10]], [12, [10, 3]], [3, [3]]] as const) {
    const counts: number[] = []
    const result = await collectQuestions({ windows: windowsOf(1), target, signal, ask: async (_window: any, count: number) => { counts.push(count); return reply(Array.from({ length: count }, fresh)) } })
    assert.deepEqual(counts, expected)
    assert.equal(result.questions.length, target)
    assert.deepEqual(result.questions.map((question: any) => question.id), Array.from({ length: target }, (_, index) => `q${index + 1}`))
  }
})

test('every piece of the materials gets its share, and a piece with nothing new is left', async () => {
  const asked: string[] = []
  const result = await collectQuestions({ windows: windowsOf(4), target: 20, signal, ask: async (window: any, count: number) => {
    asked.push(window.text)
    return reply(window.text === 'piece 2' ? [{ text: 'Which rule describes how the same old example behaves again?', explanation: 'Same.' }] : Array.from({ length: count }, fresh))
  } })
  assert.deepEqual([...new Set(asked)].sort(), ['piece 1', 'piece 2', 'piece 3', 'piece 4'])
  assert.equal(asked.filter(text => text === 'piece 2').length, 2)
  assert.equal(result.questions.length, 20)
  assert.equal(result.duplicates, 1)
})

test('a slow answer is retried with fewer questions, and one weak piece does not stop the others', async () => {
  const counts: number[] = []
  const slow = await collectQuestions({ windows: windowsOf(1), target: 10, signal, ask: async (_window: any, count: number) => { counts.push(count); if (count > 5) throw failure('TIMEOUT', 504); return reply(Array.from({ length: count }, fresh)) } })
  assert.deepEqual(counts, [10, 5, 5])
  assert.equal(slow.questions.length, 10)
  assert.equal(slow.failure, null)
  const weak = await collectQuestions({ windows: windowsOf(3), target: 9, signal, ask: async (window: any, count: number) => { if (window.text === 'piece 1') throw failure('INVALID_GENERATION'); return reply(Array.from({ length: count }, fresh)) } })
  assert.equal(weak.questions.length, 9)
})

test('an account, quota or connection problem stops the run and keeps what passed', async () => {
  let calls = 0
  const result = await collectQuestions({ windows: windowsOf(3), target: 30, signal, ask: async (_window: any, count: number) => { if (++calls === 2) throw failure('PROVIDER_CREDITS', 402); return reply(Array.from({ length: count }, fresh)) } })
  assert.equal(calls, 2)
  assert.equal(result.questions.length, 10)
  assert.match(result.failure!.message, /PROVIDER_CREDITS/)
  const stop = new AbortController()
  await assert.rejects(collectQuestions({ windows: windowsOf(1), target: 10, signal: stop.signal, ask: async () => { stop.abort(new Error('stopped')); throw new Error('stopped') } }), /stopped/)
})

const syllabus = () => ({ id: 'course', courseCode: 'IT 201', status: 'active', books: [], onlineReferences: [], courseOutline: [
  { week: 1, ilos: 'Explain loops.', contents: ['Loops'], activities: 'Trace loops.', assessments: 'Quiz' },
  { week: 2, ilos: 'Explain arrays. Explain records.', contents: ['Arrays', 'Records'], activities: '', assessments: '', sections: [
    { id: 'arrays', ilos: 'Explain arrays.', contents: ['Arrays'], activities: 'Index a list.', assessments: 'Quiz', assessmentTypes: ['Multiple choice'] },
    { id: 'records', ilos: 'Explain records.', contents: ['Records'], activities: 'Design a record.', assessments: 'Quiz', assessmentTypes: ['True or false'] } ] },
  { week: 3, ilos: '', contents: [], activities: '', assessments: 'Midterm Examination' },
] }) as any
const read = async () => ({ materials: [{ title: 'Loops lesson', parts: [{ label: '', text: 'A loop repeats a block.' }] }, { title: 'Second lesson', parts: [{ label: '', text: 'A record groups fields.' }] }], unavailable: ['scan.pdf'], notes: ['deck.pptx: page 2 has no readable text and could not be used.'] })

test('an assessment request carries its piece of the materials, its topic only and the questions already written', async () => {
  const course = syllabus(), topic = weekTopics(course.courseOutline[1])[0]!, requests: any[] = [], statuses: string[] = []
  let limited = true
  const content = await generateTopicAssessment({ syllabus: course, week: 2, topic, materials: [], format: 'true_false', target: 12, signal, read, onStatus: (status: string) => statuses.push(status), pause: async () => {},
    generate: (async (scoped: any, week: number, _signal: AbortSignal, request: string, options: any) => {
      if (limited) { limited = false; throw failure('PROVIDER_QUOTA', 429, { retryAfterSeconds: 7 }) }
      requests.push({ row: scoped.courseOutline[1], week, request, options })
      return { items: [reply(Array.from({ length: options.questionCount }, fresh))] }
    }) as any })
  assert.equal(content.questions.length, 12)
  assert.deepEqual(requests.map((item: any) => item.options.questionCount), [10, 3])
  assert.deepEqual(requests[0].row.contents, ['Arrays'])
  assert.deepEqual(requests[0].row.sections[0].assessmentTypes, ['True or false'])
  assert.match(requests[0].options.generatedTeaching, /A loop repeats a block\.[\s\S]*A record groups fields\./)
  assert.equal(requests[1].options.avoidQuestions.length, 10)
  assert.ok(statuses.includes('Waiting 7 seconds for the provider…'))
  assert.match(content.ai.warning, /scan\.pdf/)
  assert.match(content.ai.warning, /page 2 has no readable text/)
  assert.doesNotMatch(content.ai.warning, /Generated \d+ of/)
})

test('an assessment is refused without readable materials and says how many questions a cut run reached', async () => {
  const course = syllabus(), topic = weekTopics(course.courseOutline[0])[0]!, common = { syllabus: course, week: 1, topic, materials: [], signal, pause: async () => {} }
  await assert.rejects(generateTopicAssessment({ ...common, read: async () => ({ materials: [], unavailable: [], notes: [] }) }), /Add readable teaching text or a readable teaching file/)
  let calls = 0
  const partial = await generateTopicAssessment({ ...common, target: 20, read, generate: (async () => { if (++calls > 1) throw failure('MODEL_UNAVAILABLE', 503); return { items: [reply(Array.from({ length: 10 }, fresh))] } }) as any })
  assert.equal(partial.questions.length, 10)
  assert.equal(partial.ai.requestedQuestionCount, 20)
  assert.match(partial.ai.warning, /Generated 10 of 20 questions before an error: MODEL_UNAVAILABLE happened\. Review these/)
})

test('finished parts of a lesson are handed back when the instructor tries again', async () => {
  const course = syllabus(), topic = weekTopics(course.courseOutline[0])[0]!, resume = { results: [] as any[] }, seen: unknown[] = []
  const generate = (async (_syllabus: any, _week: number, _signal: AbortSignal, _request: string, options: any) => {
    seen.push(options.completed)
    if (!options.completed.length) { await options.onPart([{ step: { key: 'lesson-1' } }]); throw failure('INVALID_GENERATION') }
    return { items: [{ id: 'm', type: 'material', content: { title: 'Loops' } }] }
  }) as any
  await assert.rejects(generateTopicMaterial({ syllabus: course, week: 1, topic, resume, signal, generate }), /INVALID_GENERATION/)
  assert.equal((await generateTopicMaterial({ syllabus: course, week: 1, topic, resume, signal, generate })).title, 'Loops')
  assert.deepEqual(seen, [[], [{ step: { key: 'lesson-1' } }]])
})

test('a busy or overloaded minute waits; used-up credit, a spend limit and other failures stop at once', async () => {
  const course = syllabus(), topic = weekTopics(course.courseOutline[0])[0]!
  const run = async (error: Error) => {
    const waits: number[] = []
    let calls = 0
    const outcome = await generateTopicMaterial({ syllabus: course, week: 1, topic, signal, pause: async (ms: number) => { waits.push(ms / 1000) },
      generate: (async () => { if (++calls === 1) throw error; return { items: [{ id: 'm', type: 'material', content: { title: 'Loops' } }] } }) as any }).then((content: any) => content.title, (failed: any) => failed.code)
    return [outcome, calls, waits]
  }
  assert.deepEqual(await run(failure('PROVIDER_QUOTA', 429, { retryAfterSeconds: 12 })), ['Loops', 2, [12]])
  assert.deepEqual(await run(failure('RATE_LIMIT', 429)), ['Loops', 2, [15]])
  assert.deepEqual(await run(failure('REQUEST_IN_PROGRESS', 429)), ['Loops', 2, [15]])
  assert.deepEqual(await run(failure('PROVIDER_UNAVAILABLE', 503, { retryAfterSeconds: 30 })), ['Loops', 2, [30]])
  assert.deepEqual(await run(failure('PROVIDER_UNAVAILABLE', 502)), ['PROVIDER_UNAVAILABLE', 1, []])
  // A provider that stays overloaded gets more time before the second try, and then the run stops.
  const waits: number[] = []
  await assert.rejects(generateTopicMaterial({ syllabus: course, week: 1, topic, signal, pause: async (ms: number) => { waits.push(ms / 1000) }, generate: (async () => { throw failure('PROVIDER_UNAVAILABLE', 502, { retryAfterSeconds: 15 }) }) as any }), /PROVIDER_UNAVAILABLE/)
  assert.deepEqual(waits, [15, 30])
  // Waiting does not bring credit back. Some providers report used-up credit as 429, a spend limit is 402.
  assert.deepEqual(await run(failure('PROVIDER_CREDITS', 429)), ['PROVIDER_CREDITS', 1, []])
  assert.deepEqual(await run(failure('PROVIDER_CREDITS', 402)), ['PROVIDER_CREDITS', 1, []])
  assert.deepEqual(await run(failure('PROVIDER_DAILY_LIMIT', 429)), ['PROVIDER_DAILY_LIMIT', 1, []])
  assert.deepEqual(await run(failure('SOURCE_ARCHIVE_LIMIT', 429)), ['SOURCE_ARCHIVE_LIMIT', 1, []])
})

test('a declined part is asked for once, and the other parts still give their questions', async () => {
  const asked: string[] = []
  const result = await collectQuestions({ windows: windowsOf(3), target: 9, signal, ask: async (window: any, count: number) => { asked.push(window.text); if (window.text === 'piece 1') throw failure('RESPONSE_BLOCKED'); return reply(Array.from({ length: count }, fresh)) } })
  assert.equal(result.questions.length, 9)
  assert.equal(asked.filter(text => text === 'piece 1').length, 1)
  let calls = 0
  const alone = await collectQuestions({ windows: windowsOf(1), target: 10, signal, ask: async () => { calls++; throw failure('RESPONSE_BLOCKED') } })
  assert.deepEqual([calls, alone.questions.length, alone.failure?.message], [1, 0, 'RESPONSE_BLOCKED happened.'])
})

const workspace = () => ({ syllabi: [syllabus()], content: {
  lesson: { syllabusId: 'course', week: 1, type: 'material', status: 'published', position: 0, content: { title: 'Loops lesson', courseTopicId: weekTopics(syllabus().courseOutline[0])[0]!.id, sections: [{ heading: 'Loops', body: 'A loop repeats a block.' }] } },
} }) as any
const runner = (data: any, overrides: Record<string, unknown> = {}) => {
  let state = data
  const written: string[] = [], updates: string[] = []
  const options = {
    tasks: draftTasks(state, state.syllabi[0], [1, 2, 3]), syllabusId: 'course', signal, current: () => state, save: async (change: (value: any) => any) => { state = change(state) },
    onUpdate: (result: any) => updates.push(`${result.key.split(':')[0]}:${result.state}`),
    writeMaterial: async ({ topic }: any) => { written.push(`material ${topic.title}`); return { title: 'x', sections: [{ heading: topic.title, body: 'Text.' }] } },
    writeAssessment: async ({ topic, materials }: any) => { written.push(`assessment ${topic.title} from ${materials.length}`); return { title: 'x', questions: [], totalPoints: 0, ai: {} } },
    ...overrides,
  } as any
  return { options, written, updates, state: () => state }
}

test('a run writes only what each topic lacks, saves every draft at once and keeps the examination week out', async () => {
  const run = runner(workspace())
  assert.deepEqual(run.options.tasks.map((task: any) => [task.week, task.topic.title, task.material, task.assessment]), [[1, 'Loops', false, true], [2, 'Arrays', true, true], [2, 'Records', true, true]])
  const { results, halted, haltedCode } = await draftTopics(run.options)
  assert.deepEqual([halted, haltedCode], ['', ''])
  assert.deepEqual(run.written, ['assessment Loops from 1', 'material Arrays', 'assessment Arrays from 1', 'material Records', 'assessment Records from 1'])
  assert.deepEqual(results.map((result: any) => [result.state, result.saved]), [['saved', ['assessment']], ['saved', ['material', 'assessment']], ['saved', ['material', 'assessment']]])
  const items = topicItems(run.state(), run.state().syllabi[0], 2, 'arrays')
  assert.deepEqual(items.map((item: any) => [item.type, item.status, item.position, item.content.courseTopicId, item.content.title]), [['material', 'draft', 0, 'arrays', 'Arrays — teaching material'], ['assessment', 'draft', 1024, 'arrays', 'Arrays — assessment']])
  assert.deepEqual(items[1]!.content.coverage, { materialIds: [items[0]!.id] })
  assert.equal(run.state().content.lesson.status, 'published')
  // Nothing is missing any more, so a second run leaves everything alone.
  const again = runner(run.state())
  assert.ok(again.options.tasks.every((task: any) => !task.material && !task.assessment))
  assert.deepEqual((await draftTopics(again.options)).results.map((result: any) => result.state), ['kept', 'kept', 'kept'])
  assert.deepEqual(again.written, [])
})

test('a declined topic does not stop the next one', async () => {
  const run = runner(workspace(), { writeMaterial: async ({ topic }: any) => { if (topic.title === 'Arrays') throw failure('RESPONSE_BLOCKED'); return { title: 'x', sections: [{ heading: topic.title, body: 'Text.' }] } } })
  const { results, halted } = await draftTopics(run.options)
  assert.deepEqual(results.map((result: any) => result.state), ['saved', 'failed', 'saved'])
  assert.equal(halted, '')
})

test('a topic without a reference or with a weak answer is reported and the rest go on', async () => {
  const run = runner(workspace(), { writeMaterial: async ({ topic }: any) => { throw topic.title === 'Arrays' ? failure('SOURCE_NOT_READY', 422) : failure('INVALID_GENERATION') } })
  const { results, halted } = await draftTopics(run.options)
  assert.deepEqual(results.map((result: any) => result.state), ['saved', 'source', 'failed'])
  assert.equal(halted, '')
})

test('an assessment that ends early is saved and says how many questions it has and why', async () => {
  const cut = (problem: Error) => async (options: any) => {
    let calls = 0
    return generateTopicAssessment({ ...options, target: 20, read, pause: async () => {}, generate: (async () => { if (++calls > 1) throw problem; return { items: [reply(Array.from({ length: 10 }, fresh))] } }) as any })
  }
  // The provider went away: what is ready is kept, and the run does not try the next topics.
  const away = runner(workspace(), { target: 20, writeAssessment: cut(failure('PROVIDER_UNAVAILABLE', 502, { retryAfterSeconds: 15 })) })
  const stopped = await draftTopics(away.options)
  assert.deepEqual(stopped.results.map((result: any) => [result.state, result.saved]), [['short', ['assessment']], ['stopped', []], ['stopped', []]])
  assert.equal(stopped.results[0]!.message, 'The assessment has 10 of 20 questions. Open it and use “Change with AI” to add the rest.')
  assert.deepEqual([stopped.halted, stopped.haltedCode], ['PROVIDER_UNAVAILABLE happened.', 'PROVIDER_UNAVAILABLE'])
  const [saved] = Object.values(away.state().content).filter((item: any) => item.type === 'assessment') as any[]
  assert.deepEqual([saved.content.questions.length, saved.content.ai.requestedQuestionCount], [10, 20])
  // A weak answer says nothing about the next topic, so the run goes on and the reason stays with the topic.
  const weak = await draftTopics(runner(workspace(), { target: 20, writeAssessment: cut(failure('INVALID_GENERATION')) }).options)
  assert.deepEqual(weak.results.map((result: any) => result.state), ['short', 'short', 'short'])
  assert.equal(weak.results[1]!.message, 'The assessment has 10 of 20 questions. INVALID_GENERATION happened. Open it and use “Change with AI” to add the rest.')
  assert.equal(weak.halted, '')
  // Without an error the model had nothing new to ask.
  const repeating = await draftTopics(runner(workspace(), { target: 20, writeAssessment: async (options: any) => { const same = Array.from({ length: 10 }, fresh); return generateTopicAssessment({ ...options, target: 20, read, generate: (async () => ({ items: [reply(same)] })) as any }) } }).options)
  assert.equal(repeating.results[0]!.message, 'The assessment has 10 of 20 questions. The model began repeating questions. Open it and use “Change with AI” to add the rest.')
})

test('a quota or save problem stops the run, stopping keeps saved drafts, and finished weeks are never drafted', async () => {
  const quota = runner(workspace(), { writeMaterial: async () => { throw failure('PROVIDER_QUOTA', 429) } })
  const stopped = await draftTopics(quota.options)
  assert.deepEqual(stopped.results.map((result: any) => result.state), ['saved', 'failed', 'stopped'])
  assert.match(stopped.halted, /PROVIDER_QUOTA/)
  assert.equal(stopped.haltedCode, 'PROVIDER_QUOTA', 'the screen can offer another key')
  const unsaved = await draftTopics(runner(workspace(), { save: async () => { throw failure('WORKSPACE_CONFLICT', 409) } }).options)
  assert.deepEqual([unsaved.haltedCode, unsaved.results.map((result: any) => result.state)], ['WORKSPACE_CONFLICT', ['failed', 'stopped', 'stopped']])

  const controller = new AbortController()
  const aborted = runner(workspace(), { signal: controller.signal, writeMaterial: async () => { controller.abort(new Error('stop')); throw new Error('stop') } })
  assert.deepEqual((await draftTopics(aborted.options)).results.map((result: any) => result.state), ['saved', 'stopped', 'stopped'])
  assert.equal(Object.keys(aborted.state().content).length, 2)

  const data = workspace()
  assert.deepEqual(draftTasks(data, data.syllabi[0], [1, 2, 3], new Set([1])).map((task: any) => task.week), [2, 2])
  const late = runner(data, { finished: () => new Set([2]) })
  assert.deepEqual((await draftTopics(late.options)).results.map((result: any) => [result.state, result.saved.length]), [['saved', 1], ['failed', 0], ['failed', 0]])
})

test('a draft is never added over content that arrived meanwhile or a topic that changed', () => {
  const data = workspace(), topic = weekTopics(data.syllabi[0].courseOutline[0])[0]!, draft = { id: 'new', syllabusId: 'course', week: 1, topic, type: 'material' as const, content: { title: 'Again' } }
  assert.throws(() => appendDraft(data, draft), /received other content/)
  assert.throws(() => appendDraft({ ...data, content: {} }, { ...draft, topic: { ...topic, ilos: 'Changed.' } }), /The outline changed/)
  assert.ok(appendDraft({ ...data, content: {} }, draft).content.new)
})

test('added questions avoid the saved ones, continue their numbers and stop at two hundred', async () => {
  const course = syllabus(), topic = weekTopics(course.courseOutline[0])[0]!, asked: any[] = []
  const written = (count: number) => Array.from({ length: count }, (_, index) => ({ ...fresh(), id: `q${index + 1}` }))
  const add = (existing: any[], target: number, answer?: () => any[]) => generateTopicAssessment({ syllabus: course, week: 1, topic, materials: [], existing, target, signal, read, pause: async () => {},
    generate: (async (_syllabus: any, _week: number, _signal: AbortSignal, _request: string, options: any) => { asked.push(options); return { items: [reply(answer?.() || Array.from({ length: options.questionCount }, fresh))] } }) as any })
  const saved = written(4), repeated = saved[1]!
  const more = await add(saved.filter(question => question.id !== 'q2'), 5)
  assert.deepEqual(more.questions.map((question: any) => question.id), ['q5', 'q6', 'q7', 'q8', 'q9'])
  assert.deepEqual(asked[0].avoidQuestions, saved.filter(question => question.id !== 'q2').map(question => question.text))
  assert.doesNotMatch(more.ai.warning, /No question was drawn from/)
  // A writer needs at least three questions for a request; only the wanted one is kept.
  const progress: any[] = []; asked.length = 0
  const one = await generateTopicAssessment({ syllabus: course, week: 1, topic, materials: [], existing: saved, target: 1, signal, read, pause: async () => {}, onProgress: (value: any) => progress.push([value.accepted, value.target]),
    generate: (async (_syllabus: any, _week: number, _signal: AbortSignal, _request: string, options: any) => { asked.push(options); return { items: [reply([{ ...repeated }, fresh(), fresh()])] } }) as any })
  assert.equal(asked[0].questionCount, 3); assert.deepEqual(one.questions.map((question: any) => question.id), ['q5']); assert.notEqual(one.questions[0].text, repeated.text)
  assert.deepEqual(progress.at(-1), [1, 1])
  asked.length = 0
  assert.equal((await add(written(198), 50)).questions.length, 2)
  assert.ok(asked.every(options => options.avoidQuestions.length <= 200))
  await assert.rejects(add(written(200), 1), { message: 'An assessment can have at most 200 questions. Nothing changed.' })
  await assert.rejects(add(saved, 5, () => [{ ...repeated }]), { code: 'INCOMPLETE_COURSEWARE' })
})
