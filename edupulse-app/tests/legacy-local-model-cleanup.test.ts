import test from 'node:test'
import assert from 'node:assert/strict'
import { clearLegacyLocalModelData } from '../src/lib/legacyLocalModelCleanup.js'

const legacyKeys = ['edupulse-inference', 'edupulse-browser-model']
const modelStores = ['webllm/model', 'webllm/wasm', 'webllm/config', 'tvmjs-cos-hash-meta']

test('legacy cleanup removes only the former browser generation model data', async () => {
  const localValues = new Map([
    ['edupulse-inference', 'browser'],
    ['edupulse-browser-model', 'old-model-id'],
    ['edupulse-theme', 'dark'],
  ])
  const sessionValues = new Map([
    ['edupulse-view-v1:student:123', JSON.stringify({ version: 1, entries: [['ai-local-model', 'old-model-id'], ['tab', 'course']] })],
    ['edupulse-view-v1:student:456', JSON.stringify({ version: 1, entries: [['tab', 'dashboard']] })],
    ['unrelated-session', 'keep'],
  ])
  const deletedCaches: string[] = []
  const deletedDatabases: string[] = []
  let opfsDeleted = false

  await clearLegacyLocalModelData({
    localStorage: { removeItem: key => { localValues.delete(key) } },
    sessionStorage: {
      get length() { return sessionValues.size },
      key: index => [...sessionValues.keys()][index] ?? null,
      getItem: key => sessionValues.get(key) ?? null,
      setItem: (key, value) => { sessionValues.set(key, value) },
    },
    deleteCache: async name => { deletedCaches.push(name); return true },
    deleteDatabase: async name => { deletedDatabases.push(name); return true },
    deleteOpfsModels: async () => { opfsDeleted = true; return true },
  })

  for (const key of legacyKeys) assert.equal(localValues.has(key), false)
  assert.equal(localValues.get('edupulse-theme'), 'dark')
  assert.deepEqual(JSON.parse(sessionValues.get('edupulse-view-v1:student:123')!), { version: 1, entries: [['tab', 'course']] })
  assert.deepEqual(JSON.parse(sessionValues.get('edupulse-view-v1:student:456')!), { version: 1, entries: [['tab', 'dashboard']] })
  assert.equal(sessionValues.get('unrelated-session'), 'keep')
  assert.deepEqual(deletedCaches.sort(), [...modelStores].sort())
  assert.deepEqual(deletedDatabases.sort(), [...modelStores].sort())
  assert.equal(opfsDeleted, true)
})

test('legacy cleanup tolerates browser storage deletions that fail', async () => {
  await assert.doesNotReject(clearLegacyLocalModelData({
    deleteCache: async () => { throw new Error('cache blocked') },
    deleteDatabase: async () => { throw new Error('database blocked') },
    deleteOpfsModels: async () => { throw new Error('OPFS blocked') },
  }))
})
