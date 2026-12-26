import test from 'node:test'
import assert from 'node:assert/strict'
import { providerHealth } from '../server/providers.js'
import type { Connection } from '../server/connections.js'

test('health polls use retained provider catalogs and never refresh provider models', async t => {
  const original = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => { calls++; throw new Error('health must not call the provider') }
  t.after(() => { globalThis.fetch = original })
  const cached: Connection = {
    provider: 'openai', model: 'gpt-synthetic', apiKey: 'synthetic-only', owner: 'owner', id: 'fixture', expires: Date.now() + 60_000,
    catalog: [{ id: 'gpt-synthetic', name: 'Synthetic GPT', pricing: { kind: 'paid', label: 'Paid', detail: 'Synthetic fixture' } }],
    catalogSyncedAt: Date.now() - 60 * 60_000,
  }
  const result = await providerHealth(cached)
  assert.equal(result.ready, true)
  assert.match(result.message, /last synchronized provider catalog/i)
  assert.match(result.message, /Generation capability and current quota have not been tested/i)

  const legacy = await providerHealth({ ...cached, catalog: undefined, catalogSyncedAt: undefined })
  assert.equal(legacy.ready, true, 'a saved connection remains available while settings refreshes a legacy catalog')
  assert.match(legacy.message, /Open AI settings to synchronize/i)
  assert.equal(calls, 0)
})
