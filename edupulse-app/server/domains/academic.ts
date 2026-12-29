import { z } from 'zod'
import { ApiError, ASSESSMENT_QUESTIONS, type Identity } from '../contracts.js'
import { userDb } from '../database.js'
import { supportAction } from './support.js'

const orderedKeys: Record<string, string[]> = { delivery_schedules: ['course_id','block_section'], enrollments: ['course_id','student_email','block_section'], material_access: ['publication_id','student_id'], material_progress:['publication_id','student_id','source_version'], institutional_records: ['kind','record_key'] }
/** PostgREST caps individual responses. Never present a truncated roster/attempt list as complete statistics. */
async function collectAcademicRows(pageSize: number, readPage: (offset: number) => Promise<Record<string, unknown>[]>, signal?: AbortSignal) {
  const rows: Record<string, unknown>[] = []
  for (let offset = 0; offset < 250000; offset += pageSize) {
    signal?.throwIfAborted()
    const page = await readPage(offset)
    signal?.throwIfAborted()
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
  throw new ApiError(503, 'ACADEMIC_CAPACITY', 'These records exceed the current workspace capacity. Statistics were not silently truncated.')
}

export async function academicRows(client: ReturnType<typeof userDb>, table: string, signal?: AbortSignal) {
  return collectAcademicRows(1000, async offset => {
    let query = client.from(`edupulse_${table}`).select('*')
    for (const key of orderedKeys[table] || ['id']) query = query.order(key)
    const { data, error } = await query.range(offset, offset + 999)
    signal?.throwIfAborted()
    if (error || !Array.isArray(data)) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Academic records could not be loaded completely. Retry when connected; incomplete statistics are not shown.')
    return data
  }, signal)
}

const identifier = z.string().regex(/^[a-f0-9]{32}$/)
const field = (max: number) => z.string().trim().max(max)
const email = z.string().trim().toLowerCase().max(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address')
const studentNumber = z.string().trim().regex(/^[A-Za-z0-9-]{1,80}$/, 'Enter the official student number')
const placement = z.enum(['block', 'irregular', 'none'])
const academicYear = z.string().regex(/^20\d{2}-20\d{2}$/).refine(value=>Number(value.slice(5))===Number(value.slice(0,4))+1,'Use consecutive academic years')
const loadEntry = z.object({
  course_code:field(40).min(1),course_title:field(300),instructor_id:z.string().uuid(),block:field(40).optional(),semester:z.enum(['1st Semester','2nd Semester','Summer']),academic_year:academicYear,
  sheet:field(120).optional(),page:z.number().int().min(1).max(300),row:z.number().int().min(1).max(500),subject_code:field(80).min(1),source_title:field(300).min(1),source_instructor:field(250),source_year:field(20),source_semester:field(60),degree:field(200),
  time:field(150),days:field(80),room:field(150),program:field(250),units:z.number().min(0).max(50).nullable(),lecture:z.number().min(0).max(50).nullable(),lab:z.number().min(0).max(50).nullable(),
  hours:z.number().min(0).max(168).nullable(),computed_hours:z.number().min(0).max(168).nullable(),students:z.number().int().min(0).max(2000).nullable(),expected_updated_at:z.string().max(60).nullable(),
})
const accountFields = {
  surname: field(100).min(1), first_name: field(150).min(1), middle_name: field(100).default(''), email,
  employee_id: field(80).optional(), has_masters: z.boolean().optional(), degree: field(200).optional(), specialization: field(200).optional(),
  student_number: studentNumber.optional(), year_level: z.number().int().min(1).max(4).optional(), program: field(250).optional(),
  placement: placement.optional(), block: field(40).optional(),
}
const catalogFields = { title: field(300).min(1), units: z.number().min(0).max(30).multipleOf(0.5) }
const catalogTerm = { academic_year:academicYear,semester:z.enum(['1st Semester','2nd Semester','Summer']) }
const catalogVersion = z.string().datetime({ offset: true })
const loadNumber = z.union([field(20), z.number()])
const loadDetails = z.object({
  days:field(80),time:field(150),room:field(150),program:field(200),units:loadNumber,lecture:loadNumber,lab:loadNumber,
  hours:loadNumber,students:loadNumber.optional(),computed_hours:loadNumber,
}).optional()
/** Dean course loading and account management. SQL rechecks the live Dean role on every call. */
export const deanCommand = z.discriminatedUnion('action', [
  z.object({action:z.literal('course-load.assign'),...catalogTerm,course_code:field(40).min(1),instructor_id:z.string().uuid(),continuation:field(200).optional(),details:loadDetails}),
  z.object({action:z.literal('course-load.update'),...catalogTerm,key:field(200).min(1),expected_instructor:z.string().uuid(),instructor_id:z.string().uuid(),details:loadDetails}),
  z.object({action:z.literal('course-load.remove'),...catalogTerm,key:field(200).min(1),expected_instructor:z.string().uuid()}),
  z.object({action:z.literal('course-load.continuations'),...catalogTerm,course_code:field(40).min(1)}),
  z.object({ action: z.literal('course.create'), ...catalogTerm, course: z.object({ code: field(40).min(1).regex(/^[A-Za-z0-9][A-Za-z0-9 .&()/_-]*$/), ...catalogFields }) }),
  z.object({ action: z.literal('course.update'), ...catalogTerm, code: field(40).min(1), expected_updated_at: catalogVersion, course: z.object(catalogFields) }),
  z.object({ action: z.literal('course.status'), ...catalogTerm, code: field(40).min(1), expected_updated_at: catalogVersion, status: z.enum(['active','suspended','removed']) }),
  z.object({ action: z.literal('account.create'), account: z.object({ role: z.enum(['instructor', 'student']), password: z.string().min(6).max(72), ...accountFields }) }),
  z.object({ action: z.literal('account.update'), account: z.object({ id: z.string().uuid(), ...accountFields }) }),
  z.object({ action: z.literal('account.status'), id: z.string().uuid(), status: z.enum(['suspended', 'active', 'removed']) }),
  z.object({ action:z.literal('load.import_document'),filename:field(255).min(1),reviewed:z.literal(true),request_id:z.string().uuid().optional(),new_courses:z.array(z.object({code:field(40).min(1),title:field(300).min(1),units:z.number().min(0).max(30),academic_year:academicYear,semester:z.enum(['1st Semester','2nd Semester','Summer'])})).max(500).optional(),entries:z.array(loadEntry).min(1).max(500) }),
  z.object({ action: z.literal('load.assign'), filename: field(255).optional(), loads: z.array(z.object({ course_code: field(40).min(1), course_title: field(300).optional(), instructor_id: z.string().uuid(), block: field(40).optional(), semester: field(60),academic_year:academicYear })).min(1).max(500) }),
  z.object({ action: z.literal('load.remove'), keys: z.array(z.string().max(200)).min(1).max(500), expected_instructor:z.string().uuid().optional() }),
  z.object({ action: z.literal('load.update'), key: field(200).min(1), instructor_id: z.string().uuid(), block: field(40).min(1), semester: field(60), expected_instructor: z.string().uuid() }),
  z.object({ action: z.literal('load.inspect'), key: field(200).min(1), expected_instructor: z.string().uuid() }),
  z.object({ action: z.literal('term.calendar'), semester: z.enum(['1st Semester','2nd Semester','Summer']), academic_year: academicYear, classes_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter the first day of classes'), weeks: z.number().int().min(1).max(30) }),
  z.object({ action: z.literal('block.add'), assignment: field(200).min(1), expected_instructor: z.string().uuid(), block: field(40).min(1).regex(/^[A-Za-z0-9][A-Za-z0-9 .()/_-]*$/, 'Use letters or numbers for the block section'), days: field(80).optional(), time: field(150).optional(), room: field(150).optional(),
    students: z.array(z.object({ StudentID: field(80).optional(), Email: z.string().trim().toLowerCase().max(254).optional() }).refine(student => Boolean(student.StudentID || student.Email), 'Each student needs a student number or email')).max(35).default([]) }),
  z.object({ action: z.literal('block.schedule'), key:field(200).min(1), expected_instructor:z.string().uuid(), expected_updated_at:catalogVersion,
    slot:z.number().int().min(0).max(999), days:field(80).min(1), time:field(150).min(1), room:field(150) }),
  z.object({ action: z.literal('students.import'), filename: field(255).min(1), students: z.array(z.object({
    student_number: studentNumber, surname: field(100), first_name: field(150).min(1), middle_name: field(100).default(''), email: email.optional(),
    year_level: z.number().int().min(1).max(4), program: field(250).min(1), password: z.string().min(6).max(72).optional(), placement, block: field(40).optional(),
    courses: z.array(z.object({ course_code: field(40).min(1), course_title: field(300).optional(), block: field(40).min(1) })).max(30).default([]),
  })).min(1).max(200) }),
])
/** Enrich only memberships already visible in the authorized projection. */
export async function academicStudentYears(client: ReturnType<typeof userDb>, enrollments: Record<string,unknown>[]) {
  const emails=[...new Set(enrollments.map(row=>String(row.student_email||'').trim().toLowerCase()).filter(Boolean))]
  const years=new Map<string,number>()
  for(let offset=0;offset<emails.length;offset+=500){
    const {data,error}=await client.from('edupulse_students').select('email,year_level').eq('active',true).in('email',emails.slice(offset,offset+500))
    if(error)throw new ApiError(503,'ACADEMIC_UNAVAILABLE','Registered student year levels could not be verified. Retry when connected.')
    for(const row of data||[])if(Number.isInteger(row.year_level)&&row.year_level>=1&&row.year_level<=4)years.set(String(row.email).toLowerCase(),row.year_level)
  }
  return enrollments.map(row=>({...row,year_level:Number(row.year_level)||years.get(String(row.student_email||'').trim().toLowerCase())||null}))
}
const blockName = field(40).min(1).regex(/^[A-Za-z0-9][A-Za-z0-9 .()/_-]*$/, 'Use letters or numbers for the block section')
/** A provider link (Drive, Docs, Slides, Sheets, YouTube or any web page). The file itself stays with its provider. */
export const linkAttachment = z.object({ url: z.string().trim().max(2000).url().refine(url => /^https?:\/\//i.test(url), 'Use a complete http or https link.'), title: field(200).optional(), provider: field(40).optional() })
export const announcementCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), id: z.string().uuid().optional(), course_code: field(40).min(1), academic_year: field(20).min(1), semester: field(40).min(1), block: blockName.optional(), week: z.number().int().min(1).max(52).optional(), topic_id: field(120).min(1).optional(), placement: z.enum(['within', 'before']).optional(), title: z.string().trim().min(1, 'Give the announcement a title.').max(200), body: z.string().trim().max(5000).default(''), attachments: z.array(linkAttachment).max(10).default([]) }),
  z.object({ action: z.literal('delete'), id: z.string().uuid() }),
])
export const academicCommand = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('class-code'), action: z.enum(['create', 'regenerate', 'disable']), assignment: field(200).min(1), block: blockName }),
  z.object({ operation: z.literal('class-join'), action: z.enum(['lookup', 'join']), code: z.string().trim().min(3).max(20) }),
  z.object({ operation: z.literal('announcement'), command: announcementCommand }),
  z.object({ operation: z.literal('delivery-schedule'), syllabus: field(120).min(1), block: field(80).min(1), revision: z.number().int().nonnegative(), windows: z.array(z.object({ week: z.number().int().min(1).max(52), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), end: z.union([z.literal(''), z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)]).optional() })).min(1).max(52) }),
  z.object({ operation: z.literal('read-publication'), publication: identifier, version: identifier }),
  z.object({ operation: z.literal('student-records'), emails: z.array(email).min(1).max(200) }),
  z.object({ operation: z.literal('sync') }),
  z.object({ operation: z.literal('open'), publication: identifier, version: identifier, adminTest: z.boolean().optional() }),
  z.object({operation:z.literal('reading-progress'),publication:identifier,version:identifier,adminTest:z.boolean().optional(),percent:z.number().int().min(1).max(100)}),
  z.object({operation:z.literal('read-section'),publication:identifier,version:identifier,adminTest:z.boolean().optional(),section:z.number().int().min(0).max(999)}),
  z.object({ operation: z.literal('submit'), publication: identifier, version: identifier, adminTest: z.boolean().optional(), responses: z.array(z.number().int().min(0).max(3)).min(ASSESSMENT_QUESTIONS.min).max(ASSESSMENT_QUESTIONS.max) }),
  z.object({ operation: z.literal('import'), kind: z.enum(['courses','loads','rosters']), rows: z.array(z.record(z.string().max(80),z.string().max(500))).min(1).max(1000), filename: z.string().min(1).max(255) }),
  z.object({ operation: z.literal('read'), ids: z.array(z.string().uuid()).max(1000) }),
  z.object({ operation: z.literal('remind'), publication: identifier }),
  z.object({ operation: z.literal('start'), publication: identifier, version: identifier, adminTest: z.boolean().optional(), retake: z.boolean().optional() }),
  z.object({ operation: z.literal('respond'), publication: identifier, version: identifier, adminTest: z.boolean().optional(), session: z.string().uuid(), responses: z.array(z.union([z.number().int().min(0).max(3),z.string().trim().min(1).max(4000)])).min(ASSESSMENT_QUESTIONS.min).max(ASSESSMENT_QUESTIONS.max) }),
  z.object({ operation: z.literal('grade'), attempt: z.string().uuid(), points: z.array(z.number().int().min(0).max(1)).min(ASSESSMENT_QUESTIONS.min).max(ASSESSMENT_QUESTIONS.max), reason: z.string().trim().min(1).max(2000) }),
  z.object({ operation: z.literal('appeal'), attempt: z.string().uuid(), reason: z.string().trim().min(1).max(2000) }),
  z.object({ operation: z.literal('feedback'), attempt: z.string().uuid(), adminTest: z.boolean().optional() }),
  z.object({ operation: z.literal('instructor-assessment-key'), publication: identifier, version: identifier }),
  z.object({ operation: z.literal('revise'), course:identifier, comment:z.string().trim().min(1).max(2000) }),
  z.object({operation:z.literal('class-list'),assignment:field(200).min(1),block:field(40).min(1),revision:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),mode:z.enum(['append','replace']),filename:field(255).optional(),students:z.array(z.object({StudentID:field(80).optional(),Email:field(254).optional()}).refine(row=>Boolean(row.StudentID||row.Email),'A registered student number or email is required.')).min(1).max(35)}),
  z.object({ operation: z.literal('dean'), command: deanCommand }),
])
/** The largest request, in bytes. Written answers of a whole assessment need far more room than other commands. */
export const academicRequestLimit = (operation: string) => operation === 'respond' ? 600_000 : ['announcement', 'student-records', 'grade'].includes(operation) ? 32_000 : 5000
const managementViews = ['home', 'schedule', 'delivery', 'people', 'rosters', 'performance'] as const
type ManagementView = typeof managementViews[number]
export const managementViewFrom = (value: string | null): ManagementView => managementViews.find(view => view === value) || 'home'
export async function readManagementProjection(identity: Identity, view: ManagementView, term: string, signal?: AbortSignal) {
  signal?.throwIfAborted()
  if (!['dean', 'associate_dean'].includes(identity.role)) throw new ApiError(403, 'FORBIDDEN', 'Select a current academic management account.')
  if (!['all', 'unspecified'].includes(term) && !/^20\d{2}-20\d{2}\|(1st Semester|2nd Semester|Summer)$/.test(term)) {
    throw new ApiError(400, 'INVALID_TERM', 'Select an academic term.')
  }
  if (identity.local) return { mode: 'local', institutional: [], courses: [], enrollments: [], publications: [], deliverySchedules: [], termChoices: [], notices: [] }
  const client = userDb(identity, signal)
  // People, class-list and performance pages switch terms without another request, so they read every term once.
  const allTerms = view === 'people' || view === 'rosters' || view === 'performance'
  if (view === 'performance' && identity.role !== 'dean') throw new ApiError(403, 'FORBIDDEN', 'Student results are available to the Dean.')
  const recordLabel = { home: 'Course loads', schedule: 'Course meetings', delivery: 'Delivery totals', people: 'Academic records', rosters: 'Class lists', performance: 'Assessment records' }[view]
  const unavailable = allTerms ? `${recordLabel} could not be loaded completely. Retry when connected.` : `${recordLabel} for this academic term could not be verified. Retry when connected.`
  const [operation, action, input, parameters]: [string, string, object, Record<string, unknown>] = allTerms
    ? ['academic.management.records', 'edupulse_management_records', { scope: view }, { scope: view }]
    : view === 'home' ? ['academic.management.home', 'edupulse_management_home', { term, compact: true }, { selected_term: term, compact: true }]
      : [`academic.management.${view}`, `edupulse_management_${view}`, { term }, { selected_term: term }]
  const directoryError = 'Instructor and student accounts could not be loaded. Retry when connected.'
  const delegated = identity.supportActor
    ? (resource: string, offset = 0) => supportAction(identity, 'academic.read.page', { role: identity.role, resource, offset }, signal)
    : null
  const [projection, notices, directory, participation] = await Promise.all([
    delegated
      ? supportAction(identity, operation, input, signal)
      : client.rpc(action, parameters).then(({ data, error }) => {
        if (error) throw new ApiError(error.code === '42501' ? 403 : 503, 'ACADEMIC_UNAVAILABLE', unavailable)
        return data
      }),
    delegated
      ? collectAcademicRows(500, async offset => {
        const rows = await delegated('notices', offset)
        if (!Array.isArray(rows)) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', unavailable)
        return rows
      }, signal)
      : academicRows(client, 'notices', signal),
    !['home', 'people'].includes(view) ? Promise.resolve(null) : delegated
      ? delegated('directory').catch(error => {
        if (error instanceof ApiError && error.status === 403) throw error
        return null
      })
      : client.rpc('edupulse_dean_command', { command: { action: 'directory' } }).then(({ data, error }) => error ? null : data),
    view !== 'performance' ? Promise.resolve(null) : delegated
      ? supportAction(identity, 'academic.management.participation', {}, signal)
      : client.rpc('edupulse_management_participation').then(({ data, error }) => {
        if (error) throw new ApiError(error.code === '42501' ? 403 : 503, 'ACADEMIC_UNAVAILABLE', unavailable)
        return data
      }),
  ])
  signal?.throwIfAborted()
  const records = ['institutional', 'courses', 'enrollments', 'publications', 'deliverySchedules', 'faculty', 'events']
  const required = {
    people: records, rosters: records, performance: records,
    home: ['institutional', 'courses', 'enrollments', 'publications', 'deliverySchedules', 'termChoices'],
    schedule: ['institutional', 'termChoices', 'managementAlerts'],
    delivery: ['institutional', 'courses', 'publications', 'deliverySchedules', 'deliveryParticipation', 'termChoices', 'managementAlerts']
  }[view]
  if (!projection || !required.every(key => Array.isArray(projection[key])) ||
    (view === 'performance' && !Array.isArray(participation?.students)) ||
    (view === 'performance' && !['attempts', 'accesses', 'questions'].every(key => participation?.[key] && typeof participation[key] === 'object'))) {
    throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', unavailable)
  }
  notices.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  return { ...projection, mode: 'cloud', serverNow: new Date().toISOString(), notices, attempts: [], accesses: [],
    // Without this marker an empty list means nobody has taken or opened anything.
    ...(view === 'people' && identity.role === 'dean' ? { studentRecords: 'on-request' } : {}),
    ...(participation ? { participation } : {}),
    ...(!['home', 'people'].includes(view) ? {} : directory ? { directory } : { directoryError }) }
}

const classCourses = z.array(z.string().regex(/^[\w:.-]{1,120}$/)).max(50)
/** The open classes named by the page. Row-level policies, not this list, decide what the instructor can read. */
export const classCoursesFrom = (value: string | null) => {
  const courses = classCourses.safeParse([...new Set((value || '').split(',').map(id => id.trim()).filter(Boolean))])
  if (!courses.success) throw new ApiError(400, 'INVALID_INPUT', 'Open a class from your current teaching load.')
  return courses.data
}
type ActivityRow = Record<string, unknown> & { publication_id: string }
/**
 * Instructor pages: classes, delivery and responses that wait for marking, plus student activity for the open
 * classes only. `classActivity` names those classes, so a page never shows unread activity as zero.
 */
export async function readInstructorRecords(identity: Identity, courses: string[], onlyClasses: boolean, signal?: AbortSignal) {
  signal?.throwIfAborted()
  if (identity.role !== 'instructor') throw new ApiError(403, 'FORBIDDEN', 'Use the assigned instructor account for these class records.')
  if (identity.local) return { mode: 'local', courses: [], enrollments: [], publications: [], attempts: [], accesses: [] }
  const read = async (operation: string, action: string, input: object, parameters?: Record<string, unknown>) => {
    if (identity.supportActor) return supportAction(identity, operation, input, signal)
    const { data, error } = await userDb(identity, signal).rpc(action, parameters)
    if (error) throw new ApiError(error.code === '42501' ? 403 : 503, 'ACADEMIC_UNAVAILABLE', 'Your class records could not be loaded completely. Retry when connected.')
    return data
  }
  const [records, activity] = await Promise.all([
    onlyClasses ? null : read('academic.instructor.records', 'edupulse_instructor_records', {}),
    courses.length ? read('academic.instructor.class', 'edupulse_instructor_class', { courses }, { selected_courses: courses }) : null,
  ])
  signal?.throwIfAborted()
  const incomplete = !onlyClasses && !['courses', 'enrollments', 'publications', 'deliverySchedules', 'institutional', 'attempts', 'notices', 'events'].every(key => Array.isArray(records?.[key]))
    || courses.length > 0 && !['attempts', 'accesses', 'reading', 'sessions'].every(key => Array.isArray(activity?.[key]))
  if (incomplete) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Your class records could not be loaded completely. Retry when connected.')
  if (onlyClasses) return { mode: 'cloud', classActivity: courses, ...activity }
  const open = new Set(records.publications.filter((item: { course_id: string }) => courses.includes(item.course_id)).map((item: { id: string }) => item.id))
  return { ...records, submissionParticipation: Array.isArray(records.submissionParticipation) ? records.submissionParticipation : undefined,
    mode: 'cloud', serverNow: new Date().toISOString(), faculty: [], assignedCourses: [], homeBlock: null, classActivity: courses,
    accesses: activity?.accesses || [], reading: activity?.reading || [], sessions: activity?.sessions || [],
    attempts: [...records.attempts.filter((row: ActivityRow) => !open.has(row.publication_id)), ...(activity?.attempts || [])] }
}

const studentCourseLabels = z.array(z.object({
  id: z.string(), course_code: z.string(), course_title: z.string().nullish(),
  block_section: z.string().nullish(), academic_year: z.string().nullish(), semester: z.string().nullish(),
  suspended: z.boolean().optional(),
})).max(200)

export async function readStudentCourseLabels(identity: Identity, signal?: AbortSignal) {
  if (identity.role !== 'student') throw new ApiError(403, 'FORBIDDEN', 'Select an active student account.')
  signal?.throwIfAborted()
  const result = identity.supportActor
    ? { data: await supportAction(identity, 'academic.student.course-labels', {}, signal), error: null }
    : await userDb(identity, signal).rpc('edupulse_student_course_loads')
  signal?.throwIfAborted()
  const labels = studentCourseLabels.safeParse(result.data)
  if (result.error || !labels.success) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Assigned courses could not be verified.')
  return labels.data
}

type AcademicPart = 'courses' | 'enrollments' | 'publications' | 'attempts' | 'institutional' | 'faculty'
const partTables: Record<string, AcademicPart> = { courses: 'courses', enrollments: 'enrollments', publications: 'publications', attempts: 'attempts', institutional_records: 'institutional' }
/** Without `parts` every collection is read. A caller that names its parts gets only those; the other lists are empty, not zero counts. */
export async function readAcademic(identity: Identity, signal?: AbortSignal, parts?: AcademicPart[]) {
  const wants = (part: AcademicPart) => !parts || parts.includes(part)
  signal?.throwIfAborted()
  if (identity.role === 'guest') throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Sign in to read academic records.')
  if (identity.local) return { mode: 'local', courses: [], enrollments: [], publications: [], attempts: [], accesses: [] }
  const managementSupport = identity.supportActor && ['dean', 'associate_dean'].includes(identity.role)
    ? (resource: string, offset = 0) => supportAction(identity, 'academic.read.page', { role: identity.role, resource, offset }, signal)
    : null
  if (identity.supportActor && !managementSupport) {
    const data=await supportAction(identity, 'academic.read', {}, signal)
    if(['dean','associate_dean','instructor'].includes(identity.role))data.enrollments=await academicStudentYears(userDb(identity, signal),data.enrollments||[])
    if (identity.role === 'instructor') data.submissionParticipation = await supportAction(identity, 'submission_participation', {}, signal).catch(() => undefined)
    if (identity.role === 'student') data.submissionReceipts = await supportAction(identity, 'submission_receipts', {}, signal).catch(() => undefined)
    signal?.throwIfAborted()
    data.serverNow=new Date().toISOString()
    return data
  }
  const client = userDb(identity, signal)
  const readAssigned = async () => {
    if (identity.role !== 'student' || parts) return [null, null] as const
    const [assigned, home] = await Promise.all([client.rpc('edupulse_student_course_loads'), client.rpc('edupulse_student_home_block')])
    if (assigned.error || home.error) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Assigned course loads could not be verified. Retry when connected.')
    return [assigned, home] as const
  }
  const tables = ['courses', 'enrollments', ...(identity.role === 'student' ? [] : ['publications']), 'delivery_schedules', 'notices', 'academic_events', ...(['dean','associate_dean','admin','instructor'].includes(identity.role) ? ['institutional_records'] : []), ...(identity.role === 'associate_dean' ? [] : ['attempts', 'material_access','material_progress','assessment_sessions'])].filter(table => !parts || (partTables[table] && wants(partTables[table])))
  const readTables = () => Promise.all(tables.map(async table => {
    const data = managementSupport
      ? await collectAcademicRows(table === 'publications' ? 100 : 500, async offset => {
        const page = await managementSupport(table, offset)
        if (!Array.isArray(page)) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Academic records could not be loaded completely. Retry when connected.')
        return page
      }, signal)
      : await academicRows(client, table, signal)
    if (['notices','academic_events'].includes(table)) data.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))
    return [table==='delivery_schedules'?'deliverySchedules':table==='material_progress'?'reading':table==='assessment_sessions'?'sessions':table === 'material_access' ? 'accesses' : table === 'academic_events' ? 'events' : table === 'institutional_records' ? 'institutional' : table, data] as const
  }))
  const readStudentPublications = async () => {
    if (identity.role !== 'student' || !wants('publications')) return null
    const { data, error } = await client.rpc('edupulse_student_publications')
    if (error || !Array.isArray(data)) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Your class delivery times could not be verified. Retry when connected.')
    return data
  }
  let deliveryParticipation: unknown[] | undefined
  let faculty: unknown[] = []
  let directory: unknown, directoryError: string | undefined
  const readStaff = async () => {
    if (!wants('faculty') || !['dean', 'associate_dean', 'admin'].includes(identity.role)) return
    const unavailable = 'Instructor and student accounts could not be loaded. Retry when connected.'
    const [deliveryResult, facultyResult, directoryResult] = await Promise.all([
      !parts && (identity.role === 'dean' || identity.role === 'associate_dean')
        ? Promise.resolve(managementSupport ? managementSupport('delivery_participation') : client.rpc('edupulse_delivery_participation').then(result => result.data))
            .then(counts => (Array.isArray(counts) ? counts : undefined))
            .catch(failure => {
              if (failure instanceof ApiError && failure.status === 403) throw failure
              return undefined
            })
        : Promise.resolve(undefined),
      managementSupport
        ? managementSupport('faculty').then(records => {
            if (!Array.isArray(records)) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Faculty records could not be loaded. Retry when connected.')
            return records
          })
        : client.rpc('edupulse_faculty').then(result => {
            if (result.error) throw new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Shared faculty records need the baseline-workflow migration.')
            return result.data || []
          }),
      parts ? Promise.resolve(null) : managementSupport
        ? managementSupport('directory')
            .then(result => ({ directory: result }))
            .catch(failure => {
              if (failure instanceof ApiError && failure.status === 403) throw failure
              return { directoryError: unavailable }
            })
        : client.rpc('edupulse_dean_command', { command: { action: 'directory' } }).then(result =>
            result.error ? { directoryError: unavailable } : { directory: result.data }
          ),
    ])
    deliveryParticipation = deliveryResult
    faculty = (facultyResult as unknown[]) || []
    if (directoryResult && typeof directoryResult === 'object' && 'directory' in (directoryResult as Record<string, unknown>)) directory = (directoryResult as Record<string, unknown>).directory
    if (directoryResult && typeof directoryResult === 'object' && 'directoryError' in (directoryResult as Record<string, unknown>)) directoryError = (directoryResult as Record<string, unknown>).directoryError as string
  }
  // Class codes and announcements are additive: when they cannot be read, the academic records stay readable.
  const readClassroom = async (): Promise<{ classCodes: unknown[]; classJoins: unknown[]; announcements: unknown[]; classroomError?: string }> => {
    const none = { classCodes: [], classJoins: [], announcements: [] }
    if (parts || (identity.role !== 'instructor' && identity.role !== 'student')) return none
    const [codes, posts] = await Promise.all([client.rpc('edupulse_class_codes'), client.rpc('edupulse_class_announcements')])
    if (codes.error || posts.error) return { ...none, classroomError: 'Class codes and announcements could not be loaded. Retry when connected.' }
    return { classCodes: codes.data?.codes || [], classJoins: codes.data?.joins || [], announcements: Array.isArray(posts.data) ? posts.data : [] }
  }
  // A student's class meeting times are additive too: without them the Schedule page says so and the rest stays readable.
  const readMeetings = async (): Promise<{ classSchedule: unknown[]; scheduleError?: string }> => {
    if (parts || identity.role !== 'student') return { classSchedule: [] }
    const meetings = await client.rpc('edupulse_student_class_schedule')
    return meetings.error || !Array.isArray(meetings.data) ? { classSchedule: [], scheduleError: 'Your class schedule could not be loaded. Retry when connected.' } : { classSchedule: meetings.data }
  }
  const submissionAction = parts ? null : identity.role === 'instructor' ? 'edupulse_submission_participation' : identity.role === 'student' ? 'edupulse_submission_receipts' : null
  const readSubmissions = async () => submissionAction ? client.rpc(submissionAction).then(result => Array.isArray(result.data) ? result.data : undefined) : undefined
  // These reads do not depend on each other, so the page waits for the slowest one instead of their sum.
  const [[assigned, home], rows, studentPublications, classroom, meetings, submissions] = await Promise.all([
    readAssigned(), readTables(), readStudentPublications(), readClassroom(), readMeetings(), readSubmissions(),
  ]).catch(failure => { signal?.throwIfAborted(); throw failure })
  // A cancelled staff read stops at its table pages: the account reads start only after they finish.
  await readStaff()
  if (studentPublications) rows.push(['publications', studentPublications])
  const result={ ...(identity.role === 'instructor' ? { submissionParticipation: submissions } : { submissionReceipts: submissions }), mode: 'cloud', serverNow: new Date().toISOString(), attempts: [], accesses: [], enrollments:[] as Record<string,unknown>[], faculty, homeBlock:home?.data||null,assignedCourses:assigned?.data||[], ...meetings, ...Object.fromEntries(rows), ...(deliveryParticipation ? { deliveryParticipation } : {}), ...classroom, ...(directory ? { directory } : {}), ...(directoryError ? { directoryError } : {}) }
  if(wants('enrollments')&&['dean','associate_dean','instructor'].includes(identity.role))result.enrollments=await academicStudentYears(client,result.enrollments as Record<string,unknown>[])
  signal?.throwIfAborted()
  return result
}
type ClassroomInput = Extract<z.infer<typeof academicCommand>, { operation: 'class-code' | 'class-join' | 'announcement' }>
/** Classroom support commands run as the freshly verified selected account. */
async function executeClassroom(identity: Identity, input: ClassroomInput) {
  const joining = input.operation === 'class-join'
  if (identity.supportActor) {
    if (identity.role !== (joining ? 'student' : 'instructor')) throw new ApiError(403, 'FORBIDDEN', joining ? 'Select a student account to join a class.' : 'Select the assigned instructor to manage this class.')
    return supportAction(identity, 'classroom.command', input)
  }
  if (joining ? identity.role !== 'student' : identity.role !== 'instructor') throw new ApiError(403, 'FORBIDDEN', joining ? 'Only a student account joins a class with its code.' : 'Only the assigned instructor manages class codes and announcements.')
  const { operation, ...rest } = input
  const command = input.operation === 'announcement' ? input.command : rest
  const { data, error } = await userDb(identity).rpc(operation === 'class-code' ? 'edupulse_class_code_command' : joining ? 'edupulse_class_join' : 'edupulse_announcement_command', { command })
  if (error) throw new ApiError(error.code === '42501' ? 403 : error.code === '40001' ? 409 : error.code === '22023' ? 400 : 503, 'CLASSROOM_ACTION_FAILED', ['42501', '40001', '22023'].includes(error.code) ? error.message : 'The class action could not be verified. Retry; nothing was changed.')
  return data
}
export async function executeAcademic(identity: Identity, input: z.infer<typeof academicCommand>) {
  if (identity.local || identity.role === 'guest') throw new ApiError(403, 'FORBIDDEN', 'Use an authenticated academic account for shared records.')
  if (input.operation === 'class-code' || input.operation === 'class-join' || input.operation === 'announcement') return executeClassroom(identity, input)
  if(input.operation==='class-list'){
    if(identity.supportActor)return supportAction(identity,'class.register',input)
    if(identity.role!=='instructor')throw new ApiError(403,'FORBIDDEN','Only the assigned instructor confirms a class list.')
    const {data,error}=await userDb(identity).rpc('edupulse_register_class',{command:input})
    if(error)throw new ApiError(error.code==='42501'?403:error.code==='40001'?409:error.code==='22023'?400:503,'CLASS_LIST_FAILED',['42501','40001','22023'].includes(error.code)?error.message:'The class list could not be saved.')
    return data
  }
  if (input.operation === 'dean') {
    if (identity.supportActor) return supportAction(identity, 'dean.command', input.command)
    if (!['dean', 'associate_dean', 'admin'].includes(identity.role)) throw new ApiError(403, 'FORBIDDEN', 'Only the Dean, Program Coordinator or System Admin manages course loads and accounts.')
    const { data, error } = await userDb(identity).rpc('edupulse_dean_command', { command: input.command })
    if (error?.code === '57014' && input.command.action === 'load.import_document') throw new ApiError(504, 'LOAD_CONFIRM_TIMEOUT', 'The database stopped this import before it finished.')
    if (error) throw new ApiError(error.code === '42501' ? 403 : error.code === '40001' ? 409 : error.code === '22023' ? 400 : 503, 'DEAN_ACTION_FAILED', ['22023', '40001'].includes(error.code) ? error.message : 'The course record could not be verified. Refresh and retry.')
    return data
  }
  if (input.operation === 'delivery-schedule' || input.operation === 'read-publication') {
    if (input.operation === 'delivery-schedule' && !['instructor','admin'].includes(identity.role) || input.operation === 'read-publication' && identity.role !== 'student') throw new ApiError(403, 'FORBIDDEN', 'This course action is unavailable for your current role.')
    let result
    if (identity.supportActor) result = await supportAction(identity, 'academic.command', input)
    else {
      const response = input.operation === 'delivery-schedule' ? await userDb(identity).rpc('edupulse_delivery_schedule', { command: input }) : await userDb(identity).rpc('edupulse_student_publications', { publication: input.publication })
      if (response.error) throw new ApiError(response.error.code === '42501' ? 403 : response.error.code === '40001' ? 409 : response.error.code === '22023' ? 400 : 503, 'DELIVERY_FAILED', ['22023','40001'].includes(response.error.code) ? response.error.message : 'This class delivery could not be verified.')
      result = response.data
    }
    if (input.operation === 'read-publication') {
      const publication = Array.isArray(result) ? result[0] : null
      if (!publication) throw new ApiError(403, 'PUBLICATION_UNAVAILABLE', 'This course item is not available in your current enrollment.')
      if (publication.source_version !== input.version) throw new ApiError(409, 'PUBLICATION_CHANGED', 'This course item changed. Reopen its current version.')
      return publication
    }
    return result
  }
  if (input.operation === 'student-records') {
    if (identity.role !== 'dean') throw new ApiError(403, 'FORBIDDEN', 'Student results and reading records are available to the Dean.')
    const unavailable = new ApiError(503, 'ACADEMIC_UNAVAILABLE', 'Student results and reading records could not be loaded. Retry when connected.')
    const records = identity.supportActor
      ? await supportAction(identity, 'academic.management.student-records', { emails: input.emails })
      : await userDb(identity).rpc('edupulse_management_student_records', { selected_emails: input.emails }).then(({ data, error }) => {
        if (error) throw error.code === '42501' ? new ApiError(403, 'FORBIDDEN', 'Student results and reading records are available to the Dean.') : unavailable
        return data
      })
    if (!Array.isArray(records?.attempts) || !Array.isArray(records?.accesses)) throw unavailable
    return { attempts: records.attempts, accesses: records.accesses }
  }
  if (input.operation === 'instructor-assessment-key') {
    if (identity.role !== 'instructor') throw new ApiError(403, 'FORBIDDEN', 'The published key is available to the assigned instructor.')
    const { data, error } = await userDb(identity).rpc('edupulse_instructor_assessment_key', {
      publication: input.publication, version: input.version, subject: identity.supportActor ? identity.id : null,
    })
    if (error) throw new ApiError(error.code === '42501' ? 403 : error.code === '40001' ? 409 : error.code === '22023' ? 404 : 503,
      'ASSESSMENT_KEY_UNAVAILABLE', ['40001', '22023'].includes(error.code) ? error.message : 'The published answer key could not be verified.')
    return data
  }
  if (input.operation === 'feedback') {
    // The answer key is released to the student who submitted the attempt, or to the verified Admin
    // who submitted that same explicitly labelled demonstration. SQL checks both identities and the test flag.
    if (identity.supportActor) {
      if (identity.role !== 'student' || input.adminTest !== true) throw new ApiError(403, 'FORBIDDEN', 'Answer review is available only for the selected student\'s labelled Admin demonstration.')
      return supportAction(identity, 'academic.command', input)
    }
    if (identity.role !== 'student') throw new ApiError(403, 'FORBIDDEN', 'Answer review is available only in the student\'s own account.')
    const { data, error } = await userDb(identity).rpc('edupulse_attempt_feedback', { attempt: input.attempt })
    if (error) throw new ApiError(error.code === '42501' ? 403 : error.code === '22023' ? 409 : 503, 'ANSWER_REVIEW_UNAVAILABLE', error.code === '22023' ? error.message : error.code === '42501' ? 'Only your own submitted attempt can be reviewed.' : 'The answer review could not be loaded. Retry; your recorded score is unchanged.')
    return data
  }
  if (identity.supportActor) return supportAction(identity, 'academic.command', input)
  if(input.operation==='reading-progress'){
    if(identity.role!=='student')throw new ApiError(403,'FORBIDDEN','Only students can save their own reading progress.')
    const {data,error}=await userDb(identity).rpc('edupulse_save_material_scroll',{publication:input.publication,version:input.version,progress:input.percent})
    if(error)throw new ApiError(error.code==='42501'?403:error.code==='22023'?400:503,'READING_PROGRESS_FAILED',error.code==='22023'?error.message:'Reading progress could not be saved.')
    return data
  }
  if(input.operation==='read-section'){
    if(identity.role!=='student')throw new ApiError(403,'FORBIDDEN','Only students can confirm their own reading progress.')
    const {data,error}=await userDb(identity).rpc('edupulse_read_material_section',{publication:input.publication,version:input.version,section:input.section})
    if(error)throw new ApiError(error.code==='42501'?403:error.code==='22023'?400:503,'READING_PROGRESS_FAILED',error.code==='22023'?error.message:'Reading progress could not be verified. Retry explicitly.')
    return data
  }
  const client = userDb(identity)
  if (['import','read','remind','start','respond','grade','appeal','revise'].includes(input.operation)) {
    let result
    if(input.operation==='revise') {
      if(identity.role!=='dean')throw new ApiError(403,'FORBIDDEN','Only the Dean can request syllabus corrections.')
      result=await client.rpc('edupulse_request_revision',{course:input.course,comment:input.comment})
    } else if (input.operation === 'import') {
      if (!['dean','associate_dean','admin'].includes(identity.role)) throw new ApiError(403,'FORBIDDEN','Academic management confirms shared imports.')
      result = await client.rpc('edupulse_import_records',{kind:input.kind,rows:input.rows,filename:input.filename})
    } else if (input.operation === 'read' || input.operation === 'remind') {
      result = await client.rpc('edupulse_notice_action',input)
    } else {
      if ((['start','respond','appeal'].includes(input.operation) && identity.role !== 'student') || (input.operation === 'grade' && !['instructor','admin'].includes(identity.role))) throw new ApiError(403,'FORBIDDEN','This academic action is unavailable for your role.')
      result = await client.rpc('edupulse_assessment_command',{command:{...input,operation:input.operation === 'respond' ? 'submit' : input.operation}})
    }
    if (result.error) throw new ApiError(result.error.code==='42501'?403:result.error.code==='22023'?400:503,'ACADEMIC_ACTION_FAILED',result.error.code==='22023' ? result.error.message : 'The academic action could not be verified. Refresh and retry; no completion is claimed.')
    return result.data
  }
  if (input.operation === 'sync') {
    if (!['instructor', 'admin'].includes(identity.role)) throw new ApiError(403, 'FORBIDDEN', 'Only an instructor can sync their own academic workspace.')
    const { error } = await client.rpc('edupulse_sync_academic_workspace')
    if (error) throw new ApiError(503, 'ACADEMIC_SYNC_FAILED', 'Your workspace could not be synchronized. Review its publication states and retry.')
    return { synced: true }
  }
  if (identity.role !== 'student') throw new ApiError(403, 'FORBIDDEN', 'Only enrolled students can open materials or submit assessment responses.')
  const { data, error } = await client.rpc('edupulse_academic_action', { ...input, responses: input.operation === 'submit' ? input.responses : [] })
  if (error) throw new ApiError(error.code === '42501' ? 403 : error.code === '22023' ? 400 : 503, 'ACADEMIC_ACTION_FAILED', 'The published material, enrollment or responses could not be verified. Refresh and try again.')
  return data
}
