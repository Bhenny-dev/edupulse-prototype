import test from 'node:test'
import assert from 'node:assert/strict'
import { courseInput, courseOutput } from '../server/contracts.js'
import { answerKeyCheck, draftCoursewareAgents, draftCoursewareStep, inventedLinks, keywordUse, outlineCoverage, repairDraft, withReferences } from '../src/lib/rag/courseware.js'
import { buildCourseInput } from '../src/utils/courseInput.js'
import { tableOutline } from '../src/utils/syllabusParser.js'
import type { AgentDeps, Evidence } from '../src/lib/rag/types.js'

const signal = () => AbortSignal.timeout(10000)
const plan = { activities: '', assessments: '', teachingMaterials: [], resources: [] }
const draft = (over: { correctIndex?: number; explanation?: string; material?: string } = {}) => ({
  material: { title: 'Loops in C', sections: [{ heading: 'For loops', body: over.material || 'A for loop repeats statements while a counter stays within a limit, and nested loops trace tables row by row.' }, { heading: 'While loops', body: 'A while loop checks its condition before each pass and stops when the condition becomes false.' }, { heading: 'Worked trace and practice', body: 'A loop combines an initial state, a test and a state update. Start a counter at zero, print its current value and increase it by one while it remains below three. The visible output is zero, one and two; three is never printed because the test is evaluated before the body. Trace the counter and the truth value in separate columns before running the example. Next change the starting value to one and predict the output again. Compare your prediction with the actual result and explain any difference. An update that never moves the state toward the stopping condition may cause repeated execution. During practice, identify the initial value, stopping test and update separately before rewriting the loop. A bounded count and a sentinel communicate different reasons for termination. A count-controlled loop is appropriate when the number of entries is known in advance; the counter records how many entries have been handled. A sentinel-controlled loop instead recognizes a reserved input value. Test the sentinel before processing the input so that the sentinel is never included in the result. For example, read positive values until zero is entered and accumulate their sum: input two, five, zero produces seven, not an extra data record. Record the input, decision and running total in separate trace-table columns. Consider the empty-input case, immediate sentinel case and a normal sequence before running the program. Check that input is refreshed in the loop body. Reusing an unchanged input or forgetting the counter update can prevent termination. During practice, compare your predicted trace with the actual output and explain which statement changes the state. A correct result for one sequence does not establish correctness for every sequence, so use boundary cases as well as typical values.' }] },
  activity: { title: 'Pair-programming laboratory', sections: [{ heading: 'Trace the table', body: 'Pairs trace a nested-loop multiplication table by hand before writing the program in the laboratory.' }, { heading: 'Compare output', body: 'Run the program and compare its output with the trace table, noting each difference. First, identify the starting state, stopping condition and state update in the supplied example. Work with a partner: one learner predicts the next state and the other records the prediction in a trace table. Swap roles after three iterations. Next, run the example and compare every recorded state with the actual output. Record discrepancies rather than silently correcting the prediction. Repeat with the smallest valid input and an input at the stopping boundary. Submit the trace table, the tested inputs, the observed output and a short explanation of the condition that ended each run. Review whether the predicted states match the executed statements and whether the explanation accounts for the boundary case. Discuss any loop that did not terminate and identify the missing or incorrect state update before attempting a correction.' }] },
  assessment: { title: 'Loop tracing quiz', questions: [
    { text: 'Which structure processes items first in, first out?', options: ['Stack', 'Queue', 'Tree', 'Graph'], correctIndex: over.correctIndex ?? 1, explanation: over.explanation || 'A queue processes items first in, first out.' },
    { text: 'Which loop checks its condition after the body runs?', options: ['for loop', 'while loop', 'do-while loop', 'nested loop'], correctIndex: 2, explanation: 'A do-while loop runs the body first and checks the condition after it.' },
    { text: 'What does a loop counter track in a for loop?', options: ['The number of passes', 'The file size', 'The memory address', 'The compiler version'], correctIndex: 0, explanation: 'The counter tracks the number of passes the loop has made.' },
  ] },
})

// A minimal stand-in for the DOM that mammoth's HTML becomes in the browser.
const cell = (...paragraphs: string[]) => ({ textContent: paragraphs.join(''), querySelectorAll: () => paragraphs.map(textContent => ({ textContent })) })
const row = (...cells: ReturnType<typeof cell>[]) => ({ querySelectorAll: () => cells })
const doc = (...rows: ReturnType<typeof row>[]) => ({ querySelectorAll: () => [{ querySelectorAll: () => rows }] })

test('Word-table outlines keep each paragraph: separate topics, readable outcomes and the resources column', () => {
  const outline = tableOutline(doc(
    row(cell('Week'), cell('Intended Learning Outcomes'), cell('Topics'), cell('TLA'), cell('Assessment'), cell('Resources')),
    row(cell('1'), cell('Define programming.', 'Explain compilers.'), cell('1. What is Programming', '2. Compilers vs Interpreters; Types of languages'), cell('Lecture-discussion'), cell('Short quiz'), cell('Deitel, P.; Deitel, H. (2016). C How to Program', 'https://cs50.harvard.edu/x/')),
  ))
  assert.equal(outline.length, 1)
  assert.deepEqual(outline[0]!.contents, ['What is Programming', 'Compilers vs Interpreters', 'Types of languages'])
  assert.equal(outline[0]!.ilos, 'Define programming.\nExplain compilers.')
  assert.deepEqual(outline[0]!.resources.map(r => r.name), ['Deitel, P.; Deitel, H. (2016). C How to Program', 'https://cs50.harvard.edu/x/'])
  assert.equal(outline[0]!.resources[1]!.url, 'https://cs50.harvard.edu/x/')
})

test('the generation request carries the week plan: activity, assessment, teaching materials and resources', () => {
  const input = buildCourseInput({ courseCode: 'IT 102', courseTitle: 'Programming', courseOutline: [{ week: 3, ilos: 'Trace loops.', contents: ['for loops', { name: 'while loops' }], activities: 'Laboratory', assessments: 'Quiz', teachingMaterials: ['Slides'], resources: [{ name: 'CS50 notes', url: 'https://cs50.harvard.edu/x/' }] }] }, 3)
  assert.deepEqual(input.topics, ['for loops', 'while loops'])
  assert.deepEqual(courseInput.parse(input).plan, { activities: 'Laboratory', assessments: 'Quiz', teachingMaterials: ['Slides'], resources: [{ name: 'CS50 notes', url: 'https://cs50.harvard.edu/x/' }] })
})

test('the answer-key check flags a key that its own explanation contradicts', async () => {
  assert.deepEqual((await answerKeyCheck(draft(), signal())).issues, [])
  const wrong = await answerKeyCheck(draft({ correctIndex: 0 }), signal())
  assert.deepEqual(wrong, { checked: 3, consistent: 2, issues: [{ question: 1, marked: 0, supported: 1 }] })
})

test('references come only from the syllabus and the library; invented links are removed', () => {
  const library: Evidence = { id: 'e1', documentId: 'd1', title: 'Control flow - Wikipedia', text: 'Loops repeat.', page: 4, section: 'Loops', flagged: false, origin: 'private', method: 'hybrid', similarity: 0.5, rrf: 0.03, relevance: 2, query: '' }
  const withPlan = { ...plan, teachingMaterials: ['Week 3 slides'], resources: [{ name: 'CS50 notes', url: 'https://cs50.harvard.edu/x/' }] }
  const invented = draft({ material: 'See https://example.com/loops and https://cs50.harvard.edu/x/notes/1 for nested loops and tracing tables in practice.' })
  assert.deepEqual(inventedLinks(invented, withPlan), ['https://example.com/loops'])
  const result = withReferences(invented, withPlan, [library])
  const refs = result.material.sections.at(-1)!
  assert.equal(refs.heading, 'References')
  assert.match(refs.body, /\[1\] Control flow - Wikipedia, p\. 4 \(Loops\).*knowledge-library passage/)
  assert.match(refs.body, /Planned syllabus resources \(a listing alone is not evidence\)/)
  assert.match(refs.body, /CS50 notes - https:\/\/cs50\.harvard\.edu\/x\//)
  assert.match(refs.body, /Week 3 slides/)
  assert.match(result.material.sections[0]!.body, /\(link removed: not listed in the syllabus\) and https:\/\/cs50\.harvard\.edu\/x\/notes\/1/)
  assert.match(withReferences(draft(), plan, []).material.sections.at(-1)!.body, /No references are listed/)
})

test('coverage checks every topic and outcome, and whether the activity and assessment follow the plan', async () => {
  const topics = ['for loops', 'while loops', 'do-while loops', 'nested loops', 'loop counters', 'tracing tables', 'queue', 'stack', 'tree', 'graph']
  const coverage = await outlineCoverage({ topics, outcomes: 'Trace nested loops. Compare loop types.', plan: { ...plan, activities: 'Pair-programming laboratory: trace a nested-loop table', assessments: 'Loop tracing quiz' } }, draft(), signal())
  assert.equal(coverage.items.filter(i => i.kind === 'topic').length, 10, 'no topic beyond the first eight is skipped')
  assert.deepEqual(coverage.items.filter(i => i.kind === 'activity' || i.kind === 'assessment').map(i => [i.kind, i.status]), [['activity', 'covered'], ['assessment', 'covered']])
})

test('activity generation receives the complete syllabus plan and is told to carry out each deliverable', async () => {
  const activityPlan = `Pair-programming laboratory: ${'Trace a nested-loop table, write the program, and compare its output. '.repeat(9)}`
  let activityRequest: { plannedActivity: string } | undefined
  await draftCoursewareAgents({
    courseCode: 'TEST', courseTitle: 'Programming', week: 1,
    topics: ['for loops'], outcomes: 'Explain how for loops repeat statements.',
    referenceText: '', plan: { ...plan, activities: activityPlan },
  }, signal(), {
    provider: 'test',
    search: async () => ({ evidence: [] }),
    generate: async (system, prompt) => {
      const request = JSON.parse(prompt) as { generationStep: string; plannedActivity: string }
      if (request.generationStep === 'activity') {
        activityRequest = request
        assert.match(system, /Match every concrete action and deliverable named in plannedActivity/)
        return JSON.stringify({ activity: draft().activity })
      }
      return JSON.stringify({ material: draft().material })
    },
  })
  assert.equal(activityRequest?.plannedActivity, activityPlan.trim())
})

test('assessment plan coverage aggregates question evidence and excludes its generic format label', async () => {
  const compared: string[][] = []
  const similarity: NonNullable<AgentDeps['similarity']> = async (_left, right) => {
    compared.push(right)
    return [[0.4]]
  }
  const coverage = await outlineCoverage({
    topics: [], outcomes: '',
    plan: { ...plan, assessments: 'A quiz about variable reassignment and const bindings.' },
  }, {
    assessment: {
      title: 'Variables and constants',
      questions: [
        { text: 'What does variable reassignment change?', type: 'multiple_choice', topic: 'Variables', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'Reassigning a variable changes its stored value.' },
        { text: 'What is a const binding?', type: 'multiple_choice', topic: 'Constants', options: ['const', 'let', 'var', 'function'], correctIndex: 0, explanation: 'A const binding cannot be reassigned.' },
      ],
    },
  }, signal(), similarity)
  assert.deepEqual(coverage.items.map(({ text, status }) => [text, status]), [['variable reassignment and const bindings.', 'covered']])
  assert.equal(coverage.method, 'semantic+lexical')
  assert.equal(compared.length, 1)
  assert.match(compared[0]![0]!, /Reassigning a variable/)
  assert.match(compared[0]![0]!, /A const binding cannot be reassigned/)
})

test('the courseware graph searches every topic, revises a wrong answer key and adds syllabus references', async () => {
  const queries: string[] = [], prompts: { topics: string[]; plannedActivity: string; correction: string }[] = []
  let assessmentAttempts = 0
  const deps: AgentDeps & { generate: NonNullable<AgentDeps['generate']> } = {
    search: async query => { queries.push(query); return { evidence: [] } }, provider: 'test',
    generate: async (_system,prompt) => {
      const part=JSON.parse(prompt);prompts.push(part)
      const attempt=part.generationStep==='assessment'?++assessmentAttempts:0
      const value=draft({correctIndex:attempt<=3?0:1})
      if(attempt===1){
        const options=value.assessment.questions[0]!.options
        options[1]=options[0]!
      }
      if(attempt===3)value.assessment.questions.pop()
      if(part.generationStep.startsWith('lesson'))value.material.sections.unshift(...part.topics.map((topic:string)=>({heading:topic,body:`${topic} can be investigated by tracing the changing state, recording the boundary conditions and comparing the predicted result with the executed example.`})))
      return JSON.stringify(value)
    },
  }
  const topics = Array.from({ length: 14 }, (_, i) => `topic number ${i + 1} on loops`)
  const result = await draftCoursewareAgents({ courseCode: 'IT 102', courseTitle: 'Programming', week: 7, topics, outcomes: 'Trace nested loops.', referenceText: '', plan: { ...plan, activities: 'Pair-programming laboratory', assessments:'Loop tracing quiz', resources: [{ name: 'CS50 notes', url: 'https://cs50.harvard.edu/x/' }] } }, signal(), deps)
  for (const topic of topics) assert.ok(queries.some(q => q.includes(topic)), `${topic} searched`)
  assert.ok(prompts.filter((p:any)=>p.generationStep.startsWith('lesson')).every(p=>p.topics.length<=3))
  assert.ok(prompts.some(p=>p.plannedActivity==='Pair-programming laboratory'))
  assert.equal(assessmentAttempts, 4)
  assert.ok(prompts.some(p=>/Options must be distinct/.test(p.correction)))
  assert.ok(prompts.some(p=>/Question 1 repeats a choice at positions 1 and 2; make every option different\./.test(p.correction)))
  assert.ok(prompts.some(p=>/Question 1: the explanation supports option 1 but correctIndex is 0/.test(p.correction)))
  assert.ok(prompts.some(p=>/Too small: expected array to have >=3 items/.test(p.correction) && /Question 1: the explanation supports option 1 but correctIndex is 0/.test(p.correction)))
  assert.deepEqual(result.answerKey.issues, [])
  assert.match(result.content.material.sections.at(-1)!.body, /CS50 notes - https:\/\/cs50\.harvard\.edu\/x\//)
  assert.doesNotMatch(result.warning || '', /first 12/)
  assert.equal(result.coverage.items.filter(i => i.kind === 'topic').length, 14)
})

test('an unresolved objective answer key is rejected after bounded corrections', async () => {
  let assessmentAttempts = 0
  await assert.rejects(draftCoursewareAgents({
    courseCode: 'TEST', courseTitle: 'Programming', week: 1,
    topics: ['for loops'], outcomes: 'Trace for loops.',
    referenceText: '', plan: { ...plan, assessments: 'Loop tracing quiz' },
  }, signal(), {
    provider: 'test',
    search: async () => ({ evidence: [] }),
    generate: async (_system, prompt) => {
      const { generationStep } = JSON.parse(prompt) as { generationStep: string }
      if (generationStep.startsWith('lesson')) return JSON.stringify({ material: draft().material })
      if (generationStep === 'activity') return JSON.stringify({ activity: draft().activity })
      if (generationStep === 'assessment') {
        assessmentAttempts++
        return JSON.stringify({ assessment: draft({ correctIndex: 0 }).assessment })
      }
      assert.fail(`Unexpected generation step: ${generationStep}`)
    },
  }), { code: 'INVALID_GENERATION', message: /answer key still conflicts/ })
  assert.equal(assessmentAttempts, 4)
})

test('assessment retries explain format and exact-topic corrections', async () => {
  const prompts: { generationStep: string; correction: string; plannedAssessment: string; plannedFormat: string }[] = []
  let assessmentAttempts = 0, assessmentSystem = ''
  const result = await draftCoursewareAgents({
    courseCode: 'TEST', courseTitle: 'Programming', week: 1,
    topics: ['for loops', 'while loops'], outcomes: 'Trace loop behavior.',
    referenceText: '', plan: { ...plan, assessments: 'A quiz about loop tracing.', assessmentTypes: ['Multiple choice'] },
  }, signal(), {
    provider: 'test',
    search: async () => ({ evidence: [] }),
    generate: async (system, prompt) => {
      const request = JSON.parse(prompt) as { generationStep: string; correction: string; plannedAssessment: string; plannedFormat: string }
      prompts.push(request)
      if (request.generationStep !== 'assessment') return JSON.stringify({ material: draft().material })
      assessmentAttempts++
      assessmentSystem = system
      const assessment = draft().assessment
      assessment.questions = assessment.questions.map((question, index) => ({
        ...question,
        type: assessmentAttempts === 1 && index === 0 ? 'true_false' : 'multiple_choice',
        options: assessmentAttempts === 1 && index === 0 ? ['True', 'False'] : question.options,
        correctIndex: assessmentAttempts === 1 && index === 0 ? 0 : question.correctIndex,
        topic: index % 2 === 0 ? 'for loops and while loops' : 'while loops',
      }))
      if (assessmentAttempts === 1) {
        assert.match(system, /Never merge, combine or paraphrase topic names/)
        assert.match(system, /3 to 5, never fewer than 3/)
        assert.match(system, /Match every concrete concept, skill and deliverable named in plannedAssessment/)
        assert.match(system, /exactly one correct answer/)
        assert.match(system, /do not quote or repeat incorrect option wording or values/)
        assert.match(system, /complete answer/)
      }
      return JSON.stringify({ assessment })
    },
  })
  const assessmentPrompts = prompts.filter(prompt => prompt.generationStep === 'assessment')
  assert.equal(assessmentPrompts.length, 2)
  assert.match(assessmentSystem, /never assign to a const binding because that throws before later statements execute/)
  assert.deepEqual([assessmentPrompts[0]!.plannedAssessment, assessmentPrompts[0]!.plannedFormat], ['loop tracing.', 'multiple_choice'])
  assert.match(assessmentPrompts[1]!.correction, /Copy each question topic exactly/)
  const generatedAssessment = result.content.assessment
  assert.ok(generatedAssessment)
  assert.equal(generatedAssessment.questions.length, 3)
  assert.ok(generatedAssessment.questions.every(question => ['for loops', 'while loops'].includes(question.topic || '')))
})

test('empty-library courseware researches the teaching topic, keeps provenance and honors source-only mode', async () => {
  const source: Evidence = { id: 'public-loops', documentId: 'public-loops', title: 'Loop reference', text: 'A for loop repeats statements while a counter stays within a limit.', url: 'https://example.edu/loops', page: null, section: 'Search excerpt', flagged: false, origin: 'web', method: 'web-search', similarity: null, rrf: 1, relevance: 3, query: 'loops' }
  let calls = 0
  const input = { courseCode: 'TEST', courseTitle: 'Programming', week: 1, topics: ['for loops'], outcomes: 'Explain for loops.', referenceText: 'PRIVATE CONTEXT DO NOT SEND TO SEARCH', plan }
  const deps = { provider: 'test', search: async () => ({ evidence: [] }), webSearch: async (query: string) => { calls++; assert.match(query, /Programming.*for loops/); assert.doesNotMatch(query, /PRIVATE/); return { evidence: [source] } }, generate: async () => JSON.stringify(draft()) }
  const result = await draftCoursewareAgents(input, signal(), deps)
  assert.equal(calls, 1); assert.equal(result.sources[0]?.origin, 'web')
  assert.match(result.content.material.sections.at(-1)!.body, /https:\/\/example.edu\/loops.*public research excerpt/)
  await draftCoursewareAgents({ ...input, research: 'sources' }, signal(), deps)
  assert.equal(calls, 1)
})

test('a lesson a model wraps in a sentence and a code fence is read on the first attempt', async () => {
  let attempts = 0
  const input = { courseCode: 'TEST', courseTitle: 'Programming', week: 1, topics: ['for loops'], outcomes: 'Explain for loops.', referenceText: '', plan, research: 'sources' as const }
  const result = await draftCoursewareAgents(input, signal(), { provider: 'test', search: async () => ({ evidence: [] }), webSearch: async () => ({ evidence: [] }), generate: async () => { attempts++; return `Here is the lesson as JSON:\n\`\`\`json\n${JSON.stringify(draft())}\n\`\`\`\nAsk if you want another example.` } })
  assert.equal(attempts, 1)
  assert.ok(result.content.material.sections.length)
})

test('courseware writer receives the original teaching instruction on each attempt without sending it to public search', async () => {
  const request = 'Generate the lesson in Filipino with two worked examples for my confidential tutoring group.'
  const prompts: { currentRequest: string }[] = []
  await draftCoursewareAgents({ courseCode: 'TEST', courseTitle: 'Programming', week: 1, topics: ['for loops'], outcomes: 'Explain for loops.', referenceText: '', request, plan }, signal(), {
    provider: 'test', search: async () => ({ evidence: [] }),
    webSearch: async query => { assert.doesNotMatch(query, /confidential|Filipino|worked examples/); return { evidence: [] } },
    generate: async (system, prompt) => {
      assert.match(system, /currentRequest is the instructor instruction/)
      prompts.push(JSON.parse(prompt))
      return JSON.stringify(prompts.length === 1 ? draft({ correctIndex: 0 }) : draft())
    },
  })
  assert.equal(prompts.length, 1, 'an unrelated quiz key is not generated for a lesson-only outline')
  assert.ok(prompts.every(prompt => prompt.currentRequest === request))
})

test('courseware enforces request source restrictions even when the API research flag is omitted', async () => {
  const input = { courseCode: 'TEST', courseTitle: 'Programming', week: 1, topics: ['for loops'], outcomes: 'Explain for loops.', referenceText: 'Source detail. '.repeat(100) + 'FINAL SUPPLIED SYLLABUS DETAIL', plan }
  let searches = 0, generations = 0
  const deps = {
    provider: 'test', search: async () => { searches++; return { evidence: [] } },
    webSearch: async () => { assert.fail('Restricted requests must not search the web') },
    generate: async (system: string, prompt: string) => {
      generations++
      if (/syllabus|outline/.test(JSON.parse(prompt).currentRequest)) {
        assert.match(system, /supplied syllabus only/)
        assert.match(JSON.parse(prompt).courseContext, /FINAL SUPPLIED SYLLABUS DETAIL$/)
        assert.deepEqual(JSON.parse(prompt).retrievedReferences, [])
      }
      return JSON.stringify(draft())
    },
  }
  await draftCoursewareAgents({ ...input, request: 'Generate a lesson without web research' }, signal(), deps)
  assert.equal(searches, 1, 'no-web still permits authorized library retrieval')
  for (const request of ['Generate a lesson only from the syllabus', 'Generate a lesson using only the selected outline']) {
    const result = await draftCoursewareAgents({ ...input, request }, signal(), deps)
    assert.deepEqual(result.sources, [])
  }
  assert.equal(searches, 1, 'syllabus-only must not retrieve other private documents')
  const before = generations
  for (const request of ['Generate a lesson only from my uploaded file', 'Generate a lesson based on the attached document']) await assert.rejects(draftCoursewareAgents({ ...input, request }, signal(), deps), { code: 'SOURCE_REQUIRED' })
  assert.equal(searches, 1)
  assert.equal(generations, before, 'missing requested attachments must fail before generation')
})

test('syllabus source links do not authorize lookalike hosts or adjacent paths', () => {
  const result = inventedLinks(draft({ material: 'Read https://trusted.edu.evil.test/notes and https://trusted.edu/notes-evil for for loops.' }), { ...plan, resources: [{ name: 'Source', url: 'https://trusted.edu/notes' }] })
  assert.equal(result.length, 2)
})

test('an irrelevant library candidate does not suppress public topic research', async () => {
  const unrelated: Evidence = { id: 'unrelated', documentId: 'unrelated', title: 'Unrelated record', text: 'A calendar lists dates and holidays.', origin: 'private', method: 'hybrid', page: null, section: null, flagged: false, similarity: 0.1, rrf: 0.03, relevance: null, query: '' }
  let searches = 0
  const result = await draftCoursewareAgents({ courseCode: 'TEST', courseTitle: 'Programming', week: 1, topics: ['for loops'], outcomes: 'Trace for loops.', referenceText: '', plan }, signal(), { provider: 'test', search: async () => ({ evidence: [unrelated] }), rerank: async (_query, passages) => passages.map(() => -20), webSearch: async () => { searches++; return { evidence: [] } }, generate: async () => JSON.stringify(draft()) })
  assert.equal(searches, 1)
  assert.equal(result.sources.length, 0)
})

test('a valid JSON shell with tiny lesson bodies is rejected after bounded retries', async () => {
  const shell = draft()
  shell.material.sections = [{ heading: 'Overview', body: 'Variables store values for use in a program.' }, { heading: 'Practice', body: 'Write some code that uses a variable.' }]
  let calls = 0
  await assert.rejects(draftCoursewareAgents({ courseCode: 'TEST', courseTitle: 'Programming', week: 1, topics: ['variables'], outcomes: 'Explain variables.', referenceText: '', plan }, signal(), { provider: 'test', search: async () => ({ evidence: [] }), generate: async () => { calls++; return JSON.stringify(shell) } }), { code: 'INVALID_GENERATION' })
  assert.equal(calls, 4)
})

test('mechanical repairs fix extra questions, letter keys and option labels, and invent nothing', () => {
  const raw = draft() as unknown as { assessment: { questions: Record<string, unknown>[] } }
  const extra = { text: 'Which keyword ends a loop early in C?', options: ['A) break', 'B) continue', 'C) return', 'D) goto'], correctIndex: 'A', explanation: 'The break keyword ends the loop early.' }
  raw.assessment.questions.push(extra, { ...extra }, { ...extra })
  const { value, repairs } = repairDraft(raw)
  const parsed = courseOutput.parse(value)
  assert.equal(parsed.assessment.questions.length, 5)
  assert.deepEqual(parsed.assessment.questions[3]!.options, ['break', 'continue', 'return', 'goto'])
  assert.equal(parsed.assessment.questions[3]!.correctIndex, 0)
  assert.ok(repairs.includes('kept the first 5 of 6 questions'))
  // A key that names no option, and options labeled out of order, are left for the schema check to reject.
  const unclear = repairDraft({ assessment: { questions: [{ correctIndex: 'E', options: ['B) one', 'A) two', 'C) three', 'D) four'] }] } }).value as { assessment: { questions: { correctIndex: unknown; options: string[] }[] } }
  assert.equal(unclear.assessment.questions[0]!.correctIndex, 'E'); assert.equal(unclear.assessment.questions[0]!.options[0], 'B) one')
})

test('excess generated document sections are combined without losing their text', () => {
  const sections = Array.from({ length: 10 }, (_, index) => ({ heading: `Section ${index + 1}`, body: `This is the preserved body text for section ${index + 1}.` }))
  const { value, repairs } = repairDraft({ activity: { title: 'Assignment activity', sections } })
  const activity = courseOutput.shape.activity.parse((value as { activity: unknown }).activity)
  assert.equal(activity.sections.length, 8)
  const content = activity.sections.map(section => section.body).join('\n')
  for (let index = 1; index <= 10; index++) assert.match(content, new RegExp(`section ${index}[.]`))
  assert.deepEqual(repairs, ['activity: combined 10 sections into 8 without dropping content'])
})

test('keyword topics such as "for" and "do-while" are checked, and count only where the draft uses them as keywords', async () => {
  assert.equal(keywordUse('nested loops'), null)
  assert.ok(keywordUse('for')!.test('A for loop repeats a block.')); assert.ok(keywordUse('do-while')!.test('Write a do while loop.'))
  assert.ok(keywordUse('while')!.test('while (count < 10)')); assert.ok(keywordUse('for')!.test('The keyword for starts the loop.'))
  assert.equal(keywordUse('for')!.test('For example, a counter tracks progress.'), false)
  const coverage = await outlineCoverage({ topics: ['for', 'while', 'do-while', 'break/continue'], outcomes: 'Use loop structures to implement iterative solutions.' }, draft(), signal())
  assert.deepEqual(coverage.items.filter(i => i.kind === 'topic').map(i => [i.text, i.status]), [['for', 'covered'], ['while', 'covered'], ['do-while', 'covered'], ['break/continue', 'missing']])
})

test('a reference list written by the model is replaced, and no section is dropped to make room', () => {
  const eight = draft()
  eight.material.sections = Array.from({ length: 7 }, (_, i) => ({ heading: `Part ${i + 1}`, body: 'A for loop repeats statements while a counter stays within a limit.' }))
  eight.material.sections.push({ heading: 'References', body: 'Smith, J. (2019). Loops Made Easy. https://example.com/loops' })
  const result = withReferences(eight, { ...plan, teachingMaterials: ['Week 3 slides'] }, [])
  assert.deepEqual(result.material.sections.map(s => s.heading), ['Part 1', 'Part 2', 'Part 3', 'Part 4', 'Part 5', 'Part 6', 'Part 7', 'References'])
  assert.equal(result.material.sections.at(-1)!.body, 'Planned syllabus resources (a listing alone is not evidence):\n- Week 3 slides')
  const full = draft(); full.material.sections = Array.from({ length: 8 }, (_, i) => ({ heading: `Part ${i + 1}`, body: 'A while loop checks its condition before every pass.' }))
  assert.equal(withReferences(full, plan, []).material.sections.length, 9)
})


test('section assessments use their teaching output, retain separate formats and fail before inference without references',async()=>{
 const sections=[{id:'one',ilos:'Explain for loops.',contents:['for loops'],activities:'',assessments:'Quiz',assessmentTypes:['Multiple choice']},{id:'two',ilos:'Explain while loops.',contents:['while loops'],activities:'',assessments:'Explain the trace.',assessmentTypes:['Essay']}]
 const input={courseCode:'TEST',courseTitle:'Programming',week:1,topics:['for loops','while loops'],outcomes:'Explain loops.',referenceText:'',plan,sections,syllabusReferences:[{kind:'link' as const,title:'Loop notes',url:'https://teaching.example.org/loops',authors:'',year:'',publisher:''}],research:'sources' as const}
 const prompts:{generationStep:string;generatedTeaching?:string;topics:string[]}[]=[]
 const evidence:Evidence={id:'retained-loop',documentId:'retained-loop',title:'Loop notes',text:'A for loop repeats statements while a counter stays within a limit. A while loop checks its condition before each pass.',origin:'private',method:'hybrid',page:1,section:'Loops',flagged:false,similarity:1,rrf:1,relevance:5,query:'loops'}
 const deps={provider:'test',search:async()=>({evidence:[]}),sourceEvidence:async()=>({evidence:[evidence]}),generate:async(_system:string,prompt:string)=>{
  const part=JSON.parse(prompt);prompts.push(part);const value=draft()
  if(part.generationStep==='assessment-2')return JSON.stringify({assessment:{title:'Written trace',questions:value.assessment.questions.map(question=>({...question,type:'short_answer',options:[],correctIndex:0,topic:part.topics[0]}))}})
  return JSON.stringify(part.generationStep.startsWith('assessment')?{assessment:value.assessment}:{material:value.material})
 }}
 await assert.rejects(draftCoursewareAgents(input,signal(),{...deps,sourceEvidence:async()=>({evidence:[]})}),{code:'SOURCE_NOT_READY'})
 assert.equal(prompts.length,0)
 // R-I6: once the instructor confirms, the same section drafts from the context available and says so.
 const limited=await draftCoursewareAgents({...input,allowLimitedSources:true},signal(),{...deps,sourceEvidence:async()=>({evidence:[]})})
 assert.ok(limited.content.assessments?.length,'a confirmed limited-sources request is not refused')
 assert.match(String(limited.warning),/no saved reference passage covered this topic/)
 prompts.length=0
 const result=await draftCoursewareAgents(input,signal(),deps)
 assert.deepEqual(result.content.assessments?.map(assessment=>assessment.outlineSectionId),['one','two'])
 const written=result.content.assessments?.[1]?.questions[0]
 assert.equal(written?.type,'short_answer');assert.ok(written&&'responseFormat' in written);assert.equal(written.responseFormat,'essay')
 for(const prompt of prompts.filter(value=>value.generationStep.startsWith('assessment')))assert.match(prompt.generatedTeaching||'',/Worked trace and practice/)
 let attempts=0
 const grounded=await draftCoursewareStep({...input,requireSourcePassages:true,stepKey:'lesson-1'},signal(),{...deps,
   search:async()=>{throw Error('Unexpected library search')},
   generate:async()=>{
     const lesson=draft().material
     const sourceQuote=++attempts===1?'A quotation absent from the file.':'A for loop repeats statements while a counter stays within a limit.'
     return JSON.stringify({material:{...lesson,sections:lesson.sections.map(section=>({...section,sourceQuote}))}})
   },
 })
 assert.equal(attempts,2)
 assert.equal(grounded.passages?.length,3)
 assert.equal(grounded.passages?.[0]?.location,'Page 1 · Loops')
 assert.ok(grounded.content.material?.sections.every(section=>!('sourceQuote' in section)))
})
