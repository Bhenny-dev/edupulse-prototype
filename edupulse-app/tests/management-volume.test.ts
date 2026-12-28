import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'

const chain = ['20261118061807_historical_teaching_load_backfill', '20261118082233_instructor_load_details', '20261118090000_course_load_block_sections',
  '20261119010000_term_calendar_default_delivery', '20261123120000_class_codes_and_announcements', '20261128102811_page_management_admin_support', '20261201090000_staff_delivery_progress',
  '20261227064700_management_home_projection', '20261227070910_conditional_support_workspace', '20261227114629_pulse_workspace_summary',
  '20261227115518_management_schedule_projection', '20261227121545_management_delivery_projection', '20261228015200_pulse_student_course_labels',
  '20261228120000_management_records_projection']

test('management Home stays inside the request limit with a full term of enrollments and class lists', async context => {
  const { db, ids, as } = await semesterDatabase()
  const migrate = async (file: string) => db.exec(await readFile(`supabase/migrations/${file}.sql`, 'utf8'))
  const timed = async (sql: string, values: unknown[]) => {
    const started = performance.now()
    const { rows } = await db.query<{ result: any }>(sql, values)
    return { result: rows[0].result, ms: Math.round(performance.now() - started) }
  }
  try {
    for (const file of chain) await migrate(file)
    await db.exec('SET session_replication_role=replica')
    // The production shape of 28 December 2026: 90 courses, 3,000 enrollments, 1,300 students and 2,300 class-list rows.
    await db.query(`INSERT INTO public.edupulse_courses(id,instructor_id,syllabus_id,course_code,course_title,active,source_revision,academic_year,semester)
      SELECT 'course-'||n,$1,'course-'||n,'SYN '||n,'Synthetic',true,1,'2026-2027','1st Semester' FROM generate_series(1,90) n`, [ids[0]])
    await db.query(`INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,display_name,block_section)
      SELECT 'course-'||(n%90+1),$1,'learner-'||(n%1300)||'@example.invalid','Learner','A' FROM generate_series(1,3000) n`, [ids[0]])
    await db.exec(`INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,full_name,year_level,department,program)
      SELECT 'SYN-'||n,gen_random_uuid(),'learner-'||n||'@example.invalid','Learner','Synthetic','Synthetic Learner',2,'CIT','BSIT' FROM generate_series(0,1299) n`)
    await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by)
      SELECT 'rosters','row-'||n,jsonb_build_object('Email','learner-'||n||'@example.invalid','Block',CASE WHEN n<100 THEN 'A' ELSE 'Z' END),$1 FROM generate_series(1,2300) n`, [ids[2]])
    await db.exec('SET session_replication_role=DEFAULT; ANALYZE')

    const home = (term = '2026-2027|1st Semester') => timed('SELECT public.edupulse_management_home($1,true) result', [term])
    const support = () => timed("SELECT public.edupulse_support_action($1,'academic.management.home',$2) result", [ids[2], JSON.stringify({ term: '2026-2027|1st Semester', compact: true })])
    await as(2)
    const before = await home()
    await db.exec('RESET ROLE')
    await migrate('20261229100000_management_home_joins')
    await as(2)
    const direct = await home()
    await as(4)
    const delegated = await support()
    context.diagnostic(`Home with 3,000 enrollments: ${before.ms} ms before, ${direct.ms} ms after, ${delegated.ms} ms in Switch View`)
    assert.equal(direct.result.enrollments.length, 3000)
    assert.ok(direct.result.enrollments.every((row: { year_level: number }) => row.year_level === 2))
    assert.equal(direct.result.institutional.filter((row: { kind: string }) => row.kind === 'rosters').length, 99)
    assert.deepEqual(direct.result, before.result, 'the same records in the same order')
    assert.deepEqual(delegated.result, direct.result)
    // Signed-in requests stop after 8 seconds. Matching every pair took longer than that in production.
    assert.ok(direct.ms < 2500, `Home took ${direct.ms} ms`)
    assert.ok(delegated.ms < 2500, `Home in Switch View took ${delegated.ms} ms`)
  } finally { await db.close() }
})
