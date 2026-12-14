import test from 'node:test'
import assert from 'node:assert/strict'
import { chatInput, MAX_CHAT_SOURCES } from '../server/contracts.js'
import { MAX_CHAT_SOURCES as SHARED_MAX_CHAT_SOURCES } from '../src/lib/chatSources.js'
import { bodyLimit } from '../server/http.js'
import { activeSources } from '../src/agents/pageContext.js'
import { operatorInput } from '../src/agents/toolPlanner.js'
import { archivedMessage } from '../src/components/pulse/archivedMessage.js'

const source = (n: number) => ({ title: `Source ${n}`, text: 'x'.repeat(18000) })
const file = (n: number) => ({ fileName: `source-${n}.txt`, title: `Source ${n}`, text: `Text ${n}` })

test('a Pulse message carries up to four instructor-provided sources and refuses a fifth', () => {
  assert.equal(MAX_CHAT_SOURCES, 4)
  assert.equal(SHARED_MAX_CHAT_SOURCES, MAX_CHAT_SOURCES)
  const four = chatInput.parse({ message: 'Draft a lesson from these sources', attachments: [1, 2, 3, 4].map(source) })
  assert.equal(four.attachments.length, 4)
  assert.equal(chatInput.safeParse({ message: 'Draft a lesson', attachments: [1, 2, 3, 4, 5].map(source) }).success, false)
})

test('all four attached files reach the request and the saved conversation instead of being cut at three', () => {
  const attached = [1, 2, 3, 4].map(file)
  assert.deepEqual(activeSources(attached, []).map(item => item.fileName), attached.map(item => item.fileName))
  // Page sources fill only the remaining slots and never displace an explicit attachment.
  const page = [file(2), file(5)]
  assert.deepEqual(activeSources(attached.slice(0, 3), page).map(item => item.fileName), ['source-1.txt', 'source-2.txt', 'source-3.txt', 'source-5.txt'])
  // Four explicit attachments leave no room, so a page source cannot make the request five.
  assert.deepEqual(activeSources(attached, page).map(item => item.fileName), attached.map(item => item.fileName))
  const saved = archivedMessage({ id: 'm1', from: 'user', text: 'Compare these', fileNames: attached.map(item => item.fileName) })
  assert.deepEqual(saved.attachments, attached.map(item => item.fileName))
  // A saved message with a stray fifth name keeps only the four the contract allows.
  assert.equal(archivedMessage({ id: 'm2', from: 'user', text: 'Compare these', fileNames: [...attached, file(5)].map(item => item.fileName) }).attachments.length, MAX_CHAT_SOURCES)
})

test('a planner edit accepts the same four sources and still refuses a fifth', () => {
  const attachments = [1, 2, 3, 4].map(n => ({ title: `Source ${n}`, text: 'y'.repeat(18000), kind: 'material' }))
  assert.equal(operatorInput.parse({ operation: 'revise', message: 'Use these sources', viewRole: 'instructor', attachments }).attachments.length, 4)
  assert.equal(operatorInput.safeParse({ operation: 'revise', message: 'Use these sources', viewRole: 'instructor', attachments: [...attachments, { title: 'Source 5', text: 'z', kind: 'material' }] }).success, false)
})

test('four full sources with a full history fit the chat request body limit', () => {
  const body = JSON.stringify({ message: 'm'.repeat(4000), context: 'c'.repeat(6000), history: Array.from({ length: 12 }, () => ({ role: 'user', content: 'h\n'.repeat(2500) })), attachments: [1, 2, 3, 4].map(source) })
  for (const action of ['chat', 'system-chat', 'chat-context']) assert.ok(Buffer.byteLength(body) < bodyLimit(action), `${action} limit ${bodyLimit(action)} < ${Buffer.byteLength(body)}`)
})
