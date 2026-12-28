import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'
import { courseAssignments, courseCatalog, deanDirectory, deanRecords, studentCourseProgress } from '../src/components/academic/deanRecordModel'
import { assessmentSummary, deliverySummary, topicSummary, type AcademicData } from '../src/components/academic/academicData'
import { itemAnalysis } from '../src/components/academic/monitoringModel'
import { expandParticipation } from '../src/utils/managementRecords'

test('compact management reads show what the full records show, for each account and through verified support', async context => {
  const { db, ids, as, command, email } = await semesterDatabase()
  const read = async <T = any>(sql: string, values: unknown[] = []) => (await db.query<{ result: T }>(`SELECT ${sql} result`, values)).rows[0].result
  const support = (subject: string, operation: string, input: object = {}) => read('public.edupulse_support_action($1,$2,$3)', [subject, operation, JSON.stringify(input)])
  const term = '2026-2027|1st Semester'
  try {
    for (const file of ['20261118061807_historical_teaching_load_backfill', '20261118082233_instructor_load_details', '20261118090000_course_load_block_sections',
      '20261119010000_term_calendar_default_delivery', '20261128102811_page_management_admin_support', '20261201090000_staff_delivery_progress',
      '20261227064700_management_home_projection', '20261227070910_conditional_support_workspace', '20261227114629_pulse_workspace_summary',
      '20261227115518_management_schedule_projection', '20261227121545_management_delivery_projection', '20261228015200_pulse_student_course_labels',
      '20261228120000_management_records_projection']) await db.exec(await readFile(`supabase/migrations/${file}.sql`, 'utf8'))
    await as(2)
    await command({ action: 'course.create', academic_year: '2026-2027', semester: '1st Semester', course: { code: 'SYN 101', title: 'Synthetic Programming', units: 3 } })
    await command({ action: 'course-load.assign', academic_year: '2026-2027', semester: '1st Semester', course_code: 'SYN 101', instructor_id: ids[0] })
    const assignment = await read<string>("(SELECT record_key FROM public.edupulse_institutional_records WHERE kind='loads' AND data->>'LoadType'='course')")
    await command({ action: 'block.add', assignment, expected_instructor: ids[0], block: 'A', days: 'F', time: '1:00 - 2:30', room: 'Lab 2', students: [] })
    await db.exec('RESET ROLE')
    await db.query(`UPDATE public.edupulse_institutional_records SET data=data||$1 WHERE kind='loads' AND data->>'LoadType'='class'`,
      [JSON.stringify({ Students: [{ Email: email(3), Name: 'Learner One', StudentID: 'SYN-3', Program: 'private import detail' }] })])
    const outline = [
      { week: 1, ilos: 'Explain variables', contents: ['Variables'], activities: 'x'.repeat(4000) }, { week: 2, ilos: ' \n', contents: ['No outcome'] },
      { week: 3, ilos: 'Loops', contents: [] }, { week: 4, ilos: 'Arrays', contents: ['Arrays'] }]
    await db.query(`INSERT INTO public.edupulse_courses(id,instructor_id,syllabus_id,course_code,course_title,active,source_revision,syllabus_status,academic_year,semester,outline)
      VALUES('one',$1,'one','SYN 101','Synthetic Programming',true,1,'active','2026-2027','1st Semester',$2),('two',$1,'two','SYN 102','Synthetic Data',true,1,'active','2026-2027','1st Semester','[]')`, [ids[0], JSON.stringify(outline)])
    await db.exec('ALTER TABLE public.edupulse_enrollments DISABLE TRIGGER edupulse_guard_roster_membership')
    await db.query(`INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,student_ref,display_name,block_section)
      VALUES('one',$1,$2,'SYN-3','Learner One','A'),('one',$1,$3,'SYN-5','Learner Two','A'),('two',$1,$3,'SYN-5','Learner Two','B')`, [ids[0], email(3), email(5)])
    await db.exec('ALTER TABLE public.edupulse_enrollments ENABLE TRIGGER edupulse_guard_roster_membership')
    for (const [index, name] of [[3, 'One'], [5, 'Two']] as const) {
      await db.query(`INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,full_name,year_level,department,program)
        VALUES($1,$2,$3,'Learner',$4,'Learner '||$4,2,'CIT','BSIT')`, [`SYN-${index}`, ids[index], email(index), name])
      await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by) VALUES('rosters',$1,$2,$3)`,
        [`roster-${index}`, JSON.stringify({ Email: email(index), Block: 'A', Name: `Learner ${name}`, StudentID: `SYN-${index}`, YearLevel: '2', SourceRow: 'private import detail' }), ids[2]])
    }
    const questions = [1, 2, 3].map(number => ({ text: `Question ${number}`, topic: number === 3 ? 'Arrays' : 'Variables', options: ['a', 'b', 'c', 'd'], answer: 1, explanation: 'private key' }))
    await db.query(`INSERT INTO public.edupulse_publications(id,course_id,instructor_id,workspace_item_id,week,type,title,content,source_version,release_at)
      VALUES('reading','one',$1,'reading',1,'material','Reading',$2,'v1',NULL),('quiz','one',$1,'quiz',1,'assessment','Quiz',$3,'v2',NULL),
            ('later','one',$1,'later',4,'material','Later','{}','v1',now()+interval '9 days'),('data','two',$1,'data',1,'material','Data','{}','v1',NULL)`,
    [ids[0], JSON.stringify({ body: 'reference '.repeat(3000) }), JSON.stringify({ title: 'Quiz', questions })])
    await db.exec('SET session_replication_role=replica')
    const attempt = (student: number, version: string, score: number, day: number, status: string) => db.query(`INSERT INTO public.edupulse_attempts
      (publication_id,instructor_id,student_id,source_version,answers,score,max_score,submitted_at,student_email,topic_scores,question_scores,grading_status,attempt_no)
      VALUES('quiz',$1,$2,$3,'[1,1,1]',$4,3,$5,$6,$7,$8,$9,$10)`, [ids[0], ids[student], version, score, `2026-11-0${day}T08:00:00Z`, email(student),
      JSON.stringify([{ topic: 'Variables', score: Math.min(score, 2), max_score: 2 }, { topic: 'Arrays', score: Math.max(0, score - 2), max_score: 1 }]), JSON.stringify([1, score > 1 ? 1 : 0, score > 2 ? 1 : 0]), status, Math.min(day, 3)])
    await attempt(3, 'v1', 1, 1, 'graded'); await attempt(3, 'v2', 1, 2, 'graded'); await attempt(3, 'v2', 3, 3, 'graded'); await attempt(5, 'v2', 0, 4, 'pending_review')
    await db.query(`INSERT INTO public.edupulse_material_access(publication_id,instructor_id,student_id,student_email) VALUES('reading',$1,$2,$3),('later',$1,$2,$3),('data',$1,$4,$5)`,
      [ids[0], ids[3], email(3), ids[5], email(5)])
    await db.query(`INSERT INTO public.edupulse_academic_events(actor_id,kind,title,detail,created_at)
      SELECT $1,CASE WHEN n=1 THEN 'import' ELSE 'publish' END,'Event '||n,'',timestamptz '2030-10-01Z'+n*interval '1 hour' FROM generate_series(1,60) n`, [ids[2]])
    await db.exec('SET session_replication_role=DEFAULT')

    const table = (name: string, order = 'id') => `(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY ${order}),'[]') FROM public.edupulse_${name} r)`
    const full = async (): Promise<AcademicData> => {
      const data = await read(`jsonb_build_object('courses',${table('courses')},'publications',${table('publications')},'enrollments',${table('enrollments', 'course_id,student_email')},
        'attempts',${table('attempts')},'accesses',${table('material_access', 'publication_id,student_id')},'institutional',${table('institutional_records', 'kind,record_key')},
        'events',${table('academic_events', 'created_at DESC')},'faculty',public.edupulse_faculty())`)
      return { ...data, enrollments: data.enrollments.map((row: object) => ({ ...row, year_level: 2 })) }
    }
    const people = (data: AcademicData) => {
      const model = deanRecords(data)
      return { blocks: model.blocks.map(block => [block.id, block.year, block.students.map(student => student.email)]), directory: deanDirectory(data, model),
        loads: courseAssignments(data), catalog: courseCatalog(data, model), delivery: deliverySummary(data).map(row => [row.id, row.plannedWeeks, row.coveredWeeks, row.materials, row.assessments, row.students]) }
    }
    const results = (data: AcademicData, address: string) => {
      const model = deanRecords(data)
      return { activity: model.activity(new Set(data.enrollments.filter(row => row.student_email === address).map(row => row.course_id)), address), progress: studentCourseProgress(data, model, address) }
    }

    await as(2)
    // Imported class lists carry extra columns that no staff page shows, so the comparison leaves them out.
    const before: AcademicData = JSON.parse(JSON.stringify(await full(), (_key, value) => value === 'private import detail' ? undefined : value)), directory = await read(`public.edupulse_dean_command('{"action":"directory"}')`)
    const records = await read("public.edupulse_management_records('people')")
    assert.deepEqual(people({ attempts: [], accesses: [], ...records, directory }), people({ ...before, directory }))
    assert.deepEqual(records.courses.map((row: { planned_weeks: number[]; outline_weeks: number }) => [row.planned_weeks, row.outline_weeks]), [[[1, 4], 4], [[], 0]])
    assert.equal(records.events.length, 21, 'the latest 20 and the older import')
    assert.equal(records.events[0].title, 'Event 60'); assert.equal(records.events.at(-1).kind, 'import')
    assert.doesNotMatch(JSON.stringify(records), /reference reference|private key|private import detail|Explain variables|Question 1/)
    const detail = (emails: string[]) => read('public.edupulse_management_student_records($1)', [emails])
    for (const student of [3, 5]) assert.deepEqual(results({ ...records, ...await detail([email(student).toUpperCase()]) }, email(student)), results(before, email(student)))
    assert.deepEqual(results(before, email(3)).activity, { publications: 2, submissions: 1, opens: 1, testSubmissions: 0, testOpens: 0 })
    assert.ok((await detail([email(3)])).attempts.every((row: object) => !('answers' in row) && !('student_id' in row)))
    await assert.rejects(detail([]), { code: '22023' })
    await assert.rejects(detail(Array.from({ length: 201 }, (_, index) => `s${index}@example.invalid`)), { code: '22023' })

    const participation = await read('public.edupulse_management_participation()'), base = await read("public.edupulse_management_records('performance')")
    const performance = { ...base, ...expandParticipation(base, participation) } as AcademicData
    const performanceView = (data: AcademicData) => ({ summary: assessmentSummary(data), topics: topicSummary(data), history: data.attempts.map(row => [row.student_email, row.score, row.submitted_at, row.source_version, row.grading_status]).sort(),
      items: itemAnalysis(data, data.publications.find(item => item.id === 'quiz')!), opens: data.accesses.map(row => [row.publication_id, row.student_email, row.first_opened_at]).sort() })
    assert.deepEqual(performanceView(performance), performanceView(before))
    assert.doesNotMatch(JSON.stringify({ base, participation }), /private key|"options"|"answer"|"answers"|roster-3/)

    const rosters = await read("public.edupulse_management_records('rosters')")
    const rosterRows = await read(`(SELECT jsonb_agg(jsonb_build_object('kind',kind,'record_key',record_key,'data',data,'updated_at',updated_at) ORDER BY kind,record_key) FROM public.edupulse_institutional_records WHERE kind<>'loads')`)
    assert.deepEqual(rosters.institutional.filter((row: { kind: string }) => row.kind !== 'loads'), rosterRows, 'the class-list page keeps every imported column')
    await assert.rejects(read("public.edupulse_management_records('everything')"), { code: '22023' })
    assert.deepEqual(courseAssignments({ ...before, ...rosters }), courseAssignments(before))
    const home = await read('public.edupulse_management_home($1,true)', [term]), earlierHome = await read('public.edupulse_management_home($1)', [term])
    assert.deepEqual(earlierHome.courses[0].outline, outline, 'a tab from the previous release keeps its response')
    assert.deepEqual(people({ attempts: [], accesses: [], ...home }).delivery, people({ attempts: [], accesses: [], ...earlierHome }).delivery)
    assert.deepEqual(people({ attempts: [], accesses: [], ...home }).catalog, people({ attempts: [], accesses: [], ...earlierHome }).catalog)
    assert.doesNotMatch(JSON.stringify(home), /SourceRow"|Explain variables/)

    await as(6)
    assert.deepEqual(await read("public.edupulse_management_records('people')"), records)
    await assert.rejects(detail([email(3)]), { code: '42501' })
    await assert.rejects(read('public.edupulse_management_participation()'), { code: '42501' })
    for (const role of [0, 3]) {
      await as(role)
      for (const call of ["public.edupulse_management_records('people')", 'public.edupulse_management_participation()', `public.edupulse_management_student_records(ARRAY['${email(3)}'])`])
        await assert.rejects(read(call), { code: '42501' })
      await assert.rejects(support(ids[2], 'academic.management.records'), { code: '42501' })
    }
    await as(4)
    await assert.rejects(read("public.edupulse_management_records('people')"), { code: '42501' })
    assert.deepEqual(await support(ids[2], 'academic.management.records', { scope: 'people' }), records)
    assert.deepEqual(await support(ids[6], 'academic.management.records', { scope: 'rosters' }), rosters)
    assert.deepEqual(await support(ids[2], 'academic.management.participation'), participation)
    assert.deepEqual(await support(ids[2], 'academic.management.home', { term, compact: true }), home)
    assert.deepEqual(await support(ids[2], 'academic.management.home', { term }), earlierHome)
    const delegated = await support(ids[2], 'academic.management.student-records', { emails: [email(3)] })
    assert.equal(delegated.attempts.length, 3)
    await assert.rejects(support(ids[6], 'academic.management.participation'), { code: '42501' })
    await assert.rejects(support(ids[6], 'academic.management.student-records', { emails: [email(3)] }), { code: '42501' })
    await assert.rejects(support(ids[0], 'academic.management.records'), { code: '42501' })
    assert.equal(await read('auth.uid()::text'), ids[4], 'support restores the actor')
    context.diagnostic(`Synthetic bytes: full ${JSON.stringify(before).length}, people ${JSON.stringify(records).length}, performance ${JSON.stringify({ base, participation }).length}`)
  } finally { await db.close() }
})
