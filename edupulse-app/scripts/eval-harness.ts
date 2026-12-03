import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { handleRequest } from '../server/http.js'
import { closeLocalDb } from '../server/database.js'
import { operatorInput } from '../src/agents/toolPlanner.js'
import { registerEditor, applyEditorProposal, type EditorSnapshot } from '../src/agents/editorTools.js'
import { buildCourseInput } from '../src/utils/courseInput.js'
import { coursewarePlan } from '../src/lib/rag/coursewarePlan.js'
import { assembleCourseware } from '../src/lib/rag/courseware.js'
import { researchMethodsDraft } from '../tests/syllabus-draft-fixture.js'

// Opt-in live evaluation. Use an isolated local store and the already-installed
// Ollama model; never use hosted account cookies, provider keys or real records.
assert(!process.env.VERCEL && process.env.AI_PROVIDER === 'ollama', 'Run only against local Ollama.')
assert(process.env.AI_DATA_DIR?.includes('harness'), 'Set a dedicated AI_DATA_DIR containing harness.')
process.env.AI_LOCAL_MODE = 'true'
const evidence: Record<string, unknown> = { startedAt: new Date().toISOString(), provider: 'ollama', model: process.env.OLLAMA_MODEL || 'qwen2.5:3b', syntheticInput: true, modelResponsesMocked: false }
const transport = globalThis.fetch
const generations: { request: unknown; response: unknown }[] = []
const recordings: Promise<void>[] = []
const evidenceLabel = process.env.HARNESS_LABEL || (process.env.HARNESS_WHOLE === 'true' ? 'whole' : 'live')
assert(/^[a-z0-9][a-z0-9-]{0,79}$/i.test(evidenceLabel), 'Use a short alphanumeric HARNESS_LABEL with hyphens only.')
evidence.label = evidenceLabel
globalThis.fetch = async (url, init) => {
  const response = await transport(url, init)
  if (String(url).startsWith(process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434') && String(url).endsWith('/api/chat')) {
    const copy = response.clone()
    recordings.push(copy.text().then(raw => {
      const result = copy.headers.get('content-type')?.includes('application/x-ndjson') ? raw.trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) : JSON.parse(raw)
      generations.push({ request: JSON.parse(String(init?.body)).messages, response: result })
    }).catch(error => { generations.push({ request: 'Recording failed', response: String(error) }) }))
  }
  return response
}
async function api(action: string, method = 'GET', body?: unknown) {
  const response = await handleRequest(new Request(`http://localhost/api/ai?action=${action}`, { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) }))
  const result = await response.json()
  assert(response.ok, `${action}: ${JSON.stringify(result)}`)
  return result
}
try {
  const health = await api('health')
  assert(health.ready, health.message)
  let editor: EditorSnapshot = { instance: 'harness-live-syllabus', label: 'Synthetic Research Methods syllabus', kind: 'syllabus', data: { courseCode: 'IT 104', courseTitle: 'Research Methods', courseDescription: 'Introduction to academic research methods.', programOutcomes: [''], courseOutline: researchMethodsDraft.courseOutline.map(row => ({ week: row.week, ilos: '', contents: [''], activities: '', assessments: [9, 18].includes(row.week) ? row.assessments : '', teachingMaterials: [], assessmentTypes: [], resources: [] })) } }
  const request = operatorInput.parse({ operation: 'revise', viewRole: 'instructor', section: process.env.HARNESS_WHOLE === 'true' ? 'all' : 'programOutcomes', editor, message: process.env.HARNESS_WHOLE === 'true' ? 'Generate a complete syllabus for my selected course, without web research. Keep unknown institutional grading pending and references empty.' : 'Generate four measurable program outcomes for Research Methods without web research.' })
  const started = Date.now(), proposal = await api('operator', 'POST', request)
  assert(proposal.patch && proposal.generated, 'A validated draft patch is required.')
  evidence.operator = { durationMs: Date.now() - started, fields: Object.keys(proposal.patch), proposal }
  const prior = await api('workspace')
  const remove = registerEditor(editor.instance, { read: () => editor, apply: data => { editor = { ...editor, data } }, save: async data => {
    const result = await api('workspace', 'PUT', { revision: prior.revision, data: { syllabi: [{ ...data, id: 'harness-generated', status: 'drafted' }], content: {}, registrations: [] } })
    return { ...result, persisted: true }
  } })
  try {
    const receipt = await applyEditorProposal(structuredClone(editor), proposal.patch, 'instructor', true)
    assert.equal(receipt.persisted, true)
    const reloaded = await api('workspace')
    for (const [field, value] of Object.entries(proposal.patch)) assert.deepEqual(reloaded.data.syllabi[0][field], value, `Saved ${field} must survive reload unchanged`)
    assert.equal(reloaded.data.syllabi[0].status, 'drafted')
    evidence.persistence = { revision: reloaded.revision, receipt, reloadedOutcomes: reloaded.data.syllabi[0].programOutcomes }
  } finally { remove() }
  const question = (n: number) => ({ id: `harness-q${n}`, text: n === 1 ? 'What happens when a const variable is assigned a new value?' : 'Which declaration allows a variable to be reassigned?', type: 'multiple_choice', topic: 'Variables', options: n === 1 ? [{ label: 'A', text: 'It is reassigned without error.' }, { label: 'B', text: 'It throws a TypeError because the binding cannot change.' }, { label: 'C', text: 'It becomes undefined.' }, { label: 'D', text: 'It changes to a let declaration.' }] : [{ label: 'A', text: 'let' }, { label: 'B', text: 'const' }, { label: 'C', text: 'function' }, { label: 'D', text: 'import' }], correctIndex: n === 1 ? 1 : 0, explanation: n === 1 ? 'A const binding cannot be reassigned after initialization.' : 'A let binding can be reassigned.' })
  const componentEditor: EditorSnapshot = { instance: 'harness-live-component', label: 'Synthetic Variables assessment', kind: 'content', data: { title: 'Variables assessment', questions: [question(1), question(2)] } }
  const originalQuestions = componentEditor.data.questions as ReturnType<typeof question>[]
  const componentBefore = await api('workspace')
  const componentInput = operatorInput.parse({ operation: 'revise', viewRole: 'instructor', section: 'questions', targetPath: 'questions.0.text', editor: componentEditor, message: 'Change this question stem to ask what happens in the code `const score = 10; score = 12;`. The new stem must include that exact code. Keep its options and correct answer unchanged.' })
  const componentStarted = Date.now(), componentProposal = await api('operator', 'POST', componentInput)
  assert(componentProposal.patch && componentProposal.generated && componentProposal.requiresConfirmation, 'A generated component edit must remain a reviewable proposal.')
  const removeComponent = registerEditor(componentEditor.instance, { read: () => componentEditor, apply: data => { componentEditor.data = data }, save: async data => {
    const saved = await api('workspace', 'PUT', { revision: componentBefore.revision, data: { ...componentBefore.data, content: { ...componentBefore.data.content, 'harness-component-assessment': { syllabusId: 'harness-generated', week: 1, type: 'assessment', status: 'draft', content: data } } } })
    return { ...saved, persisted: true }
  } })
  try {
    const receipt = await applyEditorProposal(structuredClone(componentEditor), componentProposal.patch, 'instructor', true)
    assert.equal(receipt.persisted, true)
    const reloaded = await api('workspace')
    const questions = reloaded.data.content['harness-component-assessment'].content.questions
    assert.equal(questions[0].id, originalQuestions[0].id)
    assert.equal(questions[0].type, originalQuestions[0].type)
    assert.notEqual(questions[0].text, originalQuestions[0].text)
    assert.deepEqual(questions[0].options, originalQuestions[0].options)
    assert.equal(questions[0].correctIndex, originalQuestions[0].correctIndex)
    assert.equal(questions[0].explanation, originalQuestions[0].explanation)
    assert.deepEqual(questions.slice(1), originalQuestions.slice(1), 'Untargeted questions must remain unchanged.')
    evidence.componentEdit = { durationMs: Date.now() - componentStarted, fields: Object.keys(componentProposal.patch), requiresConfirmation: componentProposal.requiresConfirmation, receipt, reloadedQuestionCount: questions.length }
  } finally { removeComponent() }
  if (process.env.HARNESS_COURSEWARE === 'true') {
    const syllabus = { courseCode: 'TEST101', courseTitle: 'Programming Foundations', courseDescription: 'Introduces variables and assignment in JavaScript.', programOutcomes: [], courseOutline: [{ week: 1, ilos: 'Explain variables and constants and trace an assignment in JavaScript.', contents: ['Variables', 'Constants', 'Assignment'], activities: 'Trace assignments, then write and run a short JavaScript program.', assessments: 'A quiz about variable reassignment and const bindings.', assessmentTypes: ['Multiple choice'], teachingMaterials: [], resources: [] }] }
    const input = { ...buildCourseInput(syllabus, 1), allowLimitedSources: true as const }
    const planned = coursewarePlan(input), parts = [], started = Date.now()
    for (const step of planned) {
      const generatedTeaching = parts.filter(result => result.step.type !== 'assessment' && (!step.sectionId || result.step.sectionId === step.sectionId)).flatMap(result => [...result.content.material?.sections || [], ...result.content.activity?.sections || []]).map(section => `${section.heading}\n${section.body}`).join('\n\n').slice(0, 18000)
      const result = await api('courseware', 'POST', { ...input, ...(step.type === 'assessment' ? { generatedTeaching } : {}), stepKey: step.key })
      assert(result.content[step.type], `${step.key} must return its planned content.`)
      parts.push(result)
    }
    const draft = assembleCourseware(input, parts)
    const material = draft.content.material, assessment = draft.content.assessment
    assert(material && assessment, 'The planned material and assessment must both be present.')
    assert(material.sections.length >= 3)
    assert(assessment.questions.length >= 3)
    const words = material.sections.filter(s => s.heading !== 'References').map(s => s.body).join(' ').split(/\s+/).length
    assert(words >= 150, `Expected a substantive lesson, received ${words} words`)
    const coursewareEvidence: Record<string, unknown> = {
      durationMs: Date.now() - started, materialWords: words,
      planSteps: planned.map(({ key, type }) => ({ key, type })),
      ...draft,
    }
    evidence.courseware = coursewareEvidence
    const uncovered = draft.coverage.items.filter(item => item.status !== 'covered')
    assert.equal(uncovered.length, 0, `Every planned topic, outcome and item must be covered: ${JSON.stringify(uncovered.map(({ kind, text, score, status }) => ({ kind, text, score, status })))}`)
    assert.equal(draft.answerKey.issues.length, 0, 'Every objective answer key must agree with its explanation.')
    const snapshot = await api('workspace')
    const generated: Record<string, unknown> = {}
    for (const type of ['material', 'activity', 'assessment'] as const) {
      const contentItem = draft.content[type]
      if (contentItem) generated[`harness-courseware-${type}`] = { syllabusId: 'harness-generated', week: 1, type, status: 'draft', content: contentItem }
    }
    const content = { ...snapshot.data.content, ...generated }
    const saved = await api('workspace', 'PUT', { revision: snapshot.revision, data: { ...snapshot.data, content } })
    assert.equal(saved.revision, snapshot.revision + 1)
    const reloaded = await api('workspace')
    assert.deepEqual(JSON.parse(JSON.stringify(reloaded.data.content)), JSON.parse(JSON.stringify(content)))
    coursewareEvidence.persistedItems = Object.keys(generated)
  }
  evidence.status = 'passed'
} catch (error) { evidence.status = 'failed'; evidence.error = error instanceof Error ? error.message : String(error); process.exitCode = 1 }
finally {
  evidence.finishedAt = new Date().toISOString()
  globalThis.fetch = transport
  await Promise.all(recordings)
  await mkdir('.data/harness-evidence', { recursive: true })
  await writeFile(`.data/harness-evidence/${evidenceLabel}.json`, JSON.stringify(evidence, null, 2) + '\n')
  await writeFile(`.data/harness-evidence/${evidenceLabel}-generations.json`, JSON.stringify(generations, null, 2) + '\n')
  console.log(JSON.stringify({ status: evidence.status, error: evidence.error, finishedAt: evidence.finishedAt }))
  await closeLocalDb()
}
