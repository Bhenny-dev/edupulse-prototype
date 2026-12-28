import assert from 'node:assert/strict'
import test from 'node:test'
import { assertOpenWeeks, courseFinishedWeeks, finishedMessage, finishedReason, finishedWeeks, keepFinishedRows, syllabusFinishedWeeks } from '../src/utils/finishedWeeks.js'
import { moveTeachingWeek } from '../src/utils/instructorCourses.js'
import { revisedWorkspace } from '../src/utils/syllabusRevisions.js'

const at = (day: string, time = '07:30') => new Date(`2026-${day}T${time}:00+08:00`).toISOString()
const schedule = (block: string, days: string[], closes?: string) => ({ block_section: block, windows: days.map((day, index) => ({ week: index + 1, opens_at: at(day), closes_at: closes && index === days.length - 1 ? at(closes, '10:00') : null })) })
const now = Date.parse(at('12-28', '14:00'))
const weeks = (finished: Map<number, unknown>) => [...finished.keys()].sort((a, b) => a - b)

test('a week is finished once a later week has opened, and the running week never is', () => {
  const saved = [schedule('A', ['12-07', '12-14', '12-21', '12-28', '12-30'])]
  const finished = finishedWeeks({ blocks: ['A'], saved, calendar: null, now })
  assert.deepEqual(weeks(finished), [1, 2, 3])
  assert.deepEqual(finished.get(3), { week: 3, block: 'A', since: at('12-28'), next: 4 })
  assert.match(finishedReason(finished.get(3)!), /^Week 4 opened for block A on Mon, Dec 28, 7:30.AM\.$/)
})

test('blocks share the plan, so the first block to move on finishes the week', () => {
  const saved = [schedule('A', ['12-07', '12-28']), schedule('B', ['12-08', '12-29'])]
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A', 'B'], saved, calendar: null, now })), [1])
  assert.equal(finishedWeeks({ blocks: ['A', 'B'], saved, calendar: null, now }).get(1)!.block, 'A')
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['B'], saved, calendar: null, now })), [])
})

test('the last week ends at its closing time, and weeks without dates or with the same opening stay open', () => {
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], saved: [schedule('A', ['12-07', '12-14'], '12-14')], calendar: null, now })), [1, 2])
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], saved: [schedule('A', ['12-07', '12-14'])], calendar: null, now })), [1])
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], saved: [schedule('A', ['12-07', '12-07'])], calendar: null, now })), [])
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A', 'B'], saved: [], calendar: null, now })), [])
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], saved: [{ block_section: 'A', windows: [{ week: 1, opens_at: 'not a date', closes_at: null }, { week: 2, opens_at: at('12-07'), closes_at: null }] }], calendar: null, now })), [])
})

test('a block without saved dates follows its class schedule from the first day of classes', () => {
  const calendar = { classesStart: '2026-12-07', weeks: 18 }, slots = { A: [{ days: 'MW', time: '7:30 - 9:00' }] }
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], slots, saved: [], calendar, now })), [1, 2, 3])
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], slots, saved: [], calendar, now: Date.parse(at('12-14', '07:29')) })), [])
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], slots, saved: [], calendar, now: Date.parse(at('12-14')) })), [1])
  // Dates saved for the block replace the class schedule.
  assert.deepEqual(weeks(finishedWeeks({ blocks: ['A'], slots, saved: [schedule('A', ['12-21', '12-30'])], calendar, now })), [])
})

const course = { id: 'it201', code: 'IT 201', title: 'Algorithms', units: '3', year: '', semester: '1st Semester', academicYear: '2026-2027', blocks: ['A'], courseIds: [], slots: {} }
const records = (kind: string, record_key: string, data: Record<string, string>) => ({ kind, record_key, data })
const academic = (saved: unknown[]) => ({ courses: [], enrollments: [], publications: [], attempts: [], accesses: [], deliverySchedules: saved, institutional: [records('loads', 'IT 201|A|1', { CourseCode: 'IT 201', InstructorID: 'teacher', Block: 'A', Semester: '1st Semester', AcademicYear: '2026-2027' })] }) as any

test('dates belong to the syllabus they were saved for, and only a teaching syllabus has finished weeks', () => {
  const saved = [{ ...schedule('A', ['12-07', '12-14']), syllabus_id: 'algorithms' }, { ...schedule('A', ['12-07', '12-14', '12-21']), syllabus_id: 'other' }]
  assert.deepEqual(weeks(courseFinishedWeeks(academic(saved), course, 'algorithms', now)), [1])
  assert.deepEqual(weeks(courseFinishedWeeks(academic(saved), course, undefined, now)), [])
  const syllabus = { id: 'algorithms', courseCode: 'IT 201', status: 'active', courseInfo: { academicYear: '2026-2027', periodOffered: '1st Semester' } }
  assert.deepEqual(weeks(syllabusFinishedWeeks(academic(saved), 'teacher', syllabus, now)), [1])
  assert.deepEqual(weeks(syllabusFinishedWeeks(academic(saved), 'teacher', { ...syllabus, status: 'drafted' }, now)), [])
  assert.deepEqual(weeks(syllabusFinishedWeeks(academic(saved), 'teacher', { ...syllabus, status: 'drafted', versions: [{ status: 'active' }] }, now)), [1], 'a revision keeps the weeks it already taught')
  assert.deepEqual(weeks(syllabusFinishedWeeks(academic(saved), 'someone-else', syllabus, now)), [])
})

test('refused changes name the finished weeks', () => {
  const finished = finishedWeeks({ blocks: ['A'], saved: [schedule('A', ['12-07', '12-14', '12-21', '12-28'])], calendar: null, now })
  assert.doesNotThrow(() => assertOpenWeeks(finished, [4]))
  assert.throws(() => assertOpenWeeks(finished, [3, 1, 4]), new RegExp(finishedMessage([1, 3])))
  assert.equal(finishedMessage([3]), 'Week 3 is finished, so its topics, teaching materials and assessments can no longer be changed.')
  assert.equal(finishedMessage([3, 1, 2, 2]), 'Weeks 1, 2 and 3 are finished, so their topics, teaching materials and assessments can no longer be changed.')
})

test('a finished week keeps its place when other weeks move', () => {
  const outline = [1, 2, 3, 4].map(week => ({ week, ilos: `Outcome ${week}`, contents: [`Topic ${week}`], activities: '', assessments: '' }))
  const finished = new Set([1, 2])
  assert.deepEqual(moveTeachingWeek(outline, {}, 's', 4, 3, finished).outline.map(row => row.contents![0]), ['Topic 1', 'Topic 2', 'Topic 4', 'Topic 3'])
  for (const [from, to] of [[3, 2], [2, 3], [4, 1], [1, 4], [1, 2]] as const) assert.throws(() => moveTeachingWeek(outline, {}, 's', from, to, finished), /A finished week keeps its place/)
  assert.doesNotThrow(() => moveTeachingWeek(outline, {}, 's', 4, 1))
})

test('a syllabus revision keeps finished weeks and their delivered items, and an approved file replaces only the coming weeks', () => {
  const finished = finishedWeeks({ blocks: ['A'], saved: [schedule('A', ['12-07', '12-28'])], calendar: null, now })
  const outline = [{ week: 1, ilos: 'Explain values.', contents: ['Variables'] }, { week: 2, ilos: 'Explain calls.', contents: ['Functions'] }]
  const before = { id: 's', status: 'active', courseOutline: outline }
  const data = { syllabi: [before], content: { taught: { syllabusId: 's', week: 1, status: 'published' }, running: { syllabusId: 's', week: 2, status: 'published' } } }
  const respaced = { week: 1, ilos: 'Explain  values. ', contents: ['Variables'], sections: [{ id: 'one' }] }
  const next = revisedWorkspace(data, { ...before, status: 'drafted', courseOutline: [respaced, { ...outline[1], ilos: 'Explain parameters.' }] }, finished)
  assert.equal(next.content.taught.status, 'checked')
  assert.equal(next.content.running.status, 'draft')
  for (const rows of [[{ ...outline[0], contents: ['Constants'] }, outline[1]], [outline[1]]]) assert.throws(() => revisedWorkspace(data, { ...before, courseOutline: rows }, finished), new RegExp(finishedMessage([1])))
  assert.deepEqual(keepFinishedRows(outline, [{ week: 1, ilos: 'Read differently', contents: [] }, { week: 2, ilos: 'New', contents: ['New'] }, { week: 3, ilos: 'Added', contents: [] }], finished).map(row => row.ilos), ['Explain values.', 'New', 'Added'])
})
