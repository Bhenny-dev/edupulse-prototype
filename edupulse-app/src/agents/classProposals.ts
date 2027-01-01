import { classCommandIn, namesClassCommand, namesClassItem, readClassCommand, type ClassContext, type ClassCommandName, type Pick } from './classCommands'
import { findCourseMentions } from './operator'
import type { EditorSnapshot } from './editorTools'
import type { DeliveryValues } from '../utils/classItems'
import type { Change } from '../utils/writtenItems'
import { jsonValue } from '../utils/jsonValue'
import { isWritableLoadTerm, loadTerm } from '../utils/loadTerms'

/** What the chat answers a class command with. A card holds only ids and values: it reads the records again when it is shown and when it saves. */
export type ClassCard = { type: 'class-command'; command: ClassCommandName; classId: string; term: string; itemId?: string; text: string; values?: DeliveryValues; body?: string; block?: string; topic?: string; week?: number | null; more?: true }
/** A change to the text of one item, prepared and compared in its card. */
export type ClassChange = { type: 'class-change'; command: ClassCommandName; classId: string; term: string; itemId: string; text: string; request: string; change?: Change; count?: number; wish?: string; more?: true }
/** A question about where a saved question or section comes from. It changes nothing. */
export type ClassSource = { type: 'class-source'; classId: string; term: string; itemId: string; position?: number }
export type ClassChoice = { label: string; pick?: Pick; message?: string; path?: string }
export type ClassProposal = ClassCard | ClassChange | ClassSource | { type: 'class-choices'; text: string; message: string; choices: ClassChoice[] } | { type: 'generate-week'; courseCode: string; week: number | null; request: string } | { type: 'notice'; text: string }

export const COMMAND_NAMES: Partial<Record<ClassCommandName, string>> = { check: 'Mark checked', deliver: 'Deliver to students', hide: 'Remove from delivery', revise: 'Prepare draft revision', 'remove-draft': 'Remove draft', settings: 'Delivery settings', announce: 'Post announcement', 'add-week': 'Add teaching week', 'change-items': 'Change with AI', 'add-items': 'Add with AI', 'remove-items': 'Remove from this item', regenerate: 'Write it all again' }
/** Changes to single questions or sections; an open editor takes these into its own form. */
const WRITTEN: ClassCommandName[] = ['add-items', 'remove-items', 'change-items']

/** The card, question or note that answers a class command, or null when the message is not one and stays on its usual path. */
export function classProposal(message: string, { role, editor, ...context }: ClassContext & { role: string; editor?: EditorSnapshot | null }): ClassProposal | null {
  if (role !== 'instructor') return namesClassCommand(message) ? { type: 'notice', text: 'Only the assigned instructor can change class content.' } : null
  const asked = classCommandIn(message)
  if (!asked) return null
  // An open syllabus takes "add a week" and "remove the deadline" as edits of its own form.
  if (editor?.kind === 'syllabus' && !namesClassItem(message)) return null
  if (asked === 'generate' && /\b(?:syllabus|outline)\b/i.test(message)) return null
  const reading = readClassCommand(message, context)
  if (!reading) return null
  if ('ask' in reading) return { type: 'class-choices', text: reading.ask, message, choices: reading.choices }
  if ('reason' in reading) {
    const { generate } = reading, course = generate && context.classes.find(entry => entry.id === generate.classId)
    if (!course) return { type: 'notice', text: reading.reason }
    return { type: 'class-choices', text: reading.reason, message, choices: [generate.week ? { label: 'Generate drafts', message: `Generate week ${generate.week} for ${course.code}` } : { label: 'Open Drafting', path: `/dashboard?${new URLSearchParams({ course: course.id, tab: 'drafting' })}` }] }
  }
  const { command, course, item, values, text, block, topic, week, more } = reading, term = loadTerm(course.academicYear, course.semester)
  // "Create a quiz about loops" can be a question to the chat; a class is meant only when one is named or open, or a week is.
  if (command === 'generate') return week || context.openClassId || findCourseMentions(message, context.classes).length ? { type: 'generate-week', courseCode: course.code, week: week ?? null, request: message } : null
  // Reading a source changes nothing, so it also answers in a view-only semester and beside open edits.
  if (command === 'source') return item ? { type: 'class-source', classId: course.id, term, itemId: item.id, ...(reading.position === undefined ? {} : { position: reading.position }) } : null
  if (!isWritableLoadTerm(term)) return { type: 'notice', text: `${course.code} belongs to a semester that is view-only, so nothing in it can change.` }
  if (item && editor?.kind === 'content' && editor.data._storeId === item.id) {
    if (WRITTEN.includes(command)) return null
    const list = item.content.questions ? 'questions' : 'sections'
    if (jsonValue(editor.data[list]) !== jsonValue(item.content[list])) return { type: 'notice', text: 'Save or cancel your open edits first.' }
  }
  const name = item ? `${item.content.title || item.title} (${course.code}, Week ${item.week})` : course.code
  if (item && (command === 'regenerate' || WRITTEN.includes(command))) {
    const { change, count, wish, request } = reading
    return { type: 'class-change', command, classId: course.id, term, itemId: item.id, text: `${COMMAND_NAMES[command]}: ${name}`, request: request.slice(0, 1000), ...(change ? { change } : {}), ...(count ? { count } : {}), ...(wish ? { wish: wish.slice(0, 1000) } : {}), ...(more ? { more } : {}) }
  }
  return { type: 'class-command', command, classId: course.id, term, ...(item ? { itemId: item.id } : {}), text: `${COMMAND_NAMES[command]}: ${name}`,
    ...(values ? { values } : {}), ...(command === 'announce' ? { body: text || '' } : {}), ...(block ? { block } : {}), ...(command === 'add-week' ? { topic: topic || '', week: week ?? null } : {}), ...(more ? { more } : {}) }
}
