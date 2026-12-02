import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { deanCommand } from '../server/domains/academic'
import { semesterDatabase } from './semester-fixture'

const term = { academic_year: '2026-2027', semester: '1st Semester' }
const details = {
  time: '8:00 AM - 10:00 AM', days: 'Tuesday and Thursday', room: 'Lab 1', program: 'BSIT', units: '3',
  lecture: '3', lab: '0', hours: '4', students: '', computed_hours: 4,
}

test('management rejects overlapping slots on add, import, edit and transfer, preserving an atomic timetable', async () => {
  const { db, ids, as, command } = await semesterDatabase()
  try {
    for (const migration of ['20261118061807_historical_teaching_load_backfill', '20261118082233_instructor_load_details', '20261118090000_course_load_block_sections', '20261129105500_instructor_timetable_conflicts', '20261202020054_atomic_workbook_course_load_import']) {
      await db.exec(await readFile(`supabase/migrations/${migration}.sql`, 'utf8'))
    }
    await as(2)
    for (const code of ['IT 101', 'IT 102', 'IT 103', 'IT 104']) await command({ action: 'course.create', ...term, course: { code, title: `Course for ${code}`, units: 3 } })
    const assign = (code: string, teacher: string, extra = {}) => command(deanCommand.parse({ action: 'course-load.assign', ...term, course_code: code, instructor_id: teacher, ...extra }))
    const first = await assign('IT 101', ids[0], { details: { ...details, days: 'TTH' } })
    const second = await assign('IT 102', ids[0])
    const third = await assign('IT 103', ids[1])
    const block = (assignment: string, teacher: string, name: string, days?: string, time?: string) => command({ action: 'block.add', assignment, expected_instructor: teacher, block: name, days, time, students: [] })
    await block(first.key, ids[0], 'A', 'TThF', '08:00 - 10:00')
    await assert.rejects(block(first.key, ids[0], 'B', 'Friday', '9:45 - 10:30'), /Schedule conflict.*IT 101 A.*Friday/)
    await assert.rejects(block(first.key, ids[0], 'B', 'Thursday', '9:45 - 10:30'), /Schedule conflict.*IT 101 A.*Thursday/)
    await assert.rejects(block(second.key, ids[0], 'A', 'T', '8:00 - 10:00'), /Schedule conflict.*Tuesday/)
    await assert.rejects(block(second.key, ids[0], 'A', 'W', '10:00'), /valid class meeting days/)
    const adjacent = await block(second.key, ids[0], 'A', 'T', '10:00 - 11:00')
    await block(second.key, ids[0], 'B', 'M', '8:00 - 10:00')
    await block(third.key, ids[1], 'A', 'TH', '8:00 - 9:00')
    const transfer = { action: 'course-load.update', ...term, key: third.key, expected_instructor: ids[1], instructor_id: ids[0] }
    await assert.rejects(command(transfer), /Schedule conflict.*Thursday/)
    const lookup = async () => (await db.query<{ updated_at: string; data: Record<string, string> }>("SELECT replace(updated_at::text,' ','T') AS updated_at,data FROM public.edupulse_institutional_records WHERE kind='loads' AND record_key=$1", [adjacent.key])).rows[0]!
    const original = await lookup()
    const edit = { action: 'block.schedule', key: adjacent.key, expected_instructor: ids[0], expected_updated_at: original.updated_at, slot: 0, days: 'T', room: 'Lab 2' }
    await assert.rejects(command({ ...edit, time: '9:30 - 10:30' }), /Schedule conflict.*Tuesday/)
    await as(0)
    await assert.rejects(command({ ...edit, time: '11:00 - 12:00' }), { code: '42501' })
    await as(6)
    await command({ ...edit, time: '11:00 - 12:00' })
    await assert.rejects(command({ ...edit, time: '12:00 - 13:00' }), { code: '40001' })
    const saved = await lookup()
    assert.equal(saved.data.ScheduleTime, '11:00 - 12:00')
    assert.equal(saved.data.ParentLoadKey, second.key)
    await as(4)
    const delegatedEdit = { ...edit, expected_updated_at: saved.updated_at, time: '11:30 - 12:30' }
    await db.query('SELECT public.edupulse_support_action($1,$2,$3)', [ids[6], 'dean.command', JSON.stringify(delegatedEdit)])
    await assert.rejects(db.query('SELECT public.edupulse_support_action($1,$2,$3)', [ids[0], 'dean.command', JSON.stringify(delegatedEdit)]), { code: '42501' })
    await as(6)
    assert.equal((await lookup()).data.ScheduleTime, '11:30 - 12:30')
    const row = { ...term, instructor_id: ids[0], course_code: 'IT 104', course_title: 'Course for IT 104', source_title: 'Course for IT 104', subject_code: 'IT 104 A', block: 'A', days: 'MWS', time: '7:00 - 7:30 / 8:00 - 8:30 / 8:00 - 8:30', room: 'Lab', students: 24, units: 3, lecture: 3, lab: 0, hours: 1.5, computed_hours: 1.5, page: 1, row: 1 }
    await assert.rejects(command({ action: 'load.import_document', filename: 'reviewed.xlsx', reviewed: true, entries: [row, { ...row, subject_code: 'IT 104 B', block: 'B', days: 'TH', time: '7:45 - 8:45', row: 2 }] }), /Schedule conflict.*Thursday/)
    const unwritten = await db.query("SELECT 1 FROM public.edupulse_institutional_records WHERE kind='loads' AND data->>'CourseCode'='IT 104'")
    assert.equal(unwritten.rows.length, 0, 'a rejected imported row rolls back the whole batch')
    const importCommand = deanCommand.parse({ action: 'load.import_document', filename: 'reviewed.xlsx', reviewed: true, entries: [{ ...row, degree: '', source_instructor: 'Sample Instructor', source_year: term.academic_year, source_semester: term.semester, program: 'BSIT', expected_updated_at: null }] })
    if (importCommand.action !== 'load.import_document') throw new Error('Expected a workbook import')
    const request_id = '99999999-1111-4111-8111-111111111111'
    const catalog = { ...term, code: 'IT 105', title: 'Workbook course', units: 3 }
    const newRow = { ...importCommand.entries[0], sheet: 'Faculty load', row: 5, course_code: catalog.code, subject_code: 'IT 105 A', source_title: catalog.title, course_title: catalog.title, days: 'TH', time: '8:00 - 9:00' }
    const batch = { ...importCommand, request_id, new_courses: [catalog], entries: [...importCommand.entries, newRow] }
    await assert.rejects(command(batch), /Faculty load row 5 \(IT 105 A\).*Schedule conflict/)
    assert.equal((await db.query("SELECT 1 FROM public.edupulse_institutional_records WHERE data->>'CourseCode' IN ('IT 104','IT 105') AND kind IN ('loads','course_terms')")).rows.length, 1)
    batch.entries[1] = { ...newRow, days: 'S', time: '9:00 - 10:00' }
    await as(4)
    const supportCommand = (input: object) => db.query('SELECT public.edupulse_support_action($1,$2,$3) result', [ids[6], 'dean.command', JSON.stringify(input)])
    const receipt = await supportCommand(batch)
    assert.deepEqual(receipt.rows, [{ result: { imported: 2, created: 2, unchanged: 0, updated: 0, courses_created: 1 } }])
    assert.deepEqual((await supportCommand(batch)).rows, receipt.rows)
    await assert.rejects(supportCommand({ ...batch, filename: 'different.xlsx' }), /already used for a different review/)
    await as(6)
    const imported = await db.query<{ days: string }>("SELECT data->>'ScheduleDays' AS days FROM public.edupulse_institutional_records WHERE kind='loads' AND data->>'CourseCode'='IT 104' AND data->>'Block'='A'")
    assert.deepEqual(imported.rows.map(entry => entry.days), ['MWS'])
    const retained = await db.query<{ teacher: string }>("SELECT data->>'InstructorID' teacher FROM public.edupulse_institutional_records WHERE kind='loads' AND data->>'CourseCode'='IT 103'")
    assert.deepEqual(retained.rows.map(row => row.teacher), [ids[1], ids[1]])
  } finally { await db.close() }
})
