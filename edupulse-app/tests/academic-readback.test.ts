import test from 'node:test'
import assert from 'node:assert/strict'
import { aiRequest } from '../src/lib/aiClient'

test('read-only academic posts keep the current projection and confirmed writes invalidate it', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const page = new EventTarget()
  Object.defineProperty(globalThis, 'window', { configurable: true, value: page })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous)
    else Reflect.deleteProperty(globalThis, 'window')
  })
  const events: unknown[] = []
  page.addEventListener('edupulse-records-change', event => events.push((event as CustomEvent).detail))
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }))

  for (const operation of ['read-publication', 'instructor-assessment-key', 'feedback']) {
    await aiRequest('academic', 'POST', { operation })
  }
  await aiRequest('academic', 'POST', { operation: 'class-join', action: 'lookup' })
  assert.deepEqual(events, [])

  await aiRequest('academic', 'POST', { operation: 'class-join', action: 'join' })
  await aiRequest('academic', 'POST', { operation: 'grade' })
  await aiRequest('workspace', 'PUT', { revision: 2 })
  assert.deepEqual(events, [
    { action: 'academic', operation: 'class-join' },
    { action: 'academic', operation: 'grade' },
    { action: 'workspace', operation: undefined },
  ])
})
