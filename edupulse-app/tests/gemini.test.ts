import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { dailyReset } from '../server/gemini.js'
import { invokeModel } from '../server/providers.js'
import type { ApiError } from '../server/contracts.js'

const key = { provider: 'gemini', model: 'gemini-3.5-flash-lite', apiKey: 'synthetic-gemini-key', owner: 'test', expires: Date.now() + 60_000, id: 'gemini-test' } as const
const said = (text: string, finishReason = 'STOP') => Response.json({ candidates: [{ finishReason, content: { role: 'model', parts: [{ text }] } }] })
const refused = (status: number, message = 'PRIVATE DETAIL', details: object[] = []) => Response.json({ error: { code: status, message, status: 'PRIVATE', details } }, { status })
/** Answers the requests in order and records what was sent. */
function google(t: TestContext, ...replies: (() => Response)[]) {
  const original = globalThis.fetch, sent: { url: string; headers: Headers; body: any }[] = []
  t.after(() => { globalThis.fetch = original })
  globalThis.fetch = async (url, init) => {
    assert.equal(init?.redirect, 'error', 'the key never follows a redirect')
    sent.push({ url: String(url), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) })
    return (replies.length > 1 ? replies.shift()! : replies[0]!)()
  }
  return sent
}
const ask = (json = true, model: string = key.model) => invokeModel('Write one lesson.', 'Topic: portfolios', AbortSignal.timeout(5000), json, { ...key, model })
const failure = async (t: TestContext, reply: () => Response) => { google(t, reply); return ask().then(() => assert.fail('the request succeeded'), error => error as ApiError) }

test('a drafting request asks Google for JSON and gives the thinking its own room', async t => {
  const sent = google(t, () => said('{"ok":true}'))
  assert.equal(await ask(), '{"ok":true}')
  assert.equal(sent[0]!.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent')
  assert.equal(sent[0]!.headers.get('x-goog-api-key'), key.apiKey)
  assert.deepEqual(sent[0]!.body, {
    systemInstruction: { parts: [{ text: 'Write one lesson.' }] }, contents: [{ role: 'user', parts: [{ text: 'Topic: portfolios' }] }],
    generationConfig: { maxOutputTokens: 5000 + 4096, responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: 'minimal' } },
  })
  await ask(false)
  assert.equal(sent[1]!.body.generationConfig.responseMimeType, undefined, 'a chat answer is plain text')
})

test('each model gets only the settings it accepts', async t => {
  const sent = google(t, () => said('Done.'))
  for (const model of ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-flash-latest', 'gemini-2.5-flash']) await ask(false, model)
  assert.deepEqual(sent.map(({ body }) => [body.generationConfig.thinkingConfig?.thinkingLevel, body.generationConfig.temperature]), [['low', undefined], ['minimal', undefined], [undefined, undefined], [undefined, 0.1]])
})

test('a model that refuses a setting is asked once more without it', async t => {
  const sent = google(t, () => refused(400, 'Thinking level is not supported for this model.'), () => said('{"ok":true}'))
  assert.equal(await ask(), '{"ok":true}')
  assert.deepEqual([sent.length, sent[1]!.body.generationConfig], [2, { maxOutputTokens: 9096, responseMimeType: 'application/json' }])
})

test('hidden thinking is not part of the answer', async t => {
  google(t, () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'PRIVATE THOUGHT', thought: true }, { text: 'First. ' }, { text: 'Second.' }] } }] }))
  assert.equal(await ask(false), 'First. Second.')
})

test('a reply that is cut off, blocked or empty says so and is never used', async t => {
  for (const [reply, code] of [
    [() => said('{"material":', 'MAX_TOKENS'), 'INCOMPLETE_RESPONSE'],
    ...['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'].map(reason => [() => said('PRIVATE PART', reason), 'RESPONSE_BLOCKED'] as const),
    [() => Response.json({ promptFeedback: { blockReason: 'SAFETY' } }), 'RESPONSE_BLOCKED'],
    [() => Response.json({ candidates: [] }), 'EMPTY_RESPONSE'],
    [() => said('  '), 'EMPTY_RESPONSE'],
  ] as const) await t.test(code, async t => {
    const error = await failure(t, reply)
    assert.deepEqual([error.code, error.status, error.message.includes('PRIVATE')], [code, 502, false])
  })
})

const quota = (quotaId: string, retryDelay?: string) => [{ '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaId }] }, ...(retryDelay ? [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay }] : [])]
test('a busy minute can be waited for, a used-up day and a model without allowance cannot', async t => {
  await t.test('minute', async t => {
    const error = await failure(t, () => refused(429, 'PRIVATE', quota('GenerateRequestsPerMinutePerProjectPerModel-FreeTier', '17.4s')))
    assert.deepEqual([error.code, error.status, error.retryAfterSeconds, error.message.includes('PRIVATE')], ['PROVIDER_QUOTA', 429, 18, false])
  })
  await t.test('day', async t => {
    const error = await failure(t, () => refused(429, 'PRIVATE', quota('GenerateRequestsPerDayPerProjectPerModel-FreeTier', '30s')))
    assert.deepEqual([error.code, error.status, error.retryAfterSeconds], ['PROVIDER_DAILY_LIMIT', 429, undefined])
    assert.match(error.message, /^Today’s requests for gemini-3\.5-flash-lite are used up for this Google project\. They return at [34]:00 PM Philippine time\. Saved drafts are kept\./)
  })
  await t.test('none', async t => {
    const error = await failure(t, () => refused(429, 'Quota exceeded for metric: PRIVATE, limit: 0, model: gemini', quota('GenerateRequestsPerDayPerProjectPerModel-FreeTier')))
    assert.deepEqual([error.code, error.status], ['MODEL_NOT_AVAILABLE', 400])
    assert.match(error.message, /no allowance for gemini-3\.5-flash-lite/)
  })
})

test('the daily limit returns at midnight in California, shown as Philippine time', () => {
  assert.equal(dailyReset(new Date('2026-12-30T05:00:00Z')), '4:00 PM')
  assert.equal(dailyReset(new Date('2026-07-01T05:00:00Z')), '3:00 PM')
})

test('a short outage says when to try again, so a long draft waits instead of stopping', async t => {
  for (const [reply, seconds] of [[() => refused(503), 15], [() => refused(503, 'overloaded', [{ retryDelay: '8s' }]), 8], [() => new Response('PRIVATE PAGE', { status: 500 }), 15], [() => { throw new TypeError('fetch failed') }, 15]] as const) await t.test(String(seconds), async t => {
    const error = await failure(t, reply as any)
    assert.deepEqual([error.code, error.status, error.retryAfterSeconds], ['PROVIDER_UNAVAILABLE', 502, seconds])
  })
})

test('other refusals keep their safe reasons', async t => {
  for (const [reply, code] of [
    [() => refused(400, 'API key not valid. PRIVATE'), 'PROVIDER_AUTH'], [() => refused(403), 'PROVIDER_AUTH'], [() => refused(402), 'PROVIDER_CREDITS'], [() => refused(404), 'MODEL_NOT_AVAILABLE'],
    [() => refused(413), 'PROMPT_TOO_LONG'], [() => refused(400), 'MODEL_INCOMPATIBLE'], [() => refused(503), 'PROVIDER_UNAVAILABLE'], [() => new Response('PRIVATE PAGE', { status: 500 }), 'PROVIDER_UNAVAILABLE'],
    [() => { throw new TypeError('fetch failed') }, 'PROVIDER_UNAVAILABLE'],
  ] as const) await t.test(code, async t => {
    const error = await failure(t, reply)
    assert.deepEqual([error.code, error.message.includes('PRIVATE')], [code, false])
  })
})
