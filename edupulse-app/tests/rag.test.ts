import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Identity } from '../server/contracts.js'
import { makePdf } from './fixtures.js'

// Real account-scoped PostgreSQL full-text search: no local inference model.
const hosted = process.env.VERCEL
delete process.env.VERCEL
process.env.AI_VECTOR_STORE = 'local'
process.env.AI_DATA_DIR = join(await mkdtemp(join(tmpdir(), 'edupulse-rag-')), 'db')
const { countLibraryDocuments, ingest, listDocuments, localDb } = await import('../server/database.js')
const { searchSources, research } = await import('../server/rag/search.js')
const { findReferences } = await import('../server/external/references.js')
const { handleRequest } = await import('../server/http.js')
const owner: Identity = { id: 'rag-instructor', role: 'instructor', local: true }
const stranger: Identity = { id: 'other-instructor', role: 'instructor', local: true }
const signal = () => AbortSignal.timeout(120000)
test.after(async () => { await (await localDb()).close(); if (hosted !== undefined) process.env.VERCEL = hosted })

let flowId = ''
test('documents are indexed without model inference and found by keyword search', async () => {
  const flow = await ingest(owner, { title: 'EduPulse flow specification', text: await readFile('docs/FLOW_SPEC.md', 'utf8'), sourceType: 'markdown' }, signal())
  flowId = flow.id
  assert.equal(flow.duplicate, false); assert.ok(flow.chunks >= 8); assert.ok(flow.sections >= 5)
  assert.deepEqual(flow.stages.map(s => s.name), ['clean', 'evaluate', 'chunk', 'index']); assert.equal(flow.searchMode, 'keyword')
  await ingest(owner, { title: 'Syllabus ingestion specification', text: (await readFile('docs/SYLLABUS_INGESTION_SPEC.md', 'utf8')).slice(0, 30000), sourceType: 'markdown' }, signal())
  const paged = await ingest(owner, { title: 'Loop lecture', text: '[[Page 1]]\nA bounded loop repeats a fixed number of times.\n[[Page 2]]\nA sentinel loop stops when the input equals a special marker value such as -1.', sourceType: 'pdf' }, signal())
  assert.equal(paged.pages, 2)
  assert.equal((await ingest(owner, { title: 'EduPulse flow specification', text: await readFile('docs/FLOW_SPEC.md', 'utf8'), sourceType: 'markdown' }, signal())).duplicate, true)

  const { evidence } = await searchSources(owner, 'Who loads courses to instructors and can AI finalize the assignment?', {}, signal())
  const top = evidence.filter(e => e.origin === 'private').slice(0, 3)
  assert.ok(top.some(e => e.title === 'EduPulse flow specification' && /Course loading/.test(e.section || '')), JSON.stringify(top.map(e => [e.title, e.section])))
  const sentinel = (await searchSources(owner, 'What value stops a sentinel loop?', {}, signal())).evidence.find(e => e.title === 'Loop lecture')!
  assert.equal(sentinel.page, 2); assert.equal(sentinel.method, 'keyword')
  assert.equal(await countLibraryDocuments(owner), 3)
  assert.equal(await countLibraryDocuments(stranger), 0)
  const documents = await listDocuments(owner)
  assert.equal(documents.length, 3); assert.ok(documents.every(d => d.chunks > 0 && typeof d.quality.score === 'number'))
})

test('private search is owner-isolated and can be scoped to selected documents', async () => {
  assert.equal((await searchSources(stranger, 'course loading', { documentIds: [flowId] }, signal())).evidence.filter(e => e.origin === 'private').length, 0)
  const scoped = await searchSources(owner, 'course loading', { k: 10, documentIds: [flowId] }, signal())
  assert.ok(scoped.evidence.length > 0 && scoped.evidence.every(h => h.documentId === flowId))
  const guestHits = await searchSources({ id: 'public-guest', role: 'guest', local: false }, 'How do I publish courseware?', {}, signal())
  assert.ok(guestHits.evidence.length > 0 && guestHits.evidence.every(e => e.origin === 'public-guide'))
})

test('two selected documents each contribute evidence to a scoped comparison', async () => {
  const documents = await listDocuments(owner)
  const syllabusId = documents.find(d => d.title === 'Syllabus ingestion specification')!.id
  const scoped = await searchSources(owner, 'Compare course loading and syllabus ingestion procedures', { k: 2, documentIds: [flowId, syllabusId] }, signal())
  assert.deepEqual(new Set(scoped.evidence.map(e => e.documentId)), new Set([flowId, syllabusId]))
  assert.equal(scoped.evidence.length, 2)
})

test('legacy local vector columns are removed and keyword search remains usable', async () => {
  const pg = await localDb()
  const report = await ingest(owner, { title: 'Legacy note', text: 'Legacy note: laboratory reports are submitted through the learning portal every Friday afternoon.' }, signal())
  const columns = await pg.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_name='ai_chunks' AND column_name='embedding'")
  assert.equal(columns.rows.length, 0, 'old local embedding data is retired from the local database schema')
  assert.ok((await searchSources(owner, 'When are laboratory reports submitted?', { documentIds: [report.id] }, signal())).evidence.some(hit => hit.title === 'Legacy note'))
})

test('research service ranks keyword results against the main question', async () => {
  const { results } = await research(owner, ['examination weeks', 'courseware generation exam weeks'], 'Are exam weeks excluded from courseware generation?', undefined, signal())
  assert.equal(results.length, 2); assert.ok(results.every(r => r.evidence.every(e => typeof e.relevance === 'number')))
})

test('Librarian calls only allowlisted catalogs, rebuilds links and survives a failing catalog', async () => {
  const seen: { url: string; redirect?: RequestRedirect }[] = []
  const transport: typeof fetch = async (input, init) => {
    const url = String(input); seen.push({ url, redirect: init?.redirect })
    if (url.startsWith('https://openlibrary.org/')) return Response.json({ docs: [{ key: '/works/OL3509435W', title: 'Data structures and algorithms', author_name: ['Alfred V. Aho'], first_publish_year: 1983, publisher: ['Addison-Wesley'], isbn: ['0201000237'] }, { key: 'javascript:alert(1)', title: 'Injected' }] })
    return new Response('unavailable', { status: 503 })
  }
  const result = await findReferences('data structures', signal(), transport)
  assert.ok(seen.every(s => /^https:\/\/(openlibrary\.org|api\.openalex\.org)\//.test(s.url) && s.redirect === 'error'))
  assert.ok(result.references.some(r => r.url === 'https://openlibrary.org/works/OL3509435W' && r.identifier === 'ISBN 0201000237'))
  assert.ok(result.references.every(r => !/javascript:|<span/.test(r.url + r.summary + r.title)))
  assert.match(result.warning || '', /OpenAlex/); assert.ok(result.references.every(r => typeof r.relevance === 'number'))
})

test('upload and indexing endpoints extract in the sandbox, report quality and index reviewed text', async () => {
  process.env.LOCAL_WORKSPACE_MODE = 'true'
  try {
    const pdf = makePdf([['Grading policy: laboratory work counts for forty percent of the final grade.'], ['Late laboratory work loses ten percent per day.']])
    const extracted = await handleRequest(new Request('http://localhost/api/ai?action=extract', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent('grading policy.pdf') }, body: Buffer.from(pdf) }))
    assert.equal(extracted.status, 200)
    const report = await extracted.json()
    assert.equal(report.kind, 'pdf'); assert.equal(report.sandbox.mode, 'isolated-worker'); assert.match(report.text, /\[\[Page 2\]\]/)
    const indexed = await handleRequest(new Request('http://localhost/api/ai?action=documents', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Grading policy', text: report.text, sourceType: 'pdf', fileName: report.fileName }) }))
    assert.equal(indexed.status, 201)
    assert.equal((await indexed.json()).pages, 2)
    const mismatch = await handleRequest(new Request('http://localhost/api/ai?action=extract', { method: 'POST', headers: { 'X-File-Name': 'policy.docx' }, body: Buffer.from(pdf) }))
    assert.equal(mismatch.status, 422); assert.equal((await mismatch.json()).error.code, 'TYPE_MISMATCH')
    const health = await (await handleRequest(new Request('http://localhost/api/ai?action=health'))).json()
    assert.equal(health.version, '0.4.0'); assert(!('embeddings' in health.pipeline)); assert.ok(health.pipeline.agents.includes('Verifier'))
  } finally { delete process.env.LOCAL_WORKSPACE_MODE }
})
