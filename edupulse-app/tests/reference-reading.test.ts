import test from 'node:test'
import assert from 'node:assert/strict'
import { readSyllabusReferences } from '../src/lib/aiClient.js'
import { readingLabel, referenceReport } from '../src/lib/rag/syllabusReferences.js'

const reference = (title: string) => ({ kind: 'link' as const, title, url: `https://example.org/${title}`, authors: '', year: '', publisher: '' })
const names = ['open', 'broken', 'book', 'saved'], references = names.map(reference)
const snapshot = (id: string) => ({ id, created_at: '2026-12-29T00:00:00Z', versions: 1 })
type Command = { operation: string; id?: string; course?: string; refresh?: boolean; references?: { title: string }[] }
const reply = (json: unknown, status = 200) => new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } })
const refuse = (status: number, code: string, message: string, retryAfterSeconds?: number) => reply({ error: { code, message, retryAfterSeconds } }, status)

/** Answers the page's source requests; `answer` may replace one answer. */
function server(t: { after(task: () => void): void }, answer: (command: Command, count: number) => Response | void = () => {}) {
  const old = globalThis.fetch, commands: Command[] = []
  t.after(() => { globalThis.fetch = old })
  globalThis.fetch = async (_url, init) => {
    init?.signal?.throwIfAborted()
    const command = JSON.parse(String(init?.body)) as Command
    commands.push(command)
    const special = answer(command, commands.filter(item => item.operation === command.operation).length)
    if (special) return special
    if (command.operation === 'index') return reply({ indexed: true, documentId: 'd', duplicate: false, chunks: 1, searchMode: 'keyword' })
    return reply({ sources: command.references!.map(item => {
      const row = { reference: item, key: item.title }
      if (item.title === 'saved' || command.operation === 'read' && item.title === 'open') return { ...row, status: 'retained', snapshot: snapshot(item.title) }
      return command.operation === 'list' ? { ...row, status: 'unread' } : { ...row, status: 'retained', snapshot: snapshot(item.title), metadataOnly: true }
    }) })
  }
  return commands
}

test('the report names what can be read, what is only a book listing and what could not be opened', () => {
  const row = (title: string, value: object) => ({ reference: { title }, status: 'retained', ...value })
  const report = referenceReport([row('a', { snapshot: {} }), row('b', { snapshot: {} }), row('c', { snapshot: {}, metadataOnly: true }), row('d', { status: 'attachment-needed' }), row('e', { status: 'unavailable' })])
  assert.deepEqual([report.readable, report.listings, report.unopened], [['a', 'b'], ['c', 'd'], ['e']])
  assert.equal(report.text, '2 of 5 references can be read. 2 are book listings without text. 1 could not be opened.')
  assert.equal(referenceReport([row('a', { snapshot: {} })]).text, '1 of 1 reference can be read.')
  assert.deepEqual([readingLabel({ done: 0, total: 1 }), readingLabel({ done: 3, total: 8 })], ['Reading 1 reference (0 of 1)', 'Reading 8 references (3 of 8)'])
  assert.equal(referenceReport([row('c', { status: 'attachment-needed' }), row('a', { snapshot: {} })]).text, '1 of 2 references can be read. 1 is a book listing without text.')
})

test('every reference is read and indexed, and one that fails does not stop the others', async t => {
  const commands = server(t, command => command.operation === 'read' && command.references![0]!.title === 'broken' ? refuse(400, 'SOURCE_HTTP', 'The page answered 404.') : undefined)
  const steps: string[] = []
  const rows = await readSyllabusReferences({ syllabus: { courseCode: 'IT 204' }, references, onProgress: ({ done, total, sources }) => { steps.push(`${done}/${total}/${sources.length}`) } })
  assert.deepEqual(steps, ['0/4/0', '1/4/1', '2/4/2', '3/4/3', '4/4/4'])
  assert.deepEqual(rows.map(row => row.status), ['retained', 'unavailable', 'retained', 'retained'])
  assert.equal(rows[1]!.message, 'The page answered 404.')
  assert.equal(referenceReport(rows).text, '2 of 4 references can be read. 1 is a book listing without text. 1 could not be opened.')
  assert.deepEqual(commands.filter(command => command.operation === 'read').map(command => command.references![0]!.title), ['open', 'broken', 'book'], 'a retained reference is not read again')
  assert.deepEqual(commands.filter(command => command.operation === 'index').map(command => [command.id, command.course]), [['open', 'IT 204'], ['saved', 'IT 204']], 'a listing has no text to index')
})

test('a retained reference is read again only when asked, and a failed index is reported with the reference', async t => {
  const commands = server(t, command => command.operation === 'index' ? refuse(503, 'DATABASE_UNAVAILABLE', 'The index is busy.') : undefined)
  const rows = await readSyllabusReferences({ syllabus: {}, references: [reference('saved')], refresh: true })
  assert.deepEqual(commands.map(command => [command.operation, command.refresh]), [['list', undefined], ['read', true], ['index', undefined]])
  assert.equal(rows[0]!.message, 'Retained, but knowledge indexing failed: The index is busy.')
  assert.deepEqual(referenceReport(rows).readable, ['saved'])
})

test('a busy minute waits, and a problem that would meet every reference stops the reading', async t => {
  const busy = server(t, (command, count) => command.operation === 'read' && count === 1 ? refuse(429, 'RATE_LIMIT', 'Too many requests.', 0.01) : undefined)
  assert.equal((await readSyllabusReferences({ syllabus: {}, references: [reference('open')] }))[0]!.status, 'retained')
  assert.equal(busy.filter(command => command.operation === 'read').length, 2)
  const signedOut = server(t, command => command.operation === 'read' ? refuse(401, 'AUTH_REQUIRED', 'Sign in again.') : undefined)
  await assert.rejects(readSyllabusReferences({ syllabus: {}, references }), { code: 'AUTH_REQUIRED' })
  assert.equal(signedOut.filter(command => command.operation === 'read').length, 1)
})

test('stopping keeps what was read and asks for nothing more', async t => {
  const commands = server(t), controller = new AbortController(), read: number[] = []
  await assert.rejects(readSyllabusReferences({ syllabus: {}, references, signal: controller.signal, onProgress: ({ done }) => { read.push(done); if (done === 1) controller.abort() } }), { name: 'AbortError' })
  assert.deepEqual(read, [0, 1])
  assert.equal(commands.filter(command => command.operation === 'read').length, 1)
})
