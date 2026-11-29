import assert from 'node:assert/strict'
import test from 'node:test'
import { assessmentResponseComplete, matchingLinks, matchingPrompt } from '../src/utils/matching'

test('matching extracts ordered sets and preserves the directions from delivered lists', () => {
  const question = {
    responseFormat: 'matching',
    text: 'Match each term.\r\n\r\n**Questions**\r\n1. Criterion\r\n2. Limit\r\n\r\n**Answers**\r\nA. A boundary\r\nB. A standard\r\nC. A distractor',
  }
  const prompt = matchingPrompt(question)!
  assert.deepEqual(prompt, {
    instructions: 'Match each term.',
    questions: [{ id: '1', text: 'Criterion' }, { id: '2', text: 'Limit' }],
    answers: [{ id: 'A', text: 'A boundary' }, { id: 'B', text: 'A standard' }, { id: 'C', text: 'A distractor' }],
  })
  assert.equal(assessmentResponseComplete(question, '1-B'), false)
  assert.equal(assessmentResponseComplete(question, '1-B\n2-C'), true)
  assert.equal(assessmentResponseComplete(question, '1-B\n2-D'), false)
  assert.equal(assessmentResponseComplete(question, '1-A\n1-B'), false)
  assert.deepEqual([...matchingLinks(prompt, '1–B, 2-A')!], [['1', 'B'], ['2', 'A']])
  assert.equal(matchingLinks(prompt, 'The criterion is a standard and the limit is a boundary.'), undefined)
})

test('labelled Markdown tables keep their labels and notes, while ambiguous prompts retain written entry', () => {
  const matching = { responseFormat: 'matching' }
  assert.deepEqual(matchingPrompt({ ...matching, text: 'Match the terms.\n\n| Term | Description |\n| --- | --- |\n| 1. Input | C. A result |\n| 2. Output | A. A supplied value |\n\nUse each answer once.' }), {
    instructions: 'Match the terms.\n\nUse each answer once.',
    questions: [{ id: '1', text: 'Input' }, { id: '2', text: 'Output' }],
    answers: [{ id: 'C', text: 'A result' }, { id: 'A', text: 'A supplied value' }],
  })
  const text = 'Match the terms from the lesson.\n1. Input\n1. Output\nA. Value\nB. Result'
  assert.equal(matchingPrompt({ ...matching, text }), undefined)
  assert.equal(assessmentResponseComplete({ ...matching, text }, 'Input goes with value.'), true)
})
