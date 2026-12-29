import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { serverConnection } from '../../server/connections.js'
import { closeLocalDb } from '../../server/database.js'
import { handleRequest } from '../../server/http.js'
import { aiRequest, syllabusSources } from '../../src/lib/aiClient.js'
import { MODEL_REFERENCES } from '../../src/lib/rag/courseware.js'
import { passageKey } from '../../src/lib/rag/draftPassages.js'
import { collectSyllabusReferences } from '../../src/lib/rag/syllabusReferences.js'
import { dollars, tokenCost } from '../../src/utils/generationCost.js'

// The browser's sign-in client reads build settings that do not exist here, and the local workspace needs no sign-in.
const browserOnly = registerHooks({ load: (url, context, next) => /\/supabaseClient\.js(?:\?|$)/.test(url) ? { format: 'module', source: 'export const supabase = null', shortCircuit: true } : next(url, context) })
const { draftTasks, draftTopics, generateTopicAssessment, generateTopicMaterial } = await import(new URL('../../src/utils/topicGeneration.js', import.meta.url).href)
browserOnly.deregister()

const QUESTIONS = 10
/** One topic with two contents, written for this check. No real course, person or book is used. */
const SYLLABUS = {
  id: 'ai-proof', status: 'drafted', courseCode: 'TEST101', courseTitle: 'Programming Foundations', courseDescription: 'Introduces variables and constants in JavaScript.', programOutcomes: [],
  books: [{ title: 'Storing Values in a Program', authors: 'EduPulse test data', year: '2026' }],
  courseOutline: [{
    week: 1, ilos: 'Explain how variables and constants store values, and trace the values in a short JavaScript program.', contents: ['Variables and assignment', 'Constants and safe values'],
    activities: 'Trace a short program by hand and record every value.', assessments: 'Multiple choice quiz on variables and constants.', assessmentTypes: ['Multiple Choice'], teachingMaterials: [], resources: [],
  }],
}
const REFERENCE = `Storing Values in a Program
A course reader written for TEST101.

Variables and assignment

A variable is a named place in memory that holds one value at a time. The name stays the same while the program runs, but the value behind the name can change. A program that counts the trays left in a school canteen keeps the count in a variable, because the count is different after every sale.

Declaring a variable reserves its name, and assignment puts a value behind the name. In JavaScript the statement let trays = 40; does both steps. It declares the variable trays and assigns the number 40 to it. The equals sign in an assignment is read as "receives", not as "is equal to". The right side is worked out first, and only then is the result stored under the name on the left.

Reassignment replaces the old value of a variable. After let trays = 40; the statement trays = trays - 1; reads the current value 40, subtracts 1 and stores 39 under the same name. The old value 40 is gone, because a variable does not remember its earlier values. A program that needs the earlier value later must copy it into a second variable before the reassignment.

The order of the statements decides the final value of a variable. A trace table makes this order visible: each row is one statement and each column is one variable. The learner fills in the table by hand, one statement at a time, and writes only the values that changed. The first wrong row points to the statement that caused the mistake, so a trace table finds most assignment errors before the program is run.

A variable that is declared with let but never assigned holds the special value undefined. Adding 1 to undefined gives NaN, which means "not a number", and every later calculation that uses NaN also gives NaN. Giving each variable a starting value in its declaration prevents this mistake.

A good variable name explains what the value means. The name traysLeft tells the reader more than the name t. JavaScript names are case sensitive, so traysLeft and traysleft are two different variables. A name may contain letters, digits, the underscore and the dollar sign, but it may not start with a digit.

Constants and safe values

A constant is a name whose value is fixed in its declaration. In JavaScript the keyword const declares a constant and requires a value in the same statement. Writing const seats = 35; is correct, while const seats; alone is a syntax error and the program does not start.

A constant cannot be reassigned after its declaration. When a later statement says seats = 36; JavaScript stops with a TypeError that reads "Assignment to constant variable". This error is useful, because it names the exact line that tried to change a value that should never change. With a variable the same slip passes silently, and the wrong number appears somewhere else in the program.

A constant is the right choice for a value that has one meaning in the whole program, such as the number of seats in a laboratory or the passing score of a quiz. An unexplained number in the middle of a program is called a magic number. Replacing the magic number 75 with const PASSING_SCORE = 75; tells the reader what the number means, and a later change is made in one place only.

Programmers choose const first and change it to let only when the program really must reassign the name. This habit makes a program easier to check. A reader who sees const knows that the name keeps the same value from that line to the end of its block.

A constant protects the name, not the inside of a list. After const scores = [80, 90]; the statement scores.push(85); is allowed, because scores is still the same list with one more item. The statement scores = []; is not allowed, because it tries to place a different list behind the name.

Worked example with both kinds of names

A computer laboratory has 35 seats and students arrive in groups. The program declares const SEATS = 35; for the limit and let taken = 0; for the count. After a group of 12 students arrives, the statement taken = taken + 12; stores 12 in taken, and SEATS - taken gives 23 free seats. After a second group of 20 students, taken holds 32 and 3 seats are free. The constant SEATS never changes, so every result can be checked against the same limit.

A learner checks this program with three questions. Which names were declared with let, and which with const? Which statement changed a value, and what was the value before and after it? Does the number of free seats plus the number of taken seats still equal 35? When the last answer is no, the trace table shows the first row that is wrong.
`
const SETUP = `This check needs a Claude API key. Add these three lines to edupulse-app/.env.local yourself, then run it again:
  AI_PROVIDER=anthropic
  ANTHROPIC_API_KEY=your key from https://platform.claude.com/keys/api-keys
  ANTHROPIC_MODEL=claude-sonnet-5-6`

type Item = Record<string, any>
type Workspace = { revision: number; data: { syllabi: any[]; registrations: any[]; content: Record<string, any> } }
const flat = (text: string) => text.replace(/\s+/g, ' ').trim()
const passageOf = (draft: Item, item: Item): string => flat(draft.content.ai?.passages?.find((entry: Item) => entry.key === passageKey(item))?.quote || '')
const taught = (material: Item): Item[] => material.content.sections.filter((section: Item) => !MODEL_REFERENCES.test(section.heading))

/** What two saved drafts must show before the proof passes. */
export function checkDrafts({ material, assessment, reference, provider, model, wanted }: { material: Item; assessment: Item; reference: string; provider: string; model: string; wanted: number }) {
  const found = (items: Item[], draft: Item, source: string) => ({ total: items.length, sourced: items.filter(item => { const quote = passageOf(draft, item); return quote && flat(source).includes(quote) }).length })
  const sections = found(taught(material), material, reference)
  const questions = found(assessment.content.questions, assessment, taught(material).map(section => `${section.heading}\n${section.body}`).join('\n\n'))
  const problems = [
    ...[material, assessment].flatMap((draft, n) => [
      draft.status !== 'draft' && `The ${n ? 'assessment' : 'teaching material'} was saved as "${draft.status}", not a draft.`,
      (draft.content.ai?.provider !== provider || draft.content.ai?.model !== model) && `The ${n ? 'assessment' : 'teaching material'} does not record the provider and model that wrote it.`,
    ]),
    sections.sourced * 2 < sections.total && `Only ${sections.sourced} of ${sections.total} sections have a passage from the reference.`,
    questions.sourced < questions.total && `Only ${questions.sourced} of ${questions.total} questions have a passage in the saved teaching material.`,
    questions.total < wanted && `The assessment has ${questions.total} of the ${wanted} questions asked for.`,
  ].filter(problem => typeof problem === 'string')
  return { problems, sections, questions }
}

/** Gives the process other settings until the returned function is called. */
function replaceSettings(settings: Record<string, string | undefined>) {
  const before = Object.keys(settings).map(name => [name, process.env[name]] as const)
  const apply = (entries: (readonly [string, string | undefined])[]) => { for (const [name, value] of entries) if (value === undefined) delete process.env[name]; else process.env[name] = value }
  apply(Object.entries(settings))
  return () => apply(before)
}

/**
 * Drafts one topic with the connected provider through the app's own client and API, saves both drafts in `folder`,
 * reads them again and checks their sources. Exit codes: 0 passed, 1 a step failed, 2 no key. The key is never printed.
 */
export async function proveGeneration({ folder, onStatus = () => {} }: { folder: string; onStatus?: (status: string) => void }): Promise<{ code: 0 | 1 | 2; lines: string[] }> {
  // The local files under `folder` are used whatever .env.local says, with the time limit of the live site.
  const restore = replaceSettings({ VERCEL: undefined, AI_STORE: undefined, AI_VECTOR_STORE: 'local', LOCAL_WORKSPACE_MODE: 'true', AI_DATA_DIR: join(folder, 'db'), AI_TIMEOUT_MS: '110000' })
  const network = globalThis.fetch, requests: { ms: number; input: number; output: number }[] = []
  const connection = serverConnection()
  if (!connection?.model.trim()) { restore(); return { code: 2, lines: ['NO KEY. Nothing was sent.', SETUP] } }
  const { provider, model } = connection
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('/api/ai')) return handleRequest(new Request(`http://localhost${url}`, init))
    const started = Date.now(), request = { ms: 0, input: 0, output: 0 }
    if (init?.method === 'POST') requests.push(request)
    try {
      const response = await network(url, init), usage = (await response.clone().json().catch(() => null))?.usage
      Object.assign(request, { input: usage?.input_tokens || 0, output: usage?.output_tokens || 0 })
      return response
    } finally { request.ms = Date.now() - started }
  }

  let step = '', failure = { step: '', code: '', message: '' }
  const say = (status: string) => { if (!status.startsWith('Waiting')) step = status.replace(/…$/, ''); onStatus(status) }
  // The drafting run keeps only an error's message, so the first error is noted with its step and code.
  const note = (error: unknown) => { if (!failure.step) failure = { step, code: (error as { code?: string }).code || 'UNEXPECTED', message: (error as Error).message } }
  const noting = <Input extends unknown[], Result>(task: (...input: Input) => Promise<Result>) => async (...input: Input) => { try { return await task(...input) } catch (error) { note(error); throw error } }
  const used = () => {
    const input = requests.reduce((sum, request) => sum + request.input, 0), output = requests.reduce((sum, request) => sum + request.output, 0), cost = tokenCost(model, input, output)
    const count = (value: number) => Math.round(value).toLocaleString('en-US'), each = (value: number) => count(value / requests.length)
    return [
      `Provider: ${provider}, ${model}`,
      ...(requests.length ? [`Requests: ${requests.length} (${SYLLABUS.courseOutline[0]!.contents.length + 1} when no draft is refused), slowest ${Math.ceil(Math.max(...requests.map(request => request.ms)) / 1000)} s`] : []),
      ...(output ? [`Tokens: ${count(input)} in and ${count(output)} out, about ${each(input)} in and ${each(output)} out per request`, `Estimated cost: ${cost === undefined ? 'no price is known for this model' : dollars(cost)}`] : []),
      `Saved in: ${folder}`,
    ]
  }
  try {
    say('Preparing the test course…')
    const { signal } = new AbortController()
    let workspace = await aiRequest<Workspace>('workspace')
    const save = async (change: (data: any) => any) => { workspace = await aiRequest<Workspace>('workspace', 'PUT', { revision: workspace.revision, data: change(workspace.data) }) }
    await save(() => ({ syllabi: [SYLLABUS], registrations: [], content: {} }))
    await syllabusSources({ operation: 'attach', reference: collectSyllabusReferences(SYLLABUS)[0], name: 'storing-values-in-a-program.txt', base64: Buffer.from(REFERENCE).toString('base64') })
    const { results: [result] } = await draftTopics({
      tasks: draftTasks(workspace.data, workspace.data.syllabi[0], [1]), syllabusId: SYLLABUS.id, current: () => workspace.data, save: noting(save), signal, target: QUESTIONS, onStatus: say,
      writeMaterial: noting(generateTopicMaterial), writeAssessment: noting(generateTopicAssessment),
    })
    if (result?.state !== 'saved') throw new Error(result?.message || 'No draft was made.')

    say('Checking the saved drafts…')
    const { data } = await aiRequest<Workspace>('workspace'), [material, assessment] = result.ids.map((id: string) => data.content[id])
    const { problems, sections, questions } = checkDrafts({ material, assessment, reference: REFERENCE, provider, model, wanted: QUESTIONS })
    if (problems.length) throw Object.assign(new Error(problems.join(' ')), { code: 'CHECK_FAILED' })
    const section = taught(material).find(item => passageOf(material, item))!, question = assessment.content.questions[0]
    return { code: 0, lines: [
      'PASS: one topic was drafted, saved and read again with its sources.', ...used(),
      `Teaching material: ${sections.sourced} of ${sections.total} sections have a passage from the reference`,
      `Assessment: ${questions.sourced} of ${questions.total} questions have a passage in the saved teaching material`,
      `For example, the section "${section.heading}" rests on: "${passageOf(material, section)}"`,
      `And the question "${question.text}" rests on: "${passageOf(assessment, question)}"`,
    ] }
  } catch (error) {
    note(error)
    return { code: 1, lines: [`FAILED at: ${failure.step}`, `${failure.code}: ${failure.message}`, ...used()] }
  } finally {
    globalThis.fetch = network
    await closeLocalDb()
    restore()
  }
}
