import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { connectionCookie, discoverModels, readConnection, type Connection } from '../server/connections.js'
import { handleRequest } from '../server/http.js'
import { invokeModel } from '../server/providers.js'

const connection: Connection = { provider: 'anthropic', model: 'claude-sonnet-5-6', apiKey: 'synthetic-only', owner: 'test', id: 'test', expires: Date.now() + 60_000 }
type Failure = Error & { code?: string; status?: number; retryAfterSeconds?: number }
const answer = (content: object[], stop_reason = 'end_turn') => Response.json({ type: 'message', content, stop_reason })
const text = (value: string) => ({ type: 'text', text: value })
const refused = (status: number, error: object, headers: Record<string, string> = {}) => Response.json({ type: 'error', error: { message: 'PRIVATE ACCOUNT DETAIL', ...error } }, { status, headers })

/** Answers each request with the next reply, and the last reply from then on. */
function claude(t: TestContext, ...replies: (() => Response)[]) {
  const original = globalThis.fetch, sent: Record<string, any>[] = []
  t.after(() => { globalThis.fetch = original })
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.anthropic.com/v1/messages')
    sent.push(JSON.parse(String(init?.body)))
    return replies[Math.min(sent.length, replies.length) - 1]!()
  }
  return sent
}
const ask = (json = false, budget?: number) => invokeModel('System text.', 'Question.', AbortSignal.timeout(5000), json, connection, budget)
const failed = (task: Promise<unknown>) => task.then(() => assert.fail('the request should have failed'), (error: Failure) => error)

test('a Claude request leaves room for thinking, asks for low effort and sends no refused setting', async t => {
  const sent = claude(t, () => answer([text('Hello.')]))
  await ask(); await ask(true); await ask(true, 700)
  assert.deepEqual(sent.map(body => body.max_tokens), [1600 + 4096, 5000 + 4096, 700 + 4096])
  for (const body of sent) {
    assert.deepEqual(body.output_config, { effort: 'low' })
    for (const setting of ['temperature', 'top_p', 'top_k', 'thinking', 'response_format']) assert.equal(setting in body, false, setting)
    assert.equal(body.messages.at(-1).role, 'user', 'Claude refuses an answer that somebody else started')
  }
})

test('a model without the effort setting is asked once more without it', async t => {
  for (const message of ['output_config.effort: Extra inputs are not permitted', 'This model does not support the effort parameter.']) {
    const sent = claude(t, () => refused(400, { type: 'invalid_request_error', message }), () => answer([text('Hello.')]))
    assert.equal(await ask(), 'Hello.')
    assert.equal(sent.length, 2)
    assert.equal('output_config' in sent[1]!, false)
    assert.deepEqual({ ...sent[1], output_config: { effort: 'low' } }, sent[0])
  }
  const other = claude(t, () => refused(400, { type: 'invalid_request_error', message: 'messages: PRIVATE detail' }))
  assert.equal((await failed(ask())).code, 'MODEL_INCOMPATIBLE')
  assert.equal(other.length, 1, 'any other refused request is not sent again')
})

test('only the answer is returned, never the thinking before it', async t => {
  claude(t, () => answer([{ type: 'thinking', thinking: 'HIDDEN', signature: 'x' }, text('{"title":"Loops"'), { type: 'thinking', thinking: 'HIDDEN' }, text('}')]))
  assert.equal(await ask(true), '{"title":"Loops"\n}')
})

const SPEND = 'Your Claude account has reached its spend limit. Saved drafts are kept. Raise the limit in Claude Console, wait until it resets, or use another key.'
const BUSY = (seconds: number) => `Claude temporarily rate-limited this request. Wait at least ${seconds} seconds before retrying. Your saved connection is retained.`
const OVERLOADED = 'Claude is temporarily overloaded. Wait a moment, then try again. Your saved connection is retained.'
const cases: [string, () => Response, { code: string; status: number; message: string | RegExp; retryAfterSeconds?: number }][] = [
  ['an answer cut off at the output limit', () => answer([text('{"title":"Lo')], 'max_tokens'), { code: 'INCOMPLETE_RESPONSE', status: 502, message: /reached its output limit/ }],
  ['an answer cut off at the context limit', () => answer([text('{"title":"Lo')], 'model_context_window_exceeded'), { code: 'INCOMPLETE_RESPONSE', status: 502, message: /reached its output limit/ }],
  ['a declined request, even with some text', () => answer([text('I can start, but')], 'refusal'), { code: 'RESPONSE_BLOCKED', status: 502, message: 'Claude declined this request. Nothing was applied. Reword the topic or instruction, or choose another model.' }],
  ['a declined request without text', () => answer([], 'refusal'), { code: 'RESPONSE_BLOCKED', status: 502, message: /^Claude declined this request\./ }],
  ['no text', () => answer([{ type: 'thinking', thinking: 'HIDDEN' }]), { code: 'EMPTY_RESPONSE', status: 502, message: /returned no text/ }],
  ['the monthly spend limit', () => refused(429, { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } }, { 'retry-after': '3600' }), { code: 'PROVIDER_CREDITS', status: 402, message: SPEND }],
  ['a spend limit set by the owner', () => refused(400, { type: 'invalid_request_error', message: 'You have reached your specified API usage limits. PRIVATE date' }), { code: 'PROVIDER_CREDITS', status: 402, message: SPEND }],
  ['a busy minute with a waiting time', () => refused(429, { type: 'rate_limit_error' }, { 'retry-after': '12' }), { code: 'PROVIDER_QUOTA', status: 429, message: BUSY(12), retryAfterSeconds: 12 }],
  ['a busy minute without a waiting time', () => refused(429, { type: 'rate_limit_error' }), { code: 'PROVIDER_QUOTA', status: 429, message: BUSY(30), retryAfterSeconds: 30 }],
  ['an overloaded service', () => refused(529, { type: 'overloaded_error' }), { code: 'PROVIDER_UNAVAILABLE', status: 503, message: OVERLOADED, retryAfterSeconds: 30 }],
  ['an overloaded service behind status 503', () => refused(503, { type: 'overloaded_error' }, { 'retry-after': '8' }), { code: 'PROVIDER_UNAVAILABLE', status: 503, message: OVERLOADED, retryAfterSeconds: 8 }],
  ['a server error', () => refused(500, { type: 'api_error' }), { code: 'PROVIDER_UNAVAILABLE', status: 502, message: /could not complete the request \(500\)/ }],
  ['no credit', () => refused(400, { type: 'invalid_request_error', message: 'Your credit balance is too low. PRIVATE' }), { code: 'PROVIDER_CREDITS', status: 402, message: /no available credits/ }],
  ['a billing problem', () => refused(402, { type: 'billing_error' }), { code: 'PROVIDER_CREDITS', status: 402, message: /needs API credits/ }],
  ['a wrong key', () => refused(401, { type: 'authentication_error' }), { code: 'PROVIDER_AUTH', status: 400, message: /rejected this key or model permission/ }],
  ['a model the account cannot use', () => refused(404, { type: 'not_found_error' }), { code: 'MODEL_NOT_AVAILABLE', status: 400, message: /Synchronize model list.*Optional generation check/ }],
  ['a missing workspace', () => refused(400, { type: 'invalid_request_error', message: 'This request must include the anthropic-workspace-id header. PRIVATE' }), { code: 'PROVIDER_WORKSPACE_REQUIRED', status: 400, message: /Choose your Claude workspace.*Optional generation check/ }],
]
for (const [name, reply, expected] of cases) test(`Claude failure: ${name}`, async t => {
  const sent = claude(t, reply), error = await failed(ask())
  assert.deepEqual([error.code, error.status, error.retryAfterSeconds], [expected.code, expected.status, expected.retryAfterSeconds])
  if (typeof expected.message === 'string') assert.equal(error.message, expected.message)
  else assert.match(error.message, expected.message)
  assert.doesNotMatch(error.message, /PRIVATE|HIDDEN/)
  assert.equal(sent.length, 1, 'a failed request is never repeated here')
})

test('loading the model list names the same causes', async () => {
  const load = (reply: () => Response) => failed(discoverModels('anthropic', 'synthetic-only', AbortSignal.timeout(5000), (async () => reply()) as typeof fetch))
  const spend = await load(() => refused(429, { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } }))
  assert.deepEqual([spend.code, spend.message], ['PROVIDER_CREDITS', SPEND])
  const busy = await load(() => refused(429, { type: 'rate_limit_error' }, { 'retry-after': '9' }))
  assert.deepEqual([busy.code, busy.retryAfterSeconds], ['PROVIDER_QUOTA', 9])
  assert.equal((await load(() => refused(529, { type: 'overloaded_error' }))).message, OVERLOADED)
  assert.equal((await load(() => new Response('<html>PRIVATE</html>', { status: 401 }))).code, 'PROVIDER_AUTH')
})

test('a rate limit keeps the verified state of the key; a rejected key clears it', async t => {
  const before = { secret: process.env.AI_CONNECTION_SECRET, hosted: process.env.VERCEL }
  process.env.AI_CONNECTION_SECRET = '5c'.repeat(32); process.env.VERCEL = '1'
  t.after(() => { for (const [name, value] of [['AI_CONNECTION_SECRET', before.secret], ['VERCEL', before.hosted]] as const) { if (value === undefined) delete process.env[name]; else process.env[name] = value } })
  const guest = { id: 'public-guest', role: 'guest' as const, local: false }, cookie = connectionCookie({ ...connection, owner: guest.id, testedAt: Date.now() })
  const check = () => handleRequest(new Request('https://edupulse.test/api/ai?action=provider-test', { method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: '{}' }))
  claude(t, () => refused(429, { type: 'rate_limit_error' }, { 'retry-after': '12' }))
  const busy = await check()
  assert.deepEqual([busy.status, busy.headers.get('retry-after'), busy.headers.get('set-cookie')], [429, '12', null])
  claude(t, () => refused(401, { type: 'authentication_error' }))
  const rejected = await check()
  const saved = readConnection(new Request('https://edupulse.test/api/ai', { headers: { cookie: rejected.headers.get('set-cookie')! } }), guest)!
  assert.deepEqual([saved.testedAt, saved.apiKey], [undefined, connection.apiKey])
})
