import test from 'node:test'
import assert from 'node:assert/strict'
import { classProposal } from '../src/agents/classProposals.js'
import { classStep, settingChanges } from '../src/utils/classSteps.js'
import { NO_FINISHED_WEEKS } from '../src/utils/finishedWeeks.js'

const now = new Date(2026, 11, 30, 10, 0)
const questions = Array.from({ length: 4 }, (_, index) => ({ id: `q${index + 1}`, type: 'true_false', text: `Statement ${index + 1}`, options: ['True', 'False'], correctIndex: 0 }))
const klass = (code: string, title: string, semester = '2nd Semester', academicYear = '2026-2027') => ({ id: `${code}~${academicYear}~${semester}`, code, title, units: '3', year: '2', semester, academicYear, blocks: ['A', 'B'], courseIds: [], syllabus: { id: `s-${code}`, courseCode: code, status: 'active', courseOutline: [1, 2, 3].map(week => ({ week, contents: [`Topic ${week}`], ilos: 'Explain it.' })) } })
const it204 = klass('IT 204', 'Information Management'), it103 = klass('IT 103', 'Quantitative Methods')
const item = (id: string, type: string, title: string, content: Record<string, unknown>, status = 'draft', dates = {}) => ({ id, syllabusId: 's-IT 204', week: 2, type, status, content: { title, ...content }, ...dates })
const quiz = item('q2', 'assessment', 'Functions quiz', { questions }), lesson = item('m2', 'material', 'Functions lesson', { sections: [{ heading: 'One', body: 'Text' }] }, 'published')
const ask = (message: string, options: Record<string, unknown> = {}) => classProposal(message, { role: 'instructor', classes: [it204, it103] as never, items: [quiz, lesson] as never, now, ...options }) as Record<string, any> | null

test('a class command becomes a card that holds ids and values, never the records', () => {
  assert.deepEqual(ask('Mark the IT 204 week 2 quiz checked'), { type: 'class-command', command: 'check', classId: it204.id, term: '2026-2027|2nd Semester', itemId: 'q2', text: 'Mark checked: Functions quiz (IT 204, Week 2)' })
  assert.deepEqual(ask('Set the time limit of the IT 204 week 2 quiz to 30 minutes and deliver it'), { type: 'class-command', command: 'settings', classId: it204.id, term: '2026-2027|2nd Semester', itemId: 'q2', text: 'Delivery settings: Functions quiz (IT 204, Week 2)', values: { minutes: 30 }, more: true })
  assert.deepEqual(ask('Announce to IT 204 block A that our next meeting is online'), { type: 'class-command', command: 'announce', classId: it204.id, term: '2026-2027|2nd Semester', text: 'Post announcement: IT 204', body: 'Our next meeting is online', block: 'A' })
  assert.deepEqual(ask('Add a week to IT 204 about file handling'), { type: 'class-command', command: 'add-week', classId: it204.id, term: '2026-2027|2nd Semester', text: 'Add teaching week: IT 204', topic: 'File handling', week: null })
})

test('what is missing is asked for, and an item that does not exist yet can be drafted', () => {
  const which = ask('Mark the week 2 quiz checked')!
  assert.equal(which.type, 'class-choices')
  assert.equal(which.text, 'Which class?')
  assert.equal(ask(which.message, { pick: which.choices[0].pick })!.itemId, 'q2')
  assert.deepEqual(ask('Mark the IT 204 week 3 quiz checked'), { type: 'class-choices', text: 'IT 204 week 3 has no assessment yet.', message: 'Mark the IT 204 week 3 quiz checked', choices: [{ label: 'Generate drafts', message: 'Generate week 3 for IT 204' }] })
  assert.deepEqual(ask('Publish the CS 999 week 2 quiz'), { type: 'notice', text: 'CS 999 is not one of your classes this semester.' })
})

test('generating keeps its own card, and a request that names no class stays a question to the chat', () => {
  assert.deepEqual(ask('Generate week 2 for IT 204'), { type: 'generate-week', courseCode: 'IT 204', week: 2, request: 'Generate week 2 for IT 204' })
  assert.equal(ask('Create a quiz about loops', { classes: [it204] }), null)
  assert.equal(ask('Generate week 3 of the syllabus outline for IT 204'), null)
})

test('a change to the text of an item is prepared in its own card, and in the open form when the item is open', () => {
  const card = { type: 'class-change', classId: it204.id, term: '2026-2027|2nd Semester' }, open = { instance: 'e1', kind: 'content', label: 'Functions quiz', data: { _storeId: 'q2', questions } }
  const harder = 'Make question 3 of the IT 204 week 2 quiz harder', again = 'Regenerate the IT 204 week 2 quiz with 20 questions'
  assert.deepEqual(ask(harder), { ...card, command: 'change-items', itemId: 'q2', text: 'Change with AI: Functions quiz (IT 204, Week 2)', request: harder, change: { command: 'rewrite', targets: [2] } })
  assert.deepEqual(ask('Remove question 4 of the IT 204 week 2 quiz'), { ...card, command: 'remove-items', itemId: 'q2', text: 'Remove from this item: Functions quiz (IT 204, Week 2)', request: 'Remove question 4 of the IT 204 week 2 quiz', change: { command: 'remove', targets: [3] } })
  assert.deepEqual(ask(again), { ...card, command: 'regenerate', itemId: 'q2', text: 'Write it all again: Functions quiz (IT 204, Week 2)', request: again, count: 20 })
  assert.equal(ask(harder, { editor: open }), null, 'the open form takes the change')
  assert.equal(ask(again, { editor: open })!.type, 'class-change')
  assert.deepEqual(ask(again, { editor: { ...open, data: { _storeId: 'q2', questions: questions.slice(1) } } }), { type: 'notice', text: 'Save or cancel your open edits first.' })
})

test('a question about a source is answered from the record, also in a view-only semester and beside open edits', () => {
  const card = { type: 'class-source', classId: it204.id, term: '2026-2027|2nd Semester', itemId: 'q2' }, from = 'Where is question 3 of the IT 204 week 2 quiz from?'
  assert.deepEqual(ask(from), { ...card, position: 2 })
  assert.deepEqual(ask('Where is the IT 204 week 2 quiz from?'), card)
  assert.deepEqual(ask(from, { editor: { instance: 'e1', kind: 'content', label: 'Functions quiz', data: { _storeId: 'q2', questions: [] } } }), { ...card, position: 2 })
  assert.equal(ask(from, { classes: [klass('IT 204', 'Information Management', '2nd Semester', '2025-2026')] })!.type, 'class-source')
  for (const role of ['dean', 'associate_dean', 'student', 'admin']) assert.equal(ask(from, { role, classes: [], items: [] }), null, role)
})

test('questions about the system and page requests keep the path they had', () => {
  for (const message of ['Open the Syllabus page', 'How do I publish a quiz?']) assert.equal(ask(message), null, message)
})

test('open edits come first, and an open syllabus keeps its own edits', () => {
  const editor = (data: Record<string, unknown>) => ({ instance: 'e1', kind: 'content', label: 'Functions quiz', data })
  assert.equal(ask('Mark the IT 204 week 2 quiz checked', { editor: editor({ _storeId: 'q2', questions }) })!.type, 'class-command')
  assert.deepEqual(ask('Mark the IT 204 week 2 quiz checked', { editor: editor({ _storeId: 'q2', questions: questions.slice(1) }) }), { type: 'notice', text: 'Save or cancel your open edits first.' })
  assert.equal(ask('Mark the IT 204 week 2 quiz checked', { editor: editor({ _storeId: 'other', questions: [] }) })!.type, 'class-command', 'edits of another item do not stop this one')
  const syllabus = { instance: 'e2', kind: 'syllabus', label: 'IT 204', data: {} }
  assert.equal(ask('Add a week to IT 204 about file handling', { editor: syllabus }), null)
  assert.equal(ask('Mark the IT 204 week 2 quiz checked', { editor: syllabus })!.type, 'class-command')
})

test('only the assigned instructor changes class content, and only in an open semester', () => {
  for (const role of ['dean', 'associate_dean', 'student', 'admin']) {
    assert.deepEqual(ask('Publish the IT 204 week 2 quiz', { role, classes: [], items: [] }), { type: 'notice', text: 'Only the assigned instructor can change class content.' }, role)
    assert.equal(ask('Make me a practice quiz about loops', { role, classes: [], items: [] }), null, role)
  }
  const past = klass('IT 204', 'Information Management', '2nd Semester', '2025-2026')
  assert.deepEqual(ask('Mark the week 2 quiz checked', { classes: [past] }), { type: 'notice', text: 'IT 204 belongs to a semester that is view-only, so nothing in it can change.' })
})

const state = (status: string, extra: Record<string, unknown> = {}) => ({ item: { ...quiz, status } as never, finished: NO_FINISHED_WEEKS, syllabusActive: true, scheduled: true, blocksPath: '/blocks', ...extra })
const step = (...input: Parameters<typeof classStep>) => { const result = classStep(...input); return 'blocked' in result ? result.blocked : `${result.first ? 'first ' : ''}${result.action}` }
test('a card offers the step that has to come first, then the command itself', () => {
  assert.equal(step('deliver', state('hidden')), 'first revise')
  assert.equal(step('deliver', state('draft')), 'first check')
  assert.equal(step('deliver', state('checked')), 'deliver')
  assert.equal(step('settings', state('published')), 'first revise')
  assert.equal(step('settings', state('draft')), 'settings')
  assert.equal(step('remove-draft', state('published')), 'first revise')
  assert.equal(step('check', state('hidden')), 'first revise')
  assert.equal(step('hide', state('published')), 'hide')
  assert.equal(step('revise', state('hidden')), 'revise')
})
test('a card says why nothing can be saved', () => {
  assert.equal(step('check', state('checked')), 'It is already marked checked.')
  assert.equal(step('deliver', state('published')), 'It is already delivered to students.')
  assert.equal(step('hide', state('draft')), 'It is not delivered, so students cannot see it.')
  assert.match(step('deliver', state('checked', { scheduled: false })), /^Set an opening date and class start for this week in Block sections/)
  assert.match(step('deliver', state('draft', { syllabusActive: false })), /^The syllabus of this class is not active/)
  assert.equal(step('check', { ...state('draft'), item: undefined }), 'This item is no longer in the class. Ask again to choose another one.')
  const finished = new Map([[2, { week: 2, block: 'A', since: '2026-12-01T00:00:00Z', next: 3 }]])
  assert.match(step('remove-draft', state('draft', { finished })), /^Week 2 is finished/)
  assert.match(step('settings', state('published', { finished })), /^Week 2 is finished/)
  assert.equal(step('check', state('draft', { finished })), 'check', 'as on the class page, a finished week can still be checked')
})

test('delivery values are shown as they are and as they will be, with what follows from them', () => {
  const checked = { ...quiz, status: 'checked', content: { ...quiz.content, assessmentPolicy: { durationSeconds: 1200, maxAttempts: 1 } } } as never
  assert.deepEqual(settingChanges(checked, { minutes: 30, attempts: 1 }), { rows: [{ label: 'Time limit', from: '20 minutes', to: '30 minutes' }, { label: 'Allowed attempts', from: '1', to: '1' }], notes: ['It returns to draft and needs checking again.'] })
  assert.deepEqual(settingChanges(checked, { minutes: 20 }).notes, [], 'the same limit changes nothing')
  const due = settingChanges(checked, { dueAt: new Date(2027, 0, 20, 17).toISOString() })
  assert.equal(due.rows[0].from, 'not set')
  assert.match(due.rows[0].to, /Jan 20, 2027/)
  assert.deepEqual(due.notes, ['A block’s class window can close it earlier.'])
  assert.deepEqual(settingChanges({ ...(checked as object), releaseAt: '2027-01-01T00:00:00Z' } as never, { dueAt: '2027-01-20T09:00:00Z' }).notes, [])
})
