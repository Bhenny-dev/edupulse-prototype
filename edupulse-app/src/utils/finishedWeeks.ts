import type { AcademicData } from '../components/academic/academicData'
import { manilaTime, termCalendar, weekMeetings, type BlockSlot, type TermCalendar } from './blockCalendar'
import { instructorCourses, sameCourseCode, syllabusForCourse, type InstructorCourse } from './instructorCourses'

type SavedSchedule = { block_section: string; windows: { week: number; opens_at: string; closes_at: string | null }[] }
/** `since` is the moment the block moved on; `next` is the week it moved on to (0 when the last week closed). */
export type FinishedWeek = { week: number; block: string; since: string; next: number }
export type FinishedWeeks = Map<number, FinishedWeek>
export const NO_FINISHED_WEEKS: FinishedWeeks = new Map()

const LAST_WEEK = 52
/**
 * The teaching weeks a class has already left. A block leaves a week when a later week opens for it; its last week
 * ends at its closing time, when one is set. All blocks of a course share one teaching plan, so a week is finished as
 * soon as any block has left it. A week without a date is never finished. The database applies the same rule to every
 * save (edupulse_private.finished_teaching_weeks).
 */
export function finishedWeeks({ blocks, slots = {}, saved, calendar, now = Date.now() }: { blocks: string[]; slots?: Record<string, BlockSlot[]>; saved: SavedSchedule[]; calendar: TermCalendar | null; now?: number }): FinishedWeeks {
  const finished: FinishedWeeks = new Map()
  const leave = (week: number, block: string, since: string, next: number) => {
    if (!(Date.parse(since) <= now)) return
    const earlier = finished.get(week)
    if (!earlier || Date.parse(since) < Date.parse(earlier.since)) finished.set(week, { week, block, since, next })
  }
  for (const block of blocks) {
    const schedule = saved.find(row => row.block_section === block)
    if (schedule) for (const window of schedule.windows) {
      const later = schedule.windows.filter(row => row.week > window.week && Date.parse(row.opens_at) > Date.parse(window.opens_at)).sort((a, b) => Date.parse(a.opens_at) - Date.parse(b.opens_at))[0]
      if (later) leave(window.week, block, later.opens_at, later.week)
      else if (window.closes_at) leave(window.week, block, window.closes_at, 0)
    }
    else if (calendar) for (let week = 1; week < LAST_WEEK; week++) {
      const next = weekMeetings(slots[block] || [], calendar, week + 1)[0]
      if (!next) break
      const since = `${next.date}T${next.start}:00+08:00`
      if (Date.parse(since) > now) break
      leave(week, block, new Date(since).toISOString(), week + 1)
    }
  }
  return finished
}

/** The finished weeks of one loaded course, from the delivery dates its blocks saved or its class schedule. */
export function courseFinishedWeeks(data: Pick<AcademicData, 'institutional' | 'deliverySchedules'>, course: InstructorCourse, syllabusId: string | undefined, now = Date.now()): FinishedWeeks {
  if (!syllabusId) return NO_FINISHED_WEEKS
  return finishedWeeks({ blocks: course.blocks, slots: course.slots, saved: (data.deliverySchedules || []).filter(row => row.syllabus_id === syllabusId), calendar: termCalendar(data.institutional, course.semester, course.academicYear), now })
}

type TeachingSyllabus = Parameters<typeof syllabusForCourse>[0][number] & { suspendedStatus?: string; versions?: { status?: string }[] }
const approved = (status: string | undefined) => status === 'active' || status === 'approved_uploaded'
/** A syllabus that teaches now, or did before a revision turned it back into a draft or a suspension put it aside. */
const taught = (syllabus: TeachingSyllabus) => approved(syllabus.status) || approved(syllabus.suspendedStatus) || (syllabus.versions || []).some(version => approved(version.status))
/** For pages that hold a syllabus rather than a class: the course it teaches decides which of its weeks are finished. */
export function syllabusFinishedWeeks(data: AcademicData, instructorId: string, syllabus: TeachingSyllabus | undefined, now = Date.now()): FinishedWeeks {
  if (!syllabus || !taught(syllabus)) return NO_FINISHED_WEEKS
  const course = instructorCourses(data, instructorId, [syllabus]).find(course => sameCourseCode(course.code, syllabus.courseCode) && syllabusForCourse([syllabus], course))
  return course ? courseFinishedWeeks(data, course, syllabus.id, now) : NO_FINISHED_WEEKS
}

type OutlineRow = { week: number; ilos?: unknown; contents?: unknown; activities?: unknown; assessments?: unknown }
const outlineText = (outline: OutlineRow[] | undefined, week: number) => (outline || []).filter(row => row.week === week)
  .map(row => [row.ilos, Array.isArray(row.contents) ? row.contents.join(' ') : row.contents, row.activities, row.assessments].filter(value => value != null).join(' | ').replace(/\s+/g, ' ').trim()).join(' || ')
/** The finished weeks whose teaching text differs, whatever shape or spacing each outline is stored in. */
export const changedFinishedWeeks = (before: OutlineRow[] | undefined, after: OutlineRow[] | undefined, finished: FinishedWeeks) => [...finished.keys()].filter(week => outlineText(before, week) !== outlineText(after, week)).sort((a, b) => a - b)
/** An approved file read again replaces the coming weeks only; finished weeks keep the rows they were taught with. */
export const keepFinishedRows = <T extends OutlineRow>(before: T[] | undefined, after: T[], finished: FinishedWeeks): T[] => finished.size
  ? [...(before || []).filter(row => finished.has(row.week)), ...after.filter(row => !finished.has(row.week))].sort((a, b) => a.week - b.week) : after

/** "Week 6 opened for block A on Mon, Dec 7, 7:30 AM." */
export const finishedReason = ({ block, since, next }: FinishedWeek) => next ? `Week ${next} opened for block ${block} on ${manilaTime(since)}.` : `It closed for block ${block} on ${manilaTime(since)}.`
export const weekList = (weeks: number[]) => {
  const sorted = [...new Set(weeks)].sort((a, b) => a - b), names = sorted.map(String)
  return `${sorted.length === 1 ? 'Week' : 'Weeks'} ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}`
}
/** The one sentence every refused change uses, in the browser and in the database. */
export const finishedMessage = (weeks: number[]) => `${weekList(weeks)} ${new Set(weeks).size === 1 ? 'is' : 'are'} finished, so ${new Set(weeks).size === 1 ? 'its' : 'their'} topics, teaching materials and assessments can no longer be changed.`
export function assertOpenWeeks(finished: FinishedWeeks | undefined, weeks: number[]) {
  const locked = weeks.filter(week => finished?.has(week))
  if (locked.length) throw new Error(finishedMessage(locked))
}
