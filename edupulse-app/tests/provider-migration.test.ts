import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const migrations = ['20261107073514_account_provider_connections.sql', '20261107084843_atomic_provider_cookie_import.sql', '20261116201500_deepseek_hermes_providers.sql', '20261223090000_sambanova_cloudflare_cohere_providers.sql', '20261224100000_cerebras_provider.sql', '20261224110000_publicai_provider.sql', '20261224120000_nvidia_nim_provider.sql']
const severalKeys = '20261230090000_multiple_provider_connections.sql'
const owner = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222'
const sealed = (text: string) => `${text}-`.padEnd(60, 'x')

/** The account tables as they were before one account could keep several keys of one provider. */
async function providerDatabase() {
  const db = new PGlite()
  const migrate = async (file: string) => { await db.exec('RESET ROLE'); await db.exec(await readFile(`supabase/migrations/${file}`, 'utf8')) }
  const as = async (id: string) => { await db.exec('RESET ROLE'); await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]); await db.exec('SET ROLE authenticated') }
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated,anon;
    INSERT INTO auth.users VALUES('${owner}'),('${other}');`)
  for (const file of migrations) await migrate(file)
  const save = (provider: string, id = 'synthetic-revision', value = sealed(id), activate = true) => db.query('SELECT public.edupulse_save_provider($1,$2,$3,$4)', [provider, value, id, activate])
  const active = async () => (await db.query<{ key: string }>("SELECT provider||':'||connection_id AS key FROM public.edupulse_provider_connections WHERE active")).rows.map(row => row.key)
  /** Every saved key as "provider:id", and every disconnect marker as "provider:-". */
  const saved = async () => (await db.query<{ key: string }>("SELECT provider||':'||coalesce(connection_id,'-') AS key FROM public.edupulse_provider_connections ORDER BY 1")).rows.map(row => row.key)
  return { db, migrate, as, save, active, saved }
}

test('provider migrations retain saved connections, add trial and preview providers, are repeatable, and reject unknown providers', async () => {
  const { db, migrate, as, save } = await providerDatabase()
  try {
    await migrate(migrations[migrations.length - 1]!)
    await as(owner)
    await save('openai'); await save('deepseek')
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'deepseek' }])
    await save('hermes')
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'hermes' }])
    await save('cerebras')
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'cerebras' }])
    await save('publicai')
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'publicai' }])
    await save('nvidia')
    assert.deepEqual((await db.query('SELECT provider FROM public.edupulse_provider_connections WHERE active')).rows, [{ provider: 'nvidia' }])
    await assert.rejects(save('unsupported'), { code: '23514' })
    assert.equal((await db.query('SELECT provider FROM public.edupulse_provider_connections')).rows.length, 6, 'earlier providers stay saved')
  } finally { await db.close() }
})

test('one account keeps several keys of one provider, with one in use, and keys saved before stay as they were', async () => {
  const { db, migrate, as, save, active, saved } = await providerDatabase()
  try {
    await as(owner)
    await save('openai', 'openai-old'); await db.query("SELECT public.edupulse_disconnect_provider('openai')")
    await save('gemini', 'gemini-old')
    await migrate(severalKeys)
    await as(owner)
    const before = (await db.query('SELECT * FROM public.edupulse_provider_connections ORDER BY provider')).rows as { provider: string; ciphertext: string | null; connection_id: string | null; active: boolean; connected_at: unknown; label: unknown }[]
    assert.deepEqual(before.map(row => [row.provider, row.connection_id, row.ciphertext, row.active, row.connected_at, row.label]), [
      ['gemini', 'gemini-old', sealed('gemini-old'), true, null, null], ['openai', null, null, false, null, null],
    ], 'an earlier key keeps its record and has no connection date, because none was recorded')

    await save('anthropic', 'claude-a'); await save('anthropic', 'claude-b')
    assert.deepEqual(await saved(), ['anthropic:claude-a', 'anthropic:claude-b', 'gemini:gemini-old', 'openai:-'])
    assert.deepEqual(await active(), ['anthropic:claude-b'], 'one key is in use for the whole account')
    const history = (await db.query<{ connected: boolean }>("SELECT connected_at IS NOT NULL AS connected FROM public.edupulse_provider_connections WHERE provider='anthropic'")).rows
    assert.deepEqual(history, [{ connected: true }, { connected: true }])

    // A second run changes nothing.
    const rows = async () => (await db.query('SELECT * FROM public.edupulse_provider_connections ORDER BY provider,connection_id')).rows
    const once = await rows()
    await migrate(severalKeys)
    await as(owner)
    assert.deepEqual(await rows(), once)

    // A change to a saved key stays on that key: the same row, its name and its date, without the old problem.
    const claude = async () => (await db.query<{ length: number; label: string | null; last_error: unknown; connected: string }>("SELECT length(ciphertext),label,last_error,connected_at::text AS connected FROM public.edupulse_provider_connections WHERE connection_id='claude-a'")).rows
    await db.query(`UPDATE public.edupulse_provider_connections SET label='Claude key 1',method='key',last_error='{"code":"PROVIDER_CREDITS"}' WHERE connection_id='claude-a'`)
    const [named] = await claude()
    await save('anthropic', 'claude-a', 'c'.repeat(40_000))
    assert.deepEqual(await claude(), [{ length: 40_000, label: 'Claude key 1', last_error: null, connected: named!.connected }], 'a key with a long model list can be saved')
    assert.deepEqual(await active(), ['anthropic:claude-a'])

    // A finished request may refresh the record of a key without putting it in use, and never adds one.
    await save('anthropic', 'claude-b', sealed('refreshed'), false); await save('anthropic', 'claude-gone', sealed('late'), false)
    assert.deepEqual((await db.query("SELECT ciphertext FROM public.edupulse_provider_connections WHERE connection_id='claude-b'")).rows, [{ ciphertext: sealed('refreshed') }])
    assert.deepEqual(await saved(), ['anthropic:claude-a', 'anthropic:claude-b', 'gemini:gemini-old', 'openai:-'])
    assert.deepEqual(await active(), ['anthropic:claude-a'])

    const changedAt = async () => (await db.query("SELECT connection_id,updated_at::text FROM public.edupulse_provider_connections ORDER BY 1")).rows
    const untouched = await changedAt()
    await db.query("SELECT public.edupulse_use_provider_key('claude-b')")
    assert.deepEqual(await active(), ['anthropic:claude-b'])
    assert.deepEqual(await changedAt(), untouched, 'using a key is not a change to it')
    await assert.rejects(db.query("SELECT public.edupulse_use_provider_key('claude-gone')"), { code: 'P0002' })
    await assert.rejects(save('unsupported', 'unknown'), { code: '23514' })
    assert.deepEqual(await active(), ['anthropic:claude-b'], 'a refused change leaves the key in use')
  } finally { await db.close() }
})

test('disconnecting a key removes only that key, puts no other key in use and cannot be undone by an old cookie', async () => {
  const { db, migrate, as, save, active, saved } = await providerDatabase()
  try {
    await migrate(severalKeys)
    await as(owner)
    await save('gemini', 'gemini-a'); await save('anthropic', 'claude-a'); await save('anthropic', 'claude-b')
    const disconnect = (id: string) => db.query('SELECT public.edupulse_disconnect_provider_key($1)', [id])
    const importCookie = () => db.query("SELECT public.edupulse_import_provider('anthropic',$1,'cookie')", [sealed('cookie')])
    await disconnect('claude-b')
    assert.deepEqual(await saved(), ['anthropic:claude-a', 'gemini:gemini-a'])
    assert.deepEqual(await active(), [], 'no other key takes over by itself')
    await disconnect('claude-b'); await importCookie()
    assert.deepEqual(await saved(), ['anthropic:claude-a', 'gemini:gemini-a'], 'an unknown key and an old cookie change nothing')
    await disconnect('claude-a')
    assert.deepEqual(await saved(), ['anthropic:-', 'gemini:gemini-a'], 'the last key of a provider leaves a marker')
    await save('anthropic', 'claude-c')
    assert.deepEqual(await saved(), ['anthropic:claude-c', 'gemini:gemini-a'], 'a new key takes the place of the marker')

    await save('anthropic', 'claude-d')
    await db.query("SELECT public.edupulse_disconnect_provider('anthropic')")
    assert.deepEqual(await saved(), ['anthropic:-', 'gemini:gemini-a'], 'disconnecting a provider removes all of its keys')
    await save('anthropic', 'claude-e'); await save('anthropic', 'claude-f')
    await db.query("SELECT public.edupulse_disconnect_provider('groq')")
    await db.query('SELECT public.edupulse_disconnect_provider()'); await db.query('SELECT public.edupulse_disconnect_provider()')
    assert.deepEqual(await saved(), ['anthropic:-', 'gemini:-', 'groq:-'])
    await importCookie()
    assert.deepEqual(await saved(), ['anthropic:-', 'gemini:-', 'groq:-'])
  } finally { await db.close() }
})

test('saved keys have limits, stay private to their account and refuse signed-out callers', async () => {
  const { db, migrate, as, save, active, saved } = await providerDatabase()
  try {
    await migrate(severalKeys)
    await as(owner)
    for (let index = 1; index <= 10; index++) await save('anthropic', `claude-${index}`)
    await assert.rejects(save('anthropic', 'claude-11'), { code: '22023' })
    assert.deepEqual(await active(), ['anthropic:claude-10'], 'a refused 11th key leaves the key in use')
    await save('anthropic', 'claude-3', sealed('changed')); await save('gemini', 'gemini-a')
    assert.equal((await saved()).length, 11, 'a saved key can still change, and another provider has its own limit')
    const describe = (assignment: string) => db.query(`UPDATE public.edupulse_provider_connections SET ${assignment} WHERE connection_id='gemini-a'`)
    await describe(`label='${'n'.repeat(60)}',account_name='${'a'.repeat(120)}',method='sign-in',last_error='{"code":"PROVIDER_AUTH","message":"Refused","at":"2026-12-29T00:00:00Z"}'`)
    for (const refused of ["label=''", `label='${'n'.repeat(61)}'`, `account_name='${'a'.repeat(121)}'`, "method='oauth'", `last_error=to_jsonb('${'e'.repeat(800)}'::text)`, `ciphertext='${'c'.repeat(39)}'`]) await assert.rejects(describe(refused), { code: '23514' }, refused.slice(0, 20))
    await assert.rejects(db.query("UPDATE public.edupulse_provider_connections SET active=true WHERE connection_id='claude-1'"), { code: '23505' }, 'the table itself allows one key in use')

    await as(other)
    assert.deepEqual(await saved(), [])
    await assert.rejects(db.query("SELECT public.edupulse_use_provider_key('gemini-a')"), { code: 'P0002' })
    await db.query("SELECT public.edupulse_disconnect_provider_key('gemini-a')"); await describe("label='Taken'")
    await save('anthropic', 'claude-1')
    assert.deepEqual(await saved(), ['anthropic:claude-1'])
    await as(owner)
    assert.equal((await saved()).length, 11, "another account can neither use, name nor remove these keys")

    await db.exec('RESET ROLE; SET ROLE anon')
    for (const call of ["edupulse_save_provider('gemini','x','y')", "edupulse_import_provider('gemini','x','y')", 'edupulse_disconnect_provider()', "edupulse_use_provider_key('gemini-a')", "edupulse_disconnect_provider_key('gemini-a')"]) await assert.rejects(db.query(`SELECT public.${call}`), { code: '42501' }, call)
    await assert.rejects(db.query('SELECT * FROM public.edupulse_provider_connections'), { code: '42501' })
  } finally { await db.close() }
})
