import assert from 'node:assert/strict'
import test from 'node:test'
import { addTeachingWeek, checkItem, deliverItem, deliveryScheduled, hideItem, removeDraftItem, reviseItem, saveItemContent, setDelivery } from '../src/utils/classItems.js'

const syllabus = { id: 's1', status: 'active', courseOutline: [
  { week: 1, ilos: 'Explain variables', contents: ['Variables'] }, { week: 3, ilos: 'Trace loops', contents: ['Loops'] }, { week: 9, assessments: 'Midterm examination' }] }
const questions = [{ text: 'What does a variable name?' }, { text: 'Which value is stored?' }, { text: 'When does it change?' }]
const saved = {
  lesson: { syllabusId: 's1', week: 1, type: 'material', status: 'draft', title: 'Variables', outOfAlignment: true, content: { title: 'Variables', sections: [{ heading: 'Names', body: 'A variable names a value.' }] } },
  quiz: { syllabusId: 's1', week: 1, type: 'assessment', status: 'checked', title: 'Quiz', content: { title: 'Quiz', questions } },
}
const base = () => structuredClone({ syllabi: [syllabus], content: saved as Record<string, any>, other: 'kept' })
const shown = (value: ReturnType<typeof base>, id: string) => ({ id, ...structuredClone(value.content[id]) })
const having = (id: string, change: object) => { const value = base(); Object.assign(value.content[id], change); return value }
const finished = new Map([[1, { week: 1, block: 'A', since: '2026-12-14T00:00:00.000Z', next: 2 }]])
const FINISHED = 'Week 1 is finished, so its topics, teaching materials and assessments can no longer be changed.'
/** The other parts of the workspace stay the very same objects. */
const untouched = (before: ReturnType<typeof base>, after: ReturnType<typeof base>, id: string) => {
  assert.equal(after.other, 'kept'); assert.equal(after.syllabi, before.syllabi)
  for (const key of Object.keys(before.content)) if (key !== id) assert.equal(after.content[key], before.content[key])
}

test('a draft is checked, and a changed or unfinished one is not', () => {
  const value = base(), next = checkItem(value, { entry: shown(value, 'lesson') })
  assert.deepEqual([next.content.lesson.status, next.content.lesson.outOfAlignment], ['checked', false])
  untouched(value, next, 'lesson'); assert.equal(value.content.lesson.status, 'draft', 'the given workspace is not changed')
  const changed = having('lesson', { content: { title: 'Another text' } })
  assert.throws(() => checkItem(changed, { entry: shown(value, 'lesson') }), { message: 'This draft changed. Open the current copy before checking it.' })
  assert.throws(() => checkItem(value, { entry: shown(value, 'quiz') }), { message: 'This draft changed. Open the current copy before checking it.' })
  for (const bad of [[], [...questions, { text: ' ' }]]) {
    const incomplete = having('quiz', { status: 'draft', content: { questions: bad } })
    assert.throws(() => checkItem(incomplete, { entry: shown(incomplete, 'quiz') }), { message: 'Complete the assessment questions before marking it checked.' })
  }
  const file = having('quiz', { status: 'draft', content: { fileAssessment: true } })
  assert.equal(checkItem(file, { entry: shown(file, 'quiz') }).content.quiz.status, 'checked', 'a file has no questions of its own')
})

test('checked content is delivered with its own release time or the block schedule', () => {
  const value = base(), next = deliverItem(value, { entry: shown(value, 'quiz'), syllabusId: 's1' })
  assert.deepEqual([next.content.quiz.status, next.content.quiz.deliveryMode], ['published', 'block_schedule']); untouched(value, next, 'quiz')
  const dated = having('quiz', { releaseAt: '2027-01-08T00:00:00.000Z' })
  assert.equal(deliverItem(dated, { entry: shown(dated, 'quiz'), syllabusId: 's1' }).content.quiz.deliveryMode, 'manual')
  const message = 'Review and check the current draft before delivery.'
  assert.throws(() => deliverItem(value, { entry: shown(value, 'lesson'), syllabusId: 's1' }), { message })
  assert.throws(() => deliverItem(value, { entry: shown(value, 'quiz'), syllabusId: 'other' }), { message })
  for (const change of [{ status: 'drafted' }, { suspended: true }]) assert.throws(() => deliverItem({ ...value, syllabi: [{ ...syllabus, ...change }] }, { entry: shown(value, 'quiz'), syllabusId: 's1' }), { message })
})

test('a delivered item is hidden or becomes a draft revision', () => {
  const value = having('quiz', { status: 'published', deliveryMode: 'block_schedule' }), entry = shown(value, 'quiz')
  const hidden = hideItem(value, { entry }); assert.equal(hidden.content.quiz.status, 'hidden'); untouched(value, hidden, 'quiz')
  assert.throws(() => hideItem(hidden, { entry }), { message: 'This item changed. Reopen the current copy.' })
  for (const from of [value, hidden]) assert.equal(reviseItem(from, { entry: shown(from, 'quiz') }).content.quiz.status, 'draft')
  assert.throws(() => reviseItem(base(), { entry: shown(base(), 'quiz') }), { message: 'This delivered version changed. Reopen the current copy.' })
  assert.throws(() => reviseItem(value, { entry, finished }), { message: FINISHED })
  assert.equal(hideItem(value, { entry, finished }).content.quiz.status, 'hidden', 'a finished week can still be taken down')
})

test('a draft is removed or saved, and it goes back to draft when its content changes', () => {
  const value = base(), entry = shown(value, 'quiz')
  assert.deepEqual(Object.keys(removeDraftItem(value, { entry }).content), ['lesson'])
  assert.throws(() => removeDraftItem(having('quiz', { status: 'published' }), { entry }), { message: 'This draft changed. Reopen it before removing it.' })
  assert.throws(() => removeDraftItem(value, { entry, finished }), { message: FINISHED })
  const content = { ...entry.content, title: 'Revised quiz' }, next = saveItemContent(value, { entry, content })
  assert.deepEqual([next.content.quiz.content.title, next.content.quiz.status], ['Revised quiz', 'draft']); untouched(value, next, 'quiz')
  for (const change of [{ status: 'published' }, { week: 2 }, { content: { title: 'Newer' } }]) assert.throws(() => saveItemContent(having('quiz', change), { entry, content }), { message: 'This content changed. Reopen the current copy before editing.' })
  assert.throws(() => saveItemContent(value, { entry, content, finished }), { message: FINISHED })
})

test('delivery settings change only the values they receive', () => {
  const release = '2027-01-08T00:00:00.000Z', due = '2027-01-20T09:00:00.000Z'
  const value = base(), entry = shown(value, 'quiz')
  const dated = setDelivery(value, { entry, dueAt: due }); untouched(value, dated, 'quiz')
  assert.deepEqual([dated.content.quiz.status, dated.content.quiz.dueAt, 'assessmentPolicy' in dated.content.quiz.content], ['checked', due, false], 'dates alone keep the status')
  assert.equal(setDelivery(value, { entry, dueAt: due, minutes: 0, attempts: 1 }).content.quiz.status, 'checked', 'the limits it already has are no change')
  const limited = setDelivery(dated, { entry: shown(dated, 'quiz'), minutes: 20 })
  assert.deepEqual([limited.content.quiz.status, limited.content.quiz.dueAt, limited.content.quiz.content.assessmentPolicy], ['draft', due, { durationSeconds: 1200, maxAttempts: 1 }])
  assert.deepEqual(setDelivery(limited, { entry: shown(limited, 'quiz'), attempts: 2 }).content.quiz.content.assessmentPolicy, { durationSeconds: 1200, maxAttempts: 2 })
  assert.equal(setDelivery(dated, { entry: shown(dated, 'quiz'), dueAt: null }).content.quiz.dueAt, undefined, 'an empty date clears it')
  assert.equal(setDelivery(value, { entry: shown(value, 'lesson'), minutes: 20 }).content.lesson.content.assessmentPolicy, undefined, 'a material has no time limit')
  assert.throws(() => setDelivery(dated, { entry: shown(dated, 'quiz'), releaseAt: due }), { message: 'The deadline must follow the release time.' })
  assert.throws(() => setDelivery(dated, { entry, releaseAt: release }), { message: 'This item changed; reopen its delivery settings.' })
})

test('a teaching week is added in order, on the plan that was shown', () => {
  const value = base(), sections = [{ id: 'files', ilos: 'Read and write files', contents: ['File handling'], activities: '', assessments: '', assessmentTypes: [] }]
  const next = addTeachingWeek(value, { syllabus, week: 2, sections })
  assert.deepEqual(next.syllabi[0]!.courseOutline.map((row: { week: number }) => row.week), [1, 2, 3, 9])
  assert.deepEqual(next.syllabi[0]!.courseOutline[1].contents, ['File handling'])
  assert.deepEqual((next.syllabi[0] as { extractedCourseOutline?: unknown }).extractedCourseOutline, syllabus.courseOutline, 'the outline of the approved file is kept')
  assert.equal(next.content, value.content)
  const message = 'Choose an unused week and enter its topic and learning outcomes.'
  assert.throws(() => addTeachingWeek(value, { syllabus, week: 3, sections }), { message })
  assert.throws(() => addTeachingWeek(value, { syllabus, week: 2, sections: [{ ...sections[0]!, ilos: '' }] }), { message })
  assert.throws(() => addTeachingWeek(value, { syllabus: { ...syllabus, courseOutline: [] }, week: 2, sections }), { message: 'The outline changed. Reopen the course before editing the week.' })
  assert.throws(() => addTeachingWeek(value, { syllabus, week: 1, sections, finished }), { message: FINISHED })
})

test('an item has an opening date from itself, a saved block schedule or a class schedule', () => {
  const entry = { week: 2, releaseAt: '' }, calendar = { classesStart: '2026-12-07', weeks: 18 }
  const course = { blocks: ['A', 'B'], slots: { A: [{ days: 'MW', time: '7:30 - 9:00' }] } }
  const window = (block_section: string, week: number, syllabus_id = 's1') => ({ syllabus_id, block_section, windows: [{ week }] })
  const has = (value: object) => deliveryScheduled(entry, { syllabusId: 's1', course, schedules: [], calendar: null, ...value })
  assert.equal(has({}), false)
  assert.equal(deliveryScheduled({ week: 2, releaseAt: '2027-01-08T00:00:00.000Z' }, { syllabusId: 's1', calendar: null }), true)
  assert.equal(has({ schedules: [window('B', 2)] }), true)
  assert.equal(has({ schedules: [window('B', 3), window('C', 2), window('B', 2, 's2')] }), false, 'another week, block or syllabus gives no date')
  assert.equal(has({ calendar }), true)
  assert.equal(has({ calendar, schedules: [window('A', 5)] }), false, 'dates saved for a block replace its class schedule')
  assert.equal(has({ calendar, course: null }), false)
})
