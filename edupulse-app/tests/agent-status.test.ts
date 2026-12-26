import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('the recent agent run RPC returns only the caller account latest privacy-safe report', async () => {
  const db = new PGlite()
  const actor = '11111111-1111-4111-8111-111111111111'
  const other = '22222222-2222-4222-8222-222222222222'
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_app_meta_data jsonb NOT NULL DEFAULT '{}');
      CREATE TABLE auth.identities(user_id uuid,provider text);
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
      GRANT USAGE ON SCHEMA auth TO authenticated,anon;
      INSERT INTO auth.users(id,email) VALUES ('${actor}','actor@example.invalid'),('${other}','other@example.invalid');`)
    await db.exec(await readFile('supabase/migrations/20261004073000_agent_runs_tracking.sql', 'utf8'))
    await db.exec(await readFile('supabase/migrations/20261225130000_account_recent_agent_run.sql', 'utf8'))
    const report = JSON.stringify([{ agent: 'Writer', operation: 'invoke_agent', steps: 1, ms: 15, status: 'done', goalMet: true }])
    await db.query(`INSERT INTO public.edupulse_agent_runs(id,actor_id,actor_role,workflow,task,outcome,agents,duration_ms,occurred_at)
      VALUES ('11111111-aaaa-4111-8111-111111111111',$1,'instructor','chat','answer','answered',$2::jsonb,125,'2026-12-25T10:00:00Z'),
             ('22222222-aaaa-4222-8222-222222222222',$1,'instructor','courseware','courseware','answered',$2::jsonb,250,'2026-12-25T11:00:00Z'),
             ('33333333-aaaa-4333-8333-333333333333',$3,'student','chat','answer','answered','[]'::jsonb,375,'2026-12-25T12:00:00Z')`, [actor, report, other])

    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [actor])
    await db.exec('SET ROLE authenticated')
    const own = await db.query<{ result: { id: string; agents: unknown[]; workflow: string } }>('SELECT public.edupulse_my_recent_agent_run() AS result')
    assert.equal(own.rows[0]!.result.id, '22222222-aaaa-4222-8222-222222222222')
    assert.equal(own.rows[0]!.result.workflow, 'courseware')
    assert.deepEqual(own.rows[0]!.result.agents, JSON.parse(report))
    await assert.rejects(db.query('SELECT * FROM public.edupulse_agent_runs'), { code: '42501' })

    await db.exec('RESET ROLE')
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [other])
    await db.exec('SET ROLE authenticated')
    const otherOwn = await db.query<{ result: { id: string } }>('SELECT public.edupulse_my_recent_agent_run() AS result')
    assert.equal(otherOwn.rows[0]!.result.id, '33333333-aaaa-4333-8333-333333333333')
  } finally { await db.close() }
})
