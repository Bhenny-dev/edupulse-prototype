import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestGoal } from '../src/agents/requestGoal.js'

test('editor authoring with an explicit web-research request stays on the draft route', () => {
  const goal = requestGoal(
    'Complete the sections for the selected course and search the internet for references.',
    { role: 'instructor', editor: true },
  )

  assert.equal(goal.kind, 'draft')
  assert.equal(goal.route, 'model')
})

test('a standalone web search remains on the public web route while an editor is open', () => {
  const goal = requestGoal(
    'Search the internet for recent research-methods references.',
    { role: 'instructor', editor: true },
  )

  assert.equal(goal.kind, 'web-search')
  assert.equal(goal.route, 'web')
})
