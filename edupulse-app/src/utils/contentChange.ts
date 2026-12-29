import { ASSESSMENT_FORMATS } from '../data/assessmentFormats'
import { requestOperator } from '../lib/operatorClient'
import { itemPassage, passageKey, type DraftPassage } from '../lib/rag/draftPassages'
import { collectSyllabusReferences } from '../lib/rag/syllabusReferences'
import { teachingExcerpt } from '../lib/rag/teachingExcerpt'
import { assertOpenWeeks, type FinishedWeeks } from './finishedWeeks'
import { coversMaterial, isTeachingMaterial, weekTopics } from './instructorCourses'
import { keepSettings, withVersion } from './itemVersions'
import { jsonValue } from './jsonValue'
import type { OutlineWeek } from './outlineSections'
import { readAssessmentMaterials } from './teachingFiles'
import { generateTopicAssessment, generateTopicMaterial, MIN_QUESTIONS } from './topicGeneration'
import type { Entry, Item, Workspace } from './classItems'

/** What an instructor can ask for on chosen questions or sections. The class page and the chat use the same requests. */
export const CHANGES = [
  { id: 'correct', label: 'Correct', message: 'Correct any error in the facts, the wording or the answer key.' },
  { id: 'harder', label: 'Harder', message: 'Make it harder without changing the topic.', only: 'questions' },
  { id: 'easier', label: 'Easier', message: 'Make it easier without changing the topic.', only: 'questions' },
  { id: 'simpler', label: 'Simpler words', message: 'Use simpler words and shorter sentences.' },
  { id: 'explanation', label: 'Explanation only', message: 'Rewrite the explanation so it is clearer.', only: 'questions', part: 'explanation' },
  { id: 'remove', label: 'Remove', message: '' },
  { id: 'add', label: 'Add', message: '' },
  { id: 'again', label: 'Write it all again', message: '' },
  { id: 'custom', label: 'Tell the AI what to change', message: '' },
] as const
export type ChangeId = typeof CHANGES[number]['id']
export type ItemList = 'questions' | 'sections'
/** Positions start at 0. `insertAt` and `count` are for new sections. */
export type Change = { command: 'rewrite' | 'add' | 'remove'; targets: number[]; insertAt?: number; count?: number; part?: 'explanation' }
type Written = Record<string, any>
/** The whole next list, and which position held each changed item before and holds it after. `null` is a removed or a new item. */
export type ChangeResult = { list: ItemList; items: Written[]; changed: { before: number | null; after: number | null }[]; passages: DraftPassage[]; notes: string[]
  /** Set when the whole item was written again: its complete next content. */
  whole?: Item['content'] }

export const CHANGE_LIMIT = { questions: 12, sections: 6 } as const
/** How many new questions or sections one request of the instructor can add, and the number offered first. */
export const ADD_LIMIT = { questions: 50, sections: 3 } as const, ADD_USUAL = { questions: 5, sections: 1 } as const
const KEEP = { questions: 3, sections: 1 } as const
export const CONTENT_CHANGED = 'This content changed. Reopen the current copy before editing.'

/** The list a change works on: the questions of an assessment or the sections of a teaching material. */
export function changeList(content: Item['content'] | null | undefined): ItemList | null {
  if (!content || content.fileAssessment || content.submissionOnly || content.ai?.manualAttachment) return null
  if (content.questions?.length) return 'questions'
  return content.sections?.some((section: Written) => section.body?.trim() && section.body.trim() !== 'Open the attached files.') ? 'sections' : null
}
export const NOTHING_WRITTEN = 'This item is an uploaded file. Edit the file, then upload it again.'
/** "questions 3, 4 and 7" */
export function positionNames(list: ItemList, targets: number[]) {
  const numbers = [...targets].sort((a, b) => a - b).map(position => position + 1), noun = list === 'questions' ? 'question' : 'section'
  return numbers.length === 1 ? `${noun} ${numbers[0]}` : `${noun}s ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`
}
/** The reason shown beside the earlier version that a saved change keeps. */
export function changeNote(id: ChangeId, list: ItemList, targets: number[], added = 0) {
  if (id === 'again') return 'Before writing it all again'
  if (id === 'add') return `Before adding ${added} ${list.slice(0, added === 1 ? -1 : undefined)}`
  const where = positionNames(list, targets)
  return id === 'remove' ? `Before removing ${where}` : id === 'custom' ? `Before your change to ${where}` : `Before “${CHANGES.find(change => change.id === id)!.label}” on ${where}`
}

/** The assessments written from a teaching material. Their questions should be read again after the material changes. */
export const assessmentsOf = (workspace: Pick<Workspace, 'content'>, entry: Entry) => entry.type === 'assessment' ? [] : Object.entries(workspace.content)
  .flatMap(([id, item]) => item?.content && item.type === 'assessment' && item.syllabusId === entry.syllabusId && coversMaterial({ ...item, id } as never, entry as never) ? [String(item.content.title || item.title)] : [])

/** The saved teaching materials an assessment covers; one without a record of them takes the materials of its own topic. */
function coveredMaterials(content: Workspace['content'], entry: Entry) {
  const items = Object.entries(content).flatMap(([id, item]) => item?.content && item.syllabusId === entry.syllabusId && isTeachingMaterial(item) ? [{ ...item, id } as Entry] : [])
  const covered = items.filter(item => coversMaterial(entry as never, item as never))
  return covered.length ? covered : items.filter(item => item.week === entry.week && item.status !== 'hidden' && item.content.courseTopicId === entry.content.courseTopicId)
}

/** The topic an item was written for. A week with one topic needs no recorded one. */
function topicOf(syllabus: { courseOutline: OutlineWeek[] }, item: Entry) {
  const row = syllabus.courseOutline.find(entry => entry.week === item.week), topics = row ? weekTopics(row) : []
  return topics.find(topic => topic.id === item.content.courseTopicId) || (topics.length === 1 ? topics[0] : undefined)
}
/** The one format all questions share, so new ones match them. A mixed assessment follows the syllabus. */
function sharedFormat(questions: Written[]) {
  const formats = new Set(questions.map(question => question.responseFormat || (question.type === 'short_answer' ? 'essay' : question.type) || 'multiple_choice')), [format] = formats
  return formats.size === 1 && ASSESSMENT_FORMATS.some(known => known.id === format) ? String(format) : ''
}
/** About how many AI requests a choice takes; a repeated request adds to it. */
export function changeRequests(id: ChangeId, { item, syllabus, count = 0 }: { item: Entry; syllabus: { courseOutline: OutlineWeek[] }; count?: number }) {
  const questions = changeList(item.content) === 'questions'
  if (id === 'remove') return 0
  if (questions && (id === 'add' || id === 'again')) return Math.ceil(Math.max(MIN_QUESTIONS, count) / 10)
  return id === 'again' ? Math.max(1, topicOf(syllabus, item)?.contents.length || 1) : 1
}
const TOPIC_GONE = 'The topic of this item is no longer in the outline. Nothing changed.'

type Prepare = {
  item: Entry; syllabus: Record<string, any> & { courseOutline: OutlineWeek[] }; content: Workspace['content']; change: Change; message: string; signal: AbortSignal
  read?: typeof readAssessmentMaterials; request?: typeof requestOperator; writeAssessment?: typeof generateTopicAssessment
  onStatus?: (status: string) => void; onProgress?: (progress: { accepted: number; target: number; duplicates: number }) => void
}
/** Prepares a change to the chosen items and returns it for review. Nothing is saved here. */
export async function prepareChange({ item, syllabus, content, change, message, signal, read = readAssessmentMaterials, request = requestOperator, writeAssessment = generateTopicAssessment, onStatus, onProgress }: Prepare): Promise<ChangeResult> {
  const list = changeList(item.content)
  if (!list) throw new Error(NOTHING_WRITTEN)
  const written: Written[] = item.content[list], targets = [...new Set(change.targets)].sort((a, b) => a - b)
  if (targets.some(position => !written[position])) throw new Error(CONTENT_CHANGED)
  if (change.command === 'remove') {
    if (written.length - targets.length < KEEP[list]) throw new Error(list === 'questions' ? 'An assessment needs at least 3 questions. Nothing changed.' : 'A teaching material needs at least 1 section. Nothing changed.')
    return { list, items: written.filter((_, position) => !targets.includes(position)), changed: targets.map(before => ({ before, after: null })), passages: [], notes: [] }
  }
  if (change.command === 'add' && list === 'questions') {
    // New questions come from the writer that made the assessment, so they are checked, quoted and never repeat a saved one.
    const topic = topicOf(syllabus, item)
    if (!topic) throw new Error(TOPIC_GONE)
    const draft = await writeAssessment({ syllabus: syllabus as never, week: item.week, topic, materials: coveredMaterials(content, item) as never, existing: written as never, format: sharedFormat(written), target: change.count ?? ADD_USUAL.questions, instruction: message, signal, onStatus, onProgress })
    signal.throwIfAborted()
    return { list, items: [...written, ...draft.questions], changed: draft.questions.map((_: unknown, offset: number) => ({ before: null, after: written.length + offset })), passages: (draft.ai?.passages || []) as DraftPassage[], notes: draft.ai?.warning ? [draft.ai.warning] : [] }
  }
  const notes: string[] = []
  let grounding: Record<string, unknown> | undefined
  if (list === 'questions') {
    const source = await read(coveredMaterials(content, item), signal)
    signal.throwIfAborted()
    const excerpt = teachingExcerpt(source.materials, targets.map(position => ({ ...written[position], quote: itemPassage(written[position]!, item.content)?.quote })))
    if (excerpt.text) grounding = { kind: 'teaching', text: excerpt.text, locations: excerpt.locations }
    else notes.push('No readable teaching material was found for this assessment, so the change has no source. Check it yourself.')
  } else {
    const row = syllabus.courseOutline.find(entry => entry.week === item.week), topic = row && (weekTopics(row).find(entry => entry.id === item.content.courseTopicId) || weekTopics(row)[0])
    let references: ReturnType<typeof collectSyllabusReferences> = []
    try { references = collectSyllabusReferences(syllabus) } catch { /* A reference list that cannot be used is reported on the syllabus; the change then has no source. */ }
    grounding = { kind: 'references', references, topics: [...new Set([topic?.title, ...(topic?.contents || [])])].filter(Boolean).slice(0, 20).map(text => String(text).slice(0, 500)), outcomes: String(topic?.ilos || '').slice(0, 3000) }
  }
  const { command, insertAt, count, part } = change
  const reply = await request({
    operation: 'revise', message, viewRole: 'instructor', change: { command, list, targets, ...(insertAt === undefined ? {} : { insertAt }), ...(count === undefined ? {} : { count }), ...(part ? { part } : {}) }, grounding: grounding as never,
    editor: { instance: `change:${item.id}`.slice(0, 100), kind: 'content', label: String(item.content.title || item.title).slice(0, 240), data: { title: String(item.content.title || item.title).slice(0, 240), [list]: written } },
  }, signal)
  signal.throwIfAborted()
  const next: Written[] | undefined = reply.patch?.[list]
  if (!next) throw new Error(reply.clarification || 'The AI returned no change. Nothing changed. Try again.')
  const said = (reply.notes || []).filter((note: string) => /has no source passage/.test(note))
  if (command === 'add') {
    const at = insertAt ?? written.length, added = next.slice(at, at + (count ?? 1))
    return { list, items: [...written.slice(0, at), ...added, ...written.slice(at)], changed: added.map((_, offset) => ({ before: null, after: at + offset })), passages: reply.passages || [], notes: [...notes, ...said] }
  }
  // Only the chosen items are taken from the reply, whatever else it holds.
  const items = written.map((old, position) => !targets.includes(position) ? old : part ? { ...old, explanation: next[position]!.explanation } : next[position]!)
  // A new explanation leaves the question and its source as they were, so the passage only gets the key of the new text.
  const passages: DraftPassage[] = part ? targets.flatMap(position => { const kept = itemPassage(written[position]!, item.content); return kept ? [{ ...kept, key: passageKey(items[position]!) }] : [] }) : reply.passages || []
  return { list, items, changed: targets.map(position => ({ before: position, after: position })), passages, notes: [...notes, ...said] }
}

/** Writes a whole item again for its topic and returns it for review. Its name, place, files, coverage, dates and limits stay. */
export async function prepareAgain({ item, syllabus, content, message, count, limited = false, signal, onStatus, onProgress, writeMaterial = generateTopicMaterial, writeAssessment = generateTopicAssessment }: Omit<Prepare, 'change' | 'read' | 'request'> & { count?: number; limited?: boolean; writeMaterial?: typeof generateTopicMaterial }): Promise<ChangeResult> {
  const list = changeList(item.content), topic = topicOf(syllabus, item)
  if (!list) throw new Error(NOTHING_WRITTEN)
  if (!topic) throw new Error(TOPIC_GONE)
  const common = { syllabus: syllabus as never, week: item.week, topic, instruction: message, signal, onStatus }
  const draft: Item['content'] = list === 'sections' ? await writeMaterial({ ...common, allowLimited: limited })
    : await writeAssessment({ ...common, materials: coveredMaterials(content, item) as never, format: sharedFormat(item.content.questions), target: count ?? item.content.questions.length, onProgress })
  signal.throwIfAborted()
  const whole = keepSettings(item.content, { ...draft, title: item.content.title || item.title })
  return { list, items: whole[list], changed: [], passages: whole.ai?.passages || [], notes: whole.ai?.warning ? [whole.ai.warning] : [], whole }
}

/** The content an item will have once a change is saved. The review and the save show and keep the same passages. */
export function changedContent(content: Item['content'], result: ChangeResult): Item['content'] {
  if (result.whole) return result.whole
  const keys = new Set(result.items.map(item => passageKey(item))), known = new Set<string>()
  const passages = [...result.passages, ...(content.ai?.passages || [])].filter((passage: DraftPassage) => keys.has(passage.key) && !known.has(passage.key) && known.add(passage.key))
  // The answer-key check names questions by their old text and number, so it no longer applies.
  const { answerKey: _answerKey, ...ai } = content.ai || {}
  return { ...content, [result.list]: result.items, ...(result.list === 'questions' ? { totalPoints: result.items.length } : { readableTeaching: result.items.some(section => section.body?.trim()) }), ai: { ...ai, passages } }
}

/** Saves a reviewed change: the earlier text becomes a version and the item a draft, also when it was checked or delivered. */
export function applyChange<W extends Workspace>(workspace: W, { entry, result, finished, note, now }: { entry: Entry; result: ChangeResult; finished?: FinishedWeeks; note: string; now?: Date }): W {
  assertOpenWeeks(finished, [entry.week])
  const current = workspace.content[entry.id]
  if (!current || current.status !== entry.status || current.week !== entry.week || jsonValue(current.content) !== jsonValue(entry.content)) throw new Error(CONTENT_CHANGED)
  const kept = withVersion(workspace, entry.id, note, now)
  return { ...kept, content: { ...kept.content, [entry.id]: { ...kept.content[entry.id], status: 'draft', content: changedContent(current.content, result) } } }
}
