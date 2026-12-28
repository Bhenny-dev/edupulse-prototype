import test from 'node:test'
import assert from 'node:assert/strict'
import { modelResponseError, openRouterPaymentError } from '../server/providers.js'
import { isFreeOpenRouterModel } from '../server/connections.js'
import { searchWeb } from '../server/external/web.js'
import { handleRequest } from '../server/http.js'
import { connectionCookie, readConnection, type Connection } from '../server/connections.js'

const declined = (metadata?: Record<string, string>) => new Response(JSON.stringify({ error: { code: 402, message: 'Insufficient credits', ...(metadata ? { metadata } : {}) } }), { status: 402 })

test('a free OpenRouter model is recognized by its :free id or the free router', () => {
  for (const model of ['google/gemma-4-31b-it:free', 'openrouter/free']) assert.equal(isFreeOpenRouterModel(model), true, model)
  for (const model of ['google/gemma-4-31b-it', 'openai/gpt-4o', '']) assert.equal(isFreeOpenRouterModel(model), false, model)
})

test('an OpenRouter 402 says which limit refused it instead of asking a free model for credits', async () => {
  const key = await modelResponseError(declined({ limit_source: 'openrouter_key_limit' }), 'google/gemma-4-31b-it:free', 'openrouter')
  assert.equal(key.code, 'PROVIDER_KEY_LIMIT')
  assert.match(key.message, /credit limit set on it/)
  const balance = await modelResponseError(declined({ limit_source: 'openrouter_credits' }), 'google/gemma-4-31b-it:free', 'openrouter')
  assert.equal(balance.code, 'PROVIDER_CREDITS')
  assert.match(balance.message, /Free models need no credits/)
  assert.match(balance.message, /below zero/)
  const settling = await modelResponseError(declined({ limit_source: 'openrouter_in_flight_budget' }), 'google/gemma-4-31b-it:free', 'openrouter')
  assert.equal(settling.status, 429)
  assert.match((await modelResponseError(declined(), 'google/gemma-4-31b-it:free', 'openrouter')).message, /balance is below zero or this key’s credit limit is used up/, 'a 402 without its source names both account causes')
  assert.match(openRouterPaymentError('', 'openai/gpt-4o').message, /paid OpenRouter model/)
  assert.match(openRouterPaymentError('openrouter_credits', 'anthropic/claude-sonnet-4.5').message, /paid OpenRouter model/)
  assert.match((await modelResponseError(declined(), 'some-model', 'groq')).message, /needs API credits/, 'other providers keep the general message')
})

test('a free OpenRouter connection never uses the paid web search tool; the keyless search answers', async () => {
  const called: string[] = []
  const filters: string[] = []
  const transport = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input)
    const parsed=new URL(url);called.push(parsed.hostname);if(parsed.hostname==='api.openalex.org')filters.push(parsed.searchParams.get('filter')||'')
    const text='Photosynthesis converts light energy into chemical energy in plants.'
    return Response.json({ results: [{ id: 'https://openalex.org/W123', doi: null, display_name: 'Photosynthesis', abstract_inverted_index: Object.fromEntries(text.split(/\s+/).map((word,index)=>[word,[index]])) }] })
  }) as typeof fetch
  const free = { provider: 'openrouter', model: 'google/gemma-4-31b-it:free', apiKey: 'sk-or-test', owner: 'u', expires: Date.now() + 60000, id: 'c' } as const
  const result = await searchWeb('photosynthesis', AbortSignal.timeout(5000), free as never, transport)
  assert.deepEqual(called, ['api.openalex.org'])
  assert.deepEqual(filters,['type:article,is_paratext:false'])
  assert.equal(result.evidence.length, 1)
  assert.match(result.evidence[0]!.url || '', /^https:\/\/openalex\.org\//)
  assert.doesNotMatch(result.warning || '', /Provider web search was unavailable/, 'no paid search was attempted and failed')
})

test('paid web research starts the scholarly index while the provider search is still in flight', async () => {
  const started: string[] = []
  let releaseProvider!: () => void
  let releaseScholarly!: () => void
  const providerGate = new Promise<void>(resolve => { releaseProvider = resolve })
  const scholarlyGate = new Promise<void>(resolve => { releaseScholarly = resolve })
  const text = 'Photosynthesis converts light energy into chemical energy in plants.'
  const url = 'https://openalex.org/W123'
  const transport = (async (input: string | URL | Request) => {
    const target = String(input instanceof Request ? input.url : input)
    started.push(new URL(target).hostname)
    if (target.includes('openrouter.ai/api/v1/models')) return Response.json({ data: [] })
    if (target.includes('openrouter.ai/api/v1/chat/completions')) {
      await providerGate
      return Response.json({ choices: [{ message: { content: text, annotations: [{ type: 'url_citation', url_citation: { url, title: 'Photosynthesis', content: text } }] } }] })
    }
    await scholarlyGate
    return Response.json({ results: [{ id: url, doi: null, display_name: 'Photosynthesis', abstract_inverted_index: Object.fromEntries(text.split(/\s+/).map((word, index) => [word, [index]])) }] })
  }) as typeof fetch
  const paid = { provider: 'openrouter', model: 'concurrent-research-test-model', apiKey: 'sk-or-test', owner: 'u', expires: Date.now() + 60000, id: 'c' } as const
  const pending = searchWeb('photosynthesis', AbortSignal.timeout(5000), paid as never, transport)
  for (let i = 0; i < 10 && !started.some(host => host === 'api.openalex.org'); i++) await new Promise(resolve => setImmediate(resolve))
  assert.ok(started.includes('api.openalex.org'), 'the scholarly index is queried before the provider finishes')
  releaseProvider(); releaseScholarly()
  const result = await pending
  assert.equal(result.evidence.length, 1, 'matching provider and scholarly sources are deduplicated')
  assert.equal(result.warning, undefined)
})

test('a key-wide OpenRouter limit clears the earlier provider verification while retaining the key', async t => {
  const original = globalThis.fetch, oldSecret = process.env.AI_CONNECTION_SECRET
  // Hosted mode refuses to create a device secret, so the fixture supplies a synthetic one.
  process.env.AI_CONNECTION_SECRET = '5a'.repeat(32)
  t.after(() => { globalThis.fetch = original; if (oldSecret === undefined) delete process.env.AI_CONNECTION_SECRET; else process.env.AI_CONNECTION_SECRET = oldSecret })
  globalThis.fetch = async (input: string | URL | Request) => {
    const target = String(input instanceof Request ? input.url : input)
    if (target.includes('openrouter.ai/api/v1/models')) return Response.json({ data: [{ id: 'test-model' }] })
    return declined({ limit_source: 'openrouter_key_limit' })
  }
  const saved: Connection & { testedAt: number } = { provider: 'openrouter', model: 'test-model', owner: 'public-guest', apiKey: 'sk-or-synthetic', id: 'fixture', expires: Date.now() + 60000, testedAt: Date.now() }
  const request = new Request('https://edupulse.test/api/ai?action=provider-test', { method: 'POST', headers: { cookie: connectionCookie(saved), 'Content-Type': 'application/json' }, body: '{}' })
  const response = await handleRequest(request)
  assert.equal(response.status, 402)
  assert.equal((await response.json()).error.code, 'PROVIDER_KEY_LIMIT')
  const retained = readConnection(new Request('https://edupulse.test', { headers: { cookie: response.headers.get('set-cookie')! } }), { id: 'public-guest', role: 'guest', local: false })
  assert.equal(retained?.testedAt, undefined, 'the stale tested badge is cleared')
  assert.equal(retained?.apiKey, saved.apiKey, 'the credential is retained')
})
