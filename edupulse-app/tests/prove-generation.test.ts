import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkDrafts, proveGeneration } from '../scripts/lib/prove-generation.js'
import { passageKey } from '../src/lib/rag/draftPassages.js'

console.info = () => {}
const KEY = 'synthetic-provider-key'
// The settings of a developer's own file, live database included. The proof must not touch that database.
const settings = {
  AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: KEY, ANTHROPIC_MODEL: 'claude-sonnet-5-6',
  VERCEL: '1', AI_STORE: 'supabase', AI_VECTOR_STORE: 'supabase', AI_DATA_DIR: '.data/never-used', AI_TIMEOUT_MS: '5000', LOCAL_WORKSPACE_MODE: 'false',
  SUPABASE_URL: 'https://synthetic.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'synthetic-database-key',
}
const words = 'Work through the example step by step, record the state after every change, compare the recorded state with the expected result, and explain any difference in your own words before you continue with the next case. '
const sentences = (text: string) => text.match(/[A-Z][^.\n;"]{40,160}\./g) || []

type Task = { generationStep: string; topics: string[]; retrievedReferences: { text: string }[]; generatedTeaching?: string }
const lesson = ({ topics: [topic], retrievedReferences }: Task) => ({ material: { title: topic, sections: [
  ...sentences(retrievedReferences.map(item => item.text).join('\n')).slice(0, 3).map((sentence, n) => ({ heading: `${topic}: part ${n + 1}`, body: `${topic}. ${sentence} ${words}`, sourceQuote: sentence })),
  { heading: 'Practice', body: `${words}${words}` },
] } })
const quiz = ({ topics: [topic], generatedTeaching = '' }: Task, quoted: boolean) => {
  const sourceQuote = sentences(generatedTeaching)[0]!, fact = sourceQuote.slice(0, -1)
  return { assessment: { title: 'Check', questions: Array.from({ length: 10 }, (_, n) => ({
    text: `Case ${n + 1}: which statement does the lesson make?`, type: 'multiple_choice', topic, correctIndex: 0,
    options: [`${fact} in case ${n + 1}`, `Nothing is stored in case ${n + 1}`, `Every name is removed in case ${n + 1}`, `The screen is cleared in case ${n + 1}`],
    explanation: `${fact} in case ${n + 1}.`, ...(quoted ? { sourceQuote } : {}),
  })) } }
}

/** Runs the proof against a stand-in for Claude that answers from the text it was sent. */
async function prove(answer: (task: Task) => unknown, over: Record<string, string> = {}) {
  const names = Object.keys(settings) as (keyof typeof settings)[], before = names.map(name => [name, process.env[name]] as const), network = globalThis.fetch
  const directory = await mkdtemp(join(tmpdir(), 'edupulse-proof-')), steps: string[] = []
  Object.assign(process.env, settings, over)
  const standIn: typeof fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.anthropic.com/v1/messages', 'only the provider is contacted')
    const task = JSON.parse(JSON.parse(String(init?.body)).messages[0].content) as Task, reply = answer(task)
    steps.push(task.generationStep)
    return reply instanceof Response ? reply : Response.json({ content: [{ type: 'text', text: JSON.stringify(reply) }], stop_reason: 'end_turn', usage: { input_tokens: 6000, output_tokens: 5000 } })
  }
  globalThis.fetch = standIn
  try {
    const { code, lines } = await proveGeneration({ folder: join(directory, 'proof') })
    assert.equal(globalThis.fetch, standIn, 'the network is given back')
    assert.deepEqual(names.map(name => process.env[name]), names.map(name => ({ ...settings, ...over })[name]), 'the settings are given back')
    const report = lines.join('\n')
    assert.ok(!report.includes(KEY), 'the key is never printed')
    return { code, report, steps }
  } finally {
    globalThis.fetch = network
    for (const [name, value] of before) if (value === undefined) delete process.env[name]; else process.env[name] = value
    await rm(directory, { recursive: true, force: true })
  }
}

test('a good provider passes, and the report names the model, its use and the sources', async () => {
  const { code, report, steps } = await prove(task => task.generationStep === 'assessment' ? quiz(task, true) : lesson(task))
  assert.equal(code, 0, report)
  assert.deepEqual(steps, ['lesson-1', 'lesson-2', 'assessment'])
  assert.match(report, /^PASS/)
  assert.match(report, /anthropic, claude-sonnet-5-6/)
  assert.match(report, /Requests: 3\b.*slowest \d+ s/)
  assert.match(report, /Tokens: 18,000 in and 15,000 out.*6,000 in and 5,000 out per request/)
  assert.match(report, /Estimated cost: \$0\.19/)
  assert.match(report, /6 of 8 sections/)
  assert.match(report, /10 of 10 questions/)
})

test('questions without a quotation fail, and the report names the step and the error code', async () => {
  const { code, report } = await prove(task => task.generationStep === 'assessment' ? quiz(task, false) : lesson(task))
  assert.equal(code, 1, report)
  assert.match(report, /^FAILED at: Generating and checking batch \d/)
  assert.match(report, /INVALID_GENERATION/)
})

test('a refused key fails at the first request', async () => {
  const { code, report, steps } = await prove(() => Response.json({ type: 'error', error: { type: 'authentication_error', message: `invalid x-api-key ${KEY}` } }, { status: 401 }))
  assert.equal(code, 1, report)
  assert.equal(steps.length, 1)
  assert.match(report, /^FAILED at: Generating teaching material \(part 1 of 2\)/)
  assert.match(report, /PROVIDER_AUTH/)
})

test('without a key or a model nothing is sent', async () => {
  for (const name of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL']) {
    const { code, report, steps } = await prove(() => assert.fail('no request may be sent'), { [name]: '' })
    assert.equal(code, 2, report)
    assert.equal(steps.length, 0)
    assert.match(report, /AI_PROVIDER=anthropic\n.*ANTHROPIC_API_KEY=.*\n.*ANTHROPIC_MODEL=claude-sonnet-5-6/)
  }
})

test('every rule of a pass is checked on the saved drafts', () => {
  const section = (n: number) => ({ heading: `Part ${n}`, body: `Part ${n} says that a variable keeps value ${n}.` }), question = (n: number) => ({ text: `What does part ${n} say?`, explanation: `It keeps value ${n}.` })
  const passage = (item: Record<string, unknown>, quote: string) => ({ key: passageKey(item), quote })
  const item = (content: Record<string, unknown>, passages: unknown[], over = {}) => ({ status: 'draft', content: { ...content, ai: { provider: 'anthropic', model: 'claude-sonnet-5-6', passages } }, ...over })
  const sections = [1, 2, 3, 4].map(section), questions = [1, 2, 3].map(question)
  const material = item({ sections: [...sections, { heading: 'References', body: 'A list the app adds.' }] }, [passage(sections[0]!, 'A variable\nkeeps a value.'), passage(sections[1]!, 'A variable keeps a value.')])
  const assessment = item({ questions }, questions.map((entry, n) => passage(entry, `Part ${n + 1} says that a variable`)))
  const good = { material, assessment, reference: 'Reader. A variable keeps a  value.', provider: 'anthropic', model: 'claude-sonnet-5-6', wanted: 3 }
  const problems = (over: Partial<typeof good>) => checkDrafts({ ...good, ...over }).problems.join(' ')
  assert.deepEqual(checkDrafts(good), { problems: [], sections: { total: 4, sourced: 2 }, questions: { total: 3, sourced: 3 } })
  assert.match(problems({ material: item({ sections }, [passage(sections[0]!, 'A variable keeps a value.')]) }), /1 of 4 sections/)
  assert.match(problems({ reference: 'Another text.' }), /0 of 4 sections/)
  assert.match(problems({ assessment: item({ questions }, questions.slice(1).map((entry, n) => passage(entry, `Part ${n + 2} says that a variable`))) }), /2 of 3 questions/)
  assert.match(problems({ assessment: item({ questions }, questions.map(entry => passage(entry, 'Words that are not in the material.'))) }), /0 of 3 questions/)
  assert.match(problems({ wanted: 10 }), /3 of the 10 questions/)
  assert.match(problems({ material: { ...material, status: 'checked' } }), /not a draft/)
  assert.match(problems({ model: 'claude-opus-5-6' }), /model/)
})
