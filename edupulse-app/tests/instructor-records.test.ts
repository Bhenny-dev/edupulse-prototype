import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'
import { currentAttempts, type AcademicData, type Attempt } from '../src/components/academic/academicData'
import { studentRecorded } from '../src/components/academic/monitoringModel'

const chain = ['20261118061807_historical_teaching_load_backfill', '20261118082233_instructor_load_details', '20261118090000_course_load_block_sections',
  '20261119010000_term_calendar_default_delivery', '20261123120000_class_codes_and_announcements', '20261128102811_page_management_admin_support', '20261201090000_staff_delivery_progress',
  '20261227064700_management_home_projection', '20261227070910_conditional_support_workspace', '20261227114629_pulse_workspace_summary',
  '20261227115518_management_schedule_projection', '20261227121545_management_delivery_projection', '20261228015200_pulse_student_course_labels',
  '20261228120000_management_records_projection', '20261228130000_instructor_class_reads']

test('instructor Home and one open class together match the full instructor records', async context => {
  const { db, ids, as, email } = await semesterDatabase()
  const read = async <T = any>(sql: string, values: unknown[] = []) => (await db.query<{ result: T }>(`SELECT ${sql} result`, values)).rows[0].result
  const support = (subject: string, operation: string, input: object = {}) => read('public.edupulse_support_action($1,$2,$3)', [subject, operation, JSON.stringify(input)])
  try {
    for (const file of chain) await db.exec(await readFile(`supabase/migrations/${file}.sql`, 'utf8'))
    await db.exec('RESET ROLE')
    await db.exec('SET session_replication_role=replica')
    for (const [course, owner] of [['one', 0], ['two', 0], ['other', 1]] as const) {
      await db.query(`INSERT INTO public.edupulse_courses(id,instructor_id,syllabus_id,course_code,course_title,active,source_revision,academic_year,semester) VALUES($1,$2,$1,'SYN','Synthetic',true,1,'2026-2027','1st Semester')`, [course, ids[owner]])
      for (const student of [3, 5]) await db.query(`INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,student_ref,display_name,block_section) VALUES($1,$2,$3,$4,'Learner','A')`, [course, ids[owner], email(student), `SYN-${student}`])
      for (const type of ['material', 'assessment']) await db.query(`INSERT INTO public.edupulse_publications(id,course_id,instructor_id,workspace_item_id,week,type,title,content,source_version) VALUES($1,$2,$3,$1,1,$4,'Item','{"questions":[]}','v2')`, [`${course}-${type}`, course, ids[owner], type])
      const attempt = (student: number, version: string, number: number, day: number, status: string) => db.query(`INSERT INTO public.edupulse_attempts(publication_id,instructor_id,student_id,source_version,answers,score,max_score,submitted_at,student_email,grading_status,attempt_no)
        VALUES($1,$2,$3,$4,'["private answer"]',1,3,$5,$6,$7,$8)`, [`${course}-assessment`, ids[owner], ids[student], version, `2026-11-0${day}T08:00:00Z`, email(student), status, number])
      // Student 3 waits for marking. Student 5 was marked after an earlier response, so nothing waits.
      await attempt(3, 'v1', 1, 1, 'pending_review'); await attempt(3, 'v2', 1, 2, 'graded'); await attempt(3, 'v2', 2, 3, 'pending_review')
      await attempt(5, 'v2', 1, 2, 'pending_review'); await attempt(5, 'v2', 2, 4, 'graded')
      await db.query(`INSERT INTO public.edupulse_material_access(publication_id,instructor_id,student_id,student_email) VALUES($1,$2,$3,$4)`, [`${course}-material`, ids[owner], ids[3], email(3)])
      await db.query(`INSERT INTO public.edupulse_material_progress(publication_id,instructor_id,student_id,student_email,source_version,sections_read,total_sections) VALUES($1,$2,$3,$4,'v2',1,2)`, [`${course}-material`, ids[owner], ids[3], email(3)])
      await db.query(`INSERT INTO public.edupulse_assessment_sessions(publication_id,student_id,source_version,attempt_no,student_email) VALUES($1,$2,'v2',2,$3),($1,$4,'v2',3,$5)`, [`${course}-assessment`, ids[3], email(3), ids[5], email(5)])
    }
    await db.query(`INSERT INTO public.edupulse_academic_events(actor_id,kind,title,detail,created_at) SELECT $1,'publish','Event '||n,'',timestamptz '2030-01-01Z'+n*interval '1 hour' FROM generate_series(1,40) n`, [ids[0]])
    await db.exec('SET session_replication_role=DEFAULT')

    await as(0)
    const table = (name: string, order = 'id') => `(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY ${order}),'[]') FROM public.edupulse_${name} r)`
    const before = await read<AcademicData>(`jsonb_build_object('courses',${table('courses')},'publications',${table('publications')},'enrollments',${table('enrollments', 'course_id,student_email')},
      'attempts',${table('attempts')},'accesses',${table('material_access', 'publication_id,student_id')},'reading',${table('material_progress', 'publication_id,student_id')},'sessions',${table('assessment_sessions')})`)
    const home = await read('public.edupulse_instructor_records()'), one = await read("public.edupulse_instructor_class(ARRAY['one'])")
    for (const key of ['courses', 'publications'] as const) assert.deepEqual(home[key], before[key])
    assert.deepEqual(home.enrollments.map((row: { course_id: string; student_email: string }) => [row.course_id, row.student_email]), before.enrollments.map(row => [row.course_id, row.student_email]))
    assert.deepEqual(home.courses.map((row: { id: string }) => row.id), ['one', 'two'], 'another instructor stays invisible')
    assert.ok(Array.isArray(home.classCodes) && Array.isArray(home.announcements))
    assert.equal(home.classroomError, undefined)
    assert.equal(home.events.length, 20)
    const waiting = (data: Pick<AcademicData, 'attempts' | 'publications'>) => currentAttempts(data as AcademicData).filter(row => row.grading_status === 'pending_review' && studentRecorded(row)).map(row => row.id).sort()
    assert.deepEqual(waiting(home), waiting(before)); assert.equal(waiting(home).length, 2)
    assert.doesNotMatch(JSON.stringify(home), /private answer/)
    const inClass = (row: { publication_id: string }) => row.publication_id.startsWith('one-')
    const plain = (rows: unknown[]) => rows.map(row => { const { instructor_id: _owner, ...rest } = row as Record<string, unknown>; return rest })
    for (const key of ['attempts', 'accesses', 'reading'] as const) assert.deepEqual(one[key], plain(before[key]!.filter(inClass)))
    assert.deepEqual(one.sessions.map((row: { attempt_no: number }) => row.attempt_no), [3], 'only the session without a submitted attempt')
    assert.ok(one.attempts.some((row: Attempt) => row.answers?.includes('private answer')), 'marking still shows the response')
    assert.deepEqual((await read("public.edupulse_instructor_class(ARRAY['other'])")), { attempts: [], accesses: [], reading: [], sessions: [] })
    await assert.rejects(read("public.edupulse_instructor_class('{}')"), { code: '22023' })

    for (const role of [2, 3, 4, 6]) {
      await as(role)
      await assert.rejects(read('public.edupulse_instructor_records()'), { code: '42501' })
      await assert.rejects(read("public.edupulse_instructor_class(ARRAY['one'])"), { code: '42501' })
    }
    await as(4)
    assert.deepEqual(await support(ids[0], 'academic.instructor.records'), home)
    assert.deepEqual(await support(ids[0], 'academic.instructor.class', { courses: ['one'] }), one)
    assert.deepEqual((await support(ids[1], 'academic.instructor.class', { courses: ['one'] })).attempts, [])
    for (const role of [2, 3]) await assert.rejects(support(ids[role], 'academic.instructor.records'), { code: '42501' })
    assert.equal(await read('auth.uid()::text'), ids[4], 'support restores the actor')
    context.diagnostic(`Synthetic bytes: full ${JSON.stringify(before).length}, Home ${JSON.stringify(home).length}, class ${JSON.stringify(one).length}`)
  } finally { await db.close() }
})
