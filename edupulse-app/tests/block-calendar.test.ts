import test from 'node:test'
import assert from 'node:assert/strict'
import { slotHours, weeklyContactHours, weekMeetings, classScheduleDates, termHours, termCalendar, weekDeliveries, deliveryLine, lateOpening } from '../src/utils/blockCalendar'

const calendar = { classesStart: '2026-08-10', weeks: 18 } // a Monday

test('each block opens a week by its saved window, otherwise at its first class meeting', () => {
  const slots = { A: [{ days: 'MT', time: '7:30 - 10:00' }], B: [{ days: 'TTH', time: '2:00 - 4:30' }], C: [{ days: 'F', time: '8:00 - 11:00' }] }
  const saved = [{ block_section: 'C', windows: [{ week: 1, opens_at: '2026-08-14T00:00:00.000Z', closes_at: '2026-08-15T00:00:00.000Z' }] }]
  const tuesdayMorning = Date.parse('2026-08-11T03:00:00Z') // 11:00 AM in Manila
  assert.deepEqual(weekDeliveries(1, ['A', 'B', 'C', 'D'], slots, saved, calendar, tuesdayMorning).map(row => [row.block, row.state, row.source, row.opensAt]), [
    ['A', 'open', 'class schedule', '2026-08-09T23:30:00.000Z'], ['B', 'scheduled', 'class schedule', '2026-08-11T06:00:00.000Z'], ['C', 'scheduled', 'saved', '2026-08-14T00:00:00.000Z']])
  assert.equal(deliveryLine(weekDeliveries(1, ['A', 'B'], slots, saved, calendar, tuesdayMorning)), 'A open since Mon, Aug 10, 7:30 AM · B opens Tue, Aug 11, 2:00 PM')
  assert.equal(weekDeliveries(1, ['C'], slots, saved, calendar, Date.parse('2026-08-16T00:00:00Z'))[0].state, 'closed')
  assert.deepEqual(weekDeliveries(2, ['C'], slots, saved, calendar, tuesdayMorning), [], 'a saved schedule without that week opens nothing')
  assert.deepEqual(weekDeliveries(1, ['A'], slots, [], null, tuesdayMorning), [], 'without the term calendar there is no class-schedule default')
})

test('weekly contact hours count every meeting day of every slot, with afternoon times read as PM', () => {
  assert.equal(slotHours('7:30 - 10:00'), 2.5)
  assert.equal(slotHours('2:00 - 4:30'), 2.5)
  assert.equal(slotHours('10:30 - 1:00'), 2.5, 'a class that runs past noon')
  assert.equal(slotHours('7:30'), 0, 'no end printed')
  assert.equal(weeklyContactHours([{ days: 'MT', time: '7:30 - 10:00' }]), 5)
  assert.equal(weeklyContactHours([{ days: 'TTH', time: '1:00 - 2:30' }, { days: 'F', time: '8:00 - 11:00' }]), 6, 'lecture and laboratory slots add up')
})

test('each teaching week lists its class meetings from the term start date', () => {
  assert.deepEqual(weekMeetings([{ days: 'MT', time: '7:30 - 10:00', room: 'A322' }], calendar, 1), [
    { date: '2026-08-10', start: '07:30', end: '10:00', room: 'A322' }, { date: '2026-08-11', start: '07:30', end: '10:00', room: 'A322' }])
  assert.deepEqual(weekMeetings([{ days: 'TTH', time: '2:00 - 4:30' }, { days: 'F', time: '8:00 - 11:00' }], calendar, 2).map(m => `${m.date} ${m.start}`), ['2026-08-18 14:00', '2026-08-20 14:00', '2026-08-21 08:00'])
  assert.deepEqual(weekMeetings([{ days: 'MT', time: '7:30 - 10:00' }], { classesStart: 'soon', weeks: 18 }, 1), [], 'no valid start date, no meetings')
})

test('default delivery opens each week at its first class meeting, also when classes start mid-week', () => {
  assert.deepEqual(classScheduleDates([{ days: 'MT', time: '7:30 - 10:00' }], calendar, [3, 1, 2, 2]), [
    { week: 1, date: '2026-08-10', start: '07:30', end: '' }, { week: 2, date: '2026-08-17', start: '07:30', end: '' }, { week: 3, date: '2026-08-24', start: '07:30', end: '' }])
  // Classes start on a Wednesday: a Monday-Tuesday block first meets on the next Monday, still within week 1.
  assert.deepEqual(classScheduleDates([{ days: 'MT', time: '2:00 - 4:30' }], { classesStart: '2026-08-12', weeks: 18 }, [1]), [{ week: 1, date: '2026-08-17', start: '14:00', end: '' }])
})

test('the term total is compared with the syllabus hours', () => {
  assert.deepEqual(termHours([{ days: 'MT', time: '7:30 - 10:00' }], calendar, '90 Hours'), { weekly: 5, weeks: 18, scheduled: 90, planned: 90, short: false })
  assert.equal(termHours([{ days: 'W', time: '7:30 - 10:00' }], calendar, 90).short, true, '2.5 hours a week cannot cover 90 hours')
  assert.equal(termHours([{ days: 'W', time: '7:30 - 10:00' }], null, 90).short, false, 'without a calendar nothing is claimed')
})

test('the Dean term calendar is read for the semester shown', () => {
  const records = [{ kind: 'term_calendar', record_key: '1st Semester|2026-2027', data: { ClassesStart: '2026-08-10', Weeks: 18 } }, { kind: 'loads', record_key: 'x', data: {} }]
  assert.deepEqual(termCalendar(records, '1st Semester', '2026-2027'), calendar)
  assert.deepEqual(termCalendar(records, '1', '2026-2027'), calendar, 'a load that prints the semester as "1"')
  assert.equal(termCalendar(records, '2nd Semester', '2026-2027'), null)
})

test('canonical TTh and S day selections drive the actual delivery calendar',()=>{
 assert.equal(weeklyContactHours([{days:'TTh',time:'7:30 - 10:00'}]),5)
 assert.deepEqual(weekMeetings([{days:'TTh',time:'7:30 - 10:00'}],calendar,1).map(m=>m.date),['2026-08-11','2026-08-13'])
 assert.deepEqual(weekMeetings([{days:'S',time:'7:30 - 10:00'}],calendar,1).map(m=>m.date),['2026-08-15'])
})

test('blocks that open together are named once when there are many', () => {
  const row = (block: string, opensAt = '2027-02-15T00:00:00Z', state: 'open' | 'scheduled' | 'closed' = 'scheduled') => ({ block, opensAt, closesAt: state === 'closed' ? '2027-02-20T00:00:00Z' : null, state, source: 'class schedule' as const })
  const many = ['A', ...Array.from({ length: 16 }, (_, index) => `CABM-${index + 1}`)]
  assert.equal(deliveryLine(many.map(block => row(block))), 'All 17 blocks open Mon, Feb 15, 8:00 AM')
  assert.equal(deliveryLine(many.map(block => row(block, undefined, 'open'))), 'All 17 blocks open since Mon, Feb 15, 8:00 AM')
  assert.equal(deliveryLine(many.map(block => row(block, undefined, 'closed'))), 'All 17 blocks closed Sat, Feb 20, 8:00 AM')
  assert.equal(deliveryLine([row('A', '2027-02-16T00:00:00Z'), ...many.slice(1).map(block => row(block))]), 'A opens Tue, Feb 16, 8:00 AM · CABM-1, CABM-2, CABM-3 and 13 more open Mon, Feb 15, 8:00 AM')
  assert.equal(deliveryLine(['A', 'B', 'C'].map(block => row(block))), 'A opens Mon, Feb 15, 8:00 AM · B opens Mon, Feb 15, 8:00 AM · C opens Mon, Feb 15, 8:00 AM', 'a few blocks stay one by one')
})

test('a deadline that comes before a block opens the week is named with that block', () => {
  const row = (block: string, opensAt: string, state: 'open' | 'scheduled' | 'closed' = 'scheduled') => ({ block, opensAt, closesAt: null, state, source: 'class schedule' as const })
  const rows = [row('A', '2027-02-08T00:00:00Z'), row('B', '2027-02-09T00:00:00Z')], due = '2027-02-08T09:00:00Z'
  assert.equal(lateOpening('2027-01-20T09:00:00Z', rows), 'This deadline comes before the week opens: A opens Mon, Feb 8, 8:00 AM · B opens Tue, Feb 9, 8:00 AM. Students there could not open it in time.')
  assert.equal(lateOpening(due, rows), 'This deadline comes before the week opens: B opens Tue, Feb 9, 8:00 AM. Students there could not open it in time.')
  assert.equal(lateOpening('2027-02-09T00:00:00Z', rows), 'This deadline comes before the week opens: B opens Tue, Feb 9, 8:00 AM. Students there could not open it in time.', 'the same moment is too late as well')
  assert.equal(lateOpening('2027-02-20T09:00:00Z', rows), '')
  assert.equal(lateOpening(null, rows), '')
  const many = Array.from({ length: 5 }, (_, index) => row(`C${index + 1}`, '2027-02-09T00:00:00Z'))
  assert.equal(lateOpening(due, [rows[0]!, ...many]), 'This deadline comes before the week opens: C1, C2, C3 and 2 more open Tue, Feb 9, 8:00 AM. Students there could not open it in time.', 'never "All" while one block opens in time')
})
