import { ASSESSMENT_FORMATS } from '../data/assessmentFormats'
import { ASSESSMENT_QUESTIONS } from '../lib/assessmentLimits'
import { passageKey } from '../lib/rag/draftPassages'
import { sameQuestion } from '../lib/rag/questions'
import type { StepResult } from '../lib/rag/courseware'
import { generateWeekDraft } from './aiCourseware'
import { assessmentCoverage, isTeachingMaterial, teachingOrder, topicEntries, topicOverall, weekTopics, type TeachingEntry } from './instructorCourses'
import { jsonValue } from './jsonValue'
import { aggregateSections, isOutlineExam, type OutlineWeek } from './outlineSections'
import { readAssessmentMaterials } from './teachingFiles'
import { spread, teachingWindows, type TeachingText, type TeachingWindow } from './teachingWindows'

/** One way to generate a topic's courseware: the topic form, "Generate drafts" and Pulse all use this module. */
export const DEFAULT_QUESTIONS = 50, MIN_QUESTIONS = ASSESSMENT_QUESTIONS.min, MAX_QUESTIONS = ASSESSMENT_QUESTIONS.max
const BATCH = 10

export type Topic = ReturnType<typeof weekTopics>[number]
type Saved = { syllabusId: string; week: number; type: string; status: string; title?: string; position?: number; content: TeachingEntry['content'] & Record<string, any>; generationCheckpoint?: unknown }
export type TopicItem = Saved & { id: string }
export type TeachingSyllabus = { id: string; courseCode: string; courseOutline: OutlineWeek[] } & Record<string, any>
export type TeachingWorkspace = { syllabi: TeachingSyllabus[]; content: Record<string, any> }
type Failure = Error & { code?: string; status?: number; retryAfterSeconds?: number }
export type Question = { text: string; explanation?: string; options?: (string | { text: string })[]; correctIndex?: number } & Record<string, any>
type Draft = { id: string; type: string; content: Record<string, any> }

export const needsSource = (error: unknown) => ['SOURCE_REQUIRED', 'SOURCE_NOT_READY'].includes((error as Failure)?.code || '')
/** The model refused the topic or instruction. The same request would most likely be refused again. */
const declined = (error: unknown) => (error as Failure)?.code === 'RESPONSE_BLOCKED'
/** The model answered, but not with usable content. Other topics can still be generated. */
export const contentFailure = (error: unknown) => declined(error) || ['INVALID_GENERATION', 'INCOMPLETE_COURSEWARE', 'MODEL_TOKEN_LIMIT', 'INCOMPLETE_RESPONSE', 'EMPTY_RESPONSE'].includes((error as Failure)?.code || '')
/** The answer was cut off or came too late: fewer questions at a time can still succeed. */
const tooMuchAtOnce = (error: unknown) => ['TIMEOUT', 'INCOMPLETE_RESPONSE', 'EMPTY_RESPONSE', 'MODEL_TOKEN_LIMIT'].includes((error as Failure)?.code || '') || (error as Failure)?.status === 504

/** The provider, the connection or the workspace is the problem, so the next topic would meet it too. */
const stopsTheRun = (error: unknown) => !contentFailure(error) && !tooMuchAtOnce(error) && !['NO_READABLE_MATERIAL', 'ALREADY_DRAFTED', 'WEEK_FINISHED'].includes((error as Failure).code || '')

export const topicItems = (data: Pick<TeachingWorkspace, 'content'>, syllabus: TeachingSyllabus, week: number, topicId: string): TopicItem[] => {
  const row = syllabus.courseOutline.find(row => row.week === week)
  if (!row) return []
  const items = Object.entries(data.content).flatMap(([id, item]) => item?.syllabusId === syllabus.id && item.week === week && item.content && !item.generationCheckpoint ? [{ ...item, id } as TopicItem] : [])
  return topicEntries(items, topicId, weekTopics(row).length === 1)
}
/** What a topic still lacks before it can be taught and assessed. */
export function topicGaps(items: TopicItem[]) {
  const shown = items.filter(item => item.status !== 'hidden')
  return { material: !shown.some(isTeachingMaterial), assessment: !shown.some(item => item.type === 'assessment') }
}

function pauseFor(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const stop = () => { clearTimeout(timer); reject(signal.reason) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve() }, ms)
    signal.addEventListener('abort', stop, { once: true })
  })
}
/** A busy minute or a short overload passes by itself. Used-up credit does not, although some providers also report it as 429. */
const passesSoon = (error: Failure) => ['RATE_LIMIT', 'REQUEST_IN_PROGRESS', 'PROVIDER_QUOTA'].includes(error?.code || '') || (error?.code === 'PROVIDER_UNAVAILABLE' && Boolean(error.retryAfterSeconds))
/** Providers and the server limit requests per minute. Waiting a moment is better than losing a long run. */
async function patiently<T>(task: () => Promise<T>, signal: AbortSignal, onWait: (seconds: number) => void, pause: typeof pauseFor): Promise<T> {
  for (let waits = 0; ; waits++) {
    try { return await task() }
    catch (error) {
      if (signal.aborted || waits >= 2 || !passesSoon(error as Failure)) throw error
      // An overload that is still there after the first wait gets longer the second time.
      const { code, retryAfterSeconds = 0 } = error as Failure, asked = code === 'PROVIDER_UNAVAILABLE' ? retryAfterSeconds * (waits + 1) : retryAfterSeconds
      const seconds = Math.min(60, Math.max(5, asked || 15 * (waits + 1)))
      onWait(seconds)
      await pause(seconds * 1000, signal)
    }
  }
}

/** The syllabus as one topic sees it, so the plan, the outcomes and the format belong to that topic only. */
function topicScope(syllabus: TeachingSyllabus, week: number, topic: Topic, format = '') {
  const chosen = ASSESSMENT_FORMATS.find(item => item.id === format)
  return { ...syllabus, courseOutline: syllabus.courseOutline.map(row => row.week === week ? aggregateSections(row, [{ ...topic, ...(chosen ? { assessmentTypes: [chosen.label] } : {}) }]) : row) }
}
export const topicContext = (topic: Topic, type: string) => type === 'assessment' ? [topic.assessments, topic.assessmentTypes.join(', ')].filter(Boolean).join('\n') : topic.activities || topic.contents.join('\n')

type Common = { syllabus: TeachingSyllabus; week: number; topic: Topic; instruction?: string; signal: AbortSignal; onStatus?: (status: string) => void; generate?: typeof generateWeekDraft; pause?: typeof pauseFor }

/** A teaching material written from the syllabus topic and the retained references. `resume` keeps finished parts for another try. */
export async function generateTopicMaterial({ syllabus, week, topic, instruction = '', allowLimited = false, resume = { results: [] }, signal, onStatus = () => {}, generate = generateWeekDraft, pause = pauseFor }: Common & { allowLimited?: boolean; resume?: { results: StepResult[] } }) {
  const request = `${instruction.trim() || topicContext(topic, 'material')}\nGenerate the teaching material from this topic and its teaching-learning activities.`
  const result = await patiently(() => generate(topicScope(syllabus, week, topic), week, signal, request, {
    skipTypes: ['assessment', 'activity'], keepPartial: true, ...(allowLimited ? { allowLimitedSources: true } : {}), completed: resume.results,
    onPart: async (results: StepResult[]) => { resume.results = results },
    onProgress: (done: number, total: number, step: string) => onStatus(step === 'sources' ? 'Reading syllabus sources…' : total > 1 ? `Generating teaching material (part ${done + 1} of ${total})…` : 'Generating teaching material…'),
  }), signal, seconds => onStatus(`Waiting ${seconds} seconds for the provider…`), pause)
  signal.throwIfAborted()
  const created = (result.items as Draft[]).find(item => item.type === 'material')
  if (!created) throw Object.assign(new Error('The requested draft was not completed. Existing content was preserved.'), { code: 'INCOMPLETE_COURSEWARE' })
  return created.content
}

/**
 * Collects the requested number of different questions. Every piece of the covered materials gets its share of the
 * batches; a piece that gives nothing new is dropped, an answer that was cut off is asked for in smaller batches,
 * and whatever already passed is kept when a later request fails. Questions in `saved` are never repeated and keep their numbers.
 */
export async function collectQuestions({ windows, target, ask, signal, saved = [], onProgress = () => {} }: {
  windows: TeachingWindow[]; target: number; signal: AbortSignal; saved?: Question[]
  ask: (window: TeachingWindow, count: number, existing: Question[], batch: number) => Promise<Draft>
  onProgress?: (progress: { accepted: number; target: number; duplicates: number }) => void
}) {
  let open = spread(windows, Math.max(1, Math.floor(target / MIN_QUESTIONS))).map(window => ({ window, size: BATCH, misses: 0 }))
  const patience = open.length > 1 ? 1 : 2, questions: Question[] = [], passages: Record<string, any>[] = []
  let first: Draft | null = null, failure: Error | null = null, duplicates = 0, batch = 0
  while (questions.length < target && open.length) {
    const share = Math.max(MIN_QUESTIONS, Math.ceil((target - questions.length) / open.length))
    for (const piece of [...open]) {
      if (questions.length >= target) break
      const count = Math.min(piece.size, share, Math.max(MIN_QUESTIONS, target - questions.length))
      batch++
      onProgress({ accepted: questions.length, target, duplicates })
      try {
        const created = await ask(piece.window, count, [...saved, ...questions], batch), before = questions.length
        first ||= created; failure = null
        passages.push(...created.content.ai?.passages || [])
        for (const question of (created.content.questions || []) as Question[]) {
          if (!question.text?.trim()) continue
          if (saved.some(existing => sameQuestion(existing, question)) || questions.some(existing => sameQuestion(existing, question))) duplicates++
          else questions.push(question)
        }
        piece.misses = questions.length === before ? piece.misses + 1 : 0
      } catch (error) {
        if (signal.aborted) throw error
        failure = error as Error
        if (tooMuchAtOnce(error) && count > MIN_QUESTIONS) { piece.size = Math.max(MIN_QUESTIONS, Math.floor(count / 2)); continue }
        if (!tooMuchAtOnce(error) && !contentFailure(error)) { open = []; break }
        piece.misses = declined(error) ? patience : piece.misses + 1
      }
      if (piece.misses >= patience) open = open.filter(other => other !== piece)
    }
  }
  const last = saved.reduce((highest, question) => Math.max(highest, Number(/^q(\d+)$/.exec(String(question.id))?.[1]) || 0), saved.length)
  const kept = questions.slice(0, target).map((question, index) => ({ ...question, id: `q${last + index + 1}` }))
  onProgress({ accepted: kept.length, target, duplicates })
  return { first, failure, duplicates, questions: kept, passages: passages.filter(entry => kept.some(question => passageKey(question) === entry.key)) }
}

/** An assessment whose questions and answers come from the readable text of the materials it covers. With `existing`, only questions to add to those. */
export async function generateTopicAssessment({ syllabus, week, topic, materials, existing: saved = [], format = '', target = DEFAULT_QUESTIONS, instruction = '', signal, onStatus = () => {}, onProgress = () => {}, onShort = () => {}, read = readAssessmentMaterials, generate = generateWeekDraft, pause = pauseFor }: Common & {
  materials: TopicItem[]; existing?: Question[]; format?: string; target?: number; read?: (materials: TopicItem[], signal: AbortSignal) => Promise<{ materials: TeachingText[]; unavailable: string[]; notes: string[] }>
  onProgress?: (progress: { accepted: number; target: number; duplicates: number }) => void
  /** Called when fewer questions were written than wanted, with the error that ended it. */
  onShort?: (short: { written: number; wanted: number; failure: Error | null }) => void
}) {
  if (saved.length >= MAX_QUESTIONS) throw new Error(`An assessment can have at most ${MAX_QUESTIONS} questions. Nothing changed.`)
  const least = saved.length ? 1 : MIN_QUESTIONS, wanted = Math.min(MAX_QUESTIONS - saved.length, Math.max(least, Math.round(target) || DEFAULT_QUESTIONS))
  onStatus('Reading covered teaching materials…')
  const source = await read(materials, signal)
  signal.throwIfAborted()
  if (!source.materials.length) throw Object.assign(new Error('Add readable teaching text or a readable teaching file before generating this assessment.'), { code: 'NO_READABLE_MATERIAL' })
  const scope = topicScope(syllabus, week, topic, format)
  const request = `${instruction.trim() || topicContext(topic, 'assessment')}\nWrite questions whose answers can be supported by the supplied teaching materials.`.slice(0, 3800)
  // One request writes at least three questions, also when only one or two are wanted.
  const { first, failure, questions: found, passages: quotes } = await collectQuestions({
    windows: teachingWindows(source.materials, Math.ceil(wanted / BATCH)), target: Math.max(MIN_QUESTIONS, wanted), saved, signal,
    onProgress: progress => onProgress({ ...progress, accepted: Math.min(progress.accepted, wanted), target: wanted }),
    ask: async (window, count, existing, batch) => {
      const status = `Generating and checking batch ${batch}…`
      onStatus(status)
      const result = await patiently(() => generate(scope, week, signal, `${request}\nWrite ${count} new questions.`, {
        skipTypes: ['material', 'activity'], topicAssessment: true, questionCount: count, generatedTeaching: window.text, teachingLocations: window.locations,
        avoidQuestions: existing.map(question => question.text.trim().slice(0, 300)).filter(Boolean).slice(-MAX_QUESTIONS),
      }), signal, seconds => onStatus(`Waiting ${seconds} seconds for the provider…`), pause)
      signal.throwIfAborted()
      const created = (result.items as Draft[]).find(item => item.type === 'assessment')
      if (!created) throw Object.assign(new Error('A batch of questions was not completed.'), { code: 'INCOMPLETE_COURSEWARE' })
      return created
    },
  })
  const questions = found.slice(0, wanted), passages = quotes.filter(entry => questions.some(question => passageKey(question) === entry.key))
  if (!first || questions.length < least) throw failure || Object.assign(new Error('The requested draft was not completed. Existing content was preserved.'), { code: 'INCOMPLETE_COURSEWARE' })
  const short = questions.length < wanted ? `Generated ${questions.length} of ${wanted} questions${failure ? ` before an error: ${failure.message.replace(/\.+$/, '')}` : ' before the model began repeating questions'}. Review these, then add more if needed.` : ''
  if (short) onShort({ written: questions.length, wanted, failure })
  const quoted = new Set(passages.map(entry => entry.title)), silent = !saved.length && quoted.size && questions.length >= source.materials.length ? source.materials.filter(item => !quoted.has(item.title.slice(0, 500))) : []
  const warning = [first.content.ai?.warning,
    source.unavailable.length ? `Some teaching attachments could not be read: ${source.unavailable.join(', ')}. Check that the draft can be answered from the readable materials.` : '',
    ...source.notes, silent.length ? `No question was drawn from: ${silent.map(item => item.title).join(', ')}.` : '', short].filter(Boolean).join(' ')
  return { ...first.content, questions, totalPoints: questions.length, ai: { ...first.content.ai, ...(short ? { requestedQuestionCount: wanted } : {}), passages, ...(warning ? { warning } : {}) } }
}

/** Every draft made for a topic carries the same address, however it was made. */
export const topicDraftEntry = ({ id, syllabusId, week, topicId, type, position, content }: { id: string; syllabusId: string; week: number; topicId: string; type: string; position: number; content: Record<string, any> }) => ({
  syllabusId, week, position, type, status: 'draft', title: content.title as string,
  content: { ...content, courseItemId: id, courseTopicId: topicId, outlineSectionId: topicId, teachingOrder: position }, createdAt: new Date().toISOString(),
})
const stale = () => new Error('The outline changed. Reopen the current topic before saving.')
function openTopic(data: TeachingWorkspace, syllabusId: string, week: number, topic: Topic) {
  const syllabus = data.syllabi.find(item => item.id === syllabusId), row = syllabus?.courseOutline.find(row => row.week === week)
  const current = row && weekTopics(row).find(item => item.id === topic.id)
  if (!syllabus || syllabus.suspended || syllabus.status === 'archived' || !current || jsonValue(current) !== jsonValue(topic)) throw stale()
  const items = topicItems(data, syllabus, week, topic.id), regular = items.filter(item => item !== topicOverall(items) && !item.content.overallSubmission)
  return { syllabus, items, regular }
}
/** Adds a generated draft at the end of its topic. Runs inside the save, so it always reads the newest copy. */
export function appendDraft<T extends TeachingWorkspace>(data: T, { id, syllabusId, week, topic, type, content, materialIds }: { id: string; syllabusId: string; week: number; topic: Topic; type: 'material' | 'assessment'; content: Record<string, any>; materialIds?: string[] }): T {
  const { items, regular } = openTopic(data, syllabusId, week, topic)
  if (!topicGaps(items)[type]) throw Object.assign(new Error('This topic received other content while the draft was being prepared. The saved content was kept.'), { code: 'ALREADY_DRAFTED' })
  const position = (regular.length ? teachingOrder(regular.at(-1)!) : -1024) + 1024
  return { ...data, content: { ...data.content, [id]: topicDraftEntry({ id, syllabusId, week, topicId: topic.id, type, position, content: { ...content, ...(type === 'assessment' ? { overallAssessment: false, coverage: { materialIds: materialIds || [] } } : {}) } }) } }
}

export type DraftTask = { key: string; week: number; topic: Topic; material: boolean; assessment: boolean }
export type DraftState = 'waiting' | 'working' | 'saved' | 'short' | 'kept' | 'source' | 'failed' | 'stopped'
export type DraftResult = { key: string; state: DraftState; saved: ('material' | 'assessment')[]; ids: string[]; message?: string }

/** The topics of the chosen weeks that still lack something, in teaching order. Finished weeks and examinations are left out. */
export function draftTasks(data: TeachingWorkspace, syllabus: TeachingSyllabus, weeks: number[], finished?: { has: (week: number) => boolean }): DraftTask[] {
  return syllabus.courseOutline.filter(row => weeks.includes(row.week) && !isOutlineExam(row) && !finished?.has(row.week)).sort((a, b) => a.week - b.week)
    .flatMap(row => weekTopics(row).map(topic => ({ key: `${row.week}:${topic.id}`, week: row.week, topic, ...topicGaps(topicItems(data, syllabus, row.week, topic.id)) })))
}

/**
 * Works through topics one at a time: the teaching material from the references, then the assessment from that
 * material. Each draft is saved as soon as it is ready, so stopping, an error or a closed page never loses it, and
 * running again writes only what is missing. A topic without a usable reference is reported and the rest go on.
 */
export async function draftTopics({ tasks, syllabusId, current, save, signal, finished, limited = false, format = '', target = DEFAULT_QUESTIONS, instruction = '', onUpdate = () => {}, onStatus = () => {}, onProgress = () => {}, writeMaterial = generateTopicMaterial, writeAssessment = generateTopicAssessment }: {
  tasks: DraftTask[]; syllabusId: string; signal: AbortSignal; limited?: boolean; format?: string; target?: number; instruction?: string
  current: () => TeachingWorkspace; save: (change: (data: any) => any) => Promise<unknown>; finished?: () => { has: (week: number) => boolean } | undefined
  onUpdate?: (result: DraftResult) => void; onStatus?: (status: string) => void; onProgress?: (progress: { accepted: number; target: number; duplicates: number } | null) => void
  writeMaterial?: typeof generateTopicMaterial; writeAssessment?: typeof generateTopicAssessment
}) {
  const results: DraftResult[] = []
  let halted = '', haltedCode = ''
  for (const { key, week, topic, material, assessment } of tasks) {
    const result: DraftResult = { key, state: 'working', saved: [], ids: [] }
    const report = (state: DraftState, message?: string) => { Object.assign(result, { state, message }); onUpdate({ ...result, saved: [...result.saved] }) }
    results.push(result)
    if (halted || signal.aborted) { report('stopped'); continue }
    report('working')
    const add = async (type: 'material' | 'assessment', content: Record<string, any>, materialIds?: string[]) => {
      signal.throwIfAborted()
      onStatus('Saving draft…')
      const id = crypto.randomUUID()
      await save(data => appendDraft(data, { id, syllabusId, week, topic, type, content, materialIds }))
      result.saved.push(type); result.ids.push(id)
      report('working')
    }
    const name = (suffix: string) => `${topic.title} — ${suffix}`.slice(0, 240)
    const check = () => { if (finished?.()?.has(week)) throw Object.assign(new Error(`Week ${week} finished before this topic was drafted.`), { code: 'WEEK_FINISHED' }) }
    try {
      check()
      let topicNow = openTopic(current(), syllabusId, week, topic)
      if (material && topicGaps(topicNow.items).material) {
        const content = await writeMaterial({ syllabus: topicNow.syllabus, week, topic, instruction, allowLimited: limited, signal, onStatus })
        await add('material', { ...content, title: name('teaching material') })
        check()
        topicNow = openTopic(current(), syllabusId, week, topic)
      }
      if (assessment && topicGaps(topicNow.items).assessment) {
        const covered = assessmentCoverage(topicNow.regular), materials = topicNow.regular.filter(item => covered.includes(item.id) && item.status !== 'hidden')
        if (!materials.length) throw Object.assign(new Error('Add a teaching material first. An assessment is written only from the materials it covers.'), { code: 'NO_READABLE_MATERIAL' })
        const ended: { short?: { written: number; wanted: number; failure: Error | null } } = {}
        const content = await writeAssessment({ syllabus: topicNow.syllabus, week, topic, materials, format, target, instruction, signal, onStatus, onProgress, onShort: short => { ended.short = short } })
        onProgress(null)
        await add('assessment', { ...content, title: name('assessment') }, materials.map(item => item.id))
        if (ended.short) {
          const { written, wanted, failure } = ended.short, stops = Boolean(failure) && stopsTheRun(failure)
          report('short', [`The assessment has ${written} of ${wanted} questions.`, stops ? '' : failure ? failure.message : 'The model began repeating questions.', 'Open it and use “Change with AI” to add the rest.'].filter(Boolean).join(' '))
          if (stops) { halted = failure!.message; haltedCode = (failure as Failure).code || '' }
          continue
        }
      }
      report(result.saved.length ? 'saved' : 'kept')
    } catch (error) {
      onProgress(null)
      const message = (error as Error).message
      if (signal.aborted) { report('stopped'); continue }
      if (needsSource(error)) report('source', message)
      else {
        report('failed', message)
        // A topic that could not be written says nothing about the next one. A connection, quota or save problem does.
        if (stopsTheRun(error)) { halted = message; haltedCode = (error as Failure).code || '' }
      }
    }
  }
  return { results, halted, haltedCode }
}
