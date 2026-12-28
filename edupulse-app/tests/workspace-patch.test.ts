import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handleRequest } from '../server/http.js'
import { localDb } from '../server/database.js'
import { patchWorkspace, workspacePatchInput } from '../server/workspace.js'
import type { Identity } from '../server/contracts.js'
import { emptyPatch, workspacePatch } from '../src/utils/workspacePatch'

const item = (body: string, status = 'draft') => ({ syllabusId: 'one', week: 1, type: 'material', status, content: { title: 'Lesson', sections: [{ heading: 'First', body }] } })
const base = { syllabi: [], registrations: [], content: { a: item('A'), b: item('B') } }

test('autosave names only what differs from the last confirmed copy', () => {
  const next = { ...base, content: { a: base.content.a, b: item('Changed'), c: item('New') } }
  assert.deepEqual(workspacePatch(base, next), { set: {}, items: { b: next.content.b, c: next.content.c }, remove: [] })
  assert.deepEqual(workspacePatch(base, { ...base, content: { a: base.content.a }, registrations: [{ courseCode: 'SYN 1' }] }), { set: { registrations: [{ courseCode: 'SYN 1' }] }, items: {}, remove: ['b'] })
  // The database returns object keys in another order; that is not a change.
  const { type, ...rest } = base.content.a
  assert.equal(emptyPatch(workspacePatch(base, { ...base, content: { ...base.content, a: { type, ...rest } } })!), true)
  assert.equal(workspacePatch(null, base), null, 'an unknown server copy needs the whole document')
  assert.equal(workspacePatch({ ...base, intake: { courses: [] } }, base), null, 'a removed list needs the whole document')
  assert.equal(workspacePatch(base, { ...base, unknown: true }), null)
})

test('a partial save keeps every other part, rejects stale and invalid changes, and returns no document', async () => {
  const hosted = process.env.VERCEL
  delete process.env.VERCEL
  process.env.AI_VECTOR_STORE = 'local'
  process.env.AI_DATA_DIR = join(await mkdtemp(join(tmpdir(), 'edupulse-workspace-patch-')), 'db')
  process.env.LOCAL_WORKSPACE_MODE = 'true'
  const put = (body: object) => handleRequest(new Request('http://localhost/api/ai?action=workspace', { method: 'PUT', body: JSON.stringify(body) }))
  const read = async () => (await handleRequest(new Request('http://localhost/api/ai?action=workspace'))).json()
  const patch = (parts: object) => ({ set: {}, items: {}, remove: [], ...parts })
  try {
    assert.equal((await put({ revision: 0, data: { ...base, registrations: [{ courseCode: 'SYN 1' }] } })).status, 200)
    assert.equal((await read()).partialSave, true)
    const saved = await put({ revision: 1, patch: patch({ items: { b: item('Changed') }, remove: ['a'] }) })
    assert.equal(saved.status, 200)
    const reply = await saved.json()
    assert.equal(reply.revision, 2); assert.equal('data' in reply, false)
    const { data } = await read()
    assert.deepEqual(Object.keys(data.content), ['b']); assert.equal(data.content.b.content.sections[0].body, 'Changed')
    assert.deepEqual(data.registrations, [{ courseCode: 'SYN 1' }], 'a list that was not sent stays')
    assert.equal((await put({ revision: 1, patch: patch({ items: { b: item('Stale') } }) })).status, 409)
    for (const parts of [{ items: { b: { week: 1 } } }, { set: { content: {} } }, { set: { syllabi: [{ id: 'x', courseCode: 'S', courseTitle: 'T', status: 'drafted' }, { id: 'x', courseCode: 'S', courseTitle: 'T', status: 'drafted' }] } }, { other: 1 }])
      assert.equal((await put({ revision: 2, patch: patch(parts) })).status, 400)
    assert.equal((await read()).revision, 2)
  } finally { delete process.env.LOCAL_WORKSPACE_MODE; await (await localDb()).close(); if (hosted !== undefined) process.env.VERCEL = hosted }
})

test('ordinary and selected-account saves send the same patch and report the same outcomes', async t => {
  const endpoint = 'https://workspace-patch.example.invalid', original = [process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, process.env.AI_VECTOR_STORE]
  Object.assign(process.env, { SUPABASE_URL: endpoint, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_workspace_patch', AI_VECTOR_STORE: 'supabase' })
  t.after(() => ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'AI_VECTOR_STORE'].forEach((key, index) => { if (original[index] === undefined) delete process.env[key]; else process.env[key] = original[index] }))
  const owner: Identity = { id: 'synthetic-instructor', role: 'instructor', token: 'synthetic-token', local: false }
  const delegated = { ...owner, supportActor: 'synthetic-admin' }
  const input = workspacePatchInput.parse({ revision: 4, patch: { set: {}, items: { a: item('Edited') }, remove: [] } })
  let failure: string | null = null
  const calls: { path: string; body: any }[] = []
  t.mock.method(globalThis, 'fetch', async (target: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ path: new URL(String(target)).pathname, body: JSON.parse(String(init?.body)) })
    return failure ? Response.json({ code: failure, message: 'Synthetic' }, { status: 400 }) : Response.json([{ revision: 5, updated_at: '2026-12-28T00:00:00Z', records_changed: false }])
  })
  for (const identity of [owner, delegated]) assert.deepEqual(await patchWorkspace(identity, input), { revision: 5, updated_at: '2026-12-28T00:00:00Z', mode: 'cloud', recordsChanged: false })
  assert.equal(calls[0].path, '/rest/v1/rpc/edupulse_patch_workspace')
  assert.deepEqual(calls[0].body, { expected_revision: 4, patch: input.patch })
  assert.deepEqual(calls[1].body, { subject: owner.id, operation: 'workspace.patch', input })
  for (const [code, status] of [['40001', 409], ['54000', 413], ['22023', 400]] as const) {
    failure = code
    for (const identity of [owner, delegated]) await assert.rejects(patchWorkspace(identity, input), { status })
  }
  calls.length = 0
  await assert.rejects(patchWorkspace({ ...owner, role: 'student' }, input), { status: 403 })
  assert.equal(calls.length, 0)
})
