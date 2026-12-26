import { termCalendar, weekDeliveries } from '../../utils/blockCalendar'
import type { AcademicData } from './academicData'
import { loadTerm } from '../../utils/loadTerms'
import { assignedLoadSyllabus, courseAssignments } from './deanRecordModel'

export type StaffCourseLoad = ReturnType<typeof courseAssignments>[number]

type DeliveryRecords = Pick<AcademicData, 'publications' | 'deliverySchedules'>
const releasedAt = (item: AcademicData['publications'][number], now: number) =>
  item.active && (!item.release_at || Date.parse(item.release_at) <= now)

/** Treat each released week once per assigned block using the same windows as the instructor's class. */
function summarizeDelivery(
  data: AcademicData,
  load: StaffCourseLoad,
  now: number,
  recordsForCourse: (id: string) => DeliveryRecords,
) {
  const syllabus = assignedLoadSyllabus(data, load)
  const plannedWeeks = new Set((syllabus?.outline || []).filter(row => row.ilos?.trim() && row.contents?.length).map(row => row.week)).size
  const records = syllabus ? recordsForCourse(syllabus.id) : null
  const released = syllabus?.active ? records?.publications || [] : []
  const weeks = [...new Set(released.map(item => item.week))]
  const legacyWeeks = new Set(released.filter(item => item.delivery_mode !== 'block_schedule').map(item => item.week))
  const schedules = records?.deliverySchedules || []
  const calendar = termCalendar(data.institutional, load.semester, load.academicYear)
  const slots = Object.fromEntries(load.sections.map(section => [section.block, section.slots]))
  const blocks = load.sections.map(section => {
    let deliveredWeeks = 0, scheduledWeeks = 0, unscheduledWeeks = 0
    let nextOpening: string | null = null
    for (const week of weeks) {
      const [window] = weekDeliveries(week, [section.block], slots, schedules, calendar, now)
      if (legacyWeeks.has(week) || window?.state === 'open' || window?.state === 'closed') deliveredWeeks++
      else if (window?.state === 'scheduled') {
        scheduledWeeks++
        if (nextOpening === null || Date.parse(window.opensAt) < Date.parse(nextOpening)) nextOpening = window.opensAt
      } else unscheduledWeeks++
    }
    return { block: section.block, students: section.students.length, plannedWeeks, releasedWeeks: weeks.length, deliveredWeeks, scheduledWeeks, unscheduledWeeks, nextOpening }
  })
  return { syllabus, plannedWeeks, releasedItems: released.length, blocks }
}

export function courseDelivery(data: AcademicData, load: StaffCourseLoad, now = Date.now() + (data.clockOffset || 0)) {
  return summarizeDelivery(data, load, now, id => ({
    publications: data.publications.filter(item => item.course_id === id && releasedAt(item, now)),
    deliverySchedules: data.deliverySchedules?.filter(item => item.course_id === id),
  }))
}

/** Build the instructor-load list without walking every publication for every row. */
export function courseDeliveries(data: AcademicData, loads: StaffCourseLoad[], now = Date.now() + (data.clockOffset || 0)) {
  if (loads.length < 2) return loads.map(load => courseDelivery(data, load, now))
  const publications = new Map<string, AcademicData['publications']>()
  const schedules = new Map<string, NonNullable<AcademicData['deliverySchedules']>>()
  for (const item of data.publications) {
    if (!releasedAt(item, now)) continue
    const course = publications.get(item.course_id)
    if (course) course.push(item)
    else publications.set(item.course_id, [item])
  }
  for (const schedule of data.deliverySchedules || []) {
    const course = schedules.get(schedule.course_id)
    if (course) course.push(schedule)
    else schedules.set(schedule.course_id, [schedule])
  }
  return loads.map(load => summarizeDelivery(data, load, now, id => ({
    publications: publications.get(id) || [],
    deliverySchedules: schedules.get(id),
  })))
}

const courseProgressKey = (code: string, term: string) => `${code.toUpperCase().replace(/\s/g, '')}|${term}`
type Count = { expected: number; completed: number }

/** Merge teaching assignments of the same course and term without mixing their publication identities. */
export function deliveryProgressRows(data: AcademicData, instructor: string | null, selectedTerm: string, now = Date.now() + (data.clockOffset || 0)) {
  const rows = new Map<string, {key:string; code:string; title:string; term:string; assessments:Count; materials:Count; overall:Count}>()
  const ensure = (code:string, title:string, term:string) => {
    const key = courseProgressKey(code, term)
    if (!rows.has(key)) rows.set(key,{key,code,title:title||code,term,assessments:{expected:0,completed:0},materials:{expected:0,completed:0},overall:{expected:0,completed:0}})
    const row = rows.get(key)!
    if (title && row.title === row.code) row.title = title
    return row
  }
  const loadsBySyllabus = new Map<string,StaffCourseLoad>()
  for (const load of courseAssignments(data)) {
    if (instructor && load.instructorId !== instructor) continue
    ensure(load.code, load.title || '', loadTerm(load.academicYear, load.semester))
    const course = assignedLoadSyllabus(data,load)
    if (course) loadsBySyllabus.set(course.id,load)
  }
  const rowsByCourse = new Map<string,ReturnType<typeof ensure>>()
  for (const course of data.courses) {
    if (instructor && course.instructor_id !== instructor) continue
    const load = loadsBySyllabus.get(course.id)
    const recordedTerm = load ? loadTerm(load.academicYear,load.semester) : loadTerm(course.academic_year||'',course.semester||'')
    const term = recordedTerm === 'unspecified' && selectedTerm !== 'all' ? selectedTerm : recordedTerm
    if (!course.active && !load && !rows.has(courseProgressKey(course.course_code,term))) continue
    rowsByCourse.set(course.id, ensure(course.course_code,course.course_title,term))
  }
  const publications = new Map(data.publications.filter(item=>item.active && (!item.release_at || Date.parse(item.release_at)<=now)).map(item=>[item.id,item]))
  const schedulesByCourse = new Map<string,NonNullable<AcademicData['deliverySchedules']>>()
  for (const schedule of data.deliverySchedules || []) {
    const schedules = schedulesByCourse.get(schedule.course_id) || []
    schedules.push(schedule)
    schedulesByCourse.set(schedule.course_id,schedules)
  }
  const windows = new Map<string,boolean>()
  for (const count of data.deliveryParticipation || []) {
    const item = publications.get(count.publication_id)
    const row = item && rowsByCourse.get(item.course_id)
    if (!item || !row || item.content?.submissionOnly === true) continue
    if (item.delivery_mode === 'block_schedule') {
      const id = JSON.stringify([item.course_id,item.week,count.block])
      if (!windows.has(id)) {
        const load = loadsBySyllabus.get(item.course_id)
        const saved = schedulesByCourse.get(item.course_id) || []
        const section = load?.sections.find(entry=>entry.block.trim().toLowerCase()===count.block)
        const block = saved.find(entry=>entry.block_section.trim().toLowerCase()===count.block)?.block_section || section?.block || count.block
        const calendar = load ? termCalendar(data.institutional,load.semester,load.academicYear) : null
        const [window] = weekDeliveries(item.week,[block],{[block]:section?.slots||[]},saved,calendar,now)
        windows.set(id, window?.state==='open' || window?.state==='closed')
      }
      if (!windows.get(id)) continue
    }
    const target = item.type==='assessment' ? row.assessments : row.materials
    target.completed += count.completed
    target.expected += count.expected
    row.overall.completed += count.completed
    row.overall.expected += count.expected
  }
  return [...rows.values()].sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true})||a.term.localeCompare(b.term))
}
