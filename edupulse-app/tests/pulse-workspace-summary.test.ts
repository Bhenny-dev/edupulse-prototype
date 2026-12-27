import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { authorizedAccountContext } from '../server/domains/accountContext'
import { semesterDatabase } from './semester-fixture'

const summary = { revision: 1, syllabusCount: 13, itemCount: 1, syllabi: [] as object[] }

test('the workspace-only Pulse intent requests the small summary as the signed-in account', async t => {
  const names = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'] as const
  const previous = names.map(name => process.env[name])
  t.after(() => names.forEach((name, index) => {
    if (previous[index] === undefined) delete process.env[name]
    else process.env[name] = previous[index]
  }))
  process.env.SUPABASE_URL = 'https://workspace-summary.example.invalid'
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_synthetic'
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (value: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(value))
    assert.equal(url.origin, 'https://workspace-summary.example.invalid')
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer synthetic-owner-token')
    calls.push(url.pathname)
    return Response.json({
      ...summary, syllabi: [{ courseCode: 'SYN 1', courseTitle: 'Programming', status: 'drafted', weeks: 2 }]
    })
  })
  const result = await authorizedAccountContext({ id: 'sample', role: 'instructor', local: false, token: 'synthetic-owner-token', name: 'Sample Instructor' }, 'Show my syllabi')
  assert.deepEqual(calls, ['/rest/v1/rpc/edupulse_workspace_summary'])
  assert.match(result.evidence[0]!.text, /13 syllabi and 1 authored item\./)
  assert.match(result.evidence[0]!.text, /SYN 1 Programming; status drafted; 2 outline weeks/)
  assert.doesNotMatch(result.evidence[0]!.text, /assessment attempts|accessible courses/)
})

test('Pulse summary counts all owned items and applies the same bounded read in verified support', async t => {
  const { db, ids, as } = await semesterDatabase()
  try {
    for (const name of ['20261128102811_page_management_admin_support', '20261227064700_management_home_projection',
      '20261227070910_conditional_support_workspace', '20261227114629_pulse_workspace_summary']) {
      await db.exec(await readFile(`supabase/migrations/${name}.sql`, 'utf8'))
    }
    await as(0)
    const data = {
      syllabi: Array.from({ length: 13 }, (_, index) => ({
        id: `sample-${index}`, courseCode: `SYN ${index}`, courseTitle: `Programming ${index}`,
        status: 'drafted', version: 1, instructorId: ids[0], courseOutline: [{ week: 1, contents: ['Private detail '.repeat(250)] }]
      })),
      content: { 'item-one': { type: 'material', status: 'draft', content: { title: 'Private unpublished text'.repeat(250) } } },
      registrations: []
    }
    await db.query('SELECT public.edupulse_save_workspace(0,$1::jsonb)', [JSON.stringify(data)])
    const read = async () => (await db.query<{ result: typeof summary }>('SELECT public.edupulse_workspace_summary() result')).rows[0].result
    const direct = await read()
    assert.equal(direct.syllabusCount, 13)
    assert.equal(direct.itemCount, 1)
    assert.equal(direct.syllabi.length, 12)
    assert.deepEqual(direct.syllabi[0], { courseCode: 'SYN 0', courseTitle: 'Programming 0', status: 'drafted', weeks: 1 })
    assert.doesNotMatch(JSON.stringify(direct), /Private detail|Private unpublished text/)
    t.diagnostic(`Synthetic workspace ${Buffer.byteLength(JSON.stringify(data))} bytes, summary ${Buffer.byteLength(JSON.stringify(direct))} bytes`)
    await as(1)
    assert.deepEqual(await read(), { revision: 0, syllabusCount: 0, itemCount: 0, syllabi: [] })
    await as(3)
    await assert.rejects(read(), { code: '42501' })
    await as(4)
    assert.deepEqual((await db.query<{ result: typeof summary }>(
      "SELECT public.edupulse_support_action($1,'workspace.summary','{}') result", [ids[0]])).rows[0].result, direct)
    assert.equal((await db.query<{ id: string }>('SELECT auth.uid()::text id')).rows[0].id, ids[4])
  } finally { await db.close() }
})
