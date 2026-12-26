import test from 'node:test'
import assert from 'node:assert/strict'
import { recordAgentRun, visibleAgentRun, visibleForOwner } from '../src/lib/agentRunScope.js'

const run = (checkedAt: string, agent: string) => ({ checkedAt, agents: [{ agent, operation: 'invoke_agent' as const, steps: 1, ms: 15, status: 'done', goalMet: true }] })

test('agent activity stays bound to its effective account across switches and late health responses', () => {
  const accountA = 'account-a'
  const accountB = 'account-b'
  const original = run('2026-12-25T10:00:00.000Z', 'Writer')
  const newer = run('2026-12-25T10:02:00.000Z', 'Verifier')
  let state = recordAgentRun(null, original, accountA)

  assert.equal(visibleAgentRun(state, accountB), null)
  state = recordAgentRun(state, newer, accountB)
  assert.equal(visibleAgentRun(state, accountA), null)
  assert.equal(visibleAgentRun(state, accountB), newer)

  state = recordAgentRun(state, original, accountB)
  assert.equal(visibleAgentRun(state, accountB), newer, 'a late older health response cannot replace the latest observed run')
  assert.equal(visibleForOwner({ ownerId: accountA, value: { provider: 'gemini' } }, accountB), null, 'previous-account provider health stays hidden during refresh')
  assert.deepEqual(visibleForOwner({ ownerId: accountB, value: { provider: 'openai' } }, accountB), { provider: 'openai' })
})
