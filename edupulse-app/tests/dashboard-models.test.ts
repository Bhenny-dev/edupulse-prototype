import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { AcademicData } from '../src/components/academic/academicData'
import { accountStudentModel } from '../src/pages/dashboardModels'

const NOW = Date.parse('2026-11-02T12:00:00Z')
const course = (id: string, code: string, extra: Record<string, unknown> = {}) => ({ id, course_code: code, course_title: `${code} title`, active: false, ...extra })
const records = (): AcademicData => ({
  courses: [
    course('c1', 'IT 102', { active: true, syllabus_status: 'active', instructor_id: 'i1', instructor_name: 'Account instructor', outline: [{ week: 1, contents: ['Variables'], ilos: 'Explain' }], block_info: [{ block: 'BSIT-1A', yearLevel: '1', students: 30, adviser: 'Adviser A' }] }),
    course('c2', 'IT 103', { syllabus_status: 'checked', instructor_id: 'i1' }),
    course('c3', 'IT 104'),
  ],
  publications: [
    { id: 'm1', course_id: 'c1', active: true, type: 'material', week: 1, title: 'Variables lesson', source_version: 'v1' },
    { id: 'a1', course_id: 'c1', active: true, type: 'assessment', week: 1, title: 'Variables quiz', source_version: 'v1' },
    { id: 'a2', course_id: 'c1', active: true, type: 'assessment', week: 2, title: 'Functions quiz', source_version: 'v1', due_at: '2026-11-09T00:00:00Z' },
    { id: 'a3', course_id: 'c1', active: true, type: 'assessment', week: 3, title: 'Past quiz', source_version: 'v1', due_at: '2026-10-01T00:00:00Z' },
  ],
  enrollments: [
    { course_id: 'c1', student_email: 'one@example.invalid', block_section: 'BSIT-1A' },
    { course_id: 'c1', student_email: 'two@example.invalid', block_section: 'BSIT-1A' },
    { course_id: 'c1', student_email: 'three@example.invalid', block_section: 'BSIT-1B' },
  ],
  attempts: [
    { publication_id: 'a1', source_version: 'v1', student_email: 'one@example.invalid', score: 9, max_score: 10, submitted_at: '2026-10-30T00:00:00Z', grading_status: 'graded', topic_scores: [{ topic: 'Variables', score: 9, max_score: 10 }] },
    { publication_id: 'a1', source_version: 'v1', student_email: 'two@example.invalid', score: 5, max_score: 10, submitted_at: '2026-10-31T00:00:00Z', grading_status: 'graded', topic_scores: [{ topic: 'Variables', score: 5, max_score: 10 }] },
    { publication_id: 'a2', source_version: 'v1', student_email: 'three@example.invalid', score: 0, max_score: 10, submitted_at: '2026-11-01T00:00:00Z', grading_status: 'pending_review' },
  ],
  accesses: [],
  institutional: [{ kind: 'courses', record_key: 'IT 105', data: { CourseCode: 'IT 105' } }, { kind: 'loads', record_key: 'IT 104|A|1', data: { CourseCode: 'IT 104',InstructorID:'i1',AcademicYear:'2026-2027',Semester:'1st Semester' } }],
  faculty: [{ id: 'i2', name: 'Unloaded instructor', email: 'i2@example.invalid' }],
  events: [
    { id: 'e1', kind: 'publication', title: 'Variables lesson', detail: 'Published week 1', created_at: '2026-11-02T10:00:00Z' },
    { id: 'e2', kind: 'syllabus', title: 'IT 102', detail: 'active', created_at: '2026-11-01T12:00:00Z' },
  ],
  notices: [],
})
const SAMPLE_NAMES = /Rogelio|Guisdan|Fianza|Guaki|Bhenny/

test('empty account records stay empty instead of showing preview values', () => {
  const empty: AcademicData = { courses: [], publications: [], enrollments: [], attempts: [], accesses: [] }
  const student = accountStudentModel(empty, { email: 'one@example.invalid' }, NOW)
  assert.equal(student.kpis.average, null)
  assert.deepEqual([student.reminders, student.courses, student.trend, student.upcoming], [[], [], [], []])
  assert.equal(student.block, null)
  assert.doesNotMatch(JSON.stringify(student), SAMPLE_NAMES)
})

test('account student dashboard lists own pending work, future deadlines and safe source links', () => {
  const data = records()
  data.enrollments = data.enrollments.slice(0, 1)
  data.attempts = data.attempts.slice(0, 1)
  data.courses[0] = { ...data.courses[0], source_links: ['https://example.invalid/notes', 'javascript:alert(1)'] } as AcademicData['courses'][number]
  const model = accountStudentModel(data, { email: 'one@example.invalid' }, NOW)
  assert.deepEqual(model.kpis, { enrolled: 3, average: 90, mastered: 1, pending: 3 })
  // The missed quiz (red) comes first, then the delivered work that is still more than 3 days from any due date (blue).
  assert.deepEqual(model.reminders.map(r => [r.path, r.state]), [['/assessment', 'red'], ['/courseware', 'blue'], ['/assessment', 'blue']])
  assert.deepEqual(model.block, { code: 'BSIT-1A', year: 'Year 1', students: 30, adviser: 'Adviser A' })
  assert.deepEqual(model.courses.map(c => [c.code, c.score]), [['IT 102', 90], ['IT 103', null], ['IT 104', null]])
  assert.deepEqual(model.sources[0]?.items.map(i => i.href), ['https://example.invalid/notes'])
  assert.deepEqual(model.trend, [{ week: 'W1', score: 90 }])
  assert.deepEqual(model.upcoming.map(u => u.title), ['Functions quiz'])
})

test('upcoming student work includes released activities, while hidden and future-release work stays out',()=>{
 const data=records()
 data.publications.push(
  {id:'activity',course_id:'c1',active:true,type:'activity',week:2,title:'Released activity',source_version:'v1',due_at:'2026-11-08T00:00:00Z'},
  {id:'hidden',course_id:'c1',active:false,type:'activity',week:2,title:'Hidden activity',source_version:'v1',due_at:'2026-11-08T00:00:00Z'},
  {id:'future',course_id:'c1',active:true,type:'activity',week:2,title:'Unreleased activity',source_version:'v1',release_at:'2026-11-05T00:00:00Z',due_at:'2026-11-08T00:00:00Z'},
 )
 const model=accountStudentModel(data,{email:'one@example.invalid'},NOW)
 assert.deepEqual(model.upcoming.map(item=>[item.title,item.type]),[['Released activity','Activity'],['Functions quiz','Assessment']])
})

test('student dashboard counts pending assignments without inventing a release or score',()=>{
 const data=records();data.assignedCourses=[{id:'pending',course_code:'IT 105',course_title:'Discrete Mathematics',active:false,block_section:'BSIT-1A',suspended:false,units:'3',year_level:'1',semester:'2'}];const model=accountStudentModel(data,{email:'one@example.invalid'},NOW);assert.equal(model.kpis.enrolled,4);assert.equal(model.courses.find(c=>c.id==='pending')?.available,false);assert.equal(model.courses.find(c=>c.id==='pending')?.score,null)
})
