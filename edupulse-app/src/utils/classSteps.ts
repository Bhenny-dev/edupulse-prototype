import type { ClassCommandName } from '../agents/classCommands'
import type { DeliveryValues, Entry } from './classItems'
import { finishedMessage, finishedReason, type FinishedWeeks } from './finishedWeeks'

/** What pressing the button of a class command card saves now, or why nothing can be saved. */
export type ClassStep = { action: 'check' | 'deliver' | 'hide' | 'revise' | 'remove-draft' | 'settings'; button: string; first?: true; notes: string[] } | { blocked: string; open?: { label: string; path: string } }
type State = { item?: Entry; finished: FinishedWeeks; syllabusActive: boolean; scheduled: boolean; blocksPath: string }

const titleOf = (item: Entry) => String(item.content.title || item.title || 'This item')
/** The sentences the class page prints for the same actions. */
const unavailable = (item: Entry) => `${titleOf(item)} will be unavailable to students while you revise and check it. Recorded scores and reading history stay saved.`

export function classStep(command: ClassCommandName, { item, finished, syllabusActive, scheduled, blocksPath }: State): ClassStep {
  if (!item) return { blocked: 'This item is no longer in the class. Ask again to choose another one.' }
  const delivered = ['published', 'hidden'].includes(item.status), locked = finished.get(item.week)
  // Preparing a revision and removing a draft change what a finished week holds; the other actions stay open, as on the class page.
  const revise = (first: boolean): ClassStep => locked ? { blocked: `${finishedMessage([item.week])} ${finishedReason(locked)}` }
    : { action: 'revise', button: first ? 'Prepare draft revision' : 'Confirm', ...(first ? { first: true as const } : {}), notes: [...(first ? ['Prepare a draft revision first.'] : []), unavailable(item)] }
  const check = (first: boolean): ClassStep => ({ action: 'check', button: first ? 'Mark checked' : 'Confirm', ...(first ? { first: true as const } : {}), notes: first ? ['Mark it checked first.'] : [] })
  if (command === 'check') return item.status === 'draft' ? check(false) : item.status === 'hidden' ? revise(true) : { blocked: item.status === 'checked' ? 'It is already marked checked.' : 'It is already delivered to students, so it was checked before.' }
  if (command === 'deliver') {
    if (item.status === 'published') return { blocked: 'It is already delivered to students.' }
    if (!syllabusActive) return { blocked: 'The syllabus of this class is not active, so nothing can be delivered. Activate it on the Syllabus page.', open: { label: 'Open Syllabus', path: '/syllabus?tab=mine' } }
    if (item.status === 'hidden') return revise(true)
    if (item.status === 'draft') return check(true)
    if (!scheduled) return { blocked: 'Set an opening date and class start for this week in Block sections, or ask the Dean to record when classes start.', open: { label: 'Open Block sections', path: blocksPath } }
    return { action: 'deliver', button: 'Confirm', notes: [item.releaseAt ? 'This item opens at the date and time you set.' : 'This week opens for each block at its scheduled class start.'] }
  }
  if (command === 'hide') return item.status === 'published' ? { action: 'hide', button: 'Confirm', notes: [`${titleOf(item)} will be hidden from students. Recorded scores and reading history stay saved.`] } : { blocked: item.status === 'hidden' ? 'It is already hidden from students.' : 'It is not delivered, so students cannot see it.' }
  if (command === 'revise') return delivered ? revise(false) : { blocked: 'It is still a draft, so you can edit it as it is.' }
  if (delivered) return revise(true)
  if (command === 'remove-draft') return locked ? { blocked: `${finishedMessage([item.week])} ${finishedReason(locked)}` } : { action: 'remove-draft', button: 'Confirm', notes: [`Remove ${titleOf(item)} from this topic?`] }
  return { action: 'settings', button: 'Confirm', notes: [] }
}

const when = (iso?: string | null) => iso ? new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : 'not set'
const limit = (seconds?: number) => seconds ? `${Math.round(seconds / 60)} minutes` : 'none'
/** Each delivery value a command changes, as it is and as it will be, with what else follows from it. */
export function settingChanges(item: Entry, values: DeliveryValues) {
  const policy = item.content.assessmentPolicy || {}, rows: { label: string; from: string; to: string }[] = [], notes: string[] = []
  if ('releaseAt' in values) rows.push({ label: 'Release at', from: when(item.releaseAt), to: when(values.releaseAt) })
  if ('dueAt' in values) rows.push({ label: 'Due at', from: when(item.dueAt), to: when(values.dueAt) })
  if (values.minutes !== undefined) rows.push({ label: 'Time limit', from: limit(policy.durationSeconds), to: limit(values.minutes * 60) })
  if (values.attempts !== undefined) rows.push({ label: 'Allowed attempts', from: String(policy.maxAttempts || 1), to: String(values.attempts) })
  const limits = values.minutes !== undefined && values.minutes * 60 !== (policy.durationSeconds || 0) || values.attempts !== undefined && values.attempts !== (policy.maxAttempts || 1)
  if (values.dueAt && !('releaseAt' in values ? values.releaseAt : item.releaseAt)) notes.push('A block’s class window can close it earlier.')
  if (limits && item.status === 'checked') notes.push('It returns to draft and needs checking again.')
  return { rows, notes }
}
