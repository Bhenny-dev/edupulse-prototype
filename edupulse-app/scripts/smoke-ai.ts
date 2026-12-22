import assert from 'node:assert/strict'
import { handleRequest } from '../server/http.js'
import { closeLocalDb } from '../server/database.js'
import { buildCourseInput } from '../src/utils/courseInput.js'
import { coursewarePlan } from '../src/lib/rag/coursewarePlan.js'
import { assembleCourseware } from '../src/lib/rag/courseware.js'
process.env.LOCAL_WORKSPACE_MODE = 'true'
const invoke = async (action: string, body?: unknown, method = body ? 'POST' : 'GET') => {
  const request = new Request(`${process.env.AI_API_URL || 'http://localhost/api/ai'}?action=${action}`, { method, ...(body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}) })
  const response = process.env.AI_API_URL ? await fetch(request) : await handleRequest(request)
  const json = await response.json()
  assert(response.ok, JSON.stringify(json))
  return json
}
try {
const health = await invoke('health')
assert(health.ready && health.database.ready && /keyword/i.test(health.pipeline.retrieval), JSON.stringify(health))
console.log(`Provider connected: ${health.provider}/${health.model}; PostgreSQL keyword search ready.`)
const marker = crypto.randomUUID()
const document = await invoke('documents', { title: `Smoke test ${marker}`, text: `The fictional test course ORBIT-${marker} uses a violet workbook. Learners must review the violet workbook before the weekly lab. This is a synthetic validation fixture, not an institutional policy.` })
try {
  // A lookup goes to system search by design. This smoke test checks generation, so it must ask
  // for educational content explicitly and then still cite the private fixture it was given.
  const result = await invoke('chat', { message: `Write a short teaching summary explaining which workbook the fictional test course ORBIT-${marker} uses and why learners must review it.` })
  assert.equal(result.mode, 'generated', 'Real provider must generate the response in this test')
  assert(result.sources.some((s: { method: string; title: string }) => s.method === 'keyword' && s.title.includes(marker)), 'Private fixture must be retrieved by keyword evidence')
  assert(/violet/i.test(result.answer), 'Response must use the fixture fact')
  console.log(`Live keyword-grounded answer passed: ${result.mode}, ${result.sources.length} cited passages, ${result.trace.length} graph steps.`)
} finally { await invoke('documents', { id: document.id }, 'DELETE') }
if (process.env.AI_SMOKE_COURSEWARE === 'true') {
  // Courseware now runs one resumable outline step at a time, so the smoke test follows the
  // same plan the application does instead of sending an obsolete single-call request.
  const syllabus = {
    courseCode: 'TEST101', courseTitle: 'Programming Foundations', courseDescription: 'Introduces variables and assignment in JavaScript.',
    programOutcomes: [],
    courseOutline: [{ week: 1, ilos: 'Explain the difference between variables and constants and write examples in JavaScript.', contents: ['Variables and constants'], activities: 'Write and run a short JavaScript program that declares a variable and a constant.', assessments: 'A short quiz about variable reassignment and const bindings.', assessmentTypes: ['Multiple choice'], teachingMaterials: [], resources: [] }],
  }
  const input = { ...buildCourseInput(syllabus, 1), allowLimitedSources: true as const }
  const parts: any[] = []
  for (const step of coursewarePlan(input)) {
    const generatedTeaching = parts.filter(result => result.step.type !== 'assessment' && (!step.sectionId || result.step.sectionId === step.sectionId)).flatMap(result => [...result.content.material?.sections || [], ...result.content.activity?.sections || []]).map(section => `${section.heading}\n${section.body}`).join('\n\n').slice(0, 18000)
    const result = await invoke('courseware', { ...input, ...(step.type === 'assessment' ? { generatedTeaching } : {}), stepKey: step.key })
    parts.push(result)
  }
  const draft = assembleCourseware(input, parts)
  assert(draft.content.assessment && draft.content.assessment.questions.length >= 3)
  console.log('Live courseware generation passed: valid draft materials, activity and assessment.')
}
} finally {
  if (!process.env.AI_API_URL) await closeLocalDb()
}
