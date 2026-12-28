import test from 'node:test'
import assert from 'node:assert/strict'
import { courseInput, type CourseInput } from '../server/contracts.js'
import { draftCoursewareStep, outlineCoverage, repairDraft } from '../src/lib/rag/courseware.js'
import { draftPassage, supportsItem } from '../src/lib/rag/draftPassages.js'
import { mixChoices, sameQuestion } from '../src/lib/rag/questions.js'
import { passageScores, sourceRelevance, TEACHING_EVIDENCE } from '../src/lib/rag/rank.js'
import { lexicalRelevance } from '../src/lib/rag/rank.js'
import type { Evidence } from '../src/lib/rag/types.js'

console.info = () => {}
const signal = () => AbortSignal.timeout(20000)
const noSearch = async () => ({ evidence: [] })
const passage = (id: string, text: string, over: Partial<Evidence> = {}): Evidence => ({ id, documentId: id, title: `Reference ${id}`, text, page: 1, section: null, flagged: false, origin: 'private', method: 'provided', rrf: 1, relevance: 1, query: '', ...over })

const teaching = 'Interviews ask people directly about their work. Observation watches real work as it happens. A prototype shows an early version of the system. A survey collects short answers from many people. The office canteen opens at seven in the morning.'
const base: CourseInput = {
  courseCode: 'IT 302', courseTitle: 'Systems Analysis', week: 2, topics: ['Requirements elicitation'], outcomes: 'Explain requirements elicitation.', referenceText: '', research: 'sources', request: 'Write questions',
  sections: [{ id: 's1', ilos: 'Explain requirements elicitation.', contents: ['Requirements elicitation'], activities: '', assessments: '', assessmentTypes: ['Multiple Choice'] }],
}
const assessment: CourseInput = { ...base, requireSourcePassages: true, topicAssessment: true, generatedTeaching: teaching, stepKey: 'assessment' }
const question = (n: number, over: Record<string, unknown> = {}) => ({ text: `Case ${n}: which technique asks people directly about their work?`, type: 'multiple_choice', topic: 'Requirements elicitation', options: [`Interviews in case ${n}`, `Observation in case ${n}`, `Prototype in case ${n}`, `Survey in case ${n}`], correctIndex: 0, explanation: `Interviews in case ${n} ask people directly about their work.`, sourceQuote: 'Interviews ask people directly about their work.', ...over })
/** Runs one assessment part against scripted replies and returns what the Writer was told. */
async function assess(replies: (attempt: number) => unknown[], over: Partial<CourseInput> = {}, deps: Record<string, unknown> = {}) {
  const calls: { system: string; payload: { correction: string; alreadyWritten?: string[] } }[] = []
  const generate = async (system: string, prompt: string) => { calls.push({ system, payload: JSON.parse(prompt) }); return JSON.stringify({ assessment: { title: 'Elicitation check', questions: replies(calls.length) } }) }
  const outcome = await draftCoursewareStep(courseInput.parse({ ...assessment, ...over }), signal(), { provider: 'test', search: noSearch, generate, ...deps }).then(result => ({ result, error: null }), error => ({ result: null, error }))
  return { ...outcome, calls, questions: outcome.result?.content.assessment?.questions || [] }
}
const ten = (from: number, change: (n: number) => Record<string, unknown> = () => ({})) => Array.from({ length: 10 }, (_, index) => question(from + index, change(from + index)))

test('a quotation is found despite spacing, quotation marks, dashes, ligatures and footnotes, and the source text is what is shown', () => {
  const source = passage('a', 'Elicitation is the work of\ndiscovering what stakeholders need [12] — early. The analyst asks, “What problem are we solving?” first. A ﬁnal check follows.')
  const quoted = (sourceQuote: string) => draftPassage({ heading: 'Elicitation', body: 'x', sourceQuote }, [source])?.quote
  assert.equal(quoted('Elicitation is the work of discovering what stakeholders need (note 12) - early.'), 'Elicitation is the work of\ndiscovering what stakeholders need [12] — early.')
  assert.equal(quoted('"The analyst asks, "What problem are we solving?" first."'), 'The analyst asks, “What problem are we solving?” first.')
  assert.equal(quoted('A final check follows.'), 'A ﬁnal check follows.')
  assert.equal(quoted('…discovering what stakeholders need…'), 'discovering what stakeholders need')
})

test('a slip in a quotation finds the sentence it was copied from; a changed number or a reversed meaning does not', () => {
  const source = passage('a', 'The first draft covers setup. A normalized table stores each customer address in 3 separate columns for reporting. Backups do not replace replication between two database servers.')
  const quoted = (sourceQuote: string) => draftPassage({ heading: 'Tables', body: 'x', sourceQuote }, [source])?.quote
  assert.equal(quoted('A normalized table stores the customer address in 3 separate columns for reporting'), 'A normalized table stores each customer address in 3 separate columns for reporting.')
  assert.equal(quoted('A normalized table stores each customer address in 5 separate columns for reporting.'), undefined)
  assert.equal(quoted('Backups do replace replication between two database servers.'), undefined)
  assert.equal(quoted('Every invented sentence about customer tables stays rejected here.'), undefined)
})

test('a real passage that is beside the point does not support an item', () => {
  assert.equal(supportsItem(question(1), 'Interviews ask people directly about their work.'), true)
  assert.equal(supportsItem(question(1), 'The office canteen opens at seven in the morning.'), false)
})

test('naming the topic makes a passage usable however long the outcomes are; a passing mention does not', () => {
  const outcomes = 'Design a normalized database for a campus information system, justify the chosen primary and foreign keys, and present the finished design to the client for approval.'
  const diagram = 'An entity relationship diagram shows entities as rectangles and relationships as diamonds. Cardinality states how many instances take part.'
  assert.ok(lexicalRelevance(`Entity relationship diagrams ${outcomes}`, diagram) < TEACHING_EVIDENCE.relevance, 'the outcomes alone used to hide this passage')
  assert.ok(sourceRelevance(['Entity relationship diagrams'], outcomes, diagram) >= TEACHING_EVIDENCE.relevance)
  assert.ok(sourceRelevance(['History of computing: abacus, analytical engine, ENIAC, transistor, microprocessor and personal computer'], outcomes, 'ENIAC filled a room. The transistor replaced its tubes and made the microprocessor possible.') >= TEACHING_EVIDENCE.relevance)
  assert.ok(sourceRelevance(['Introduction'], outcomes, 'This introduction thanks the printers, the reviewers and the office staff.') < TEACHING_EVIDENCE.relevance)
})

test('passages with the rarer topic words come first and a contents page comes last', () => {
  const contents = ['Chapter 1 Sorting algorithms .......... 4', 'Chapter 2 Merge sort .......... 18', 'Chapter 3 Quick sort .......... 31', 'Chapter 4 Heap sort .......... 45'].join('\n')
  const texts = [contents, 'Sorting puts records in order. Sorting helps searching. Sorting is common in reports.', 'Merge sort divides the list, sorts each half and merges the two ordered halves.', 'The library lists its opening hours at the door.']
  const scores = passageScores(['Merge sort'], 'Explain sorting algorithms.', texts)
  assert.equal(scores.indexOf(Math.max(...scores)), 2)
  assert.ok(scores[0]! < scores[2]! / 2, 'a contents page repeats the words but explains nothing')
  assert.equal(scores[3], 0)
})

test('sound questions are kept while the wrong ones are replaced', async () => {
  const batch = await assess(() => ten(1, n => n === 4 ? { sourceQuote: 'This sentence is not in the teaching text.' } : n === 7 ? { correctIndex: 3 } : n === 9 ? { options: ['Same', 'Same', 'Other', 'Another'] } : {}), { questionCount: 10 })
  assert.equal(batch.calls.length, 1, 'a batch returns what passed; the caller asks for the rest together with other missing questions')
  assert.equal(batch.questions.length, 7)
  assert.ok(batch.result!.passages!.every(item => item.quote === 'Interviews ask people directly about their work.'))
  // Too few passed: the same request asks only for the missing ones and names what was wrong.
  const small = await assess(attempt => attempt === 1 ? [question(1), question(2, { correctIndex: 3 }), question(3, { sourceQuote: 'The office canteen opens at seven in the morning.' }), question(4, { options: ['Option A', 'Option B', 'Option C', 'Option D'] }), question(1)] : [question(5), question(6), question(7), question(8)], { questionCount: 5 })
  assert.equal(small.calls.length, 2)
  assert.deepEqual(small.questions.map(item => Number(/Case (\d+)/.exec(item.text)![1])), [1, 5, 6, 7, 8])
  const { correction, alreadyWritten } = small.calls[1]!.payload
  assert.match(correction, /^Write 4 more questions\./)
  assert.match(correction, /Question 2: the explanation supports option 0 but correctIndex is 3/)
  assert.match(correction, /Question 3: its sourceQuote does not support the answer/)
  assert.match(correction, /Question 4: write the actual choices instead of placeholders/)
  assert.match(correction, /Question 5 repeats an earlier question/)
  assert.deepEqual(alreadyWritten, [question(1).text])
  assert.match(small.calls[1]!.system, /Write exactly 4 multiple_choice questions/)
})

test('questions that only quote unrelated text are refused after bounded attempts', async () => {
  const run = await assess(() => [1, 2, 3].map(n => question(n, { sourceQuote: 'The office canteen opens at seven in the morning.' })))
  assert.equal(run.error?.code, 'INVALID_GENERATION')
  assert.match(run.error.message, /could not be matched to the teaching material/)
  assert.equal(run.calls.length, 4)
})

test('questions other batches already wrote are named to the Writer and refused if repeated', async () => {
  const run = await assess(() => ten(1), { questionCount: 10, avoidQuestions: [question(1).text, question(2).text.toUpperCase()] })
  assert.deepEqual(run.calls[0]!.payload.alreadyWritten, [question(1).text, question(2).text.toUpperCase()])
  assert.match(run.calls[0]!.system, /alreadyWritten lists questions this assessment already has/)
  assert.equal(run.questions.length, 8)
  assert.ok(sameQuestion({ text: 'What does the interview technique ask people about?', explanation: 'their work' }, { text: 'What does the technique "interview" ask the people about?', explanation: 'their work' }))
  assert.ok(!sameQuestion({ text: 'Trace the loop that stops at 5 items in the list.', explanation: 'x' }, { text: 'Trace the loop that stops at 7 items in the list.', explanation: 'x' }))
})

test('the right answer moves between positions, keeps its wording and stays put when choices name each other', async () => {
  const positions = [0, 0, 0, 0]
  for (let n = 0; n < 400; n++) {
    const original = question(n), mixed = mixChoices(original)
    assert.equal(mixed.options[mixed.correctIndex], original.options[0]); assert.deepEqual([...mixed.options].sort(), [...original.options].sort())
    assert.deepEqual(mixChoices(original), mixed, 'the same question always has the same order')
    positions[mixed.correctIndex]!++
  }
  assert.ok(positions.every(count => count > 60 && count < 140), `spread over all four positions: ${positions}`)
  const letters = question(1, { options: ['Interviews', 'Surveys', 'Both A and B', 'Prototypes'], correctIndex: 2 })
  assert.deepEqual(mixChoices(letters), letters)
  assert.ok(new Set((await assess(() => ten(1), { questionCount: 10 })).questions.map(item => item.correctIndex)).size > 1, 'a model that always answers A does not decide the key')
})

const words = 'Work through the example step by step, record the state after every change, compare the recorded state with the expected result, and explain any difference in your own words before you continue with the next case. '
const lesson = (heading: string, body: string, over: Record<string, unknown> = {}) => ({ material: { title: heading, sections: [{ heading, body: `${body} ${words}${words}`, ...over }, { heading: 'Worked example', body: `${words}${words}` }, { heading: 'Practice', body: `${words}${words}` }] } })
async function teach(input: Partial<CourseInput>, reply: (attempt: number) => unknown, evidence: Evidence[] = [], deps: Record<string, unknown> = {}) {
  const calls: { system: string; payload: { retrievedReferences: { text: string }[]; correction: string } }[] = []
  const generate = async (system: string, prompt: string) => { calls.push({ system, payload: JSON.parse(prompt) }); return JSON.stringify(reply(calls.length)) }
  const request = { ...base, request: '', stepKey: 'lesson-1', requireSourcePassages: true, syllabusReferences: [{ kind: 'book', title: 'Course book' }], ...input }
  const outcome = await draftCoursewareStep(courseInput.parse(request), signal(), { provider: 'test', search: noSearch, sourceEvidence: async () => ({ evidence }), generate, ...deps }).then(result => ({ result, error: null }), error => ({ result: null, error }))
  return { ...outcome, calls }
}

test('a lesson reads up to six relevant passages, and passages about something else never reach it', async () => {
  const facts = ['interviews ask one stakeholder at a time', 'workshops bring departments together', 'observation follows clerks through a normal day', 'surveys reach hundreds of remote customers', 'prototypes let users react to screens', 'document study reads existing forms and reports', 'brainstorming collects ideas before judging them', 'use cases describe goals of each actor']
  const related = facts.map((fact, n) => passage(`p${n}`, `Requirements elicitation: ${fact}.`, { documentId: 'book', title: 'Course book', relevance: null }))
  const run = await teach({}, () => lesson('Requirements elicitation', 'Requirements elicitation gathers needs from people.', { sourceQuote: related[0]!.text }), [...related, passage('other', 'The canteen menu changes every Monday and closes in summer.', { relevance: null })])
  assert.equal(run.calls[0]!.payload.retrievedReferences.length, 6)
  assert.ok(run.calls[0]!.payload.retrievedReferences.every(item => /elicitation/.test(item.text)))
  assert.equal(run.result!.passages!.length, 1)
  const unrelated = await teach({}, () => lesson('Requirements elicitation', 'x'), [passage('other', 'The canteen menu changes every Monday and closes in summer.', { relevance: null })])
  assert.equal(unrelated.error?.code, 'SOURCE_NOT_READY', 'a reference about something else is not a source for this topic')
  assert.equal(unrelated.calls.length, 0)
})

test('a lesson that never quotes its references becomes the instructor\'s choice, not a dead end', async () => {
  const evidence = [passage('a', 'Requirements elicitation gathers needs from people before design starts.')]
  const plain = () => lesson('Requirements elicitation', 'Requirements elicitation gathers needs from people.')
  const refused = await teach({}, plain, evidence)
  assert.equal(refused.error?.code, 'SOURCE_NOT_READY')
  assert.equal(refused.calls.length, 4)
  const allowed = await teach({ allowLimitedSources: true }, plain, evidence)
  assert.match(allowed.result!.warning!, /Only 0 of 3 sections quote a saved reference passage/)
})

test('outline numbering and a long list of ideas do not fail a complete lesson; an omitted topic does', async () => {
  const covers = async (topic: string, body: string) => (await outlineCoverage({ topics: [topic], outcomes: '' }, { material: { title: 'Lesson', sections: [{ heading: 'One', body }, { heading: 'Two', body: 'The transistor replaced tubes. The microprocessor followed.' }] } }, signal())).items[0]!.status
  assert.equal(await covers('Chapter 3: Sorting algorithms', 'A sorting algorithm orders records.'), 'covered')
  assert.equal(await covers('2.1 Problem Solving Techniques', 'One technique for solving a problem is to divide it.'), 'covered')
  assert.equal(await covers('Computing history, the abacus, ENIAC, transistor and microprocessor', 'Computing has a long history. The abacus came first. ENIAC filled a room.'), 'covered')
  assert.equal(await covers('IEEE 802.11 standards', 'The IEEE standards describe networks.'), 'partial')
  assert.equal(await covers('Sentinel values', 'Print the current value of the counter.'), 'partial')
  const long = 'Requirements elicitation, stakeholder interviews, workshops, observation, prototyping, storyboards'
  const nearly = await teach({ topics: [long], sections: [{ ...base.sections![0]!, contents: [long] }] }, () => lesson('Requirements elicitation', 'Requirements elicitation uses stakeholder interviews and workshops.'), [], { sourceEvidence: undefined, })
  assert.equal(nearly.error?.code, 'SOURCE_NOT_READY')
  const accepted = await teach({ topics: [long], sections: [{ ...base.sections![0]!, contents: [long] }], allowLimitedSources: true }, () => lesson('Requirements elicitation', 'Requirements elicitation uses stakeholder interviews and workshops.'))
  assert.equal(accepted.calls.length, 2, 'one revision, then the draft is kept with a note')
  assert.match(accepted.result!.warning!, /Check that the lesson fully covers: Requirements elicitation, stakeholder interviews/)
  const omitted = await teach({ allowLimitedSources: true }, () => lesson('Something else', 'This lesson is about another subject.'))
  assert.equal(omitted.error?.code, 'INCOMPLETE_COURSEWARE')
  assert.equal(omitted.calls.length, 4)
})

test('the wording of the planned assessment is worth one revision, and none inside a batch', async () => {
  const planned = { plan: { activities: '', assessments: 'Graded recitation and seatwork', teachingMaterials: [], resources: [] } }
  const single = await assess(attempt => [1, 2, 3].map(n => question(n + attempt * 10)), planned)
  assert.equal(single.calls.length, 2); assert.equal(single.questions.length, 3)
  const batch = await assess(() => ten(1), { ...planned, questionCount: 10 })
  assert.equal(batch.calls.length, 1); assert.equal(batch.questions.length, 10)
})

test('no attempt starts that the time limit would cut off, and what already passed is returned', async () => {
  const slow = async (_system: string, _prompt: string) => { await new Promise(done => setTimeout(done, 60)); return JSON.stringify({ assessment: { title: 'Check', questions: [question(1), question(2, { correctIndex: 3 })] } }) }
  let calls = 0
  const run = await assess(() => [], { questionCount: 10 }, { timeBudgetMs: 100, generate: (system: string, prompt: string) => { calls++; return slow(system, prompt) } })
  assert.equal(calls, 1); assert.equal(run.questions.length, 1)
  // A provider that stops answering after a good first attempt does not take those questions away.
  let attempts = 0
  const cut = await assess(() => [], { questionCount: 10 }, { generate: async () => { if (++attempts > 1) throw Error('connection lost'); return JSON.stringify({ assessment: { title: 'Check', questions: [question(1), question(2)] } }) } })
  assert.equal(attempts, 2); assert.equal(cut.questions.length, 2)
})

test('a reply without its outer name, with list bodies or an overlong quotation is repaired, not refused', async () => {
  const bare = await assess(() => [], {}, { generate: async () => JSON.stringify({ title: 'Check', questions: [question(1), question(2), question(3)] }) })
  assert.equal(bare.questions.length, 3)
  const { value } = repairDraft({ material: { title: 'Lesson', sections: [{ heading: 'Steps', body: ['First step.', 'Second step.'], sourceQuote: null }, { heading: 'Long', body: 'Body', sourceQuote: 'word '.repeat(120) }] } })
  const [steps, long] = (value as { material: { sections: { body: string; sourceQuote?: string }[] } }).material.sections
  assert.equal(steps!.body, 'First step.\nSecond step.'); assert.ok(!('sourceQuote' in steps!))
  assert.ok(long!.sourceQuote!.length <= 400 && long!.sourceQuote!.endsWith('word'))
})
