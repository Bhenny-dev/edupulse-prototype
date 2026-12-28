import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'
import { courseAssignments, courseCatalog, deanRecords } from '../src/components/academic/deanRecordModel'
import { deliveryProgressRows } from '../src/components/academic/deliveryOversight'
import { recordsForLoadTerm } from '../src/utils/loadTerms'

test('management Home follows term loads and retains related legacy records through verified support', async context => {
  const { db, ids, as, command, email } = await semesterDatabase()
  const current = '2026-2027|1st Semester'
  const next = '2026-2027|2nd Semester'
  try {
    for (const file of ['20261118061807_historical_teaching_load_backfill', '20261118082233_instructor_load_details', '20261118090000_course_load_block_sections',
      '20261119010000_term_calendar_default_delivery', '20261128102811_page_management_admin_support',
      '20261201090000_staff_delivery_progress', '20261227064700_management_home_projection',
      '20261227070910_conditional_support_workspace', '20261227114629_pulse_workspace_summary', '20261227115518_management_schedule_projection',
      '20261227121545_management_delivery_projection', '20261228015200_pulse_student_course_labels']) {
      await db.exec(await readFile(`supabase/migrations/${file}.sql`, 'utf8'))
    }
    await as(2)
    for (const semester of ['1st Semester', '2nd Semester']) {
      const term = { academic_year: '2026-2027', semester }
      await command({ action: 'course.create', ...term, course: { code: 'SYN 101', title: 'Synthetic Programming', units: 3 } })
      await command({ action: 'course-load.assign', ...term, course_code: 'SYN 101', instructor_id: ids[0] })
      const assignment = (await db.query<{ record_key: string }>(
        "SELECT record_key FROM public.edupulse_institutional_records WHERE kind='loads' AND data->>'CourseCode'='SYN 101' AND data->>'Semester'=$1 AND data->>'LoadType'='course'", [semester])).rows[0].record_key
      await command({ action: 'block.add', assignment, expected_instructor: ids[0], block: semester === '1st Semester' ? 'A' : 'Z', days: 'F', time: '1:00 - 2:30', room: 'Lab 2', students: [] })
    }
    await db.exec('RESET ROLE')
    await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by)
      SELECT 'rosters','unrelated-'||n,jsonb_build_object('Email','unrelated-'||n||'@example.invalid','Block','Z'),$1
      FROM generate_series(1,2286) n`, [ids[2]])
    await db.query(`INSERT INTO public.edupulse_courses(id,instructor_id,syllabus_id,course_code,course_title,active,source_revision,academic_year,semester)
      VALUES('selected',$1,'selected','SYN 101','Synthetic Programming',true,1,'2026-2027','1st Semester'),
            ('other',$1,'other','SYN 101','Synthetic Programming',true,1,'2026-2027','2nd Semester')`, [ids[0]])
    // Seed already-projected membership rows without including an unrelated workspace write workflow in this read test.
    await db.exec('ALTER TABLE public.edupulse_enrollments DISABLE TRIGGER edupulse_guard_roster_membership')
    await db.query(`INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,display_name,block_section)
      VALUES('selected',$1,$2,'Synthetic learner','A'),('other',$1,$3,'Other term learner','Z')`, [ids[0], email(3), email(5)])
    await db.exec('ALTER TABLE public.edupulse_enrollments ENABLE TRIGGER edupulse_guard_roster_membership')
    await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by)
      VALUES('rosters','linked-learner',jsonb_build_object('Email',$1::text,'Block','A','Name','Synthetic learner'),$2)`, [email(3), ids[2]])
    await db.query(`INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,full_name,year_level,department,program)
      VALUES('SYN-3',$1,$2,'Learner','Synthetic','Synthetic Learner',2,'CIT','BSIT')`, [ids[3],email(3)])
    await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by)
      VALUES('rosters','legacy-placement',jsonb_build_object('Email',$1::text,'Block','BATCH-2','StudentID','SYN-3'),$2)`, [email(3), ids[2]])
    await db.query(`INSERT INTO public.edupulse_publications(id,course_id,instructor_id,workspace_item_id,week,type,title,content,source_version)
      VALUES('selected-material','selected',$1,'material',1,'material','Synthetic lesson',jsonb_build_object('body',repeat('reference ',5000)),'v1'),
            ('other-material','other',$1,'other-material',1,'material','Other term lesson','{}','v1')`, [ids[0]])
    await db.query(`INSERT INTO public.edupulse_material_access(publication_id,instructor_id,student_id)
      VALUES('selected-material',$1,$2)`, [ids[0],ids[3]])
    await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by)
      VALUES('term_calendar','1st Semester|2026-2027','{"AcademicYear":"2026-2027","Semester":"1st Semester","ClassesStart":"2026-08-03","Weeks":"18"}',$1)`, [ids[2]])
    const home = async (term: string) => (await db.query<{ result: any }>(
      'SELECT public.edupulse_management_home($1) result', [term])).rows[0].result
    const support = async (subject: string, term: string) => (await db.query<{ result: any }>(
      "SELECT public.edupulse_support_action($1,'academic.management.home',$2) result", [subject, JSON.stringify({ term })])).rows[0].result
    await as(2)
    const selected = await home(current)
    const second = await home(next)
    assert.deepEqual(selected.courses.map((row: { id: string }) => row.id), ['selected'])
    assert.deepEqual(selected.enrollments.map((row: { student_email: string }) => row.student_email), [email(3)])
    assert.equal(selected.enrollments[0].year_level, 2, 'directory enrichment does not depend on the placement block')
    assert.deepEqual(selected.institutional.filter((row: { kind: string }) => row.kind === 'rosters').map((row: { record_key: string }) => row.record_key), ['linked-learner'])
    assert.deepEqual(second.courses.map((row: { id: string }) => row.id), ['other'])
    assert.ok(selected.termChoices.includes(next))
    assert.ok(!('attempts' in selected) && !('accesses' in selected))
    assert.deepEqual(selected.publications.map((row: { id: string }) => row.id), ['selected-material'])
    assert.ok(!('content' in selected.publications[0]))
    const [baseline] = (await db.query<{ result: Parameters<typeof recordsForLoadTerm>[0] }>(`SELECT jsonb_build_object(
      'institutional', (SELECT jsonb_agg(to_jsonb(r)) FROM public.edupulse_institutional_records r),
      'publications', (SELECT jsonb_agg(to_jsonb(p)) FROM public.edupulse_publications p),
      'courses', (SELECT jsonb_agg(to_jsonb(c)) FROM public.edupulse_courses c),
      'enrollments', (SELECT jsonb_agg(to_jsonb(e)) FROM public.edupulse_enrollments e),
      'attempts','[]'::jsonb,'accesses','[]'::jsonb
    ) result`)).rows
    const beforeBytes = Buffer.byteLength(JSON.stringify(baseline.result))
    const projectedBytes = Buffer.byteLength(JSON.stringify(selected))
    assert.ok(projectedBytes < beforeBytes / 2)
    context.diagnostic(`Synthetic Home data before ${beforeBytes} bytes; term projection ${projectedBytes} bytes`)
    const visibleLoads = (input: Parameters<typeof recordsForLoadTerm>[0]) => {
      const term = recordsForLoadTerm(input, current)
      return courseCatalog(term, deanRecords(term)).flatMap(course => course.assignments.map(assignment => ({
        code: course.code, title: course.title, key: assignment.key,
        blocks: assignment.sections.map(section => ({ block: section.block, students: section.students.length })),
      })))
    }
    assert.deepEqual(visibleLoads({ attempts: [], accesses: [], ...selected }), visibleLoads(baseline.result))
    const readSchedule = async () => (await db.query<{ result: any }>(
      'SELECT public.edupulse_management_schedule($1) result', [current])).rows[0].result
    const schedule = await readSchedule()
    const scheduleSlots = (input: Parameters<typeof recordsForLoadTerm>[0]) => courseAssignments(recordsForLoadTerm(input,current))
      .flatMap(assignment=>assignment.sections.map(section=>[assignment.code,section.block,section.slots]))
    assert.deepEqual(scheduleSlots({ ...selected, ...schedule, attempts:[], accesses:[], courses:[], enrollments:[], publications:[] }),scheduleSlots(baseline.result))
    assert.ok(schedule.termChoices.includes(next))
    assert.doesNotMatch(JSON.stringify(schedule), /StudentID|unrelated-|selected-material|SourceForms/)
    context.diagnostic(`Synthetic Schedule data before ${beforeBytes} bytes; meeting projection ${Buffer.byteLength(JSON.stringify(schedule))} bytes`)
    const readDelivery = async () => (await db.query<{ result: any }>(
      'SELECT public.edupulse_management_delivery($1) result', [current])).rows[0].result
    const delivery = await readDelivery()
    const priorCounts = (await db.query<{ result: Parameters<typeof deliveryProgressRows>[0]['deliveryParticipation'] }>(
      'SELECT public.edupulse_delivery_participation() result')).rows[0].result
    assert.ok(priorCounts?.some(row => row.publication_id === 'other-material'))
    assert.deepEqual(delivery.deliveryParticipation, [{publication_id:'selected-material',block:'a',expected:1,completed:1}])
    assert.deepEqual(deliveryProgressRows({ ...delivery, enrollments:[], attempts:[], accesses:[] },null,current),
      deliveryProgressRows(recordsForLoadTerm({ ...baseline.result, deliveryParticipation:priorCounts },current),null,current))
    assert.ok(delivery.institutional.some((row: { record_key: string })=>row.record_key==='1st Semester|2026-2027'))
    assert.doesNotMatch(JSON.stringify(delivery), /reference reference|auth\.users|student_email|other-material/)
    context.diagnostic(`Synthetic Delivery data before ${beforeBytes} bytes; summary projection ${Buffer.byteLength(JSON.stringify(delivery))} bytes`)
    assert.ok((await home('all')).courses.length > selected.courses.length)
    await assert.rejects(home('invalid'), { code: '22023' })
    await as(6)
    assert.deepEqual(await home(current), selected)
    assert.deepEqual(await readSchedule(), schedule)
    assert.deepEqual(await readDelivery(), delivery)
    await as(4)
    await assert.rejects(home(current), { code: '42501' })
    assert.deepEqual(await support(ids[2], current), selected)
    assert.deepEqual(await support(ids[6], current), selected)
    assert.deepEqual((await db.query<{ result: any }>(
      "SELECT public.edupulse_support_action($1,'academic.management.schedule',$2) result", [ids[2],JSON.stringify({term:current})])).rows[0].result,schedule)
    assert.deepEqual((await db.query<{ result: any }>(
      "SELECT public.edupulse_support_action($1,'academic.management.delivery',$2) result", [ids[6],JSON.stringify({term:current})])).rows[0].result,delivery)
    await assert.rejects(support(ids[0], current), { code: '42501' })
    assert.equal((await db.query<{ actor: string }>('SELECT auth.uid()::text actor')).rows[0].actor, ids[4])
    await as(3)
    await assert.rejects(home(current), { code: '42501' })
    await assert.rejects(readSchedule(), { code: '42501' })
    await assert.rejects(readDelivery(), { code: '42501' })
    const directLabels = async () => (await db.query<{ result: { id: string }[] }>(
      'SELECT public.edupulse_student_course_loads() result')).rows[0].result
    const delegatedLabels = async (subject: string) => (await db.query<{ result: { id: string }[] }>(
      "SELECT public.edupulse_support_action($1,'academic.student.course-labels','{}') result", [subject])).rows[0].result
    const learner = await directLabels()
    assert.deepEqual(learner.map(row => row.id), ['selected'])
    await assert.rejects(delegatedLabels(ids[5]), { code: '42501' })
    await as(4)
    assert.deepEqual(await delegatedLabels(ids[3]), learner)
    assert.deepEqual((await delegatedLabels(ids[5])).map(row => row.id), ['other'])
    await assert.rejects(delegatedLabels(ids[0]), { code: '42501' })
    assert.equal((await db.query<{ actor: string }>('SELECT auth.uid()::text actor')).rows[0].actor, ids[4])
  } finally { await db.close() }
})
