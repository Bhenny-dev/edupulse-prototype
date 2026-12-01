import test from 'node:test'
import assert from 'node:assert/strict'
import { clockLabel, compactScheduleLabel, hourSpan, layoutDay, meetingsOf, scheduleSubjectKind, timeRange, weekOf } from '../src/utils/classSchedule'
import { classScheduleFor } from '../src/utils/classroom'

const klass = (key: string, code: string, slots: { days?: string; time?: string; room?: string }[]) => ({ key, code, title: code, block: 'A', slots })

test('a class meets on every printed day at its printed time, with afternoon hours read as PM', () => {
  const { meetings, unscheduled } = meetingsOf([klass('a', 'IT 101', [{ days: 'TTH', time: '7:30 - 9:00', room: 'A310' }]), klass('b', 'IT 102', [{ days: 'MW', time: '1:00 - 2:30' }])])
  assert.deepEqual(unscheduled, [])
  assert.deepEqual(meetings.map(m => [m.code, m.day, timeRange(m), m.room]), [
    ['IT 102', 1, '1:00 PM - 2:30 PM', ''], ['IT 101', 2, '7:30 AM - 9:00 AM', 'A310'], ['IT 102', 3, '1:00 PM - 2:30 PM', ''], ['IT 101', 4, '7:30 AM - 9:00 AM', 'A310']])
})

test('class cards compact matching day and time meetings and identify missing schedules', () => {
  assert.equal(compactScheduleLabel([{ days: 'MWF', time: '7:30 - 10:00' }]), 'MWF 7:30-10:00 AM')
  assert.equal(compactScheduleLabel([{ days: 'TTH', time: '1:00 PM - 2:30 PM' }]), 'TTh 1:00-2:30 PM')
  assert.equal(compactScheduleLabel([]), 'Schedule not recorded')
})

test('student class cards only use the schedule for the matching course, block and term', () => {
  const data = { classSchedule: [
    { load_key: 'a', course_code: 'IT 102', course_title: 'Programming', block: 'A', academic_year: '2026-2027', semester: '1st Semester', slots: [{ days: 'M', time: '7:30 - 9:00' }] },
    { load_key: 'b', course_code: 'IT 102', course_title: 'Programming', block: 'B', academic_year: '2026-2027', semester: '1st Semester', slots: [{ days: 'T', time: '7:30 - 9:00' }] },
    { load_key: 'c', course_code: 'IT 102', course_title: 'Programming', block: 'A', academic_year: '2025-2026', semester: '1st Semester', slots: [{ days: 'W', time: '7:30 - 9:00' }] },
  ] }
  const course = { course_code: 'IT 102', academic_year: '2026-2027', semester: '1st Semester' }
  assert.deepEqual(classScheduleFor(data, course, 'B'), [{ days: 'T', time: '7:30 - 9:00' }])
  assert.deepEqual(classScheduleFor(data, course, 'C'), [])
})

test('a class without a recorded day or time is listed apart, never guessed onto the calendar', () => {
  const { meetings, unscheduled } = meetingsOf([klass('a', 'IT 101', []), klass('b', 'IT 102', [{ days: 'MW' }]), klass('c', 'IT 103', [{ time: '7:30 - 9:00' }]), klass('d', 'IT 104', [{ days: 'F', time: '8:00' }])])
  assert.deepEqual(unscheduled.map(item => item.code), ['IT 101', 'IT 102', 'IT 103'])
  assert.deepEqual(meetings.map(m => [m.code, timeRange(m)]), [['IT 104', '8:00 AM - 9:30 AM']], 'a start without an end lasts an hour and a half')
})

test('meetings that overlap on one day sit side by side and the others keep the whole column', () => {
  const { meetings } = meetingsOf([klass('a', 'IT 101', [{ days: 'M', time: '8:00 - 10:00' }]), klass('b', 'IT 102', [{ days: 'M', time: '9:00 - 11:00' }]), klass('c', 'IT 103', [{ days: 'M', time: '10:00 - 11:00' }]), klass('d', 'IT 104', [{ days: 'M', time: '1:00 - 2:00' }])])
  const laid = layoutDay(meetings)
  assert.deepEqual(laid.map(m => [m.code, m.lane, m.lanes]), [['IT 101', 0, 2], ['IT 102', 1, 2], ['IT 103', 0, 2], ['IT 104', 0, 1]])
})

test('explicit meridiems, ordered weekday times and repeated records render the actual meetings', () => {
  const { meetings } = meetingsOf([klass('a', 'IT 101', [
    { days: 'Tuesday/Thursday', time: '5:30 AM – 6:30 AM / 7:30 PM - 8:30 PM', room: 'Lab 1 / Lab 2' },
    { days: 'T', time: '5:30 AM - 6:30 AM' },
    { days: 'T', time: '6:30 AM - 7:30 AM / 3:00 - 4:00' },
  ])])
  assert.deepEqual(meetings.map(meeting => [meeting.day, timeRange(meeting), meeting.room]), [
    [2, '5:30 AM - 6:30 AM', 'Lab 1'], [2, '6:30 AM - 7:30 AM', ''], [2, '3:00 PM - 4:00 PM', ''], [4, '7:30 PM - 8:30 PM', 'Lab 2'],
  ])
  assert.deepEqual(layoutDay(meetings.filter(meeting => meeting.day === 2)).map(meeting => meeting.lanes), [1, 1, 1])
})

test('the week grid covers 7 AM to 6 PM and grows later for evening classes (1:00 to 6:59 print as afternoon, so none start before 7 AM)', () => {
  assert.deepEqual(hourSpan([]), { from: 7 * 60, to: 18 * 60 })
  const { meetings } = meetingsOf([klass('a', 'IT 101', [{ days: 'M', time: '7:00 - 8:00' }]), klass('b', 'IT 102', [{ days: 'F', time: '5:30 - 8:30' }])])
  assert.deepEqual(hourSpan(meetings), { from: 7 * 60, to: 21 * 60 })
})

test('a week runs Monday to Sunday and clock labels use 12 hours', () => {
  const week = weekOf(new Date(2026, 10, 25))
  assert.deepEqual(week.map(date => date.getDate()), [23, 24, 25, 26, 27, 28, 29])
  assert.deepEqual(week.map(date => date.getDay()), [1, 2, 3, 4, 5, 6, 0])
  assert.deepEqual([0, 7 * 60 + 5, 12 * 60, 13 * 60 + 30].map(clockLabel), ['12:00 AM', '7:05 AM', '12:00 PM', '1:30 PM'])
})

test('subject filters prefer recorded classifications and recognize older curriculum codes', () => {
  assert.equal(scheduleSubjectKind('IT 201 - AD'), 'major')
  assert.equal(scheduleSubjectKind('IT 102', 'Core'), 'major')
  assert.equal(scheduleSubjectKind('GE 1', 'Core'), 'minor')
  assert.equal(scheduleSubjectKind('WMAD303'), 'major')
  assert.equal(scheduleSubjectKind('GE ELEC-IT'), 'minor')
  assert.equal(scheduleSubjectKind('GE5'), 'minor')
  assert.equal(scheduleSubjectKind('FL'), 'minor')
  assert.equal(scheduleSubjectKind('CVE 1A'), 'other')
  assert.equal(scheduleSubjectKind('PROF ED 16'), 'other')
  assert.equal(scheduleSubjectKind('IT 102', ' General Education '), 'minor')
  assert.equal(scheduleSubjectKind('GE 1', 'Institutional'), 'other')
})
