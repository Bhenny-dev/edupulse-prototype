import test from 'node:test'
import assert from 'node:assert/strict'
import { dollars, estimateCost, modelName } from '../src/utils/generationCost.js'

const cost = (model: string, requests: number) => dollars(estimateCost(model, requests)!)

test('each priced Claude model has its name and an estimate that grows with the requests', () => {
  assert.deepEqual(['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'].map(model => [modelName(model), cost(model, 8), cost(model, 135)]), [
    ['Claude Haiku 5.5', '$0.03', '$0.44'],
    ['Claude Sonnet 5.6', '$0.52', '$8.78'],
    ['Claude Opus 5.6', '$1.04', '$17.55'],
  ])
  assert.equal(cost('claude-haiku-5-5', 1), 'less than $0.01')
})

test('a model without a checked price keeps its own name and gets no estimate', () => {
  for (const model of ['gemini-3.5-flash-lite', 'claude-sonnet-5-5', 'anthropic/claude-sonnet-5.6', 'test model']) {
    assert.equal(modelName(model), model)
    assert.equal(estimateCost(model, 8), undefined)
  }
})
