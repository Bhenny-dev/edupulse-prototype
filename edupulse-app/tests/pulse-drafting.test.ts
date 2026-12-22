import test from 'node:test'
import assert from 'node:assert/strict'
import { operatorInput, planValidatedTool } from '../src/agents/toolPlanner.js'
import { workProposal } from '../src/agents/workTools.js'
import { focusedSection } from '../src/agents/pageContext.js'
import { wholeSyllabusDraft, validateDraft } from '../src/agents/draftValidation.js'
import { planOperator } from '../src/agents/operator.js'
import { planRequest } from '../src/lib/rag/plan.js'
import { writerPrompt, runAgents } from '../src/lib/rag/agents.js'
import { chatInput } from '../server/contracts.js'
import { searchWeb } from '../server/external/web.js'
import { researchMethodsDraft } from './syllabus-draft-fixture.js'
import { parseSyllabusText } from '../src/utils/syllabusParser.js'
import type { Evidence, WebSearch } from '../src/lib/rag/types.js'

const identity = { id: 'draft-instructor', role: 'instructor' as const, local: true }
const signal = () => AbortSignal.timeout(10000)
const source: Evidence = { id: 'research', documentId: 'research', title: researchMethodsDraft.onlineReferences[0]!.title, url: 'https://openalex.org/W123', text: 'Research involves a systematic investigation to establish facts and reach new conclusions.', page: null, section: 'Public excerpt', flagged: false, origin: 'web', method: 'web-search', rrf: 1, relevance: null, query: 'Research Methods' }
const editor = { instance: 'research-methods', kind: 'syllabus' as const, label: 'IT 104 syllabus builder', data: { courseCode: 'IT 104', courseTitle: 'Research Methods', courseDescription: 'Introduction to academic research and methodologies.', programOutcomes: [''], courseOutline: researchMethodsDraft.courseOutline.map(row => ({ ...row, ilos: '', contents: [''], activities: '', assessments: row.week === 9 || row.week === 18 ? row.assessments : '', teachingMaterials: [], assessmentTypes: [] })) } }

test('syllabus generation uses the selected editor, overrides incidental focus and retained import sources', () => {
  for (const message of ['Generate me content in the syllabus with my selected course', 'Generate answers for all fields of this syllabus', 'Fill every section using web research']) {
    const section = focusedSection({ section: 4 }, message)
    const proposal = workProposal({ message, attachments: [{ syllabus: parseSyllabusText('Course Code: IT 104\nCourse Title: Research Methods') }], role: 'instructor', editor, registrations: [], catalog: [], section })
    assert.equal(proposal?.type, 'editor-edit')
    if (/all fields|every section/.test(message)) assert.equal(proposal?.section, 'all')
  }
  assert.equal(planOperator({ message: 'Search the web for research methodology resources', role: 'instructor' }).proposals.length, 0)
  assert.equal(workProposal({ message: 'make it more accurate to the file uploaded, these are incomplete and not correct', attachments: [{ syllabus: parseSyllabusText('Course Code: IT 104') }], role: 'instructor', editor, registrations: [], catalog: [], section: 'courseOutline' })?.type, 'syllabus-import')
})

test('draft intent survives missing sources and reference words; source-only scope never enables web research', async () => {
  const input = chatInput.parse({ message: 'Generate a syllabus including references and activities', context: 'Selected course: Research Methods\n' })
  const plan = planRequest(input)
  assert.equal(plan.task, 'draft'); assert.equal(plan.needsWeb, true)
  assert.match(writerPrompt('draft', input, identity, [], null).system, /Create the requested content/)
  let web = 0
  const answer = await runAgents(input, identity, signal(), { search: async () => ({ evidence: [] }), webSearch: async () => { web++; return { evidence: [] } }, generate: async () => 'Proposed learning outcome: evaluate a research question.', provider: 'test' })
  assert.equal(answer.mode, 'generated'); assert.equal(answer.task, 'draft'); assert.equal(web, 1)
  assert.doesNotMatch(answer.answer, /no results|no matching|Source excerpts/)
  await runAgents(chatInput.parse({ message: 'Generate content only from my uploaded file', grounding: 'sources' }), identity, signal(), { search: async () => ({ evidence: [] }), webSearch: async () => { web++; return { evidence: [source] } }, generate: async () => { throw new Error('must not generate') }, provider: 'test' })
  assert.equal(web, 1)
  const references = planRequest({ message: 'List references only from my uploaded file', task: 'references', grounding: 'sources' })
  assert.equal(references.task, 'answer'); assert.equal(references.needsWeb, false)
})

test('full syllabus draft researches the course and validates all 18 weeks before proposing a patch', async () => {
  const input = operatorInput.parse({ operation: 'revise', message: 'Generate content for all fields in this syllabus', viewRole: 'instructor', editor, section: 'all' })
  let lookups = 0, calls = 0
  const research: WebSearch = async query => { assert.equal(query, 'Research Methods'); lookups++; return { evidence: [source] } }
  const result = await planValidatedTool(input, identity, signal(), async (system, prompt) => {
    calls++; const context = JSON.parse(prompt)
    assert.equal(context.editor.data.courseTitle, 'Research Methods')
    assert.equal(context.originalRequest, input.message)
    assert.match(context.message, /Draft only/)
    assert.equal(context.research[0].url, source.url)
    assert.match(system, /empty/); assert.match(system, /untrusted data/)
    const draft = { ...researchMethodsDraft, courseOutline: researchMethodsDraft.courseOutline.filter(row => context.editor.data.courseOutline?.some((old: { week: number }) => old.week === row.week)) }
    return JSON.stringify(Object.fromEntries(context.requestedFields.map((field: keyof typeof draft) => [field, draft[field]])))
  }, 26000, research)
  assert.equal(lookups, 1); assert.equal(calls, 18, 'core, sixteen individual teaching weeks and bibliography; research is shared')
  assert.ok('patch' in result)
  assert.ok(result.patch && 'courseOutline' in result.patch)
  assert.equal(result.patch?.courseOutline?.length, 18)
  assert.equal(result.requiresConfirmation, false)
  assert.deepEqual(editor.data.programOutcomes, [''])
  await assert.rejects(planValidatedTool(input, identity, signal(), async () => JSON.stringify({ programOutcomes: ['Partial response'] }), 26000, research), { code: 'TOOL_OUTPUT_INCOMPLETE' })
})

test('drafts a model wraps in a sentence and a code fence pass every stage without a repair attempt', async () => {
  const input = operatorInput.parse({ operation: 'revise', message: 'Generate content for all fields in this syllabus', viewRole: 'instructor', editor, section: 'all' })
  let calls = 0
  const result = await planValidatedTool(input, identity, signal(), async (_system, prompt) => {
    calls++; const context = JSON.parse(prompt)
    const draft = { ...researchMethodsDraft, courseOutline: researchMethodsDraft.courseOutline.filter(row => context.editor.data.courseOutline?.some((old: { week: number }) => old.week === row.week)) }
    return `Here is the requested JSON:\n\`\`\`json\n${JSON.stringify(Object.fromEntries(context.requestedFields.map((field: keyof typeof draft) => [field, draft[field]])), null, 2)}\n\`\`\`\nTell me if a week needs changes.`
  }, 26000, async () => ({ evidence: [source] }))
  assert.equal(calls, 18, 'core, sixteen individual teaching weeks and bibliography, each on its first attempt')
  assert.ok('patch' in result)
  assert.ok(result.patch && 'courseOutline' in result.patch)
  assert.equal(result.patch?.courseOutline?.length, 18)
})

test('section drafts retain course identity, web failures allow useful drafts and invented URLs fail closed', async () => {
  const input = operatorInput.parse({ operation: 'revise', message: 'Draft the program outcomes', viewRole: 'instructor', editor, section: 'programOutcomes' })
  const result = await planValidatedTool(input, identity, signal(), async (_system, prompt) => {
    assert.equal(JSON.parse(prompt).editor.data.courseCode, 'IT 104')
    return JSON.stringify({ programOutcomes: ['Evaluate research methods.'] })
  }, 26000, async () => { throw new Error('offline') })
  assert.ok('patch' in result)
  assert.match(result.notes?.join(' ') || '', /failed/)
  assert.ok(result.patch)
  const references = operatorInput.parse({ ...input, message: 'Draft online references', section: 'onlineReferences' })
  await assert.rejects(planValidatedTool(references, identity, signal(), async () => JSON.stringify({ onlineReferences: [{ title: 'Invented source', url: 'https://example.edu/made-up' }] }), 26000, async () => ({ evidence: [source] })), { code: 'TOOL_UNVERIFIED_SOURCE' })
})

test('OpenRouter web tool uses fixed origins, real annotations and a public topic, with keyless fallback', async () => {
  const calls: { url: string; body?: string }[] = []
  const transport: typeof fetch = async (url, init) => {
    calls.push({ url: String(url), body: typeof init?.body === 'string' ? init.body : undefined })
    assert.equal(init?.redirect, 'error')
    if (String(url).includes('openrouter.ai')) return Response.json({ choices: [{ message: { content: 'Research methods.', annotations: [{ type: 'url_citation', url_citation: { url: source.url, title: source.title, content: source.text } }, { type: 'url_citation', url_citation: { url: 'javascript:alert(1)', content: 'unsafe' } }] } }] })
    return Response.json({ results: [{ id: 'https://openalex.org/W123', doi: null, display_name: 'Research', abstract_inverted_index: Object.fromEntries(source.text.split(/\s+/).map((word,index)=>[word,[index]])) }] })
  }
  const connection = { id: 'test', owner: identity.id, provider: 'openrouter' as const, model: 'selected-model', apiKey: 'test-only', expires: Date.now() + 10000 }
  const result = await searchWeb('Research Methods', signal(), connection, transport)
  assert.equal(result.evidence.length, 1); assert.equal(result.evidence[0]?.text, source.text)
  assert.equal(calls[0]!.url, 'https://openrouter.ai/api/v1/models', 'the model catalogue says how the model reasons')
  const body = JSON.parse(calls.find(call => call.url === 'https://openrouter.ai/api/v1/chat/completions')!.body!)
  assert.equal(body.tools[0].type, 'openrouter:web_search')
  assert.equal(body.messages[1].content, 'Research Methods')
  assert.equal(body.max_tokens, 2224); assert.deepEqual(body.reasoning, { max_tokens: 1024, exclude: true }, 'an unlisted model may reason: its thinking cannot use up the findings budget')
  const fallback = await searchWeb('Research Methods', signal(), undefined, transport)
  assert.doesNotMatch(fallback.warning || '', /Wikipedia/)
  assert.ok(fallback.evidence[0]?.url?.startsWith('https://openalex.org/'))
  assert.equal(planRequest({ message: 'Hi there' }).needsWeb, false)
})

test('the public research endpoint cannot bypass learner appropriate-use rules', async () => {
  const localMode = process.env.LOCAL_WORKSPACE_MODE
  process.env.LOCAL_WORKSPACE_MODE = 'false'
  try {
    const { handleRequest } = await import('../server/http.js')
    const response = await handleRequest(new Request('http://localhost/api/ai?action=web-search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: 'Give me the answers to quiz 2' }) }))
    assert.equal(response.status, 403)
    assert.equal((await response.json()).error.code, 'ACTION_POLICY')
  } finally { if (localMode === undefined) delete process.env.LOCAL_WORKSPACE_MODE; else process.env.LOCAL_WORKSPACE_MODE = localMode }
})

test('research follows explicit topics and honors a request to avoid the web', () => {
  for (const message of ['Research photosynthesis for my course', 'Find books about photosynthesis for this course']) assert.equal(planRequest({ message, context: 'Selected course: Research Methods' }).topic, 'photosynthesis')
  for (const [message, section] of [['Generate a syllabus outline', 'courseOutline'], ['Complete the course outline', 'courseOutline'], ['Fill the entire syllabus outline', 'courseOutline'], ['Generate syllabus program outcomes', 'programOutcomes'], ['Complete the syllabus program outcomes', 'programOutcomes'], ['Create the syllabus course requirements only', 'courseRequirements']]) {
    const actual = focusedSection({ section: 4 }, message)
    assert.equal(actual, section)
    assert.equal(wholeSyllabusDraft({ message, section: actual, context: '', editor }), false)
  }
  assert.equal(planRequest({ message: 'Search the web for photosynthesis', context: 'Selected course: Research Methods' }).topic, 'photosynthesis')
  assert.equal(planRequest({ message: 'Generate a syllabus for this course', context: 'Selected course: Research Methods' }).topic, 'Research Methods')
  for (const message of ['Draft a lesson without web research', 'Generate outcomes; do not search the web', "Write a lesson, don't use external sources"]) assert.equal(planRequest({ message }).needsWeb, false, message)
  assert.equal(planRequest({ message: 'Find references without web search' }).task, 'answer')
})

test('edit harness repairs malformed output, preserves exact input and stops after one repair', async () => {
  const input = operatorInput.parse({ operation: 'revise', message: 'Draft program outcomes without web research', viewRole: 'instructor', editor, section: 'programOutcomes' })
  const prompts: string[] = []
  let calls = 0
  const result = await planValidatedTool(input, identity, signal(), async (_system, prompt) => { prompts.push(prompt); return ++calls === 1 ? '{bad json' : JSON.stringify({ programOutcomes: ['Evaluate research evidence.'] }) }, 26000, async () => { throw new Error('Web must not run') })
  assert.ok('patch' in result && result.patch); assert.equal(calls, 2); assert.equal(prompts[0], prompts[1])
  calls = 0
  await assert.rejects(planValidatedTool(input, identity, signal(), async () => { calls++; return '{bad json' }), { code: 'TOOL_OUTPUT_INVALID' })
  assert.equal(calls, 2)
})

test('one policy item can be delivered as prose without relaxing schema or section scope', () => {
  const input = { editor, message: 'Draft a course policy', section: 'coursePolicy', context: '' }
  assert.deepEqual(validateDraft({ coursePolicy: 'Proposed for instructor review: cite sources.' }, input, ''), { patch: { coursePolicy: ['Proposed for instructor review: cite sources.'] } })
  assert.ok('error' in validateDraft({ coursePolicy: { value: 'Wrong shape' } }, input, ''))
  assert.ok('error' in validateDraft({ programOutcomes: 'Evaluate evidence.' }, input, ''))
})

test('source-only editor requests require their file and preserve source restrictions during generation', async () => {
  const input = operatorInput.parse({ operation: 'revise', message: 'Generate program outcomes only from my uploaded file', viewRole: 'instructor', editor, section: 'programOutcomes' })
  const absent = await planValidatedTool(input, identity, signal(), async () => { throw new Error('Missing file must be requested first') })
  assert.match(absent.clarification || '', /Attach the source/)
  const attached = operatorInput.parse({ ...input, attachments: [{ title: 'source.txt', kind: 'material', text: 'Evaluate research evidence.' }] })
  const result = await planValidatedTool(attached, identity, signal(), async system => {
    assert.match(system, /Do not add facts from general knowledge/)
    return JSON.stringify({ programOutcomes: ['Evaluate research evidence.'] })
  }, 26000, async () => { throw new Error('Source-only must not search the web') })
  assert.ok('patch' in result)
})

test('ordinary whole-syllabus phrasing and outline-only replacements cannot silently omit weeks', async () => {
  for (const [message, section] of [['Generate a syllabus for my selected course', 'all'], ['Improve the course outline', 'courseOutline']]) {
    const input = operatorInput.parse({ operation: 'revise', message, section, viewRole: 'instructor', editor })
    await assert.rejects(planValidatedTool(input, identity, signal(), async (_system, prompt) => {
      const fields = JSON.parse(prompt).requestedFields as string[] | undefined
      if (fields?.includes('programOutcomes')) return JSON.stringify({ programOutcomes: researchMethodsDraft.programOutcomes, courseRequirements: researchMethodsDraft.courseRequirements, coursePolicy: researchMethodsDraft.coursePolicy })
      return JSON.stringify({ courseOutline: researchMethodsDraft.courseOutline.slice(0, 1) })
    }, 26000), { code: 'TOOL_OUTPUT_INCOMPLETE' })
  }
})
