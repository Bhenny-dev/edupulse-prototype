import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { itemPassage, passageKey } from '../src/lib/rag/draftPassages.js'
import { deliverableWeeks } from './content-change-fixture.js'

// The browser's sign-in client reads build settings that do not exist here; no test below signs in.
const browserOnly = registerHooks({ load: (url, context, next) => /\/supabaseClient\.js(?:\?|$)/.test(url) ? { format: 'module', source: 'export const supabase = null', shortCircuit: true } : next(url, context) })
const { applyChange, assessmentsOf, changedContent, changeList, changeNote, CHANGES, positionNames, prepareChange } = await import(new URL('../src/utils/contentChange.js', import.meta.url).href)
browserOnly.deregister()

const { workspace, syllabus, entry, QUOTE, REFERENCE, finished } = deliverableWeeks
const signal = new AbortController().signal
const now = new Date('2026-12-30T02:00:00.000Z')
type Any = Record<string, any>
/** Prepares a change with the answer an AI would give; \`sent\` is what it was asked. */
async function prepare(id: string, change: Any, answer: (items: Any[]) => Any = items => ({ items }), message = 'Make it harder without changing the topic.', value = workspace()) {
  const item = entry(value, id), list = changeList(item.content)!, sent: Any[] = []
  const result = await prepareChange({ item, syllabus, content: value.content, change: { command: 'rewrite', ...change }, message, signal,
    request: async (input: Any) => { sent.push(input); const { items, ...rest } = answer(structuredClone(input.editor.data[list])); return { patch: { [list]: items }, ...rest } } } as never)
  return { result, sent, item, value }
}

test('only the chosen questions change, whatever else comes back, and the lesson they rest on is sent along', async () => {
  const { result, sent, item, value } = await prepare('quiz', { targets: [2] }, items => ({ items: items.map(question => ({ ...question, text: question.text + ' Explain.' })), passages: [{ key: 'new', title: 'Loops', location: 'While', quote: QUOTE, before: '', after: '' }] }))
  assert.deepEqual(result.items.map((question: Any) => question.text), ['Question 1?', 'Question 2?', 'Question 3? Explain.', 'Question 4?'])
  assert.deepEqual(result.changed, [{ before: 2, after: 2 }])
  assert.deepEqual(sent[0]!.change, { command: 'rewrite', list: 'questions', targets: [2] })
  assert.equal(sent[0]!.grounding.kind, 'teaching'); assert.ok(sent[0]!.grounding.text.includes(QUOTE)); assert.equal(sent[0]!.grounding.locations[0].title, 'Loops')
  assert.deepEqual(value.content.quiz.content, item.content, 'nothing is saved while a change is prepared')
})

test('a saved change keeps the earlier text as a version and always leaves a draft', async () => {
  for (const status of ['draft', 'checked', 'published', 'hidden']) {
    const value = workspace(); value.content.quiz.status = status
    const { result, item } = await prepare('quiz', { targets: [0] }, items => ({ items: items.map((question, index) => index ? question : { ...question, text: 'Which loop checks first?' }), passages: [{ key: passageKey({ ...items[0], text: 'Which loop checks first?' }), title: 'Loops', location: 'While', quote: QUOTE, before: '', after: '' }] }), undefined, value)
    const next = applyChange(value, { entry: item, result, note: 'Changed question 1', now }).content.quiz
    assert.equal(next.status, 'draft', status)
    assert.deepEqual(next.versions.map((version: Any) => [version.note, version.savedAt, version.content.questions[0].text]), [['Changed question 1', now.toISOString(), 'Question 1?']])
    assert.deepEqual([next.content.questions[0].text, next.content.totalPoints, next.content.coverage, next.content.assessmentPolicy], ['Which loop checks first?', 4, item.content.coverage, item.content.assessmentPolicy])
    assert.equal(itemPassage(next.content.questions[0], next.content)!.quote, QUOTE)
    assert.ok(itemPassage(next.content.questions[1], next.content), 'the other questions keep their passages')
    assert.equal(next.content.ai.answerKey, undefined); assert.equal(value.content.quiz.versions, undefined, 'the given workspace is not changed')
    assert.equal(next.releaseAt, value.content.quiz.releaseAt, 'dates stay')
  }
})

test('a change is refused when the item was changed meanwhile or its week is finished', async () => {
  const { result, item, value } = await prepare('quiz', { targets: [0] })
  const other = workspace(); other.content.quiz.content.questions[3].text = 'Edited meanwhile?'
  assert.throws(() => applyChange(other, { entry: item, result, note: 'n' }), { message: 'This content changed. Reopen the current copy before editing.' })
  const checked = workspace(); checked.content.quiz.status = 'checked'
  assert.throws(() => applyChange(checked, { entry: item, result, note: 'n' }), { message: 'This content changed. Reopen the current copy before editing.' })
  assert.throws(() => applyChange(value, { entry: item, result, note: 'n', finished }), /^Error: Week 1 is finished/)
  await assert.rejects(prepare('quiz', { targets: [9] }), { message: 'This content changed. Reopen the current copy before editing.' })
})

test('items are removed without AI, and 3 questions or 1 section must stay', async () => {
  const { result, sent, item, value } = await prepare('quiz', { command: 'remove', targets: [1] })
  assert.deepEqual([sent.length, result.changed, result.items.length], [0, [{ before: 1, after: null }], 3])
  const next = applyChange(value, { entry: item, result, note: 'Removed question 2', now }).content.quiz
  assert.deepEqual(next.content.questions.map((question: Any) => question.id), ['q1', 'q3', 'q4'])
  assert.deepEqual([next.content.totalPoints, next.content.ai.passages.length, next.versions[0].content.questions.length], [3, 3, 4])
  await assert.rejects(prepare('quiz', { command: 'remove', targets: [0, 1] }), { message: 'An assessment needs at least 3 questions. Nothing changed.' })
  await assert.rejects(prepare('lesson', { command: 'remove', targets: [0, 1] }), { message: 'A teaching material needs at least 1 section. Nothing changed.' })
})

test('a new explanation keeps the question, its key and its source', async () => {
  const { result, item, sent } = await prepare('quiz', { targets: [1], part: 'explanation' }, items => ({ items: items.map(question => ({ ...question, text: 'Something else?', correctIndex: 3, explanation: 'Clearer.' })) }))
  assert.deepEqual(result.items[1], { ...item.content.questions[1], explanation: 'Clearer.' })
  assert.deepEqual([sent[0]!.change.part, itemPassage(result.items[1], changedContent(item.content, result))!.quote], ['explanation', QUOTE])
})

test('a section is written from the references of the syllabus, its topic and its outcomes', async () => {
  const { result, sent } = await prepare('lesson', { targets: [0] }, items => ({ items: [{ ...items[0], body: 'Simpler.' }, items[1]], passages: [], notes: ['Edited section 1; every other section is unchanged.', 'Section 1 has no source passage. Check it yourself.'] }), 'Use simpler words and shorter sentences.')
  const { kind, references, topics, outcomes } = sent[0]!.grounding
  assert.deepEqual([kind, references.map((reference: Any) => reference.url), topics, outcomes], ['references', [REFERENCE], ['While loops', 'Do-while loops'], 'Trace a loop'])
  assert.deepEqual(result.notes, ['Section 1 has no source passage. Check it yourself.'])
})

test('new sections go to the chosen place and every written one stays', async () => {
  const { result, item, value } = await prepare('lesson', { command: 'add', targets: [], insertAt: 1, count: 1 }, items => ({ items: [items[0], { heading: 'Example', body: 'Count to three.' }, items[1]] }), 'Add a worked example.')
  assert.deepEqual([result.items.map((section: Any) => section.heading), result.changed], [['While', 'Example', 'Do-while'], [{ before: null, after: 1 }]])
  assert.equal(applyChange(value, { entry: item, result, note: 'Added a section', now }).content.lesson.content.sections.length, 3)
})

test('an assessment without readable material is still changed, and the review says that it has no source', async () => {
  const value = workspace(); value.content.lesson.content.sections = [{ heading: 'Files', body: 'Open the attached files.' }]
  const { result, sent } = await prepare('quiz', { targets: [0] }, undefined, undefined, value)
  assert.equal(sent[0]!.grounding, undefined)
  assert.deepEqual(result.notes, ['No readable teaching material was found for this assessment, so the change has no source. Check it yourself.'])
})

test('an uploaded file has nothing to change here, and a changed material names the assessments written from it', async () => {
  for (const content of [{ fileAssessment: true, questions: [{ text: 'x' }] }, { submissionOnly: true }, { sections: [{ heading: 'Files', body: 'Open the attached files.' }] }, { sections: [{ heading: 'Read from the file', body: 'Text' }], ai: { manualAttachment: true } }, null]) assert.equal(changeList(content), null)
  const value = workspace(); value.content.lesson.content.sections = [{ heading: 'Files', body: 'Open the attached files.' }]
  await assert.rejects(prepareChange({ item: entry(value, 'lesson'), syllabus, content: value.content, change: { command: 'rewrite', targets: [0] }, message: 'x', signal }), { message: 'This item is an uploaded file. Edit the file, then upload it again.' })
  assert.deepEqual([assessmentsOf(value, entry(value, 'lesson')), assessmentsOf(value, entry(value, 'quiz'))], [['Loops quiz'], []])
  assert.deepEqual([positionNames('questions', [2]), positionNames('questions', [6, 2, 3]), positionNames('sections', [0, 1])], ['question 3', 'questions 3, 4 and 7', 'sections 1 and 2'])
  assert.deepEqual([changeNote('harder', 'questions', [2]), changeNote('remove', 'questions', [1, 2]), changeNote('custom', 'sections', [0])], ['Before “Harder” on question 3', 'Before removing questions 2 and 3', 'Before your change to section 1'])
  assert.deepEqual(CHANGES.filter((change: Any) => change.only !== 'questions').map((change: Any) => change.label), ['Correct', 'Simpler words', 'Remove', 'Tell the AI what to change'])
})
