import test from 'node:test'
import assert from 'node:assert/strict'
import { createConnection, type Connection } from '../server/connections.js'
import { currentModels, preferredModel } from '../server/modelLifecycle.js'

const list = (...ids: string[]) => ids.map(id => ({ id }))
const ids = (provider: string, ...names: string[]) => currentModels(provider, list(...names)).map(model => model.id)

test('deprecated and retired models are not offered, and dated snapshots fold into their alias', () => {
  assert.deepEqual(ids('openai', 'gpt-6.1-terra', 'gpt-6-luna', 'gpt-6-sol', 'gpt-6-sol-2026-09-22', 'gpt-5.5', 'gpt-5-mini', 'gpt-5', 'gpt-5.1', 'gpt-5.3-codex', 'gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4', 'o3', 'o4-mini', 'gpt-3.5-turbo'),
    ['gpt-6.1-terra', 'gpt-6-luna', 'gpt-6-sol', 'gpt-5.5'])
  assert.deepEqual(ids('anthropic', 'claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-4-5-20251001', 'claude-sonnet-4-5-20250929', 'claude-opus-4-1-20250805', 'claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-mythos-preview'),
    ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-4-5-20251001'])
  assert.deepEqual(ids('gemini', 'gemini-flash-latest', 'gemini-4-argon', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-3.8-flash-tts', 'gemini-3.8-live', 'gemini-3.5-transcribe', 'gemini-3.1-flash-image'),
    ['gemini-flash-latest', 'gemini-4-argon', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'])
  // Providers that list only what they serve are passed through.
  assert.deepEqual(ids('groq', 'openai/gpt-oss-120b'), ['openai/gpt-oss-120b'])
})

test('a new connection starts on the newest balanced model of its provider', () => {
  assert.equal(preferredModel('openai', list('gpt-6-sol', 'gpt-5.6-terra', 'gpt-6.1-terra', 'gpt-6-luna')), 'gpt-6.1-terra')
  assert.equal(preferredModel('openai', list('gpt-6-sol', 'gpt-6-luna')), 'gpt-6-luna')
  assert.equal(preferredModel('gemini', list('gemini-3.6-flash', 'gemini-flash-latest', 'gemini-3.8-flash')), 'gemini-3.8-flash')
  assert.equal(preferredModel('gemini', list('gemini-3.6-flash', 'gemini-3.8-flash')), 'gemini-3.8-flash')
  assert.equal(preferredModel('gemini', list('gemini-flash-latest', 'gemini-3.5-flash-lite')), 'gemini-3.5-flash-lite')
  assert.equal(preferredModel('anthropic', list('claude-sonnet-4-6', 'claude-sonnet-5-5', 'claude-opus-5-5')), 'claude-sonnet-5-5')
  assert.equal(preferredModel('openrouter', list('anything')), undefined)
})

test('a new Claude key starts on the newest Sonnet, and a saved key keeps its model until the user changes it', async t => {
  const original = globalThis.fetch, identity = { id: 'claude-model-owner', role: 'instructor' as const, local: true }
  t.after(() => { globalThis.fetch = original })
  globalThis.fetch = async () => Response.json({ data: list('claude-opus-5-6', 'claude-sonnet-4-6', 'claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-sonnet-5-5') })
  assert.equal((await createConnection({ provider: 'anthropic', apiKey: 'synthetic-key' }, identity)).connection.model, 'claude-sonnet-5-6')
  const saved: Connection = { provider: 'anthropic', model: 'claude-sonnet-5-5', apiKey: 'synthetic-key', owner: identity.id, id: 'saved', expires: Date.now() + 60_000 }
  assert.equal((await createConnection({ provider: 'anthropic' }, identity, saved)).connection.model, 'claude-sonnet-5-5')
  assert.equal((await createConnection({ provider: 'anthropic', model: 'claude-haiku-5-5' }, identity, saved)).connection.model, 'claude-haiku-5-5')
})

test('DeepSeek and Hermes keep their retired models out and start on a current one', () => {
  assert.deepEqual(ids('deepseek', 'deepseek-chat', 'deepseek-reasoner', 'deepseek-flash', 'deepseek-v4-pro'), ['deepseek-flash', 'deepseek-v4-pro'])
  assert.deepEqual(ids('hermes', 'nousresearch/hermes-4-405b', 'nousresearch/hermes-3-llama-3.1-70b', 'nousresearch/hermes-5', 'anthropic/claude-sonnet-5.5'), ['nousresearch/hermes-5', 'anthropic/claude-sonnet-5.5'])
  assert.equal(preferredModel('deepseek', list('deepseek-v4-pro', 'deepseek-flash')), 'deepseek-flash')
  assert.equal(preferredModel('deepseek', list('deepseek-v4-pro', 'deepseek-v5-flash')), 'deepseek-v5-flash')
  assert.equal(preferredModel('hermes', list('anthropic/claude-sonnet-5.5', 'nousresearch/hermes-5', 'nousresearch/hermes-6')), 'nousresearch/hermes-6')
  assert.equal(preferredModel('hermes', list('nousresearch/hermes-6', 'open/model:free')), 'open/model:free')
  assert.equal(preferredModel('hermes', list('anthropic/claude-sonnet-5.5')), undefined)
})
