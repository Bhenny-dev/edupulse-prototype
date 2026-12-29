import { isOutlineExam, type OutlineWeek } from './outlineSections'
import { CURRENT_LOAD_TERM, NEXT_LOAD_TERM } from './loadTerms'

/** What the server accepts for one instructor's workspace is 3,000,000 bytes; the rest is a margin for the save itself. */
export const WORKSPACE_ROOM = 2_950_000
const PER_CONTENT = 12_500, PER_QUESTION = 1_300

/** What an assessment is written from, where a topic has none yet. */
export const NEEDS_MATERIAL = 'Add a teaching material first. An assessment is written from the materials it covers.'

/** Without a key in use, the page offers the saved keys and the AI settings beside the text. Its other buttons are already there. */
export type DraftingReason = { text: string; action?: 'keys' }
type State = {
  readOnly?: boolean
  /** The approved syllabus of the class, or nothing when it has none. */
  syllabus?: { courseOutline?: OutlineWeek[] } | null
  finished?: { has(week: number): boolean }
  /** One week, or every week of the class when it is left out. */
  week?: number
  /** Whether the chosen weeks still lack a material or an assessment. */
  missing: boolean
  /** Whether an AI key is in use; left out while that is not known. */
  connected?: boolean
}

/** Why drafting is not offered here, with the next step, or nothing when it is. The first reason that applies is the one shown. */
export function draftingReason({ readOnly, syllabus, finished, week, missing, connected }: State): DraftingReason | null {
  if (readOnly) {
    const [year, current] = CURRENT_LOAD_TERM.split('|'), next = NEXT_LOAD_TERM.split('|')[1]
    return { text: `This semester is view-only. Choose ${current!.replace(' Semester', '')} or ${next}, AY ${year!.replace('-', '–')} to draft.` }
  }
  if (!syllabus) return { text: 'Drafting needs the approved syllabus of this class.' }
  const teaching = (syllabus.courseOutline || []).filter(row => !isOutlineExam(row))
  if (!teaching.length) return { text: 'The syllabus has no teaching weeks yet.' }
  if (teaching.every(row => finished?.has(row.week))) return { text: 'Every teaching week of this class is finished, so its content is locked.' }
  if (!missing) return { text: week === undefined ? 'Every open week already has its material and assessment.' : 'This week already has its material and assessment.' }
  if (connected === false) return { text: 'Connect an AI key to draft.', action: 'keys' }
  return null
}

/** The size that the server measures when it saves a workspace. */
export const workspaceSize = ({ syllabi, content, registrations }: { syllabi: unknown; content: unknown; registrations: unknown }) => new TextEncoder().encode(JSON.stringify({ syllabi, content, registrations })).length
/** Whether the chosen drafts fit in what is left of the workspace, and what to say when they do not. */
export function draftingRoom(size: number, plan: { topics: number; contents: number; assessments: number }, questions: number): DraftingReason | null {
  const left = WORKSPACE_ROOM - size
  const needed = plan.contents * PER_CONTENT + plan.assessments * questions * PER_QUESTION
  if (!plan.topics || needed <= left) return null
  const topics = Math.max(0, Math.floor(left / (needed / plan.topics)))
  return { text: topics ? `Your workspace has room for about ${topics} more topic${topics === 1 ? '' : 's'}${plan.assessments ? ` at ${questions} questions` : ''}. Choose fewer questions or weeks.`
    : `Your workspace has no room for this${plan.assessments ? ` at ${questions} questions` : ''}. ${plan.assessments ? 'Choose fewer questions, or remove' : 'Remove'} drafts you no longer need.` }
}
