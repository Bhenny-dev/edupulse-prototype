import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readWorkspace, saveWorkspace, workspaceInput } from '../server/workspace.js'
import { localDb } from '../server/database.js'
import { handleRequest } from '../server/http.js'
import type { Identity } from '../server/contracts.js'
import { semesterDatabase } from './semester-fixture'

const empty = { syllabi: [], content: {}, registrations: [] }

test('verified Admin reads a selected workspace revision without its document when the revision matches', async t => {
  const { db, ids, as } = await semesterDatabase()
  try {
    await db.exec(await readFile('supabase/migrations/20261227070910_conditional_support_workspace.sql', 'utf8'))
    await as(0)
    const data = { ...empty, marker: 'sample document body '.repeat(1000) }
    await db.query('SELECT public.edupulse_save_workspace(0,$1::jsonb)', [JSON.stringify(data)])
    const read = async (known?: number) => (await db.query<{ result: Record<string, any> | null }>(
      "SELECT public.edupulse_support_action($1,'workspace.read',$2::jsonb) result", [ids[0], JSON.stringify({ known })])).rows[0].result
    await as(4)
    const unchanged = await read(1)
    const changed = await read(2)
    assert.deepEqual(unchanged, { unchanged: true, revision: 1, updated_at: changed?.updated_at, data: null })
    assert.deepEqual(changed?.data, data)
    assert.deepEqual(await read(), changed)
    const before = Buffer.byteLength(JSON.stringify(changed))
    const after = Buffer.byteLength(JSON.stringify(unchanged))
    assert.ok(after < before / 2)
    t.diagnostic(`Delegated workspace fixture: ${before} bytes for the document and ${after} bytes for the matching revision`)
    assert.equal((await db.query<{ actor: string }>('SELECT auth.uid()::text actor')).rows[0].actor, ids[4])
    await as(2)
    await assert.rejects(read(1), { code: '42501' })
  } finally { await db.close() }
})

// A background check names the revision it already holds. When that is still the current one, the
// answer carries no document: only the revision column is read and nothing large is sent.
test('a workspace read that names the current revision is answered without the document', async () => {
  const hosted = process.env.VERCEL
  delete process.env.VERCEL // This suite exercises the local runtime, also during a hosted build.
  process.env.AI_VECTOR_STORE = 'local'
  process.env.AI_DATA_DIR = join(await mkdtemp(join(tmpdir(), 'edupulse-workspace-known-')), 'db')
  const owner: Identity = { id: 'known-owner', role: 'instructor', local: true }
  try {
    assert.equal((await saveWorkspace(owner, workspaceInput.parse({ revision: 0, data: empty }))).revision, 1)
    const same = await readWorkspace(owner, 1)
    assert.deepEqual({ revision: same.revision, data: same.data, unchanged: same.unchanged }, { revision: 1, data: null, unchanged: true })
    assert.ok(same.updated_at, 'the answer still says when the workspace last changed')

    assert.equal((await saveWorkspace(owner, workspaceInput.parse({ revision: 1, data: empty }))).revision, 2)
    for (const known of [1, 5, undefined]) {
      const full = await readWorkspace(owner, known)
      assert.equal(full.revision, 2, `known ${known}: the current revision is returned`)
      assert.ok(full.data, `known ${known}: with the document`)
      assert.equal(full.unchanged, undefined)
    }
    // A revision belongs to its owner: naming 2 for someone whose workspace is at 0 is not "unchanged" data.
    const other = await readWorkspace({ ...owner, id: 'someone-else' }, 2)
    assert.equal(other.revision, 0)
    assert.equal(other.unchanged, undefined)

    // Through the route a whole number is read as the revision; anything else is ignored.
    process.env.LOCAL_WORKSPACE_MODE = 'true'
    const put = await handleRequest(new Request('http://localhost/api/ai?action=workspace', { method: 'PUT', body: JSON.stringify({ revision: 0, data: empty }) }))
    assert.equal(put.status, 200)
    const unchanged = await (await handleRequest(new Request('http://localhost/api/ai?action=workspace&known=1'))).json()
    assert.equal(unchanged.unchanged, true)
    assert.equal(unchanged.data, null)
    for (const known of ['0', 'abc', '1e3', '-1', '']) {
      const body = await (await handleRequest(new Request(`http://localhost/api/ai?action=workspace&known=${known}`))).json()
      assert.equal(body.revision, 1, `known=${known}`)
      assert.ok(body.data, `known=${known} returns the document`)
    }
    delete process.env.LOCAL_WORKSPACE_MODE
  } finally { delete process.env.LOCAL_WORKSPACE_MODE; await (await localDb()).close(); if (hosted !== undefined) process.env.VERCEL = hosted }
})
