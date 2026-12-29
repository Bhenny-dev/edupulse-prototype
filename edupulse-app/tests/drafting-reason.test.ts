import test from 'node:test'
import assert from 'node:assert/strict'
import { WORKSPACE_ROOM, draftingReason, draftingRoom, workspaceSize } from '../src/utils/draftingReason.js'

const week = (number: number) => ({ week: number, contents: ['Functions'], ilos: 'Write a function.' }), exam = { week: 9, contents: ['MIDTERM EXAMINATION'], assessments: 'Midterm examination' }
const syllabus = { courseOutline: [week(1), week(2), exam] }, open = { syllabus, finished: new Map(), missing: true, connected: true }

test('each reason names the next step', () => {
  assert.equal(draftingReason(open), null)
  assert.deepEqual(draftingReason({ ...open, readOnly: true }), { text: 'This semester is view-only. Choose 1st or 2nd Semester, AY 2026–2027 to draft.' })
  assert.deepEqual(draftingReason({ ...open, syllabus: null }), { text: 'Drafting needs the approved syllabus of this class.' })
  assert.deepEqual(draftingReason({ ...open, syllabus: { courseOutline: [exam] } }), { text: 'The syllabus has no teaching weeks yet.' })
  assert.deepEqual(draftingReason({ ...open, finished: new Set([1, 2]) }), { text: 'Every teaching week of this class is finished, so its content is locked.' }, 'an examination week does not count')
  assert.equal(draftingReason({ ...open, finished: new Set([1]) }), null)
  assert.deepEqual(draftingReason({ ...open, missing: false }), { text: 'Every open week already has its material and assessment.' })
  assert.deepEqual(draftingReason({ ...open, missing: false, week: 2 }), { text: 'This week already has its material and assessment.' })
  assert.deepEqual(draftingReason({ ...open, connected: false }), { text: 'Connect an AI key to draft.', action: 'keys' })
  assert.equal(draftingReason({ ...open, connected: undefined }), null, 'nothing is claimed before the AI status is known')
})

test('when several reasons apply, the first one in the way is shown', () => {
  const all = { readOnly: true, syllabus: null, finished: new Set([1, 2]), missing: false, connected: false }
  const order = [all, { ...all, readOnly: false }, { ...all, readOnly: false, syllabus: { courseOutline: [] } }, { ...all, readOnly: false, syllabus }, { ...all, readOnly: false, syllabus, finished: new Set<number>() }, { ...all, readOnly: false, syllabus, finished: new Set<number>(), missing: true }]
  assert.deepEqual(order.map(state => draftingReason(state)!.text.split(/[ .]/).slice(0, 3).join(' ')), ['This semester is', 'Drafting needs the', 'The syllabus has', 'Every teaching week', 'Every open week', 'Connect an AI'])
})

test('a selection that does not fit in the workspace says how much still fits', () => {
  const filled = (left: number) => WORKSPACE_ROOM - left
  const plan = { topics: 10, contents: 30, assessments: 10 }
  assert.equal(draftingRoom(filled(30 * 12_500 + 500 * 1_300), plan, 50), null, 'an exact fit is allowed')
  assert.deepEqual(draftingRoom(filled(30 * 12_500 + 500 * 1_300 - 1), plan, 50), { text: 'Your workspace has room for about 9 more topics at 50 questions. Choose fewer questions or weeks.' })
  assert.deepEqual(draftingRoom(filled(110_000), plan, 50), { text: 'Your workspace has room for about 1 more topic at 50 questions. Choose fewer questions or weeks.' })
  assert.deepEqual(draftingRoom(filled(20_000), plan, 50), { text: 'Your workspace has no room for this at 50 questions. Choose fewer questions, or remove drafts you no longer need.' })
  assert.equal(draftingRoom(filled(0), { topics: 0, contents: 0, assessments: 0 }, 50), null)
  const empty = { syllabi: [], content: {}, registrations: [] }
  assert.equal(workspaceSize({ ...empty, content: { note: 'é' } }) - workspaceSize({ ...empty, content: { note: 'e' } }), 1, 'the size is counted in bytes')
  assert.equal(workspaceSize({ ...empty, saving: true } as never), workspaceSize(empty), 'only what is saved counts')
})
