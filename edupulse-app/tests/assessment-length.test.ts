import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { ASSESSMENT_QUESTIONS } from '../server/contracts'
import { academicCommand, academicRequestLimit } from '../server/domains/academic'
import { handleRequest } from '../server/http'

// The browser's sign-in client reads build settings that do not exist here; no test below signs in.
const browserOnly = registerHooks({ load: (url, context, next) => /\/supabaseClient\.js(?:\?|$)/.test(url) ? { format: 'module', source: 'export const supabase = null', shortCircuit: true } : next(url, context) })
const { MAX_QUESTIONS, MIN_QUESTIONS } = await import(new URL('../src/utils/topicGeneration.js', import.meta.url).href)
browserOnly.deregister()

const publication = 'c'.repeat(32), version = 'd'.repeat(32), id = '11111111-1111-4111-8111-111111111111'
const commands = {
  submit: (count: number) => ({ operation: 'submit', publication, version, responses: Array(count).fill(0) }),
  respond: (count: number) => ({ operation: 'respond', publication, version, session: id, responses: Array.from({ length: count }, (_, index) => index % 2 ? 'A written answer' : 1) }),
  grade: (count: number) => ({ operation: 'grade', attempt: id, points: Array(count).fill(1), reason: 'Checked against the marking guide.' }),
}

test('every assessment that can be written and delivered can also be submitted and marked', () => {
  assert.deepEqual([MIN_QUESTIONS, MAX_QUESTIONS], [ASSESSMENT_QUESTIONS.min, ASSESSMENT_QUESTIONS.max], 'the generator and the server share one limit')
  for (const [operation, command] of Object.entries(commands)) {
    for (const count of [3, 5, 6, 50, 200]) assert.equal(academicCommand.safeParse(command(count)).success, true, `${operation} accepts ${count}`)
    for (const count of [2, 201]) assert.equal(academicCommand.safeParse(command(count)).success, false, `${operation} refuses ${count}`)
  }
})

test('long written answers fit in one submission, and other commands keep their small limit', async () => {
  const send = async (body: object) => {
    const response = await handleRequest(new Request('https://edupulse.test/api/ai?action=academic', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://edupulse.test' }, body: JSON.stringify(body) }))
    return { status: response.status, code: (await response.json()).error?.code }
  }
  const written = { ...commands.respond(10), responses: Array(10).fill('a'.repeat(3000)) }
  assert.equal(academicCommand.safeParse(written).success, true)
  assert.notEqual((await send(written)).status, 413)
  assert.notEqual((await send({ ...commands.grade(200), reason: 'é'.repeat(2000) })).status, 413)
  assert.deepEqual(await send({ operation: 'appeal', attempt: id, reason: 'a'.repeat(6000) }), { status: 413, code: 'BODY_TOO_LARGE' })
  assert.deepEqual([academicRequestLimit('respond'), academicRequestLimit('grade'), academicRequestLimit('announcement'), academicRequestLimit('appeal')], [600_000, 32_000, 32_000, 5000])
})
