import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { handleRequest } from '../server/http.js'
import { closeLocalDb, localDb } from '../server/database.js'
import { listProviders, loadProviders, removeProviderKey, resolveProvider, saveProvider } from '../server/providerStore.js'
import { connectionCookie, sealProviderState, type Connection } from '../server/connections.js'

const localOwner = { id: 'local-workspace', role: 'instructor' as const, local: true }
/** A fresh local store with synthetic settings. Everything is restored after the test. */
async function providerStore(t: TestContext) {
  const names = ['VERCEL', 'LOCAL_WORKSPACE_MODE', 'AI_VECTOR_STORE', 'AI_DATA_DIR', 'AI_CONNECTION_SECRET', 'AI_PROVIDER', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'] as const
  const old = Object.fromEntries(names.map(name => [name, process.env[name]])), originalFetch = globalThis.fetch
  delete process.env.VERCEL
  process.env.AI_PROVIDER = 'openai'
  process.env.LOCAL_WORKSPACE_MODE = 'true'; process.env.AI_VECTOR_STORE = 'local'; process.env.AI_CONNECTION_SECRET = '45'.repeat(32)
  const path = join(await mkdtemp(join(tmpdir(), 'edupulse-provider-store-')), 'db')
  process.env.AI_DATA_DIR = path
  t.after(async () => { globalThis.fetch = originalFetch; await closeLocalDb(); for (const name of names) { if (old[name] === undefined) delete process.env[name]; else process.env[name] = old[name] } })
  return path
}
const claudeKey = (id: string, owner = localOwner.id): Connection => ({ provider: 'anthropic', model: 'claude-synthetic', apiKey: `synthetic-private-key-${id}`, owner, expires: Number.MAX_SAFE_INTEGER, id })
const sealedKey = (id: string, owner?: string) => sealProviderState({ purpose: 'account-provider-v1', connection: claudeKey(id, owner) })

test('connections and selected models survive sign-out, reopening and provider changes without exposing keys', async t => {
  await providerStore(t)
  const seen: string[] = []
  let catalogUnavailable = false
  globalThis.fetch = async (url) => {
    seen.push(String(url))
    if (new URL(String(url)).pathname.endsWith('/models')) return catalogUnavailable ? new Response('provider outage', { status: 503 }) : Response.json({ data: String(url).includes('anthropic') ? [{ id: 'claude-synthetic' }] : String(url).includes('openrouter') ? [{ id: 'synthetic/free:free' }] : [{ id: 'gpt-test' }, { id: 'gpt-other' }] })
    if (String(url).endsWith('/messages')) return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'OK' }] })
    if (String(url).endsWith('/chat/completions')) return Response.json({ choices: [{ finish_reason: 'stop', message: { content: 'OK' } }] })
    throw new Error('Unexpected provider destination')
  }
  const api = async (method: string, body?: unknown, query = '') => {
    const response = await handleRequest(new Request(`http://localhost/api/ai?action=providers${query}`, { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }))
    const value = await response.json(); assert.equal(response.status, 200, JSON.stringify(value)); assert.equal(JSON.stringify(value).includes('synthetic-private-key'), false); return value
  }
  await api('POST', { provider: 'openai', apiKey: 'synthetic-private-key-openai', model: 'gpt-other' })
  await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-claude' })
  const savedBeforeOutage = await loadProviders({ id: 'local-workspace', role: 'instructor', local: true })
  assert.deepEqual(savedBeforeOutage.find(row => row.connection.provider === 'anthropic')?.connection.catalog?.map(model => model.id), ['claude-synthetic'])
  catalogUnavailable = true
  const outageRead = await api('GET')
  assert.deepEqual(outageRead.models.map((model: { id: string }) => model.id), ['claude-synthetic'], 'the last-known catalog survives a provider outage')
  assert.match(outageRead.warning, /last-known model list are retained/i)
  assert.equal(outageRead.connection.model, 'claude-synthetic')
  catalogUnavailable = false
  const testResponse = await handleRequest(new Request('http://localhost/api/ai?action=provider-test', { method: 'POST', body: '{}' }))
  assert.equal(testResponse.status, 200)
  const tested = (await testResponse.json()).connection.testedAt
  assert.ok(tested)
  await api('DELETE', undefined, '&sessionOnly=true')
  await closeLocalDb()
  const reopened = await api('GET')
  assert.equal(reopened.connection.provider, 'anthropic')
  assert.equal(reopened.connection.expiresAt, null)
  assert.equal(reopened.connection.testedAt, tested)
  assert.equal(reopened.connections.length, 2)
  const selected = await api('POST', { provider: 'openai' })
  assert.equal(selected.connection.model, 'gpt-other', 'saved model is restored without a new key')
  const owner = { id: 'local-workspace', role: 'instructor' as const, local: true }
  assert.equal((await loadProviders({ ...owner, id: 'other-account' })).length, 0)
  const stored = await loadProviders(owner)
  const ciphertext = (await (await localDb()).query<{ ciphertext: string }>('SELECT ciphertext FROM ep_provider_connections')).rows
  assert.ok(ciphertext.every(row => !row.ciphertext.includes('synthetic-private-key')))
  await assert.rejects(saveProvider({ ...owner, id: 'other-account' }, stored[0].connection), { code: 'FORBIDDEN' })
  // A provider cookie from another purpose/account is never a saved credential.
  const legacy = { ...stored[0].connection, provider: 'openrouter' as const, apiKey: 'synthetic-private-key-router', owner: 'legacy-owner', expires: Date.now() + 60000 }
  await resolveProvider(new Request('http://localhost', { headers: { cookie: connectionCookie(legacy) } }), { ...owner, id: 'legacy-owner' })
  assert.equal((await loadProviders({ ...owner, id: 'legacy-owner' }))[0].connection.provider, 'openrouter')
  await api('DELETE', undefined, '&provider=openai')
  const disconnected = await api('GET')
  assert.equal(disconnected.connection, null, 'disconnect does not silently switch to another provider')
  assert.equal(disconnected.connections.length, 1, 'the other saved provider remains available')
  await api('DELETE', undefined, '&provider=anthropic')
  await saveProvider(owner, stored.find(row => row.connection.provider === 'anthropic')!.connection, false)
  assert.equal(await resolveProvider(new Request('http://localhost', { headers: { cookie: connectionCookie(stored[0].connection) } }), owner), undefined, 'old cookies and in-flight verification cannot resurrect disconnected keys')
  assert.equal((await loadProviders(owner)).length, 0)
  await saveProvider(owner, stored[0].connection, true, true)
  assert.equal((await loadProviders(owner)).length, 0, 'an import that began before disconnect must recheck inside the transaction')
  assert.ok(seen.some(url => url === 'https://api.anthropic.com/v1/messages'))
})

test('one damaged saved key does not hide the others, and can be replaced or disconnected', async t => {
  const path = await providerStore(t)
  globalThis.fetch = async url => {
    if (!new URL(String(url)).pathname.endsWith('/models')) throw new Error('No generation request is expected')
    return Response.json({ data: String(url).includes('anthropic') ? [{ id: 'claude-synthetic' }, { id: 'claude-other' }] : [{ id: 'gpt-test' }] })
  }
  const call = async (method: string, body?: unknown, action = 'providers') => {
    const response = await handleRequest(new Request(`http://localhost/api/ai?action=${action}`, { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }))
    return { status: response.status, ...await response.json() }
  }
  const damage = async (provider: string) => (await localDb()).query('UPDATE ep_provider_connections SET ciphertext=$2 WHERE provider=$1', [provider, 'x'.repeat(80)])
  const keys = async () => (await listProviders(localOwner)).map(row => `${row.provider}${row.active ? ' in use' : ''}${row.unreadable ? ' unreadable' : ''}`)
  await call('POST', { provider: 'openai', apiKey: 'synthetic-private-key-openai' })
  await call('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-claude' })

  await damage('openai')
  assert.deepEqual(await keys(), ['anthropic in use', 'openai unreadable'])
  const listed = await call('GET')
  assert.equal(listed.connection.provider, 'anthropic')
  assert.deepEqual(listed.connections.map((item: { provider: string }) => item.provider), ['anthropic'])
  assert.equal(listed.warning, undefined)
  assert.equal((await call('POST', { provider: 'anthropic', model: 'claude-other' })).connection.model, 'claude-other')
  assert.deepEqual(await keys(), ['anthropic in use', 'openai unreadable'], 'a model change is not another saved key')
  await call('POST', { provider: 'openai', apiKey: 'synthetic-private-key-openai-new' })
  assert.deepEqual(await keys(), ['anthropic', 'openai in use'], 'a new key takes the place of the damaged one')

  await damage('openai')
  const open = await call('GET')
  assert.equal(open.status, 200)
  assert.equal(open.connection, null)
  assert.deepEqual(open.connections.map((item: { provider: string }) => item.provider), ['anthropic'])
  assert.match(open.warning, /can no longer be read\. Replace it or use another saved key\.$/)
  const refused = await call('POST', {}, 'provider-test')
  assert.deepEqual([refused.status, refused.error.code], [409, 'KEY_UNREADABLE'])
  assert.equal((await call('POST', { provider: 'anthropic' })).connection.model, 'claude-other', 'another saved key can be used without entering it again')

  await damage('anthropic')
  assert.equal((await call('DELETE')).status, 200)
  assert.deepEqual(await keys(), ['openai unreadable'], 'disconnecting without a name removes the damaged key in use and nothing else')

  // The server's own secret is the fault here, so no key is called damaged.
  delete process.env.AI_CONNECTION_SECRET
  await writeFile(`${path}.connection-secret`, 'short')
  await assert.rejects(loadProviders(localOwner), { code: 'CONNECTION_STORAGE_UNAVAILABLE' })
})

test('a local database from before keeps its key, then holds several keys of one provider', async t => {
  const path = await providerStore(t)
  const earlier = new PGlite(path)
  await earlier.exec('CREATE TABLE ep_provider_connections (owner_id text NOT NULL, provider text NOT NULL, ciphertext text, connection_id text, active boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,provider))')
  await earlier.query("INSERT INTO ep_provider_connections(owner_id,provider,ciphertext,connection_id,active) VALUES($1,'anthropic',$2,'claude-a',true),($1,'openai',NULL,NULL,false)", [localOwner.id, sealedKey('claude-a')])
  await earlier.close()
  const keys = async () => (await loadProviders(localOwner)).map(row => `${row.id}${row.active ? ' in use' : ''}`)
  const inUse = async (cookie = '') => (await resolveProvider(new Request('http://localhost', { headers: { cookie } }), localOwner))?.connection?.apiKey
  assert.deepEqual(await keys(), ['claude-a in use'])
  await saveProvider(localOwner, claudeKey('claude-b'))
  await closeLocalDb()
  assert.deepEqual(await keys(), ['claude-b in use', 'claude-a'], 'both keys are still there after the database opens again')
  assert.equal(await inUse(), 'synthetic-private-key-claude-b')
  await removeProviderKey(localOwner, 'claude-b')
  assert.deepEqual(await keys(), ['claude-a'])
  assert.equal(await inUse(connectionCookie({ ...claudeKey('claude-b'), expires: Date.now() + 60000 })), undefined, 'neither another key nor an old cookie takes over')
})

test('a hosted request reads only the key in use, however many keys are saved', async t => {
  await providerStore(t)
  Object.assign(process.env, { LOCAL_WORKSPACE_MODE: 'false', AI_VECTOR_STORE: 'supabase', SUPABASE_URL: 'https://provider-store.example.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_only' })
  const identity = { id: '11111111-1111-4111-8111-111111111111', role: 'instructor' as const, token: 'synthetic-token', local: false }
  const calls: string[] = []
  let rows: unknown[] = [{ provider: 'anthropic', ciphertext: sealedKey('claude-a', identity.id), active: true, connection_id: 'claude-a' }]
  globalThis.fetch = async input => {
    const url = new URL(String(input))
    calls.push([url.pathname.split('/').pop(), url.searchParams.get('owner_id'), url.searchParams.get('active')].filter(Boolean).join(' '))
    return Response.json(url.pathname.includes('/rpc/') ? null : rows)
  }
  const read = 'edupulse_provider_connections eq.11111111-1111-4111-8111-111111111111 eq.true'
  const resolve = (cookie = '') => resolveProvider(new Request('http://localhost', { headers: { cookie } }), identity)
  assert.equal((await resolve())?.connection?.apiKey, 'synthetic-private-key-claude-a')
  assert.deepEqual(calls.splice(0), [read])
  rows = []
  assert.equal(await resolve(), undefined)
  assert.deepEqual(calls.splice(0), [read], 'an account without a key costs one small read')
  await resolve(connectionCookie({ ...claudeKey('cookie', identity.id), expires: Date.now() + 60000 }))
  assert.deepEqual(calls, [read, 'edupulse_import_provider', read], 'only an old cookie is offered for import')
})

test('hosted provider storage enforces owner RLS and atomic active-provider selection with invoker rights', async () => {
  const db = new PGlite()
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
      CREATE TABLE auth.users(id uuid PRIMARY KEY);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      GRANT USAGE ON SCHEMA auth TO authenticated,anon;
      INSERT INTO auth.users VALUES('11111111-1111-4111-8111-111111111111'),('22222222-1111-4111-8111-111111111111');`)
    await db.exec(await readFile('supabase/migrations/20261107073514_account_provider_connections.sql', 'utf8'))
    await db.exec(await readFile('supabase/migrations/20261107084843_atomic_provider_cookie_import.sql', 'utf8'))
    const as = async (id: string) => { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]); await db.exec('SET ROLE authenticated') }
    const save = (provider: string) => db.query("SELECT public.edupulse_save_provider($1,$2,'synthetic-revision')", [provider, 'encrypted-synthetic-value-'.repeat(3)])
    await as('11111111-1111-4111-8111-111111111111')
    await save('openai'); await save('anthropic')
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'anthropic' }])
    await assert.rejects(save('unsupported'), { code: '23514' })
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'anthropic' }], 'failed replacement rolls selection back')
    await db.query("SELECT public.edupulse_disconnect_provider('anthropic')")
    await db.query("SELECT public.edupulse_import_provider('anthropic',$1,'stale-revision')", ['encrypted-synthetic-value-'.repeat(3)])
    assert.equal((await db.query("SELECT * FROM public.edupulse_provider_connections WHERE provider='anthropic' AND ciphertext IS NOT NULL")).rows.length, 0, 'import never overwrites a disconnect marker')
    await as('22222222-1111-4111-8111-111111111111')
    assert.equal((await db.query('SELECT * FROM public.edupulse_provider_connections')).rows.length, 0)
    assert.equal((await db.query("DELETE FROM public.edupulse_provider_connections WHERE provider='anthropic' RETURNING *")).rows.length, 0)
    await assert.rejects(db.query("INSERT INTO public.edupulse_provider_connections(owner_id,provider,ciphertext) VALUES('11111111-1111-4111-8111-111111111111','groq',$1)", ['encrypted-test-'.repeat(5)]), { code: '42501' })
    await db.exec('RESET ROLE; SET ROLE anon')
    await assert.rejects(db.query('SELECT * FROM public.edupulse_provider_connections'), { code: '42501' })
    await assert.rejects(save('openai'), { code: '42501' })
    await assert.rejects(db.query("SELECT public.edupulse_disconnect_provider('openai')"), { code: '42501' })
  } finally { await db.close() }
})
