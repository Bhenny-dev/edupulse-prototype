import test from 'node:test'
import assert from 'node:assert/strict'
import { providerHealth } from '../server/providers.js'
import { handleRequest } from '../server/http.js'
import type { Connection } from '../server/connections.js'

test('health polls use retained provider catalogs and never refresh provider models', async t => {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => { calls++; throw new Error('health must not call the provider') }
  t.after(() => { globalThis.fetch = original })
  const cached: Connection = {
    provider: 'openai', model: 'gpt-synthetic', apiKey: 'synthetic-only', owner: 'owner', id: 'fixture', expires: Date.now() + 60_000,
    catalog: [{ id: 'gpt-synthetic', name: 'Synthetic GPT', pricing: { kind: 'paid', label: 'Paid', detail: 'Synthetic fixture' } }],
    catalogSyncedAt: Date.now() - 60 * 60_000,
  }
  const result = await providerHealth(cached)
  assert.equal(result.ready, true)
  assert.match(result.message, /last synchronized provider catalog/i)
  assert.match(result.message, /Generation capability and current quota have not been tested/i)

  const legacy = await providerHealth({ ...cached, catalog: undefined, catalogSyncedAt: undefined })
  assert.equal(legacy.ready, true, 'a saved connection remains available while settings refreshes a legacy catalog')
  assert.match(legacy.message, /Open AI settings to synchronize/i)
  assert.equal(calls, 0)
})

test('health counts the signed-in library without reading private document metadata', async t => {
  const keys = ['VERCEL', 'LOCAL_WORKSPACE_MODE', 'AI_VECTOR_STORE', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'] as const
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]))
  const fetchBefore = globalThis.fetch
  t.after(() => {
    globalThis.fetch = fetchBefore
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  })
  delete process.env.VERCEL
  process.env.LOCAL_WORKSPACE_MODE = 'false'
  process.env.AI_VECTOR_STORE = 'supabase'
  process.env.SUPABASE_URL = 'https://library-health.example.invalid'
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_synthetic_only'
  const actorId = '11111111-1111-4111-8111-111111111111'
  const subjectId = '22222222-2222-4222-8222-222222222222'
  let reads = 0
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input))
    assert.equal(url.origin, process.env.SUPABASE_URL)
    if (url.pathname === '/auth/v1/user') return Response.json({
      id: actorId, email: 'riverabenlor461@gmail.com', app_metadata: { role: 'admin', providers: ['google'] },
    })
    if (url.pathname === '/rest/v1/edupulse_provider_connections') return Response.json([])
    if (url.pathname === '/rest/v1/rpc/edupulse_my_recent_agent_run') return Response.json(null)
    assert.equal(url.pathname, '/rest/v1/edupulse_ai_documents')
    assert.equal(options?.method, 'HEAD')
    assert.equal(url.searchParams.get('select'), 'id')
    assert.equal(url.searchParams.get('owner_id'), 'eq.' + actorId)
    assert.match(new Headers(options?.headers).get('prefer') || '', /count=exact/)
    reads++
    return new Response(null, { headers: reads === 1 ? { 'Content-Range': '*/4' } : {} })
  }
  const request = () => new Request('http://localhost/api/ai?action=health', {
    headers: { authorization: 'Bearer synthetic-only', 'X-EduPulse-Subject': subjectId },
  })
  const response = await handleRequest(request())
  assert.equal(response.status, 200)
  assert.equal((await response.json()).database.message, '4 documents in your library.')
  const unavailable = await handleRequest(request())
  assert.equal(unavailable.status, 200)
  assert.equal((await unavailable.json()).database.ready, false)
  assert.equal(reads, 2)
})
