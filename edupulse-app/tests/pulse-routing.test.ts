import test from 'node:test'
import assert from 'node:assert/strict'
import { explicitWebRequest, webTopic } from '../src/lib/systemChatPolicy.js'
import { requestGoal } from '../src/agents/requestGoal.js'
import { courseCatalog, findCourseMentions, pagesForTopic, planOperator } from '../src/agents/operator.js'
import { loadedCourses, openCourse } from '../src/agents/loadedCourses.js'
import { CURRICULUM_COURSES } from '../src/data/curriculum.js'
import { sessionAge } from '../src/components/pulse/sessionAge.js'
import { conversationCommand } from '../server/domains/conversations.js'
import { chatInput } from '../server/contracts.js'
import { systemLookup } from '../server/systemLookup.js'
import { coursewareReviewPath, resolveInstructorCoursewarePath } from '../src/components/pulse/coursewareNavigation.js'

const EMPTY = { courses: [], publications: [], enrollments: [], attempts: [], accesses: [], institutional: [] }

test('courseware generation and legacy Pulse links return authenticated instructors to Drafting', () => {
  const instructor = { role: 'instructor', authenticated: true }
  assert.equal(coursewareReviewPath(instructor, 'course-1', 4), '/dashboard?course=course-1&week=4&tab=drafting')
  assert.equal(resolveInstructorCoursewarePath('/courseware?tab=builder&course=course-1&week=4', instructor), '/dashboard?tab=drafting&course=course-1&week=4')
  assert.equal(coursewareReviewPath({ role: 'instructor', authenticated: false }, 'course-1', 4), '/courseware?course=course-1&week=4')
  assert.equal(resolveInstructorCoursewarePath('/courseware?course=course-1', { role: 'student', authenticated: true }), '/courseware?course=course-1')
})

test('an explicit Internet search is recognized, and its topic is the subject without the request words', () => {
  for (const text of ['search for donald trump on the internet', 'Can you search the internet for Donald Trump?', 'google donald trump', 'look up the Philippine Constitution online', 'hanapin sa internet si Jose Rizal', 'Search online for photosynthesis', 'research on the web: latest AI news', 'find Donald Trump on google', 'can you research about albert einstein', 'no not in edupulse, in the internet'])
    assert.equal(explicitWebRequest(text), true, text)
  for (const text of ['find the online quiz for week 3', 'look at the internet connection settings', 'search for Ana Ramos', 'what is photosynthesis?', 'research my syllabus', 'research the student named Ana Ramos', 'is Ana Ramos on the internet?', 'no, do not search the internet', 'no internet sources for this lesson'])
    assert.equal(explicitWebRequest(text), false, text)
  assert.equal(webTopic('search for donald trump on the internet'), 'donald trump')
  assert.equal(webTopic('Can you search the internet for Donald Trump?'), 'Donald Trump')
  assert.equal(webTopic('google donald trump'), 'donald trump')
  assert.equal(webTopic('look up the Philippine Constitution online'), 'the Philippine Constitution')
  assert.equal(webTopic('hanapin sa internet si Jose Rizal'), 'Jose Rizal')
  assert.equal(webTopic('Search online for photosynthesis'), 'photosynthesis')
  assert.equal(webTopic('search the web about binary search trees'), 'binary search trees', 'only the leading request verb is removed')
  assert.equal(webTopic('research on the web: latest AI news'), 'latest AI news')
  assert.equal(webTopic('can you research about albert einstein'), 'albert einstein')
  assert.equal(webTopic('Please search the internet'), '')
})

test('the goal is set before routing: memory, web, account, page, draft or System Search', () => {
  assert.equal(requestGoal('search for donald trump on the internet').kind, 'web-search')
  assert.equal(requestGoal('search for donald trump on the internet').label, 'Searching the Internet for “donald trump”')
  assert.equal(requestGoal('remember that I prefer short answers').kind, 'remember')
  assert.equal(requestGoal('what did we discuss last time?').route, 'memory')
  assert.equal(requestGoal('open the account of Juan Dela Cruz', { role: 'admin', canSwitchRoles: true }).kind, 'open-account')
  assert.deepEqual(requestGoal('open the syllabus builder', { role: 'instructor' }), { kind: 'navigate', route: 'app', label: 'Opening Syllabus > Syllabus Builder' })
  assert.equal(requestGoal('generate a quiz about loops', { role: 'instructor' }).route, 'model')
  assert.equal(requestGoal('who teaches IT 102?').route, 'system-search')
  assert.equal(requestGoal('summarize this', { attachments: 2 }).label, 'Working with your attached files')
})

test('a reply with no matching record offers the pages this role can open', () => {
  assert.deepEqual(pagesForTopic('find the student named Zed in my class lists', 'instructor'), [{ path: '/student-monitoring?tab=students', label: 'Student Monitoring → Students' }])
  assert.deepEqual(pagesForTopic('find the student named Zed', 'dean').map(page => page.path), ['/students'])
  assert.deepEqual(pagesForTopic('what is photosynthesis?', 'instructor'), [])
  assert.ok(pagesForTopic('show my assessments', 'student').every(page => page.path !== '/students'), 'other roles’ pages are never offered')
})

test('session ages are short, and a conversation can be renamed but not to an empty name', () => {
  const now = Date.parse('2026-11-17T12:00:00Z')
  assert.equal(sessionAge('2026-11-17T10:00:00Z', now), '2h'); assert.equal(sessionAge('2026-11-14T12:00:00Z', now), '3d'); assert.equal(sessionAge('2026-11-03T12:00:00Z', now), '2w'); assert.equal(sessionAge('2026-11-17T11:59:40Z', now), 'now')
  const id = '0f4c1e8a-5b8b-4c38-9c3e-2a0d8c4f9b11'
  assert.deepEqual(conversationCommand.parse({ operation: 'rename', id, title: '  Week 3 quiz plan ' }), { operation: 'rename', id, title: 'Week 3 quiz plan' })
  assert.throws(() => conversationCommand.parse({ operation: 'rename', id, title: '   ' }))
})

test('an Internet search the person asked for goes straight to the web, with no "not found in the system" preamble', async t => {
  const oldFetch = globalThis.fetch, queries: string[] = []
  t.after(() => { globalThis.fetch = oldFetch })
  globalThis.fetch = async value => {
    const url = new URL(String(value))
    if (url.hostname !== 'api.openalex.org') throw new Error(`Only scholarly public search may run: ${url.href}`)
    queries.push(url.searchParams.get('search') || '')
    const text='Donald John Trump is an American politician and businessman. He served as the 45th president of the United States.'
    return Response.json({ results: [{ id: 'https://openalex.org/W123', doi: null, display_name: 'Donald Trump in political research', abstract_inverted_index: Object.fromEntries(text.split(/\s+/).map((word,index)=>[word,[index]])) }] })
  }
  const guest = { id: 'guest', role: 'guest' as const, local: true }
  const found = await systemLookup(chatInput.parse({ message: 'search for donald trump on the internet' }), guest, guest, AbortSignal.timeout(5000), { force: true, allowWeb: true })
  assert.deepEqual(queries, ['donald trump'])
  assert.equal(found?.lookup?.scope, 'web'); assert.equal(found?.lookup?.requested, true)
  assert.match(found?.answer || '', /Donald John Trump is an American politician/)
  assert.doesNotMatch(found?.answer || '', /did not find|Internet suggestions|No matching accessible system content/)
  assert.equal(found?.trace.at(-1)?.action, 'search the public web')
  const blank = await systemLookup(chatInput.parse({ message: 'please search the internet' }), guest, guest, AbortSignal.timeout(5000), { force: true, allowWeb: true })
  assert.match(blank?.answer || '', /What should I search the Internet for/); assert.equal(queries.length, 1)
  globalThis.fetch = async () => Response.json({ results: [] })
  const empty = await systemLookup(chatInput.parse({ message: 'search the web for zxqv plorb' }), guest, guest, AbortSignal.timeout(5000), { force: true, allowWeb: true })
  assert.match(empty?.answer || '', /No Internet results were found for “zxqv plorb”/); assert.equal(empty?.warning, null, 'the reason is said once, not repeated as a warning')
})

const TEACHER = 'teacher-1'
const loadRow = (code: string, title: string, semester: string) => ({ kind: 'loads', record_key: `${code}|${semester}`, data: { LoadType: 'course', InstructorID: TEACHER, CourseCode: code, CourseTitle: title, Semester: semester, AcademicYear: '2026-2027' } })
const classSyllabus = (id: string, courseCode: string, periodOffered: string, status = 'active') => ({ id, courseCode, courseTitle: id, status, sample: false, approvedFile: { approvalAttested: true }, courseInfo: { academicYear: '2026-2027', periodOffered }, courseOutline: [{ week: 2, contents: ['Topic'] }] })

test('the chat knows the courses of the load, also outside the curriculum, and the term decides between two loads of one code', () => {
  const syllabi = [classSyllabus('elective', 'GE ELEC-IT', '2nd Semester'), classSyllabus('first', 'IT 204', '1st Semester'), classSyllabus('second', 'IT 204', '2nd Semester')]
  const data = { ...EMPTY, institutional: [loadRow('GE ELEC-IT', 'Living in the IT Era', '2nd Semester'), loadRow('IT 204', 'Quantitative Methods', '1st Semester'), loadRow('IT 204', 'Quantitative Methods', '2nd Semester')] } as never
  const catalogOf = (term: string) => courseCatalog({ curriculum: CURRICULUM_COURSES, syllabi: syllabi as never, role: 'instructor', userId: TEACHER, loaded: loadedCourses(data, TEACHER, term, syllabi) as never })
  const second = catalogOf('2026-2027|2nd Semester'), found = (text: string, catalog = second) => findCourseMentions(text, catalog).map(course => [course.code, course.syllabus?.id, course.yours])
  assert.deepEqual(found('Generate week 2 for GE ELEC-IT'), [['GE ELEC-IT', 'elective', true]])
  assert.deepEqual(found('make a quiz for Living in the IT Era'), [['GE ELEC-IT', 'elective', true]])
  assert.deepEqual([found('IT 204'), found('IT 204', catalogOf('2026-2027|1st Semester'))], [[['IT 204', 'second', true]], [['IT 204', 'first', true]]])
  assert.deepEqual(planOperator({ message: 'Generate week 2 for GE ELEC-IT', role: 'instructor', catalog: second }).proposals, [{ type: 'generate-week', courseCode: 'GE ELEC-IT', week: 2, request: 'Generate week 2 for GE ELEC-IT' }])
  // A loaded course takes the place of the curriculum's entry; the rest of the curriculum stays.
  assert.equal(second.filter(course => course.code === 'IT 204').length, 1)
  assert.equal(second.length, CURRICULUM_COURSES.length + 1)
  // Before the records arrive the curriculum is used, and a syllabus of the other term is never offered for a loaded class.
  assert.deepEqual(loadedCourses(EMPTY as never, TEACHER, '2026-2027|2nd Semester', syllabi), [])
  assert.equal(loadedCourses(data, TEACHER, '2026-2027|2nd Semester', [syllabi[1]!])[1]!.syllabus, null)
})

test('the class in the address is found by its own id, its short id and its syllabus', () => {
  const syllabi = [classSyllabus('second', 'IT 204', '2nd Semester')], courses = loadedCourses({ ...EMPTY, institutional: [loadRow('IT 204', 'Quantitative Methods', '2nd Semester')] } as never, TEACHER, '2026-2027|2nd Semester', syllabi)
  for (const id of ['IT%20204~2026-2027~2nd%20Semester', 'second']) assert.equal(openCourse(courses, id)?.code, 'IT 204', id)
  for (const id of ['IT%20205~2026-2027~2nd%20Semester', '%', '', null]) assert.equal(openCourse(courses, id), null, String(id))
})
