import test from 'node:test'
import assert from 'node:assert/strict'
import { chatInput, type Identity } from '../server/contracts'
import { authorizedAccountContext } from '../server/domains/accountContext'
import { systemLookup } from '../server/systemLookup'

test('Pulse uses only the enrolled-course read for ordinary and delegated student questions', async t => {
  const endpoint = 'https://student-course-labels.example.invalid'
  const original = [process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY]
  process.env.SUPABASE_URL = endpoint
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_synthetic_student_courses'
  t.after(() => {
    for (const [index, key] of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'].entries()) {
      if (original[index] === undefined) delete process.env[key]
      else process.env[key] = original[index]
    }
  })
  const student: Identity = { id: 'synthetic-student', role: 'student', token: 'synthetic-student-token', local: false }
  const admin: Identity = { id: 'synthetic-admin', role: 'admin', token: 'synthetic-admin-token', local: false }
  const target = { ...student, token: admin.token, supportActor: admin.id }
  const labels = [
    { id: 'course-a', course_code: 'SYN 1', course_title: 'Synthetic Programming', block_section: 'A', academic_year: '2026-2027', semester: '1st Semester' },
    { id: 'course-b', course_code: 'SYN 2', course_title: 'Suspended lesson', block_section: 'B', suspended: true },
  ]
  const calls: string[] = []
  let fail = false
  t.mock.method(globalThis, 'fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    assert.equal(url.origin, endpoint)
    calls.push(url.pathname)
    const token = new Headers(init?.headers).get('authorization')
    if (url.pathname.endsWith('edupulse_support_action')) {
      assert.equal(token, 'Bearer synthetic-admin-token')
      assert.deepEqual(JSON.parse(String(init?.body)), { subject: student.id, operation: 'academic.student.course-labels', input: {} })
    } else {
      assert.equal(url.pathname, '/rest/v1/rpc/edupulse_student_course_loads')
      assert.equal(token, 'Bearer synthetic-student-token')
    }
    return fail ? Response.json({ code: '42501' }, { status: 403 }) : Response.json(labels)
  })

  const phrase = 'What courses am I enrolled in?'
  const owned = await authorizedAccountContext(student, phrase)
  const selected = await authorizedAccountContext(target, 'Show me my courses')
  assert.deepEqual(owned, selected)
  assert.match(owned.evidence[0].text, /1 assigned course/)
  assert.match(owned.evidence[0].text, /SYN 1.*Synthetic Programming.*A.*1st Semester 2026-2027/)
  assert.doesNotMatch(owned.evidence[0].text, /Suspended lesson|scores|assessment attempts/)
  assert.deepEqual(owned.evidence[0].destination, { path: '/dashboard', label: 'Open my classes' })
  const answer = await systemLookup(chatInput.parse({ message: phrase }), student, student, AbortSignal.timeout(5000))
  assert.match(answer?.answer || '', /Synthetic Programming/)
  assert.deepEqual(calls, ['/rest/v1/rpc/edupulse_student_course_loads', '/rest/v1/rpc/edupulse_support_action', '/rest/v1/rpc/edupulse_student_course_loads'])

  fail = true
  const unavailable = await authorizedAccountContext(target, 'Show my classes')
  assert.deepEqual(unavailable.evidence, [])
  assert.match(unavailable.warning || '', /could not be loaded/)
})
