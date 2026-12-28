import { plannedWeeks } from '../../utils/managementRecords'
import type {DeliverySchedule} from '../../utils/blockDelivery'
import type { OutlineWeek } from '../../utils/outlineSections'
export type Course = { id: string; syllabus_id?: string; academic_year?:string;semester?:string;course_code: string; course_title: string; active: boolean; instructor_id?: string; instructor_name?: string; source_revision?: number; updated_at?: string; syllabus_status?: string; outline?: (OutlineWeek & {contents:string[]})[]; planned_weeks?: number[]; outline_weeks?: number; delivery?: Record<string,number>; source_links?: string[]; block_info?:{block:string;yearLevel?:string|number;students?:number;adviser?:string;schedule?:string}[] }
export type Publication = { delivery_mode?:string; delivery_state?:string; delivery_open_at?:string|null; delivery_close_at?:string|null; practice_material_ids?:string[]; id: string; course_id: string; workspace_item_id?: string; active: boolean; type: string; week: number; title: string; source_version: string | number; updated_at?: string; release_at?:string; due_at?:string; content?: Record<string, unknown>|null }
export type Enrollment = { course_id: string; student_email: string; display_name?: string; student_ref?: string; block_section?: string; year_level?:number|null; suspended?:boolean }
export type Attempt = { is_test?: boolean; id?: string; publication_id: string; source_version: string | number; student_id?: string; student_email?: string; score: number; max_score: number; submitted_at: string; attempt_no?:number; grading_status?:string; answers?: (number|string)[]; question_scores?:number[]; topic_scores?:{topic:string; score:number; max_score:number}[]; appeal?:string }
export type Access = { is_test?: boolean; publication_id: string; student_id?: string; student_email?: string; first_opened_at: string }
export type ReadingProgress={publication_id:string;student_email?:string;student_id?:string;source_version:string;sections_read:number;total_sections:number;scroll_percent?:number|null;updated_at:string;completed_at?:string|null;is_test?:boolean}
export type AssessmentSession={is_test?:boolean|null;id:string;publication_id:string;student_email?:string;student_id?:string;source_version:string;started_at:string;attempt_no:number}
export type ClassMeeting = { load_key: string; course_code: string; course_title: string; block: string; academic_year: string; semester: string; instructor_name?: string; slots: { days?: string; time?: string; room?: string }[] }
export type DeliveryParticipation = { publication_id: string; block: string; expected: number; completed: number }
export type AcademicData = { studentRecords?: 'on-request'; submissionReceipts?: Pick<Attempt, 'publication_id' | 'source_version'>[]; submissionParticipation?: Omit<DeliveryParticipation, 'expected'>[]; deliveryParticipation?: DeliveryParticipation[]; classSchedule?: ClassMeeting[]; scheduleError?: string; homeBlock?:{code:string;year_level:number;department:string;program:string;students:number}|null; deliverySchedules?:DeliverySchedule[]; assignedCourses?:{id:string;course_code:string;course_title:string;active:boolean;block_section:string;suspended:boolean;units:string|null;year_level:string|null;semester:string|null;academic_year?:string;instructor_name?:string}[]; courses: Course[]; publications: Publication[]; enrollments: Enrollment[]; attempts: Attempt[]; accesses: Access[]; reading?:ReadingProgress[];sessions?:AssessmentSession[]; institutional?:{kind:string; record_key:string; updated_at?:string; data:Record<string,string>}[]; faculty?:{id:string;name:string;email:string}[]; events?:{id:string;kind:string;title:string;detail:string;created_at:string}[]; notices?:{id:string;title:string;detail:string;path:string;read_at?:string;created_at:string}[]; directory?:{instructors?:unknown[];students?:unknown[];irregular?:Record<string,string>[]}; directoryError?:string; classCodes?:ClassCode[]; classJoins?:ClassJoin[]; announcements?:Announcement[]; classroomError?:string; serverNow?:string; clockOffset?:number }

/** An active class code of one of the instructor's blocks (`load_key` is the block record). */
export type ClassCode = { code: string; load_key: string; parent_key: string; course_code: string; block: string; academic_year: string; semester: string; created_at: string }
/** Instructor: a student who joined with a code. Student: a class they joined, with its labels. */
export type ClassJoin = { load_key: string; joined_at: string; student_email?: string; student_number?: string; course_code?: string; course_title?: string; block?: string; academic_year?: string; semester?: string; instructor_name?: string }
export type Announcement = { id: string; course_code: string; academic_year: string; semester: string; block: string | null; week: number | null; topic_id?: string | null; placement?: 'before' | 'within'; title: string; body: string; attachments: { kind: 'link'; url: string; title: string; provider: string }[]; created_at: string; updated_at: string; course_id?: string }
export function readingPercent(row?: ReadingProgress): number {
  if (!row) return 0
  const historical = row.total_sections > 0 && row.sections_read >= row.total_sections
    ? 100
    : Math.min(99, percent(row.sections_read, row.total_sections) ?? 0)
  return Math.max(historical, row.scroll_percent ?? 0)
}

/** A crowded chart labels about twelve points and has no upright grid lines. Fitting hundreds of either measures each label in turn, which takes many seconds. */
const CROWDED = 24
export const axisLabels = (points: number) => points > CROWDED ? { interval: Math.ceil(points / 12) - 1 } : {}
export const gridLines = (points: number) => points > CROWDED ? { vertical: false, verticalCoordinatesGenerator: () => [] } : {}
/** Across every course, a student table or radar of more items than this is unreadable and slow to draw. */
export const wideTable = (columns: number) => columns > 60
export const percent = (score: number, total: number) => total > 0 ? Math.round(score / total * 100) : null
export function currentAttempts(data: AcademicData) {
  const latest = new Map<string,Attempt>()
  const current = new Set(data.publications.filter(item => item.active).map(item => `${item.id}\0${item.source_version}`))
  for(const attempt of data.attempts) {
    if(!current.has(`${attempt.publication_id}\0${attempt.source_version}`)) continue
    const key=`${attempt.publication_id}:${attempt.student_email || attempt.student_id || ''}`
    if(!latest.has(key) || attempt.submitted_at >= latest.get(key)!.submitted_at) latest.set(key,attempt)
  }
  return [...latest.values()]
}
export function filterAcademic(data: AcademicData, courseId = '', block = '', since = '', until = ''): AcademicData {
  const courses = data.courses.filter(course => !courseId || course.id === courseId)
  const courseIds = new Set(courses.map(course => course.id))
  const publications = data.publications.filter(item => courseIds.has(item.course_id))
  const publicationIds = new Set(publications.map(item => item.id))
  const enrollments = data.enrollments.filter(item => courseIds.has(item.course_id) && (!block || item.block_section === block))
  const memberships = new Set(enrollments.map(item => `${item.course_id}:${item.student_email.toLowerCase()}`))
  const courseOf = new Map(publications.map(item => [item.id, item.course_id]))
  const inBlock = (item: { publication_id: string; student_email?: string }) => !block || memberships.has(`${courseOf.get(item.publication_id)}:${item.student_email?.toLowerCase() || ''}`)
  const inDates = (date: string) => (!since || date.slice(0, 10) >= since) && (!until || date.slice(0, 10) <= until)
  return { ...data, courses, publications, enrollments,
    attempts: data.attempts.filter(item => publicationIds.has(item.publication_id) && inBlock(item) && inDates(item.submitted_at)),
    accesses: data.accesses.filter(item => publicationIds.has(item.publication_id) && inBlock(item) && inDates(item.first_opened_at)) }
}
export function assessmentSummary(data: AcademicData) {
  const attempts = currentAttempts(data)
  return data.publications.filter(item => item.active && item.type === 'assessment').map(item => {
    const results = attempts.filter(attempt => attempt.publication_id === item.id)
    const graded=results.filter(attempt=>attempt.grading_status!=='pending_review')
    const score = graded.reduce((sum, attempt) => sum + attempt.score, 0)
    const max = graded.reduce((sum, attempt) => sum + attempt.max_score, 0)
    const expected = new Set(data.enrollments.filter(entry => entry.course_id === item.course_id).map(entry => entry.student_email.toLowerCase())).size
    return { id: item.id, title: item.title, label: `W${item.week} · ${item.title}`, week: item.week, score: percent(score, max), attempts: results.length, expected, completion: percent(results.length, expected) }
  }).sort((a, b) => a.week - b.week || a.title.localeCompare(b.title))
}
export function deliverySummary(data: AcademicData) {
  return data.courses.map(course => {
    const items = data.publications.filter(item => item.course_id === course.id && item.active && (!item.release_at || new Date(item.release_at).getTime()<=Date.now()))
    const roster = data.enrollments.filter(item => item.course_id === course.id)
    const planned=plannedWeeks(course)
    const covered=planned.filter(week=>items.some(item=>item.week===week)).length
    return { ...course, plannedWeeks:planned.length, coveredWeeks:covered, coverage:percent(covered,planned.length), materials: items.filter(item => item.type !== 'assessment').length, assessments: items.filter(item => item.type === 'assessment').length,
      students: new Set(roster.map(item => item.student_email.toLowerCase())).size, blocks: [...new Set(roster.map(item => item.block_section).filter(Boolean))], weeks: new Set(items.map(item => item.week)).size }
  })
}
export function learnerRows(data: AcademicData) {
  const learners = new Map<string, Enrollment>()
  data.enrollments.forEach(entry => { if (!learners.has(entry.student_email.toLowerCase())) learners.set(entry.student_email.toLowerCase(), entry) })
  return [...learners.values()]
}
export function studentAttempt(data: AcademicData, publication: Publication, email?: string) {
  return currentAttempts(data).find(item => item.publication_id === publication.id && String(item.source_version) === String(publication.source_version) && (!email || item.student_email?.toLowerCase() === email.toLowerCase()))
}
/** Every student's latest attempt on the current versions, for tables that look up many students at once. */
export function attemptLookup(data: AcademicData) {
  const latest = new Map<string, Attempt>()
  for (const attempt of currentAttempts(data)) {
    const key = `${attempt.publication_id}\0${attempt.student_email?.toLowerCase()}`
    if (!latest.has(key)) latest.set(key, attempt)
  }
  return (publicationId: string, email: string) => latest.get(`${publicationId}\0${email.toLowerCase()}`)
}
export function enrollmentLookup(data: AcademicData) {
  const enrolled = new Set(data.enrollments.map(entry => `${entry.course_id}\0${entry.student_email}`))
  return (courseId: string, email: string) => enrolled.has(`${courseId}\0${email}`)
}

/** Topic results of every student in one pass, by lower-case email. */
export function studentTopics(data: AcademicData) {
  const groups = new Map<string, Attempt[]>()
  for (const attempt of currentAttempts(data)) {
    const email = attempt.student_email?.toLowerCase()
    if (!email) continue
    const group = groups.get(email)
    if (group) group.push(attempt); else groups.set(email, [attempt])
  }
  const courseOf = new Map(data.publications.map(item => [item.id, item.course_id]))
  return new Map([...groups].map(([email, attempts]) => [email, new Map(topicTotals(attempts, courseOf).map(item => [item.id, item]))]))
}
export function topicSummary(data:AcademicData, email?:string) {
 const attempts=currentAttempts(data).filter(attempt=>!email||attempt.student_email?.toLowerCase()===email.toLowerCase())
 return topicTotals(attempts,new Map(data.publications.map(item=>[item.id,item.course_id])))
}
function topicTotals(attempts:Attempt[], courseOf:Map<string,string>) {
 const topics=new Map<string,{id:string;course:string;topic:string;score:number;max_score:number}>()
 for(const attempt of attempts) {
  if(attempt.grading_status==='pending_review')continue
  const course=courseOf.get(attempt.publication_id)!
  for(const result of attempt.topic_scores || []) {
   if(!Number.isFinite(result.score)||result.max_score<=0)continue
   const key=`${course}:${result.topic}`
   const entry=topics.get(key)||{id:key,course,topic:result.topic,score:0,max_score:0}
   entry.score+=result.score;entry.max_score+=result.max_score;topics.set(key,entry)
  }
 }
 return [...topics.values()].map(item=>({...item,value:percent(item.score,item.max_score)!}))
}
