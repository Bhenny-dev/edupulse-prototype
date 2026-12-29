import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { handleRequest } from '../server/http.js'
import { closeLocalDb, localDb } from '../server/database.js'
import { activateProviderKey, listProviders, loadProviders, recordUse, removeProviderKey, resolveProvider, saveProvider, updateProviderKey } from '../server/providerStore.js'
import { providerOAuth } from '../server/domains/providerOAuth.js'
import { keyName, nextKeyLabel } from '../src/lib/savedKeys.js'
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
type Listed = { id: string; provider: string; model?: string; active: boolean; label: string | null; accountName: string | null; method: string | null; keyHint: string | null; connectedAt: string | null; lastSuccessAt: string | null; lastError: { code: string; message: string; at: string } | null; testedAt?: string; unreadable: boolean }
type Reply = { status: number; warning?: string; connection: Listed | null; connections: Listed[]; models: { id: string }[]; workspaces?: { id: string; name: string }[]; tested?: boolean; error: { code: string; message: string } }
/** The provider routes of the signed-in local workspace. No reply may contain a synthetic key. */
async function api(method: string, body?: unknown, query = 'providers'): Promise<Reply> {
  const response = await handleRequest(new Request(`http://localhost/api/ai?action=${query}`, { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }))
  const text = await response.text()
  assert.equal(text.includes('synthetic-private-key'), false)
  return { status: response.status, ...JSON.parse(text) }
}
/** A synthetic Claude service that counts its requests. Its answers can be refused, limited or held back. */
function claudeService() {
  const service = { lists: 0, messages: 0, models: ['claude-synthetic', 'claude-synthetic-2'], refusedKey: '', status: 200, hold: undefined as Promise<void> | undefined }
  globalThis.fetch = async (url, init) => {
    const path = new URL(String(url)).pathname, key = new Headers(init?.headers).get('x-api-key') || ''
    if (path.endsWith('/workspaces')) return Response.json({ data: [{ id: `wrkspc_${key.split('-').pop()}`, name: 'Teaching' }] })
    if (path.endsWith('/models')) service.lists++; else if (path.endsWith('/messages')) service.messages++; else throw new Error('Unexpected provider destination')
    await service.hold
    if (key === service.refusedKey) return Response.json({ type: 'error', error: { type: 'authentication_error', message: 'private detail' } }, { status: 401 })
    if (path.endsWith('/models')) return Response.json({ data: service.models.map(id => ({ id })) })
    if (service.status !== 200) return Response.json({ type: 'error', error: { type: 'rate_limit_error', message: 'private detail' } }, { status: service.status })
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'OK' }] })
  }
  return service
}
const names = (reply: Reply) => reply.connections.map(item => `${keyName(item)}${item.active ? ' in use' : ''}`)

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
  const claude = stored.find(row => row.connection.provider === 'anthropic')!
  await recordUse(owner, claude)
  assert.equal(await updateProviderKey(owner, claude.id, { connection: claude.connection }), false)
  assert.equal(await resolveProvider(new Request('http://localhost', { headers: { cookie: connectionCookie(stored[0].connection) } }), owner), undefined, 'old cookies and in-flight verification cannot resurrect disconnected keys')
  assert.equal((await loadProviders(owner)).length, 0)
  await saveProvider(owner, stored[0].connection, true)
  assert.equal((await loadProviders(owner)).length, 0, 'an import that began before disconnect must recheck inside the transaction')
  assert.ok(seen.some(url => url === 'https://api.anthropic.com/v1/messages'))
})

test('one damaged saved key does not hide the others, and can be replaced or disconnected', async t => {
  const path = await providerStore(t)
  globalThis.fetch = async url => {
    if (!new URL(String(url)).pathname.endsWith('/models')) throw new Error('No generation request is expected')
    return Response.json({ data: String(url).includes('anthropic') ? [{ id: 'claude-synthetic' }, { id: 'claude-synthetic-2' }] : [{ id: 'gpt-test' }] })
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
  assert.deepEqual(listed.connections.map((item: Listed) => [item.provider, item.unreadable, item.keyHint]), [['anthropic', false, 'aude'], ['openai', true, null]])
  assert.equal(listed.warning, undefined)
  assert.equal((await call('POST', { provider: 'anthropic', model: 'claude-synthetic-2' })).connection.model, 'claude-synthetic-2')
  assert.deepEqual(await keys(), ['anthropic in use', 'openai unreadable'], 'a model change is not another saved key')
  const damaged = listed.connections.find((item: Listed) => item.unreadable)
  assert.equal((await call('POST', { operation: 'use', connectionId: damaged.id })).error.message, 'The saved key “OpenAI key 1” can no longer be read. Replace it or use another saved key.')
  assert.equal((await call('POST', { provider: 'openai', connectionId: damaged.id, apiKey: 'synthetic-private-key-openai-new' })).status, 200)
  assert.deepEqual(await keys(), ['anthropic in use', 'openai'], 'a new secret repairs the damaged key where it is')
  await call('POST', { operation: 'use', connectionId: damaged.id })
  assert.deepEqual(await keys(), ['anthropic', 'openai in use'])

  await damage('openai')
  const open = await call('GET')
  assert.equal(open.status, 200)
  assert.equal(open.connection, null)
  assert.equal(open.warning, 'The saved key “OpenAI key 1” can no longer be read. Replace it or use another saved key.')
  const refused = await call('POST', {}, 'provider-test')
  assert.deepEqual([refused.status, refused.error.code, refused.error.message], [409, 'KEY_UNREADABLE', open.warning])
  assert.equal((await call('POST', { provider: 'anthropic' })).connection.model, 'claude-synthetic-2', 'another saved key can be used without entering it again')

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

test('two keys of one provider are kept, named and switched without asking the provider again', async t => {
  await providerStore(t)
  const claude = claudeService()
  await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-one', accountName: 'Main account' })
  const added = await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-two' })
  assert.deepEqual(names(added), ['Claude key 2 in use', 'Claude key 1'])
  const [two, one] = added.connections
  assert.deepEqual([one.accountName, one.method, one.keyHint, one.model, one.unreadable], ['Main account', 'key', '-one', 'claude-synthetic', false])
  assert.ok(one.connectedAt && one.id !== two.id)

  const asked = claude.lists
  const switched = await api('POST', { operation: 'use', connectionId: one.id })
  assert.deepEqual([switched.connection?.id, switched.models.length, claude.lists], [one.id, 2, asked])
  const changed = await api('POST', { provider: 'anthropic', connectionId: two.id, model: 'claude-synthetic-2' })
  assert.deepEqual([changed.connection?.id, changed.connections.find(item => item.id === two.id)?.model, claude.lists], [one.id, 'claude-synthetic-2', asked], 'the model of a key that is not in use can change')
  assert.equal((await api('POST', { provider: 'anthropic', connectionId: two.id, model: 'claude-unknown' })).error.code, 'MODEL_NOT_AVAILABLE')
  await api('POST', { operation: 'describe', connectionId: two.id, label: 'Backup', accountName: 'Second account' })
  await api('DELETE', undefined, 'providers&sessionOnly=true')
  await closeLocalDb()
  const reopened = await api('GET')
  assert.deepEqual(names(reopened), ['Claude key 1 in use', 'Backup'], 'signing out and in keeps both keys and the one in use')
  assert.deepEqual(reopened.connections.map(item => [item.accountName, item.model]), [['Main account', 'claude-synthetic'], ['Second account', 'claude-synthetic-2']])

  const again = await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-two' })
  assert.deepEqual([names(again), again.connection?.id, again.connection?.model], [['Backup in use', 'Claude key 1'], two.id, 'claude-synthetic-2'], 'the same key again is the saved one')
  assert.deepEqual(names(await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-three' })), ['Claude key 2 in use', 'Backup', 'Claude key 1'], 'the first number that no key uses')
  assert.equal((await api('POST', { provider: 'anthropic' })).connection?.label, 'Claude key 2', 'an older tab names only the provider')

  for (const body of [{ operation: 'use', connectionId: 'gone' }, { operation: 'describe', connectionId: 'gone', label: 'X', accountName: '' }, { provider: 'anthropic', connectionId: 'gone', model: 'claude-synthetic-2' }, { provider: 'openai', connectionId: one.id, model: 'claude-synthetic-2' }]) {
    const refused = await api('POST', body)
    assert.deepEqual([refused.status, refused.error.code, refused.error.message], [404, 'KEY_NOT_FOUND', 'This saved key is no longer available. Refresh the list.'])
  }
  const left = await api('DELETE', undefined, `providers&connection=${again.connections[0].id}`)
  assert.deepEqual(names(left), ['Claude key 2 in use', 'Claude key 1'])
  const none = await api('DELETE', undefined, `providers&connection=${left.connection!.id}`)
  assert.deepEqual([none.connection, names(none)], [null, ['Claude key 1']], 'no other key takes over')
  assert.equal((await api('POST', { provider: 'anthropic' })).connection?.id, one.id, 'an older tab gets the key that is left')
})

test('the saved model list of any key opens without the provider, and the status names the key in use', async t => {
  await providerStore(t)
  const claude = claudeService()
  const { connection: main } = await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-one', label: 'Main' })
  await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-two' })
  const asked = claude.lists
  const models = async (id: string) => (await api('GET', undefined, `providers&connection=${id}`)).models.map(model => model.id)
  assert.deepEqual([await models(main!.id), claude.lists], [['claude-synthetic', 'claude-synthetic-2'], asked], 'the list was saved with the key')
  claude.models = ['claude-synthetic-3']
  const saved = await api('GET', undefined, 'providers&saved=true')
  assert.deepEqual([names(saved), saved.models.map(model => model.id), saved.warning, claude.lists], [['Claude key 1 in use', 'Main'], ['claude-synthetic', 'claude-synthetic-2'], undefined, asked], 'the saved keys open for a switch without asking the provider')
  claude.models = ['claude-synthetic', 'claude-synthetic-2']
  const health = await api('GET', undefined, 'health')
  assert.deepEqual([health.connection?.label, health.connection?.keyHint, health.connection?.active], ['Claude key 1', '-two', true])
  const workspaces = (connectionId: string) => api('POST', { connectionId }, 'provider-workspaces')
  assert.deepEqual((await workspaces(main!.id)).workspaces, [{ id: 'wrkspc_one', name: 'Teaching' }], 'asked with the named key, not with the one in use')
  for (const gone of [await api('GET', undefined, 'providers&connection=gone'), await workspaces('gone')]) assert.deepEqual([gone.status, gone.error.code], [404, 'KEY_NOT_FOUND'])

  claude.models = ['claude-synthetic-3']
  const withdrawn = (await api('GET')).connection!, listed = claude.lists
  await api('POST', { operation: 'use', connectionId: main!.id })
  const back = await api('POST', { operation: 'use', connectionId: withdrawn.id })
  assert.deepEqual([back.connection?.id, back.connection?.model, claude.lists], [withdrawn.id, 'claude-synthetic', listed], 'a key whose model was withdrawn can be put in use, and then gets another model')
  claude.models = ['claude-synthetic', 'claude-synthetic-2']

  await saveProvider(localOwner, claudeKey('no-list'))
  assert.deepEqual([await models('no-list'), claude.lists], [['claude-synthetic', 'claude-synthetic-2'], listed + 1], 'a key saved without a list asks once')
  await (await localDb()).query("UPDATE ep_provider_connections SET ciphertext=$1 WHERE connection_id='no-list'", ['x'.repeat(80)])
  assert.equal((await api('GET', undefined, 'providers&connection=no-list')).error.code, 'KEY_UNREADABLE')
})

test('a refused replacement keeps the old key, and an accepted one keeps its name and history', async t => {
  await providerStore(t)
  const claude = claudeService()
  const { connection: saved } = await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-old', label: 'Main' })
  assert.equal((await api('POST', {}, 'provider-test')).tested, true)
  claude.refusedKey = 'synthetic-private-key-bad'
  const refused = await api('POST', { provider: 'anthropic', connectionId: saved!.id, apiKey: 'synthetic-private-key-bad' })
  assert.deepEqual([refused.status, refused.error.code], [400, 'PROVIDER_AUTH'])
  const kept = (await api('GET')).connection!
  assert.deepEqual([kept.keyHint, kept.label, Boolean(kept.testedAt)], ['-old', 'Main', true])
  const replaced = (await api('POST', { provider: 'anthropic', connectionId: saved!.id, apiKey: 'synthetic-private-key-new' })).connection!
  assert.deepEqual([replaced.id, replaced.label, replaced.keyHint, replaced.connectedAt, replaced.lastSuccessAt], [saved!.id, 'Main', '-new', kept.connectedAt, kept.lastSuccessAt])
  assert.equal(replaced.testedAt, undefined, 'the new secret has not answered yet')
})

test('a failing key stays in use, keeps its reason and is named in the error', async t => {
  await providerStore(t)
  const claude = claudeService()
  await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-one' })
  await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-two' })
  const check = () => api('POST', {}, 'provider-test')
  assert.equal((await check()).tested, true)
  const worked = (await api('GET')).connection!
  assert.ok(worked.testedAt && worked.lastSuccessAt)

  claude.status = 429
  const busy = await check()
  assert.deepEqual([busy.error.code, busy.error.message.startsWith('Claude key 2: ')], ['PROVIDER_QUOTA', true])
  const limited = (await api('GET')).connection!
  assert.deepEqual([limited.lastError?.code, limited.testedAt], ['PROVIDER_QUOTA', worked.testedAt], 'a limit says nothing about the key')

  claude.status = 200; claude.refusedKey = 'synthetic-private-key-two'
  const failed = await check()
  assert.deepEqual([failed.status, failed.error.code, failed.error.message.startsWith('Claude key 2: ')], [400, 'PROVIDER_AUTH', true])
  const after = await api('GET')
  assert.deepEqual(names(after), ['Claude key 2 in use', 'Claude key 1'], 'nothing switches by itself')
  assert.deepEqual([after.connection!.lastError?.code, after.connection!.testedAt, after.connection!.lastSuccessAt], ['PROVIDER_AUTH', undefined, worked.lastSuccessAt])
  assert.equal(after.connection!.lastError?.message.includes('Claude key 2'), false, 'the reason is kept without the name, which can change')

  claude.refusedKey = ''
  assert.equal((await check()).tested, true)
  const fixed = (await api('GET')).connection!
  assert.deepEqual([fixed.lastError, Boolean(fixed.testedAt)], [null, true])
  const other = (await api('POST', { provider: 'anthropic', connectionId: fixed.id, model: 'claude-synthetic-2' })).connection!
  assert.deepEqual([other.model, other.testedAt, other.lastSuccessAt], ['claude-synthetic-2', undefined, fixed.lastSuccessAt], 'another model starts untested')
  assert.equal((await check()).tested, true)
  assert.ok((await api('GET')).connection!.testedAt, 'a success right after the change counts')

  claude.models = ['claude-synthetic']
  const withdrawn = await api('GET')
  assert.deepEqual([withdrawn.connection!.model, withdrawn.connection!.testedAt, withdrawn.models.length], ['claude-synthetic-2', undefined, 1], 'a later list without the model ends its verified state')
  assert.equal((await check()).tested, true)
  assert.ok((await listProviders(localOwner))[0].connection?.testedAt, 'it counts again once the model answers')
})

test('a disconnected key does not return from a request that was still running', async t => {
  await providerStore(t)
  const claude = claudeService()
  const { connection } = await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-one' })
  for (const [body, query] of [[{}, 'provider-test'], [{ provider: 'anthropic', connectionId: connection!.id, model: 'claude-synthetic-2', workspaceId: 'wrkspc_synthetic' }, 'providers']] as const) {
    if (!(await api('GET')).connections.length) await saveProvider(localOwner, { ...claudeKey('second'), id: connection!.id })
    let release = () => {}
    claude.hold = new Promise(done => { release = done })
    const before = claude.lists + claude.messages, running = api('POST', body, query)
    while (claude.lists + claude.messages === before) await new Promise(done => setTimeout(done, 5))
    await removeProviderKey(localOwner, connection!.id)
    release(); claude.hold = undefined
    const finished = await running
    assert.equal(query === 'providers' ? finished.error.code : finished.tested, query === 'providers' ? 'KEY_NOT_FOUND' : true)
    assert.deepEqual((await api('GET')).connections, [])
  }
})

test('one provider holds ten keys, and each sign-in adds a key of its own', async t => {
  await providerStore(t)
  const claude = claudeService()
  for (let number = 1; number <= 10; number++) await saveProvider(localOwner, claudeKey(`claude-${number}`))
  const full = await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-eleven' })
  assert.deepEqual([full.status, full.error.code, full.error.message, claude.lists], [409, 'KEY_LIMIT', 'You already saved 10 keys for this provider. Disconnect one first.', 0])
  await assert.rejects(saveProvider(localOwner, claudeKey('claude-11')), { code: 'KEY_LIMIT' })
  assert.equal((await api('POST', { provider: 'anthropic', apiKey: 'synthetic-private-key-claude-3' })).connections.length, 10, 'a saved key can always be entered again')

  globalThis.fetch = async url => String(url).endsWith('/auth/keys') ? Response.json({ key: `synthetic-private-key-router-${Date.now()}` }) : Response.json({ data: [{ id: 'synthetic/free:free' }] })
  const address = 'http://localhost/api/ai?action=provider-oauth'
  for (let turn = 0; turn < 2; turn++) {
    const started = await providerOAuth(new Request(address), localOwner, { operation: 'start', provider: 'openrouter' })
    const state = new URL(started.body.authorizationUrl!).searchParams.get('state')!
    const done = await providerOAuth(new Request(address, { headers: { cookie: started.cookie! } }), localOwner, { operation: 'complete', code: 'synthetic-code', state })
    assert.equal(done.cookie, undefined, 'a saved key is never copied into a device cookie')
  }
  const router = (await listProviders(localOwner)).filter(row => row.provider === 'openrouter')
  assert.deepEqual(router.map(row => [row.label, row.method, row.active]), [['OpenRouter key 2', 'sign-in', true], ['OpenRouter key 1', 'sign-in', false]])
  assert.equal(nextKeyLabel('openrouter', ['OpenRouter key 1', 'OpenRouter key 3', null]), 'OpenRouter key 2')
  assert.equal(keyName({ provider: 'anthropic', label: null, keyHint: '1a2b' }), 'Claude •••• 1a2b')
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

test('a hosted use is noted on its own row, at most once a minute, and never rewrites the key', async t => {
  await providerStore(t)
  Object.assign(process.env, { LOCAL_WORKSPACE_MODE: 'false', AI_VECTOR_STORE: 'supabase', SUPABASE_URL: 'https://provider-store.example.invalid', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_only' })
  const identity = { id: '11111111-1111-4111-8111-111111111111', role: 'instructor' as const, token: 'synthetic-token', local: false }
  const row = { provider: 'anthropic', ciphertext: sealedKey('claude-a', identity.id), active: true, connection_id: 'claude-a', label: 'Main', updated_at: '2026-12-29T07:00:00.123456+00:00', last_success_at: null as string | null, last_error: null as object | null }
  const writes: { filters: string; body: Record<string, unknown> }[] = []
  let refusal: { status: number; body: object } | undefined
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input))
    if (refusal) return Response.json(refusal.body, { status: refusal.status })
    if (init?.method !== 'PATCH') return Response.json([row])
    writes.push({ filters: ['owner_id', 'connection_id', 'updated_at', 'ciphertext'].map(name => url.searchParams.get(name)).join(' '), body: JSON.parse(String(init.body)) })
    return Response.json([{ id: 'x' }])
  }
  const key = async () => (await listProviders(identity))[0]!
  const at = Date.parse('2026-12-29T08:00:00Z')
  await recordUse(identity, await key(), undefined, at)
  assert.deepEqual(writes.splice(0), [{ filters: `eq.${identity.id} eq.claude-a eq.${row.updated_at} not.is.null`, body: { last_success_at: '2026-12-29T08:00:00.000Z', last_error: null } }])
  row.last_success_at = '2026-12-29T08:00:00.000+00:00'
  assert.equal((await key()).connection?.testedAt, at)
  await recordUse(identity, await key(), undefined, at + 59000)
  assert.equal(writes.length, 0, 'a second success within a minute changes nothing')
  await recordUse(identity, await key(), undefined, at + 61000)
  await recordUse(identity, await key(), { code: 'PROMPT_TOO_LONG', message: 'Not about the key' }, at + 62000)
  await recordUse(identity, await key(), { code: 'PROVIDER_CREDITS', message: 'No credit' }, at + 63000)
  assert.deepEqual(writes.splice(0).map(write => write.body), [{ last_success_at: '2026-12-29T08:01:01.000Z', last_error: null }, { last_error: { code: 'PROVIDER_CREDITS', message: 'No credit', at: '2026-12-29T08:01:03.000Z' } }])
  row.last_error = { code: 'PROVIDER_CREDITS', message: 'No credit', at: '2026-12-29T08:01:03.000Z' }
  assert.equal((await key()).connection?.testedAt, undefined)
  await recordUse(identity, await key(), { code: 'PROVIDER_UNAVAILABLE', message: 'Outage' }, at + 64000)
  assert.equal(writes.length, 0, 'an outage does not hide the reason that is still open')
  row.updated_at = '2026-12-29T09:00:00.000000+00:00'; row.last_error = null
  assert.equal((await key()).connection?.testedAt, undefined, 'a success before the last change does not count for the new model')

  refusal = { status: 400, body: { code: '22023', message: 'This provider already has 10 saved keys' } }
  await assert.rejects(saveProvider(identity, claudeKey('claude-b', identity.id)), { code: 'KEY_LIMIT', status: 409 })
  refusal = { status: 500, body: { code: 'P0002', message: 'Saved key not found' } }
  await assert.rejects(activateProviderKey(identity, 'gone'), { code: 'KEY_NOT_FOUND', status: 404 })
  refusal = { status: 500, body: { code: 'XX000', message: 'private database detail' } }
  await assert.rejects(activateProviderKey(identity, 'claude-a'), { code: 'CONNECTION_STORAGE_UNAVAILABLE' })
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
