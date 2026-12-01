import { scheduleDays } from './teachingLoad'
import { CURRICULUM_COURSES } from '../data/curriculum'

export const scheduleCodeKey = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
const curriculumKinds = new Map(CURRICULUM_COURSES.map(course => [scheduleCodeKey(course.code), course.classification]))

/** Prefer the recorded classification. Recognize course code families used in older timetable imports. */
export function scheduleSubjectKind(code: string, classification?: string) {
  const declared = classification?.trim().toLowerCase()
  const recorded = declared && declared !== 'core' ? declared : curriculumKinds.get(scheduleCodeKey(code))?.toLowerCase() || ''
  if (/^(?:major|major course)$/.test(recorded)) return 'major'
  if (/^(?:minor(?: course| \(ge\))?|ge(?: elective)?|general education(?: elective)?)$/.test(recorded)) return 'minor'
  if (recorded) return 'other'
  const printed = code.trim().toUpperCase()
  if (/^GE[ ._-]*(?:\d|ELEC(?:TIVE)?(?:\W|$))/.test(printed)) return 'minor'
  if (/^(?:IT|WMAD(?:E)?|CP)[ ._-]*\d/.test(printed)) return 'major'
  return 'other'
}

/** One class as the Schedule page receives it: an instructor's block or a student's class, with its recorded meeting slots. */
export type ScheduleClass = { key: string; code: string; title: string; block: string; instructor?: string; courseId?: string; slots: { days?: string; time?: string; room?: string }[] }
/** One meeting of one class on one weekday. `day` is 0 for Sunday to 6 for Saturday; times are minutes after midnight. */
export type Meeting = { key: string; classKey: string; code: string; title: string; block: string; instructor: string; room: string; courseId?: string; day: number; start: number; end: number }
export type LaidOut = Meeting & { lane: number; lanes: number }

const DAY_INDEX: Record<string, number> = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 }
const DEFAULT_LENGTH = 90

function meetingTime(value: string) {
  const time = value.trim().replace(/[‐‑‒–—―−±]/g, '-')
  const parts = /^(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)?(?:\s*-\s*(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)?)?$/i.exec(time)
  if (!parts) return
  const minute = (hours: string, mins: string, suffix?: string) => {
    const h = Number(hours), m = Number(mins)
    if (h > 23 || m > 59 || suffix && (h === 0 || h > 12)) return NaN
    return (suffix ? h % 12 + (suffix.toUpperCase() === 'PM' ? 12 : 0) : h >= 1 && h <= 6 ? h + 12 : h) * 60 + m
  }
  const start = minute(parts[1], parts[2], parts[3])
  let end = parts[4] ? minute(parts[4], parts[5], parts[6]) : Math.min(start + DEFAULT_LENGTH, 24 * 60)
  if (end < start && !parts[6] && end < 720) end += 720
  if (Number.isFinite(start) && end > start && end - start <= 720) return { start, end }
}

/** "07:30" style minutes after midnight as "7:30 AM". */
export function clockLabel(total: number) {
  const hour = Math.floor(total / 60) % 24, minute = total % 60
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}
export const timeRange = (meeting: { start: number; end: number }) => `${clockLabel(meeting.start)} - ${clockLabel(meeting.end)}`

/** Every placeable meeting of the classes, and the classes that have no day and time recorded (they are listed, never guessed). */
export function meetingsOf(classes: ScheduleClass[]): { meetings: Meeting[]; unscheduled: ScheduleClass[] } {
  const meetings: Meeting[] = [], unscheduled: ScheduleClass[] = [], seen = new Set<string>()
  for (const item of classes) {
    let placed = 0
    for (const slot of item.slots || []) {
      const days = scheduleDays(slot.days || '') || [], times = (slot.time || '').split('/')
      const rooms = (slot.room || '').split('/').map(room => room.trim())
      if (times.length !== 1 && days.length !== 1 && times.length !== days.length) continue
      days.forEach((name, dayIndex) => {
        const ranges = times.length > 1 && days.length > 1 ? [times[dayIndex]] : times
        ranges.forEach((range, timeIndex) => {
          const clock = meetingTime(range)
          if (!clock) return
          const key = `${item.key}|${name}|${clock.start}|${clock.end}`
          if (seen.has(key)) return
          seen.add(key)
          const room = rooms.length === days.length ? rooms[dayIndex] : days.length === 1 && rooms.length === times.length ? rooms[timeIndex] : slot.room || ''
          meetings.push({ key, classKey: item.key, code: item.code, title: item.title, block: item.block, instructor: item.instructor || '', room, courseId: item.courseId, day: DAY_INDEX[name], ...clock })
          placed++
        })
      })
    }
    if (!placed) unscheduled.push(item)
  }
  return { meetings: meetings.sort((a, b) => a.day - b.day || a.start - b.start || a.code.localeCompare(b.code)), unscheduled }
}

/** A compact class-card label built from the same parsed meetings as the Schedule page. */
export function compactScheduleLabel(slots: ScheduleClass['slots']) {
  if (!slots.length) return 'Schedule not recorded'
  const { meetings } = meetingsOf([{ key: 'class-card', code: '', title: '', block: '', slots }])
  if (!meetings.length) return slots.map(slot => [slot.days?.trim(), slot.time?.trim()].filter(Boolean).join(' ')).filter(Boolean).join(' · ') || 'Schedule not recorded'
  const days = ['Su', 'M', 'T', 'W', 'Th', 'F', 'Sa']
  const groups = new Map<string, { start: number; end: number; days: Set<number> }>()
  for (const meeting of meetings) {
    const key = `${meeting.start}|${meeting.end}`
    const group = groups.get(key) || { start: meeting.start, end: meeting.end, days: new Set<number>() }
    group.days.add(meeting.day)
    groups.set(key, group)
  }
  const compactTime = (start: number, end: number) => {
    const startLabel = clockLabel(start), endLabel = clockLabel(end), meridiem = endLabel.slice(-2)
    return startLabel.endsWith(meridiem)
      ? `${startLabel.slice(0, -3)}-${endLabel.slice(0, -3)} ${meridiem}`
      : `${startLabel}-${endLabel}`
  }
  return [...groups.values()].sort((a, b) => a.start - b.start || a.end - b.end)
    .map(group => `${[...group.days].sort((a, b) => a - b).map(day => days[day]).join('')} ${compactTime(group.start, group.end)}`)
    .join(' · ')
}

/** Meetings of one weekday placed side by side where they overlap, so none hides another. */
export function layoutDay(meetings: Meeting[]): LaidOut[] {
  const sorted = [...meetings].sort((a, b) => a.start - b.start || b.end - a.end), placed: LaidOut[] = []
  let cluster: LaidOut[] = [], clusterEnd = -1
  const close = () => { const lanes = Math.max(1, ...cluster.map(item => item.lane + 1)); for (const item of cluster) item.lanes = lanes; cluster = []; clusterEnd = -1 }
  for (const meeting of sorted) {
    if (cluster.length && meeting.start >= clusterEnd) close()
    const taken = new Set(cluster.filter(item => item.end > meeting.start).map(item => item.lane))
    let lane = 0; while (taken.has(lane)) lane++
    const next: LaidOut = { ...meeting, lane, lanes: 1 }
    cluster.push(next); placed.push(next); clusterEnd = Math.max(clusterEnd, meeting.end)
  }
  if (cluster.length) close()
  return placed
}

/** The hours the week grid shows: the earliest start to the latest end, at least 7 AM to 6 PM. */
export function hourSpan(meetings: Meeting[]) {
  const first = Math.min(7 * 60, ...meetings.map(item => Math.floor(item.start / 60) * 60)), last = Math.max(18 * 60, ...meetings.map(item => Math.ceil(item.end / 60) * 60))
  return { from: first, to: Math.min(24 * 60, last) }
}

/** Monday to Sunday of the week holding `anchor`, as local dates at midnight. */
export function weekOf(anchor: Date) {
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - ((anchor.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index))
}
