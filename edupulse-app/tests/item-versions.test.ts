import assert from 'node:assert/strict'
import test from 'node:test'
import { passageKey } from '../src/lib/rag/draftPassages.js'
import { keepSettings, restoreVersion, trimVersions, withVersion, VERSION_BYTES } from '../src/utils/itemVersions.js'

const question = (text: string) => ({ text, options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanation: 'A variable names a value.' })
const quiz = (text: string) => {
  const item = question(text)
  return { title: 'Quiz', questions: [item], assessmentPolicy: { durationSeconds: 600, maxAttempts: 2 }, coverage: { materialIds: ['lesson'] },
    ai: { requestId: 'r1', provider: 'gemini', model: 'synthetic', passages: [{ key: passageKey(item), title: 'Variables', location: 'Page 1', quote: 'A variable names a value.', before: '', after: '' }],
      sources: [{ title: 'Variables', text: 'A variable names a value.', page: 1, retained: { id: 'kept' } }], trace: [{}], coverage: {}, parts: [], verification: {}, answerKey: [0] } }
}
const base = (status = 'draft') => ({ syllabi: [] as any[], content: { quiz: { week: 2, type: 'assessment', status, title: 'Quiz', dueAt: '2027-01-20T09:00:00.000Z', content: quiz('What does a variable name?') }, other: { week: 1, status: 'draft', title: 'Other', content: { title: 'Other' } } } as Record<string, any> })
const at = (minute: number) => new Date(Date.UTC(2026, 11, 30, 8, minute))
const entry = (value: ReturnType<typeof base>) => ({ id: 'quiz', ...value.content.quiz })

test('a version keeps the text and its passages, without the writer’s notes', () => {
  const value = base(), next = withVersion(value, 'quiz', 'Before "Harder" on question 1', at(0)), [version] = next.content.quiz.versions
  assert.deepEqual([version.note, version.savedAt, version.title], ['Before "Harder" on question 1', at(0).toISOString(), 'Quiz'])
  assert.deepEqual(Object.keys(version.content.ai).sort(), ['model', 'passages', 'provider', 'requestId'])
  assert.deepEqual([version.content.ai.passages[0].quote, version.content.ai.passages[0].retained], ['A variable names a value.', { id: 'kept' }], 'the saved reference moves into the passage')
  assert.equal(next.content.quiz.content, value.content.quiz.content, 'the current text is not touched'); assert.equal(next.content.other, value.content.other)
  assert.equal('versions' in value.content.quiz, false)
  assert.equal(withVersion(value, 'other', 'Before', at(0)).content.other.versions[0].content.title, 'Other')
})

test('an item keeps its three newest versions', () => {
  let value = base()
  for (let minute = 0; minute < 5; minute++) value = withVersion(value, 'quiz', `Change ${minute}`, at(minute))
  assert.deepEqual(value.content.quiz.versions.map((version: { note: string }) => version.note), ['Change 4', 'Change 3', 'Change 2'])
})

test('a full workspace drops its oldest versions first, never the newest one of the item just changed', () => {
  const big = (note: string, minute: number, size: number) => ({ id: note, savedAt: at(minute).toISOString(), note, title: '', content: { body: 'x'.repeat(size) } })
  const value = base(), notes = (next: ReturnType<typeof base>, id: string) => (next.content[id].versions || []).map((version: { note: string }) => version.note)
  value.content.quiz.versions = [big('quiz new', 3, 250_000), big('quiz old', 1, 250_000)]
  value.content.other.versions = [big('other new', 4, 250_000), big('other old', 0, 100_000)]
  const next = trimVersions(value, 'quiz')
  assert.deepEqual([notes(next, 'quiz'), notes(next, 'other')], [['quiz new'], ['other new']])
  value.content.quiz.versions = [big('alone', 0, VERSION_BYTES + 1)]
  const alone = trimVersions(value, 'quiz')
  assert.deepEqual([notes(alone, 'quiz'), 'versions' in alone.content.other], [['alone'], false])
  assert.equal(trimVersions(base(), 'quiz').content.quiz.title, 'Quiz')
})

test('restoring brings the old text back as a draft and keeps the text it replaces', () => {
  for (const status of ['draft', 'checked', 'published', 'hidden']) {
    const saved = withVersion(base(status), 'quiz', 'Before', at(0)), old = saved.content.quiz.content
    saved.content.quiz = { ...saved.content.quiz, title: 'New quiz', content: { ...quiz('Which value changes?'), title: 'New quiz', assessmentPolicy: { durationSeconds: 1200, maxAttempts: 1 }, attachments: [{ name: 'notes.pdf' }] } }
    const next = restoreVersion(saved, { entry: entry(saved), versionId: saved.content.quiz.versions[0].id, now: at(5) }), item = next.content.quiz
    assert.deepEqual([item.status, item.title, item.content.title, item.content.questions], ['draft', 'Quiz', 'Quiz', old.questions])
    assert.deepEqual([item.content.assessmentPolicy, item.content.attachments, item.dueAt], [{ durationSeconds: 1200, maxAttempts: 1 }, [{ name: 'notes.pdf' }], '2027-01-20T09:00:00.000Z'], 'dates, limits and files stay as they are now')
    assert.deepEqual(item.versions.map((version: { title: string; note: string }) => [version.title, version.note]), [['New quiz', 'Replaced by an earlier version']])
  }
})

test('a stale copy, an unknown version and a finished week are refused', () => {
  const saved = withVersion(base(), 'quiz', 'Before', at(0)), versionId = saved.content.quiz.versions[0].id, message = 'This content changed. Reopen the current copy before editing.'
  assert.throws(() => restoreVersion(saved, { entry: { ...entry(saved), content: { title: 'Seen earlier' } }, versionId }), { message })
  assert.throws(() => restoreVersion(saved, { entry: { ...entry(saved), status: 'checked' }, versionId }), { message })
  assert.throws(() => restoreVersion(saved, { entry: entry(saved), versionId: 'unknown' }), { message })
  const finished = new Map([[2, { week: 2, block: 'A', since: '2026-12-21T00:00:00.000Z', next: 3 }]])
  assert.throws(() => restoreVersion(saved, { entry: entry(saved), versionId, finished }), /Week 2 is finished/)
})

test('new text takes the settings the item has now', () => {
  assert.deepEqual(keepSettings({ title: 'Now', teachingOrder: 1024, submissionBin: true }, { title: 'Next', teachingOrder: 1, attachments: [] }), { title: 'Next', teachingOrder: 1024, submissionBin: true })
})
