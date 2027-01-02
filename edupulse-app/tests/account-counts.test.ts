import test from 'node:test'
import assert from 'node:assert/strict'
import { chatInput, type Identity } from '../server/contracts.js'
import { authorizedAccountContext } from '../server/domains/accountContext.js'
import { systemLookup } from '../server/systemLookup.js'

const QUESTION = 'can you provide me statistics of how many are the students and instructors?'
const person = (role: Identity['role'], more: object = {}) => ({ id: 'sample', role, local: false, token: 'synthetic-token', name: 'Sample Account', ...more }) as Identity

function records(t: { after: (run: () => void) => void; mock: { method: (...args: any[]) => unknown } }, courses = [
  { course_code: 'GE ELEC-IT', course_title: 'Living in the IT Era', active: true, instructor_name: 'Sample Account', students: 132, items: 17 },
  { course_code: 'IT 103', course_title: 'Quantitative Methods', active: true, instructor_name: 'Sample Account', students: 1, items: 2 },
  { course_code: 'IT 999', course_title: 'Empty course', active: true, instructor_name: 'Sample Account', students: 0, items: 0 },
]) {
  const names = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'] as const, previous = names.map(name => process.env[name])
  t.after(() => names.forEach((name, index) => { if (previous[index] === undefined) delete process.env[name]; else process.env[name] = previous[index] }))
  process.env.SUPABASE_URL = 'https://counts.example.invalid'; process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_synthetic'
  const calls: string[] = [], student = { student_number: 'SYN-001', full_name: 'PRIVATE STUDENT NAME', year_level: 1, department: 'CIT', program: 'BSIT' }
  const summary = { totals: { courses: courses.length, publications: 19, attempts: 40, accesses: 30 }, courses, roster: [], results: null }
  t.mock.method(globalThis, 'fetch', async (value: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(value)).pathname, body = init?.body ? JSON.parse(String(init.body)) : {}
    calls.push(body.operation || path.split('/').at(-1)!)
    if (body.operation === 'account.summary' || path.endsWith('edupulse_account_summary')) return Response.json(summary)
    if (body.operation === 'students.read') return Response.json({ students: [student], total: 1204, offset: 0, pageSize: 50 })
    if (path.endsWith('edupulse_students')) return Response.json([student], { headers: { 'content-range': '0-0/1204' } })
    if (path.endsWith('edupulse_faculty')) return Response.json(Array.from({ length: 32 }, (_, index) => ({ id: `i${index}`, name: 'PRIVATE INSTRUCTOR NAME', email: 'private@example.invalid' })))
    return Response.json([])
  })
  return calls
}
const answer = async (identity: Identity, message = QUESTION) => (await systemLookup(chatInput.parse({ message }), identity, identity, AbortSignal.timeout(5000)))!.answer

test('the Dean and the Program Coordinator get the numbers of students, instructors and courses', async t => {
  records(t)
  for (const role of ['dean', 'associate_dean', 'admin'] as const) {
    const text = await answer(person(role))
    assert.match(text, /Registered students: 1,204\./, role)
    assert.match(text, /Instructors with an account: 32\./, role)
    assert.match(text, /Courses on record: 3\./, role)
    assert.doesNotMatch(text, /PRIVATE|Did you mean/, 'numbers only, and the plural is not a spelling mistake')
  }
})

test('an instructor gets the numbers of the own courses and learns who sees the rest', async t => {
  const calls = records(t)
  const text = await answer(person('instructor'))
  assert.match(text, /Registered students: 1,204\./)
  assert.match(text, /Courses in this account: 3\./)
  assert.match(text, /GE ELEC-IT, Living in the IT Era: 132 enrolled students\./)
  assert.match(text, /IT 103, Quantitative Methods: 1 enrolled student\./)
  assert.match(text, /A student who takes two of these courses is counted in both\./)
  assert.match(text, /The number of instructors is shown to the Dean, the Program Coordinator and the System Admin\./)
  assert.doesNotMatch(text, /IT 999|PRIVATE|Did you mean|attempts/)
  assert.ok(!calls.includes('edupulse_faculty'), 'an instructor does not read the faculty list')
  // The verified Admin in this instructor's view reads through the support functions.
  calls.length = 0
  assert.equal(await answer(person('instructor', { supportActor: 'admin-1' })), text)
  assert.deepEqual([...calls].sort(), ['account.summary', 'students.read'])
})

test('a question about results, a rule or one person is not answered with these numbers', async t => {
  records(t)
  for (const question of ['How many students passed the quiz?', 'How many students submitted?', 'Show me the statistics of my students', 'How many students opened the lesson?'])
    assert.doesNotMatch((await authorizedAccountContext(person('instructor'), question)).evidence[0]?.text || '', /Registered students:/, question)
  // A student account reads only its own record, so a total would be wrong.
  assert.doesNotMatch((await authorizedAccountContext(person('student'), 'How many students are there?')).evidence[0]?.text || '', /Registered students:/)
})

test('a plural is not called a spelling mistake, and a real one still is', async t => {
  records(t)
  assert.equal((await authorizedAccountContext(person('instructor'), 'How many students are there?')).correction, undefined)
  const typo = await answer(person('instructor'), 'How many stduents are there?')
  assert.match(typo, /^Did you mean How many students are there\?\n/, 'one question mark')
})
