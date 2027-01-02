import test from 'node:test'
import assert from 'node:assert/strict'
import { operatorInput, planValidatedTool } from '../src/agents/toolPlanner.js'
import { operatorFrame } from '../src/agents/requestFrame.js'
import { passageKey } from '../src/lib/rag/draftPassages.js'
import { teachingExcerpt } from '../src/lib/rag/teachingExcerpt.js'
import type { Evidence } from '../src/lib/rag/types.js'

const TEACHING = 'A while loop checks its condition before every pass. When the condition is false the first time, the body never runs. A do-while loop checks its condition after the body, so the body runs at least once.'
const QUOTE = 'A while loop checks its condition before every pass.'
const question = (n: number) => ({ id: `q${n}`, text: `Question ${n}?`, type: 'multiple_choice', options: ['A', 'B', 'C', 'D'].map(label => ({ label, text: `${label} ${n}` })), correctIndex: 0, explanation: `Because ${n}.`, topic: 'Loops' })
const quiz = (count = 5) => ({ instance: 'change-1', kind: 'content' as const, label: 'Loops quiz', data: { title: 'Loops quiz', questions: Array.from({ length: count }, (_, i) => question(i + 1)) } })
const lesson = () => ({ instance: 'change-2', kind: 'content' as const, label: 'Loops lesson', data: { title: 'Loops lesson', sections: [1, 2, 3].map(n => ({ heading: `Part ${n}`, body: `Reading ${n}.` })) } })
const teaching = { kind: 'teaching' as const, text: `Loops\n\nWhile\n${TEACHING}`, locations: [{ start: 13, end: 13 + TEACHING.length, title: 'Loops', section: 'While' }] }
const references = { kind: 'references' as const, references: [{ kind: 'link' as const, title: 'Loop notes', url: 'https://example.test/loops' }], topics: ['Loops'], outcomes: 'Trace a loop' }
const evidence: Evidence = { id: 'retained:1', documentId: '1', title: 'Loop notes', text: TEACHING, page: 4, section: 'Loops', flagged: false, origin: 'private', method: 'provided', rrf: 1, relevance: 1, query: 'Loops', retained: { id: '11111111-1111-4111-8111-111111111111', sha256: 'a'.repeat(64), readAt: '2026-12-30T00:00:00.000Z', reference: references.references[0]!, truncated: false } } as unknown as Evidence
const changed = { text: 'When does a while loop check its condition?', options: ['Before every pass', 'After every pass', 'Only once', 'Never'], correctIndex: 0, explanation: 'It checks the condition before every pass.' }
const edits = (...values: object[]) => JSON.stringify({ edits: values.map((value, index) => ({ target: index + 1, value })) })
async function run(input: Record<string, unknown>, replies: string[], sources: Evidence[] = []) {
  const calls: { system: string; prompt: Record<string, any> }[] = []
  const generate = async (system: string, prompt: string) => { calls.push({ system, prompt: JSON.parse(prompt) }); const reply = replies[calls.length - 1]; if (reply === undefined) throw new Error('No model call was expected here.'); return reply }
  const parsed = operatorInput.parse({ operation: 'revise', viewRole: 'instructor', ...input })
  const result = await planValidatedTool(parsed, { id: 'i1', role: 'instructor', local: true }, AbortSignal.timeout(5000), generate, 48000, undefined, undefined, async () => ({ evidence: sources })) as Record<string, any>
  return { result, calls }
}

test('a changed question keeps a quotation of the lesson, and only the picked question changes', async () => {
  const { result, calls } = await run({ message: 'Make it harder without changing the topic.', editor: quiz(), change: { command: 'rewrite', list: 'questions', targets: [2] }, grounding: teaching }, [edits({ ...changed, sourceQuote: QUOTE })])
  const { questions } = result.patch
  assert.deepEqual([questions[2].id, questions[2].text, questions[2].sourceQuote], ['q3', changed.text, undefined])
  assert.deepEqual(questions.filter((_: unknown, index: number) => index !== 2), quiz().data.questions.filter((_, index) => index !== 2))
  assert.deepEqual(result.passages.map((passage: { key: string; quote: string; title: string; location: string }) => [passage.key, passage.quote, passage.title, passage.location]), [[passageKey(questions[2]), QUOTE, 'Loops', 'While']])
  assert.match(calls[0]!.system, /sourceQuote/)
  assert.equal(calls[0]!.prompt.generatedTeaching, teaching.text)
  assert.equal(calls.length, 1)
})

test('a wrong quotation is asked for once more, and the second one stops the change', async () => {
  const input = { message: 'Correct any error in the facts, the wording or the answer key.', editor: quiz(), change: { command: 'rewrite', list: 'questions', targets: [0] }, grounding: teaching }
  const wrong = edits({ ...changed, sourceQuote: 'Loops were invented by a famous mathematician long ago.' })
  const { result, calls } = await run(input, [wrong, edits({ ...changed, sourceQuote: QUOTE })])
  assert.deepEqual([result.passages.length, calls.length], [1, 2])
  assert.match(calls[1]!.system, /question 1: copy its sourceQuote word for word/)
  await assert.rejects(run(input, [wrong, edits(changed)]), { code: 'SOURCE_MISMATCH', status: 422, message: 'The change could not be matched to the teaching material. Nothing changed. Reword your request, or change the teaching material first.' })
})

test('only the explanation changes when only the explanation is picked, and no quotation is needed', async () => {
  const { result, calls } = await run({ message: 'Rewrite the explanation so it is clearer.', editor: quiz(), change: { command: 'rewrite', list: 'questions', targets: [1], part: 'explanation' }, grounding: teaching }, [edits({ explanation: 'The first choice names what the loop does.' })])
  assert.deepEqual(result.patch.questions[1], { ...question(2), explanation: 'The first choice names what the loop does.' })
  assert.doesNotMatch(calls[0]!.system, /sourceQuote/)
  assert.equal(result.passages, undefined)
})

test('a section without a source is kept and named, with and without readable references', async () => {
  const input = { message: 'Use simpler words and shorter sentences.', editor: lesson(), change: { command: 'rewrite', list: 'sections', targets: [0, 1] }, grounding: references }
  const values = [{ body: 'A while loop checks its condition before each pass.', sourceQuote: QUOTE }, { body: 'Picture a guard who checks tickets at a door.' }]
  const { result, calls } = await run(input, [edits(...values)], [evidence])
  assert.deepEqual(result.patch.sections.map((section: { body: string }) => section.body), [values[0]!.body, values[1]!.body, 'Reading 3.'])
  assert.deepEqual(result.passages.map((passage: { key: string; page: number; title: string; retained: { id: string } }) => [passage.key, passage.page, passage.title, passage.retained.id]), [[passageKey(result.patch.sections[0]), 4, 'Loop notes', evidence.retained!.id]])
  assert.ok(result.notes.includes('Section 2 has no source passage. Check it yourself.'))
  assert.equal(calls[0]!.prompt.retrievedReferences[0].title, 'Loop notes')
  const alone = await run(input, [edits(...values.map(({ body }) => ({ body })))])
  assert.deepEqual([alone.result.passages, alone.result.notes.slice(-2)], [[], ['Section 1 has no source passage. Check it yourself.', 'Section 2 has no source passage. Check it yourself.']])
  assert.doesNotMatch(alone.calls[0]!.system, /sourceQuote/)
})

test('new sections go after the chosen one, with their sources', async () => {
  const item = { heading: 'Do-while loops', body: 'A do-while loop checks its condition after the body, so it runs at least once.' }
  const { result } = await run({ message: 'Add a section about do-while loops.', editor: lesson(), change: { command: 'add', list: 'sections', targets: [], insertAt: 1, count: 1 }, grounding: references }, [JSON.stringify({ items: [{ ...item, sourceQuote: 'A do-while loop checks its condition after the body, so the body runs at least once.' }] })], [evidence])
  assert.deepEqual(result.patch.sections.map((section: { heading: string }) => section.heading), ['Part 1', 'Do-while loops', 'Part 2', 'Part 3'])
  assert.equal(result.passages[0].key, passageKey(item))
})

test('the picked positions are checked before any AI request', async () => {
  const change = { command: 'rewrite', list: 'questions', targets: [9] }
  assert.equal((await run({ message: 'Make it easier.', editor: quiz(), change }, [])).result.clarification, 'There is no question 10. There are 5 questions. Nothing changed.')
  assert.equal((await run({ message: 'Make it easier.', editor: quiz(), change: { ...change, list: 'sections', targets: [0] } }, [])).result.clarification, 'This item has no written sections. Nothing changed.')
  const accepts = (value: object, source?: object) => operatorInput.safeParse({ operation: 'revise', viewRole: 'instructor', message: 'Change it.', editor: quiz(60), change: value, ...(source ? { grounding: source } : {}) }).success
  assert.equal(accepts({ command: 'rewrite', list: 'questions', targets: [...Array(12).keys()] }, teaching), true)
  assert.equal(accepts({ command: 'rewrite', list: 'questions', targets: [...Array(13).keys()] }), false)
  assert.equal(accepts({ command: 'rewrite', list: 'sections', targets: [...Array(7).keys()] }), false)
  assert.equal(accepts({ command: 'add', list: 'questions', targets: [], count: 2 }), false, 'the assessment writer adds questions')
  assert.equal(accepts({ command: 'add', list: 'sections', targets: [], count: 4 }), false)
  assert.equal(accepts({ command: 'rewrite', list: 'questions', targets: [0] }, references), false)
  const frame = operatorFrame({ message: 'Write it as a true or false question.', editor: quiz(), change: { command: 'rewrite', list: 'questions', targets: [3, 1, 3] } })
  assert.deepEqual(frame && 'frame' in frame ? [frame.frame.targets, frame.frame.format?.type] : null, [[1, 3], 'true_false'])
})

test('a request without the new fields works as before', async () => {
  const { result, calls } = await run({ message: 'make question 2 harder', editor: quiz() }, [edits({ text: changed.text })])
  assert.equal(result.patch.questions[1].text, changed.text)
  assert.equal('passages' in result, false)
  assert.doesNotMatch(calls[0]!.system, /sourceQuote/)
})

test('the teaching text of twelve questions fits one request and keeps the quotation of each', () => {
  const sentence = (n: number) => `Fact number ${n} says that term${n} is stored in place ${n} of the table.`
  const parts = [0, 1].map(part => ({ label: `Part ${part + 1}`, text: Array.from({ length: 400 }, (_, i) => `${i % 40 ? '' : `[[Page ${i / 40 + 1}]]\n`}${sentence(part * 400 + i)}`).join('\n') }))
  const materials = [{ title: 'Storage', parts }, { title: 'Files', parts: [{ label: '', text: `Files keep data.\n${'Nothing here. '.repeat(500)}\nA lonely zebra opens the archive.` }] }]
  const asked = Array.from({ length: 11 }, (_, i) => ({ text: `Where is term${i * 70 + 5}?`, quote: sentence(i * 70 + 5) }))
  const window = teachingExcerpt(materials, [...asked, { text: 'Which animal opens the archive?', options: ['A lonely zebra', 'A cat'], correctIndex: 0 }])
  assert.ok(window.text.length <= 18000, String(window.text.length))
  for (const { quote } of asked) assert.ok(window.text.includes(quote), quote)
  assert.ok(window.text.includes('A lonely zebra opens the archive.'), 'a question without a passage brings the part that matches it best')
  for (const place of window.locations) {
    const text = window.text.slice(place.start, place.end), source = materials.find(item => item.title === place.title)!.parts.find(part => part.label === place.section)!.text
    assert.ok(source.includes(text.replace(/^\[\[Page \d+\]\]\n/, '')), 'each location holds the material’s own text')
  }
  const last = window.locations.find(place => window.text.slice(place.start, place.end).includes(sentence(355)))!
  assert.match(window.text.slice(last.start, last.end).split(sentence(355))[0]!, /\[\[Page 9\]\]/, 'the page of a passage stays known')
  assert.equal(teachingExcerpt([{ title: 'Short', parts: [{ label: 'One', text: TEACHING }] }], [{ text: 'When?', quote: QUOTE }]).text, `Short\n\nOne\n${TEACHING}`)
})

test('the AI is told what a harder and an easier question are, and only when it writes a question', async () => {
  const ask = (message: string, editor: object, change: object, grounding: object, value: object) => run({ message, editor, change: { command: 'rewrite', targets: [1], ...change }, grounding }, [edits(value)], [evidence])
  const { calls } = await ask('Make question 2 harder', quiz(), { list: 'questions' }, teaching, { ...changed, sourceQuote: QUOTE })
  assert.match(calls[0]!.system, /A harder question asks the learner to apply, compare or explain/)
  assert.match(calls[0]!.system, /An easier question asks for one stated fact/)
  const explanation = await ask('Make the explanation clearer', quiz(), { list: 'questions', part: 'explanation' }, teaching, { explanation: 'The first choice names what the loop does.' })
  const section = await ask('Use simpler words', lesson(), { list: 'sections' }, references, { body: 'A while loop checks its condition before each pass.' })
  for (const other of [explanation, section]) assert.doesNotMatch(other.calls[0]!.system, /harder question/)
})

test('a short "correct question 5" is carried out instead of answered with a question', async () => {
  const input = { message: 'Correct question 5 of the IT 204 week 2 quiz', editor: quiz(), change: { command: 'rewrite', list: 'questions', targets: [4] }, grounding: teaching }
  const asks = JSON.stringify({ needsClarification: 'Please specify the exact wording changes you want for question 5.' }), good = edits({ ...changed, sourceQuote: QUOTE })
  const { result, calls } = await run(input, [asks, good])
  assert.equal(result.patch.questions[4].text, changed.text)
  assert.match(calls[0]!.system, /A short request is complete/)
  assert.match(calls[1]!.system, /Repair the previous attempt: the request is complete/)
  // What it still asks after that is shown, and nothing changes.
  assert.equal((await run(input, [asks, asks])).result.clarification, 'Please specify the exact wording changes you want for question 5.')
  const add = await run({ message: 'Add a section about the lab handout', editor: lesson(), change: { command: 'add', list: 'sections', targets: [], insertAt: 3, count: 1 }, grounding: references }, [asks], [evidence])
  assert.equal(add.calls.length, 1, 'only a change of existing items is asked for again')
  assert.doesNotMatch(add.calls[0]!.system, /A short request is complete/)
})

test('a harder question with the earlier right answer is asked for once more', async () => {
  const LIST = 'The body runs when the condition is true, stops when it is false, and the check happens first'
  const editor = quiz()
  editor.data.questions[2] = { ...question(3), text: 'What does a while loop do?', options: [LIST, 'B', 'C', 'D'].map((text, index) => ({ label: 'ABCD'[index]!, text })) }
  const input = { message: 'Make question 3 harder', editor, change: { command: 'rewrite', list: 'questions', targets: [2] }, grounding: teaching }
  const same = edits({ text: 'If a programmer reviews a while loop, what must they expect according to the text?', options: [`${LIST} of the pass`, 'It never stops', 'It runs twice', 'It sorts'], correctIndex: 0, explanation: 'The text says so.', sourceQuote: QUOTE })
  const applied = edits({ text: 'A counter starts at 10 and the loop says while counter is less than 5. How often does the body run?', options: ['Never, because the condition is false before the first pass', 'Once', 'Five times', 'Ten times'], correctIndex: 0, explanation: 'The while loop checks its condition before every pass.', sourceQuote: QUOTE })
  const NOTE = 'Question 3 has the same right answer as before. Check whether it is harder.'
  const better = await run(input, [same, applied])
  assert.match(better.result.patch.questions[2].text, /counter starts at 10/)
  assert.match(better.calls[1]!.system, /Repair the previous attempt: question 3: its right answer is still the earlier one/)
  assert.ok(!better.result.notes.includes(NOTE))
  // The same answer twice, or a worse second reply, still gives the instructor the valid change, with a note.
  for (const second of [same, '{', edits({ ...changed, sourceQuote: 'Loops were invented long ago.' }), JSON.stringify({ needsClarification: 'Which part?' })]) {
    const { result, calls } = await run(input, [same, second])
    assert.match(result.patch.questions[2].text, /a programmer reviews/, second.slice(0, 40))
    assert.ok(result.notes.includes(NOTE), second.slice(0, 40))
    assert.equal(result.passages.length, 1)
    assert.equal(calls.length, 2)
  }
  // A short answer can be right again in a new situation, and another request keeps the answer on purpose.
  const short = edits({ text: 'A menu must be shown before the first choice is read. What does the loop need?', options: ['A 3', 'A for loop', 'A list', 'A file'], correctIndex: 0, explanation: 'It checks the condition before every pass.', sourceQuote: QUOTE })
  assert.equal((await run({ ...input, editor: quiz() }, [short])).calls.length, 1)
  assert.equal((await run({ ...input, message: 'Use simpler words for question 3' }, [same])).calls.length, 1)
})
