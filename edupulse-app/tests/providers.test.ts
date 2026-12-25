import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { geminiResponseError, invokeModel, modelResponseError } from '../server/providers.js'

test('Gemini model access, key, quota, input and service failures use safe actionable categories', () => {
  const cases = [
    [{ status: 404, message: 'PRIVATE PROJECT DETAIL' }, 'MODEL_NOT_AVAILABLE'],
    [{ status: 403, message: 'PRIVATE PROJECT DETAIL' }, 'PROVIDER_AUTH'],
    [{ status: 400, code: 'API_KEY_INVALID', message: 'PRIVATE KEY DETAIL' }, 'PROVIDER_AUTH'],
    [{ status: 402, message: 'PRIVATE BILLING DETAIL' }, 'PROVIDER_CREDITS'],
    [{ status: 429, message: 'PRIVATE QUOTA DETAIL' }, 'PROVIDER_QUOTA'],
    [{ status: 413, message: 'PRIVATE PROMPT DETAIL' }, 'PROMPT_TOO_LONG'],
    [{ status: 400, message: 'PRIVATE MODEL DETAIL' }, 'MODEL_INCOMPATIBLE'],
    [{ status: 503, message: 'PRIVATE SERVER DETAIL' }, 'PROVIDER_UNAVAILABLE'],
  ] as const
  for (const [failure, expected] of cases) {
    const result = geminiResponseError(failure, 'gemini-3.5-flash-lite')
    assert.equal(result?.code, expected)
    assert(!result?.message.includes('PRIVATE'))
  }
  assert.equal(geminiResponseError(new Error('unexpected internal detail'), 'gemini-test'), undefined)
})

test('Cloudflare inference uses the saved account endpoint and distinguishes paid models from the daily allocation limit', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const accountId = '0123456789abcdef0123456789abcdef'
  const cloudflare = { provider: 'cloudflare', model: '@cf/google/gemma-4-26b-a4b-it', apiKey: 'synthetic-cloudflare-token', cloudflareAccountId: accountId, owner: 'test', expires: Date.now() + 60_000, id: 'cloudflare-test' } as const
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`)
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${cloudflare.apiKey}`)
    const body = JSON.parse(String(init?.body))
    assert.equal(body.model, cloudflare.model)
    return Response.json({ choices: [{ message: { content: 'Structured output works.' } }] })
  }
  assert.equal(await invokeModel('Answer briefly.', 'Confirm the connection.', AbortSignal.timeout(5000), false, cloudflare), 'Structured output works.')
  const paid = await modelResponseError(Response.json({ errors: [{ code: 5035, message: 'private plan detail' }] }, { status: 403 }), cloudflare.model, 'cloudflare')
  assert.equal(paid.code, 'PROVIDER_PLAN_REQUIRED')
  assert.match(paid.message, /Workers Paid plan/)
  assert(!paid.message.includes('private plan detail'))
  const limit = await modelResponseError(Response.json({ errors: [{ code: 3036, message: 'private account detail' }] }, { status: 429 }), cloudflare.model, 'cloudflare')
  assert.equal(limit.code, 'PROVIDER_QUOTA')
  assert.match(limit.message, /10,000-neuron daily allocation/)
  assert(!limit.message.includes('private account detail'))
})

test('SambaNova inference uses the OpenAI-compatible SambaCloud endpoint', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  const sambanova = { provider: 'sambanova', model: 'gpt-oss-120b', apiKey: 'synthetic-sambanova-key', owner: 'test', expires: Date.now() + 60_000, id: 'sambanova-test' } as const
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.sambanova.ai/v1/chat/completions')
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${sambanova.apiKey}`)
    assert.equal(JSON.parse(String(init?.body)).model, sambanova.model)
    return Response.json({ choices: [{ message: { content: 'SambaCloud answered.' } }] })
  }
  assert.equal(await invokeModel('Answer briefly.', 'Confirm the connection.', AbortSignal.timeout(5000), false, sambanova), 'SambaCloud answered.')
})

test('Cerebras uses its fixed hosted chat endpoint, bounds completion tokens, and reports exhausted trial credits safely', async t => {
  const original = globalThis.fetch, bodies: Record<string, unknown>[] = []
  t.after(() => { globalThis.fetch = original })
  const cerebras = { provider: 'cerebras', model: 'qwen-3.8-27b', apiKey: 'synthetic-cerebras-key', owner: 'test', expires: Date.now() + 60_000, id: 'cerebras-test' } as const
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.cerebras.ai/v1/chat/completions')
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${cerebras.apiKey}`)
    bodies.push(JSON.parse(String(init?.body)))
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'Cerebras answered.' } }] })
  }
  assert.equal(await invokeModel('Answer briefly.', 'Confirm the connection.', AbortSignal.timeout(5000), false, cerebras), 'Cerebras answered.')
  assert.equal(bodies[0].max_completion_tokens, 2624, 'trial requests reserve a bounded answer plus reasoning allowance')
  assert.equal(bodies[0].max_tokens, undefined)
  globalThis.fetch = async () => Response.json({ error: { code: 'billing_hard_limit_reached', message: 'PRIVATE TRIAL CREDIT DETAIL' } }, { status: 402 })
  await assert.rejects(invokeModel('Test.', 'OK', AbortSignal.timeout(1000), false, cerebras), (error: { code?: string; message?: string }) => error.code === 'PROVIDER_CREDITS' && !error.message?.includes('PRIVATE'))
})

test('Public AI uses its fixed endpoint, required user agent and prompt-based JSON validation request', async t => {
  const original = globalThis.fetch, bodies: Record<string, unknown>[] = []
  t.after(() => { globalThis.fetch = original })
  const publicai = { provider: 'publicai', model: 'swiss-ai/apertus-v1.5-8b', apiKey: 'synthetic-publicai-key', owner: 'test', expires: Date.now() + 60_000, id: 'publicai-test' } as const
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.publicai.co/v1/chat/completions')
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${publicai.apiKey}`)
    assert.equal(new Headers(init?.headers).get('user-agent'), 'EduPulse/1.0')
    const body = JSON.parse(String(init?.body))
    bodies.push(body)
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }] })
  }
  assert.equal(await invokeModel('Return one JSON object.', 'Confirm the connection.', AbortSignal.timeout(5000), true, publicai, 800), '{"ok":true}')
  assert.ok(Number(bodies[0].max_tokens) > 800, 'starter requests keep a bounded answer and reasoning allowance')
  assert.equal(bodies[0].response_format, undefined, 'Public AI documents no response_format field')
  assert.match(String((bodies[0].messages as { role: string; content: string }[])[0]?.content), /valid JSON object only/)
})

test('NVIDIA uses its fixed hosted endpoint, prompt-based JSON and status polling for accepted requests', async t => {
  const original = globalThis.fetch, seen: string[] = [], bodies: Record<string, unknown>[] = []
  t.after(() => { globalThis.fetch = original })
  const nvidia = { provider: 'nvidia', model: 'nvidia/nemotron-3.5-bolt-e4b', apiKey: 'synthetic-nvidia-key', owner: 'test', expires: Date.now() + 60_000, id: 'nvidia-test' } as const
  globalThis.fetch = async (url, init) => {
    seen.push(String(url))
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${nvidia.apiKey}`)
    assert.equal(new Headers(init?.headers).get('accept'), 'application/json')
    if (String(url) === 'https://integrate.api.nvidia.com/v1/chat/completions') {
      bodies.push(JSON.parse(String(init?.body)))
      assert.equal(bodies[0].stream, false)
      return Response.json({ requestId: '00000000-0000-4000-8000-000000000001' }, { status: 202 })
    }
    assert.equal(String(url), 'https://integrate.api.nvidia.com/v1/status/00000000-0000-4000-8000-000000000001')
    assert.equal(init?.method, 'GET')
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }] })
  }
  assert.equal(await invokeModel('Return one JSON object.', 'Confirm the connection.', AbortSignal.timeout(5000), true, nvidia, 800), '{"ok":true}')
  assert.ok(Number(bodies[0].max_tokens) > 800)
  assert.equal(bodies[0].response_format, undefined)
  assert.match(String((bodies[0].messages as { role: string; content: string }[])[0]?.content), /valid JSON object only/)
  assert.deepEqual(seen, ['https://integrate.api.nvidia.com/v1/chat/completions', 'https://integrate.api.nvidia.com/v1/status/00000000-0000-4000-8000-000000000001'])
})

test('Cohere uses its native v2 chat request and reads text blocks without exposing private error details', async t => {
  const original = globalThis.fetch, bodies: Record<string, unknown>[] = []
  t.after(() => { globalThis.fetch = original })
  const cohere = { provider: 'cohere', model: 'command-a-plus-05-2026', apiKey: 'synthetic-cohere-key', owner: 'test', expires: Date.now() + 60_000, id: 'cohere-test' } as const
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.cohere.com/v2/chat')
    assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${cohere.apiKey}`)
    const body = JSON.parse(String(init?.body))
    bodies.push(body)
    return Response.json({ message: { content: [{ type: 'thinking', thinking: 'ignored' }, { type: 'text', text: '{"ok":true}' }] }, finish_reason: 'COMPLETE' })
  }
  assert.equal(await invokeModel('Return one JSON object.', 'Confirm the connection.', AbortSignal.timeout(5000), true, cohere), '{"ok":true}')
  assert.deepEqual(bodies[0].messages, [{ role: 'system', content: 'Return one JSON object.' }, { role: 'user', content: 'Confirm the connection.' }])
  assert.deepEqual(bodies[0].response_format, { type: 'json_object' })
  globalThis.fetch = async () => Response.json({ message: 'private account details' }, { status: 429 })
  await assert.rejects(invokeModel('Test.', 'Test.', AbortSignal.timeout(1000), false, cohere), (error: { code?: string; message?: string }) => error.code === 'PROVIDER_QUOTA' && !error.message?.includes('private account details'))
})

test('Anthropic uses its native Messages format for both conversation and structured planning',async t=>{
 const original=globalThis.fetch,bodies:Record<string,unknown>[]=[]
 t.after(()=>{globalThis.fetch=original})
 globalThis.fetch=async(url,init)=>{
  assert.equal(String(url),'https://api.anthropic.com/v1/messages')
  const body=JSON.parse(String(init?.body));bodies.push(body)
  assert.equal(new Headers(init?.headers).get('anthropic-version'),'2023-06-01')
  return Response.json({content:[{type:'text',text:'{"tool":"chat"}'}],stop_reason:'end_turn'})
 }
 const connection={provider:'anthropic' as const,model:'synthetic-claude-model',apiKey:'synthetic-only',owner:'test',id:'test',expires:Date.now()+1000}
 for(const json of [false,true])await invokeModel('Return JSON.','Synthetic request.',AbortSignal.timeout(1000),json,connection)
 assert.equal(bodies[0].response_format,undefined);assert.equal(bodies[1].response_format,undefined)
})

test('Anthropic HTTP 400 balance, context and token errors are distinguished without exposing private text',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original})
 const connection={provider:'anthropic' as const,model:'synthetic-claude-model',apiKey:'synthetic-only',owner:'test',id:'test',expires:Date.now()+1000}
 for(const [message,code] of [['Your credit balance is too low to access the Anthropic API. PRIVATE ACCOUNT DETAILS','PROVIDER_CREDITS'],['prompt is too long: PRIVATE SOURCE TEXT','PROMPT_TOO_LONG'],['max_tokens: 5000 exceeds maximum allowed. PRIVATE ACCOUNT DETAILS','MODEL_TOKEN_LIMIT']] as const){
  globalThis.fetch=async()=>Response.json({error:{type:'invalid_request_error',message}},{status:400})
  await assert.rejects(invokeModel('Test','OK',AbortSignal.timeout(1000),false,connection),(error:{code?:string;message?:string})=>error.code===code&&!error.message?.includes('PRIVATE'))
 }
})

test('OpenAI routes legacy chat models to Chat Completions and modern models to stateless Responses', async t => {
  const original = globalThis.fetch, bodies: Record<string, unknown>[] = []
  const urls: string[] = []
  globalThis.fetch = async (url, init) => { urls.push(String(url)); bodies.push(JSON.parse(String(init?.body))); return Response.json(String(url).endsWith('/responses') ? { output: [{ type: 'reasoning', summary: [] }, { type: 'message', content: [{ type: 'output_text', text: 'Hello.' }] }] } : { choices: [{ message: { content: 'Hello.' } }] }) }
  t.after(() => { globalThis.fetch = original })
  for (const model of ['gpt-3.5-turbo', 'o3-mini', 'gpt-5-mini']) assert.equal(await invokeModel('Help with the current task.', 'yo', AbortSignal.timeout(1000), model === 'gpt-5-mini', { provider: 'openai', model, apiKey: 'synthetic-only', owner: 'test', id: 'test', expires: Date.now() + 1000 }), 'Hello.')
  assert.deepEqual(urls, ['https://api.openai.com/v1/chat/completions', 'https://api.openai.com/v1/responses', 'https://api.openai.com/v1/responses'])
  assert.equal(bodies[0].max_tokens, 1600)
  assert.equal(bodies[0].max_completion_tokens, undefined)
  assert.equal(bodies[1].max_output_tokens, 2624, 'a 1,600-token answer plus a 1,024-token reasoning allowance')
  assert.equal(bodies[1].max_tokens, undefined)
  assert.equal(bodies[1].store, false)
  assert.deepEqual(bodies[2].text, { format: { type: 'json_object' } })
})

test('model access, compatibility and API credit errors are actionable without exposing provider bodies', async t => {
  const original = globalThis.fetch
  t.after(() => { globalThis.fetch = original })
  for (const [status, providerCode, expected] of [[404, 'model_not_found', 'MODEL_NOT_AVAILABLE'], [400, 'unsupported_parameter', 'MODEL_INCOMPATIBLE'], [429, 'insufficient_quota', 'PROVIDER_CREDITS'], [401, 'invalid_api_key', 'PROVIDER_AUTH']] as const) {
    globalThis.fetch = async () => Response.json({ error: { code: providerCode, message: 'PRIVATE KEY AND ACCOUNT DETAILS' } }, { status })
    await assert.rejects(invokeModel('Test', 'OK', AbortSignal.timeout(1000), false, { provider: 'openai', model: 'gpt-test', apiKey: 'synthetic-only', owner: 'test', id: 'test', expires: Date.now() + 1000 }), (error: { code?: string; message?: string }) => error.code === expected && !error.message?.includes('PRIVATE'))
  }
})

const openrouter = (model: string) => ({ provider: 'openrouter' as const, model, apiKey: 'synthetic-only', owner: 'test', id: 'test', expires: Date.now() + 1000 })
// Entries shaped like the public catalogue (https://openrouter.ai/api/v1/models), reduced to the fields EduPulse reads.
const catalogue = { data: [
  { id: 'test/thinks:free', supported_parameters: ['include_reasoning', 'max_tokens', 'reasoning'], reasoning: { mandatory: false } },
  { id: 'test/quiet:free', supported_parameters: ['max_tokens', 'reasoning', 'response_format'], reasoning: { mandatory: false, default_enabled: false } },
  { id: 'test/plain', supported_parameters: ['max_tokens', 'response_format'] },
  { id: 'test/always:free', supported_parameters: ['max_tokens', 'reasoning'], reasoning: { mandatory: true } },
] }
const reply = (content: string, finish = 'stop', reasoningTokens = 0) => () => Response.json({ choices: [{ finish_reason: finish, message: { content } }], usage: { completion_tokens_details: { reasoning_tokens: reasoningTokens } } })
const reasoningLimit = (error: { code?: string; message?: string }) => error.code === 'INCOMPLETE_RESPONSE' && /hidden reasoning/.test(error.message || '')

/** Serves the catalogue and answers chat requests with `replies`, in order. */
function openRouterFixture(t: TestContext, replies: (() => Response)[]) {
  const original = globalThis.fetch, chats: Record<string, unknown>[] = []
  let catalogueReads = 0
  globalThis.fetch = async (url, init) => {
    if (String(url) === 'https://openrouter.ai/api/v1/models') { catalogueReads++; return Response.json(catalogue) }
    chats.push(JSON.parse(String(init?.body)))
    return replies[Math.min(chats.length, replies.length) - 1]!()
  }
  t.after(() => { globalThis.fetch = original })
  return { chats, catalogueReads: () => catalogueReads }
}

test('OpenRouter gives a reasoning model bounded thinking on top of the answer budget, read once from the catalogue', async t => {
  const fixture = openRouterFixture(t, [reply('Hello.')])
  for (const model of ['test/thinks:free', 'test/quiet:free', 'test/plain', 'test/always:free']) assert.equal(await invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, openrouter(model), 800), 'Hello.')
  assert.equal(await invokeModel('Return JSON.', 'Draft', AbortSignal.timeout(1000), true, openrouter('test/thinks:free')), 'Hello.')
  const [thinks, quiet, plain, always, draft] = fixture.chats
  assert.equal(thinks!.max_tokens, 1824); assert.deepEqual(thinks!.reasoning, { max_tokens: 1024, exclude: true })
  assert.equal(quiet!.max_tokens, 800); assert.equal(quiet!.reasoning, undefined, 'a model that reasons only on request is not asked to')
  assert.equal(plain!.max_tokens, 800); assert.equal(plain!.reasoning, undefined)
  assert.equal(always!.max_tokens, 1824); assert.deepEqual(always!.reasoning, { max_tokens: 1024, exclude: true })
  assert.equal(draft!.max_tokens, 7048); assert.deepEqual(draft!.reasoning, { max_tokens: 2048, exclude: true })
  assert.deepEqual(draft!.response_format, { type: 'json_object' })
  assert.equal(fixture.catalogueReads(), 1)
})

test('an OpenRouter reply whose thinking used the limit is asked once more with thinking off', async t => {
  const fixture = openRouterFixture(t, [reply('', 'length', 1824), reply('Answer.'), reply('Half an ans', 'length', 1500), reply('Whole answer.'), reply('A long answer that does not fit', 'length', 300)])
  assert.equal(await invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, openrouter('test/thinks:free'), 800), 'Answer.')
  assert.equal(fixture.chats[1]!.max_tokens, 800); assert.deepEqual(fixture.chats[1]!.reasoning, { effort: 'none' })
  assert.equal(await invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, openrouter('test/thinks:free'), 800), 'Whole answer.', 'reasoning beyond its allowance cut the answer short')
  await assert.rejects(invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, openrouter('test/thinks:free'), 800), (error: { code?: string; message?: string }) => error.code === 'INCOMPLETE_RESPONSE' && /output limit before completing/.test(error.message || ''))
  assert.equal(fixture.chats.length, 5, 'an answer that is itself too long is not retried')
})

test('a model that must think, or refuses to stop, reports the reasoning limit instead of retrying again', async t => {
  const refusal = () => Response.json({ error: { code: 400, message: 'Reasoning is mandatory for this endpoint and cannot be disabled.' } }, { status: 400 })
  const fixture = openRouterFixture(t, [reply('', 'length', 1824), reply('', 'length', 1824), refusal])
  await assert.rejects(invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, openrouter('test/always:free'), 800), reasoningLimit)
  assert.equal(fixture.chats.length, 1)
  await assert.rejects(invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, openrouter('test/unlisted'), 800), reasoningLimit)
  assert.deepEqual(fixture.chats[1]!.reasoning, { max_tokens: 1024, exclude: true }, 'a model the catalogue does not list is treated as reasoning')
  assert.equal(fixture.chats.length, 3); assert.deepEqual(fixture.chats[2]!.reasoning, { effort: 'none' })
})

test('OpenAI reasoning models keep the answer budget and name a reasoning limit without retrying', async t => {
  const original = globalThis.fetch, bodies: Record<string, unknown>[] = []
  let starved = false
  globalThis.fetch = async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)))
    return Response.json(starved ? { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' }, output: [{ type: 'reasoning', summary: [] }], usage: { output_tokens_details: { reasoning_tokens: 1824 } } } : { output: [{ type: 'message', content: [{ type: 'output_text', text: 'Hello.' }] }] })
  }
  t.after(() => { globalThis.fetch = original })
  const connection = { provider: 'openai' as const, model: 'gpt-5-mini', apiKey: 'synthetic-only', owner: 'test', id: 'test', expires: Date.now() + 1000 }
  assert.equal(await invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, connection, 800), 'Hello.')
  assert.equal(bodies[0]!.max_output_tokens, 1824)
  starved = true
  await assert.rejects(invokeModel('Help.', 'Hi', AbortSignal.timeout(1000), false, connection, 800), reasoningLimit)
  assert.equal(bodies.length, 2)
})

test('Gemini thinking gets room on top of the answer budget', async t => {
  const original = globalThis.fetch, configs: { maxOutputTokens?: number }[] = []
  globalThis.fetch = async (_url, init) => { configs.push(JSON.parse(String(init?.body)).generationConfig); return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: 'Hello.' }] }, finishReason: 'STOP', index: 0 }] }) }
  t.after(() => { globalThis.fetch = original })
  const connection = { provider: 'gemini' as const, model: 'gemini-2.5-flash', apiKey: 'synthetic-only', owner: 'test', id: 'test', expires: Date.now() + 1000 }
  assert.equal(await invokeModel('Be brief.', 'Hi', AbortSignal.timeout(1000), false, connection, 800), 'Hello.')
  assert.equal(await invokeModel('Be brief.', 'Hi', AbortSignal.timeout(1000), false, connection), 'Hello.')
  assert.deepEqual(configs.map(config => config.maxOutputTokens), [1824, 3024])
})
