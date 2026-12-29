import { jsonValue } from './jsonValue'
import { assertOpenWeeks, type FinishedWeeks } from './finishedWeeks'
import { aggregateSections, isOutlineExam, type OutlineSection, type OutlineWeek } from './outlineSections'
import { weekMeetings, type BlockSlot, type TermCalendar } from './blockCalendar'

/**
 * What a class page and the chat do to one saved item. Each function takes the current workspace and the item as it was
 * shown, and returns the next workspace for `workspace.commit`. When the saved item is no longer the one that was shown,
 * or the action does not fit its status, it throws the sentence the page prints and nothing is saved.
 */
export type Item = Record<string, any> & { content: Record<string, any> }
export type Workspace = Record<string, any> & { content: Record<string, any>; syllabi: Record<string, any>[] }
export type Entry = Item & { id: string }
type On = { entry: Entry; finished?: FinishedWeeks }

const DELIVERED = ['published', 'hidden']
const same = (current: Item | undefined, entry: Entry) => Boolean(current) && jsonValue(current!.content) === jsonValue(entry.content)
const put = <W extends Workspace>(workspace: W, id: string, item: Item): W => ({ ...workspace, content: { ...workspace.content, [id]: item } })

export function checkItem<W extends Workspace>(workspace: W, { entry }: On): W {
  if (entry.type === 'assessment' && !entry.content.fileAssessment && (!entry.content.questions?.length || entry.content.questions.some((question: { text?: string }) => !question.text?.trim()))) throw new Error('Complete the assessment questions before marking it checked.')
  const current = workspace.content[entry.id]
  if (!same(current, entry) || current.status !== 'draft') throw new Error('This draft changed. Open the current copy before checking it.')
  return put(workspace, entry.id, { ...current, status: 'checked', outOfAlignment: false })
}

export function deliverItem<W extends Workspace>(workspace: W, { entry, syllabusId }: On & { syllabusId: string }): W {
  const current = workspace.content[entry.id], syllabus = workspace.syllabi.find(item => item.id === syllabusId)
  if (!syllabus || syllabus.status !== 'active' || syllabus.suspended || !same(current, entry) || current.status !== 'checked') throw new Error('Review and check the current draft before delivery.')
  return put(workspace, entry.id, { ...current, status: 'published', deliveryMode: current.releaseAt ? 'manual' : 'block_schedule' })
}

export function hideItem<W extends Workspace>(workspace: W, { entry }: On): W {
  const current = workspace.content[entry.id]
  if (!same(current, entry) || current.status !== 'published') throw new Error('This item changed. Reopen the current copy.')
  return put(workspace, entry.id, { ...current, status: 'hidden' })
}

export function reviseItem<W extends Workspace>(workspace: W, { entry, finished }: On): W {
  assertOpenWeeks(finished, [entry.week])
  const current = workspace.content[entry.id]
  if (!same(current, entry) || !DELIVERED.includes(current.status)) throw new Error('This delivered version changed. Reopen the current copy.')
  return put(workspace, entry.id, { ...current, status: 'draft' })
}

export function removeDraftItem<W extends Workspace>(workspace: W, { entry, finished }: On): W {
  assertOpenWeeks(finished, [entry.week])
  const current = workspace.content[entry.id]
  if (!same(current, entry) || current.status !== entry.status || current.week !== entry.week) throw new Error('This draft changed. Reopen it before removing it.')
  const content = { ...workspace.content }
  delete content[entry.id]
  return { ...workspace, content }
}

export function saveItemContent<W extends Workspace>(workspace: W, { entry, finished, content }: On & { content: Item['content'] }): W {
  assertOpenWeeks(finished, [entry.week])
  const current = workspace.content[entry.id]
  if (!same(current, entry) || DELIVERED.includes(current.status) || current.week !== entry.week) throw new Error('This content changed. Reopen the current copy before editing.')
  return put(workspace, entry.id, { ...current, content, status: 'draft' })
}

export type DeliveryValues = { releaseAt?: string | null; dueAt?: string | null; minutes?: number; attempts?: number }
/** Changes only the values it is given; an empty date clears it. New dates keep the status, a new limit asks for another check. */
export function setDelivery<W extends Workspace>(workspace: W, { entry, ...values }: On & DeliveryValues): W {
  const current = workspace.content[entry.id]
  if (!current || current.status !== entry.status || current.releaseAt !== entry.releaseAt || current.dueAt !== entry.dueAt) throw new Error('This item changed; reopen its delivery settings.')
  const next = { ...current }
  for (const key of ['releaseAt', 'dueAt'] as const) if (key in values) next[key] = values[key] || undefined
  if (('releaseAt' in values || 'dueAt' in values) && next.releaseAt && next.dueAt && Date.parse(next.dueAt) <= Date.parse(next.releaseAt)) throw new Error('The deadline must follow the release time.')
  if (current.type === 'assessment' && !current.content.fileAssessment && (values.minutes !== undefined || values.attempts !== undefined)) {
    const saved = { durationSeconds: current.content.assessmentPolicy?.durationSeconds || 0, maxAttempts: current.content.assessmentPolicy?.maxAttempts || 1 }
    const policy = { durationSeconds: values.minutes === undefined ? saved.durationSeconds : values.minutes * 60, maxAttempts: values.attempts ?? saved.maxAttempts }
    if (jsonValue(saved) !== jsonValue(policy)) Object.assign(next, { status: 'draft', content: { ...current.content, assessmentPolicy: policy } })
  }
  return put(workspace, entry.id, next)
}

type Outlined = { id: string; courseOutline: OutlineWeek[] }
/** Applies one change to the teaching plan that was shown. The plan keeps at least one teaching week. */
export function changeOutline<W extends Workspace>(workspace: W, syllabus: Outlined, change: (outline: OutlineWeek[], content: Workspace['content']) => OutlineWeek[]): W {
  const current = workspace.syllabi.find(item => item.id === syllabus.id)
  if (!current || current.suspended || jsonValue(current.courseOutline) !== jsonValue(syllabus.courseOutline)) throw new Error('The outline changed. Reopen the course before editing the week.')
  const courseOutline = change(current.courseOutline, workspace.content)
  if (!courseOutline.some(row => !isOutlineExam(row) && row.ilos?.trim() && row.contents?.some(text => text.trim()))) throw new Error('Keep at least one teaching week with a topic and learning outcomes.')
  return { ...workspace, syllabi: workspace.syllabi.map(item => item === current ? { ...current, extractedCourseOutline: current.extractedCourseOutline || current.courseOutline, courseOutline } : item) }
}

export function addTeachingWeek<W extends Workspace>(workspace: W, { syllabus, finished, week, sections }: { syllabus: Outlined; finished?: FinishedWeeks; week: number; sections: OutlineSection[] }): W {
  assertOpenWeeks(finished, [week])
  return changeOutline(workspace, syllabus, outline => {
    if (outline.some(row => row.week === week) || !sections[0]?.contents.length || !sections[0].ilos) throw new Error('Choose an unused week and enter its topic and learning outcomes.')
    return [...outline, aggregateSections({ week }, sections)].sort((a, b) => a.week - b.week)
  })
}

type Schedule = { syllabus_id: string; block_section: string; windows: { week: number }[] }
/** Whether an item has an opening date: its own, a saved block schedule for its week, or the class schedule of a block without saved dates. */
export function deliveryScheduled(entry: Pick<Entry, 'week' | 'releaseAt'>, { syllabusId, course, schedules = [], calendar }: { syllabusId: string; course?: { blocks: string[]; slots?: Record<string, BlockSlot[]> } | null; schedules?: Schedule[]; calendar: TermCalendar | null }): boolean {
  if (entry.releaseAt) return true
  const saved = schedules.filter(schedule => schedule.syllabus_id === syllabusId)
  if (saved.some(schedule => (!course || course.blocks.includes(schedule.block_section)) && schedule.windows.some(window => window.week === entry.week))) return true
  return Boolean(calendar && course?.blocks.some(name => !saved.some(schedule => schedule.block_section === name) && weekMeetings(course.slots?.[name] || [], calendar, entry.week).length))
}
