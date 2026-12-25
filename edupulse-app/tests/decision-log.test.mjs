import test from 'node:test'
import assert from 'node:assert/strict'
import { decisionLogProblems } from '../scripts/lib/decision-log.mjs'

test('an empty worktree does not require a new ledger entry', () => {
  assert.deepEqual(decisionLogProblems([], true), [])
})

test('a decision ledger edit can stand alone', () => {
  assert.deepEqual(decisionLogProblems(['decisions.md'], true), [])
})

test('every other repository edit requires the root decision ledger', () => {
  assert.match(decisionLogProblems(['src/Feature.jsx'], true)[0], /decisions\.md/)
})

test('the ledger accompanies changes across paths with spaces and nested folders', () => {
  assert.deepEqual(decisionLogProblems(['src/course workspace/Stream.jsx', 'decisions.md'], true), [])
})

test('a missing ledger remains an error even when the current diff is empty', () => {
  assert.deepEqual(decisionLogProblems([], false), ['The required root decisions.md file is missing or empty.'])
})
