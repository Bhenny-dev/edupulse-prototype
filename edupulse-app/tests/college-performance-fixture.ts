import { monitoringStore } from './monitoring-fixture'

/** A whole college of synthetic results for the Dean's Performance page. */
export function collegeStore() {
  const store = monitoringStore()
  const [course] = store.records.courses, title = store.records.publications[0]
  const count = (total: number) => Array.from({ length: total }, (_, index) => index)
  // The production shape of 28 December 2026: 90 courses, 1,300 students, 3,000 enrollments and 8,800 attempts.
  const email = (student: number) => `learner-${student % 1300}@example.invalid`
  store.records.courses = count(90).map(n => ({ ...course, id: `c-${n}`, course_code: `SYN ${n}`, course_title: `Synthetic ${n}` }))
  store.records.publications = count(540).map(n => ({ ...title, id: `p-${n}`, course_id: `c-${n % 90}`, type: n % 3 ? 'material' : 'assessment', week: Math.floor(n / 90) + 1, title: `Item ${n}`, active: true, source_version: 'v1', release_at: undefined, due_at: undefined, content: null }))
  store.records.enrollments = count(3000).map(n => ({ course_id: `c-${n % 90}`, student_email: email(n), display_name: `Learner ${n % 1300}`, block_section: 'A' }))
  store.records.attempts = count(8800).map(n => ({ id: `a-${n}`, publication_id: `p-${n % 180 * 3}`, source_version: 'v1', student_email: email(n), score: 2, max_score: 3, submitted_at: `2026-11-${String(n % 28 + 1).padStart(2, '0')}T08:00:00Z`, grading_status: 'graded', topic_scores: [{ topic: `Topic ${n % 180}`, score: 2, max_score: 3 }] }))
  store.records.accesses = count(12000).map(n => ({ publication_id: `p-${n % 180 * 3 + 1}`, student_email: email(n), first_opened_at: '2026-11-10T08:00:00Z' }))
  return store
}
