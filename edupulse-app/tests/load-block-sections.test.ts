import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { semesterDatabase } from './semester-fixture'
import { weeklyDeliveryDates } from '../src/utils/blockDelivery'

const term = { academic_year: '2026-2027', semester: '1st Semester' }
const key = (code: string, block: string) => `${code}|${block}|1st Semester|2026-2027`
const row = (over: Record<string, unknown>): Record<string, any> => ({ course_title: 'Programming', page: 1, row: 1, subject_code: 'IT 101 A', source_title: 'Programming', source_instructor: 'Handover account 0', source_year: '2026-2027', source_semester: 'First Semester', degree: 'Masters', time: '7:30 - 10:00', days: 'TTH', room: 'A310', program: 'BSIT', units: 3, lecture: 2, lab: 1, hours: 5, computed_hours: 5, students: 35, expected_updated_at: null, ...term, ...over })

async function blockDatabase() {
  const fixture = await semesterDatabase()
  const maintenance = () => fixture.db.exec("RESET ROLE;SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claims','{}',false)")
  await maintenance()
  for (const name of ['20261118061807_historical_teaching_load_backfill', '20261118082233_instructor_load_details', '20261118090000_course_load_block_sections']) await fixture.db.exec(await readFile(`supabase/migrations/${name}.sql`, 'utf8'))
  const records = async (where: string) => { await maintenance(); return (await fixture.db.query<{ record_key: string; data: Record<string, any> }>(`SELECT record_key,data FROM public.edupulse_institutional_records WHERE kind='loads' AND ${where} ORDER BY record_key`)).rows }
  await fixture.as(2)
  for (const [code, title] of [['IT 101', 'Programming'], ['PROF ED 16', 'Technology for Teaching'], ['CP 2', 'Computer Programming 2']]) await fixture.command({ action: 'course.create', ...term, course: { code, title, units: 3 } })
  return { ...fixture, maintenance, records }
}

test('a reviewed teaching load saves each block section without a class list, and a reload adds nothing', async () => {
  const { db, ids, as, command, records } = await blockDatabase()
  try {
    const entries = [row({ course_code: 'IT 101', block: 'A', instructor_id: ids[0] }), row({ course_code: 'IT 101', row: 2, subject_code: 'IT 101 B', block: 'B', days: 'MW', instructor_id: ids[0] }),
      row({ course_code: 'PROF ED 16', course_title: 'Technology for Teaching', row: 3, subject_code: 'PROF ED 16', block: 'A', time: '10:00 - 11:30', instructor_id: ids[0] }),
      row({ course_code: 'PROF ED 16', course_title: 'Technology for Teaching', row: 4, subject_code: 'PROF ED 16', block: 'B', time: '1:00 - 2:30', instructor_id: ids[0] })]
    await command({ action: 'load.import_document', filename: 'load.pdf', reviewed: true, entries })
    const classes = await records(`data->>'LoadType'='class'`)
    assert.deepEqual(classes.map(r => [r.record_key, r.data.ScheduleDays, r.data.ScheduleTime, r.data.Room, r.data.AllocationSource, 'Students' in r.data]),
      [[key('IT 101', 'A'), 'TTH', '7:30 - 10:00', 'A310', 'dean-teaching-load', false], [key('IT 101', 'B'), 'MW', '7:30 - 10:00', 'A310', 'dean-teaching-load', false],
        [key('PROF ED 16', 'A'), 'TTH', '10:00 - 11:30', 'A310', 'dean-teaching-load', false], [key('PROF ED 16', 'B'), 'TTH', '1:00 - 2:30', 'A310', 'dean-teaching-load', false]])
    const [parent] = await records(`data->>'LoadType'='course' AND data->>'CourseCode'='IT 101'`)
    assert.equal(classes[0].data.ParentLoadKey, parent.record_key)
    assert.equal(parent.data.SourceRows.length, 2); assert.ok(parent.data.SourceRows.every((source: object) => !('block' in source)), 'the block label stays out of the retained source rows')
    const stamp = (await db.query<{ t: string }>('SELECT updated_at::text t FROM public.edupulse_institutional_records WHERE kind=$1 AND record_key=$2', ['loads', parent.record_key])).rows[0].t
    await as(2)
    await command({ action: 'load.import_document', filename: 'load.pdf', reviewed: true, entries: entries.filter(entry => entry.course_code === 'IT 101').map(entry => ({ ...entry, expected_updated_at: stamp })) })
    const [again] = await records(`data->>'LoadType'='course' AND data->>'CourseCode'='IT 101'`)
    assert.equal(again.data.SourceRows.length, 2, 'reloading the file does not duplicate schedules or units')
    assert.equal((await records(`data->>'LoadType'='class'`)).length, 4)
  } finally { await db.close() }
})

test('the Dean adds a block section with home-block and irregular students as the instructor would confirm them', async () => {
  const { db, ids, email, as, command, records, maintenance } = await blockDatabase()
  try {
    await command({ action: 'course-load.assign', ...term, course_code: 'IT 101', instructor_id: ids[0] })
    await command({ action: 'course-load.assign', ...term, course_code: 'IT 101', instructor_id: ids[1] })
    const parents = await records(`data->>'LoadType'='course' AND data->>'CourseCode'='IT 101'`)
    const mine = parents.find(r => r.data.InstructorID === ids[0])!, theirs = parents.find(r => r.data.InstructorID === ids[1])!
    for (const [i, number] of [[3, '2026-0003'], [5, '2026-0005']] as const) await db.query("INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,full_name,year_level,department,program) VALUES($1,$2,$3,'Learner','Sample','Sample Learner',1,'CIT','BSIT')", [number, ids[i], email(i)])
    await as(0)
    await assert.rejects(command({ action: 'block.add', assignment: mine.record_key, expected_instructor: ids[0], block: 'Z' }), { code: '42501' })
    await as(2)
    const added = await command({ action: 'block.add', assignment: mine.record_key, expected_instructor: ids[0], block: 'c', days: 'F', time: '1:00 - 4:00', room: 'Lab 2', students: [{ StudentID: '2026-0003' }, { Email: email(5) }] })
    assert.deepEqual(added, { key: key('IT 101', 'C'), block: 'C', students: 2 })
    assert.equal((await db.query<{ uid: string }>('SELECT auth.uid()::text uid')).rows[0].uid, ids[2], 'the Dean identity is restored after the class list is registered')
    const [block] = await records(`record_key='${key('IT 101', 'C')}'`)
    assert.equal(block.data.AllocationSource, 'dean-block-section'); assert.equal(block.data.ClassListAddedBy, ids[2]); assert.equal(block.data.ScheduleDays, 'F')
    assert.deepEqual(block.data.Students.map((s: { StudentID: string; Block: string }) => [s.StudentID, s.Block]).sort(), [['2026-0003', 'C'], ['2026-0005', 'C']])
    await maintenance()
    const workspace = (await db.query<{ data: { registrations: { blockSection: string; assignmentKey: string; students: unknown[] }[] } }>('SELECT data FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])).rows[0].data
    assert.deepEqual(workspace.registrations.map(r => [r.blockSection, r.assignmentKey, r.students.length]), [['C', mine.record_key, 2]], 'the class list is the instructor’s own registration')
    assert.equal((await db.query<{ n: number }>(`SELECT count(*)::int n FROM public.edupulse_academic_events WHERE actor_id=$1 AND title='Block class list added'`, [ids[2]])).rows[0].n, 1)
    // Students reach a course through the instructor's course: once the instructor has its syllabus for the term,
    // everyone on the block's class list is enrolled in that block.
    const enrolled = async () => (await db.query<{ student_email: string; block_section: string }>('SELECT student_email,block_section FROM public.edupulse_enrollments ORDER BY student_email')).rows.map(e => [e.student_email, e.block_section])
    assert.deepEqual(await enrolled(), [], 'without a syllabus there is no course yet; the class list waits on the block')
    const saved = (await db.query<{ revision: string; data: Record<string, unknown> }>('SELECT revision,data FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])).rows[0]
    const approved = Buffer.from('%PDF-1.4\nApproved syllabus\n%%EOF')
    await as(0)
    await db.query('SELECT public.edupulse_save_workspace($1,$2)', [Number(saved.revision), JSON.stringify({ ...saved.data, syllabi: [{ id: 's-it101', courseCode: 'IT 101', courseTitle: 'Programming', status: 'active', courseInfo: { academicYear: '2026-2027', periodOffered: '1' },
      approvedFile: { approvalAttested: true, name: 'approved.pdf', size: approved.length, sha256: createHash('sha256').update(approved).digest('hex'), base64: approved.toString('base64') } }] })])
    await maintenance()
    assert.deepEqual(await enrolled(), [[email(3), 'C'], [email(5), 'C']], 'with the syllabus saved, the students on the class list are enrolled in the block')
    await as(3)
    assert.deepEqual(await enrolled(), [[email(3), 'C']], 'a student sees the course through their own enrollment only')
    await maintenance()
    await as(2)
    assert.deepEqual(await command({ action: 'block.add', assignment: mine.record_key, expected_instructor: ids[0], block: 'D' }), { key: key('IT 101', 'D'), block: 'D', students: 0 })
    await assert.rejects(command({ action: 'block.add', assignment: theirs.record_key, expected_instructor: ids[1], block: 'C' }), { code: '40001' })
    await assert.rejects(command({ action: 'block.add', assignment: mine.record_key, expected_instructor: ids[1], block: 'E' }), { code: '40001' })
  } finally { await db.close() }
})

test('a course load, syllabus, released teaching and a marked 50-question assessment give one score in every view', async () => {
  const { db, ids, email, as, command, records, maintenance } = await blockDatabase()
  try {
    for (const name of ['20261127090000_practice_from_finished_quiz', '20261127090001_delivered_assessment_instructor_key', '20261127100000_advanced_reading_mock_quiz', '20261127120000_assessment_question_capacity', '20261128000000_automatic_material_reading_progress']) {
      await maintenance()
      await db.exec(await readFile(`supabase/migrations/${name}.sql`, 'utf8'))
    }

    await as(2)
    await command({ action: 'course-load.assign', ...term, course_code: 'IT 101', instructor_id: ids[0] })
    const [assignment] = await records(`data->>'LoadType'='course' AND data->>'CourseCode'='IT 101'`)
    assert.ok(assignment, 'the Dean assigns the course to its instructor')

    await maintenance()
    await db.query("INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,full_name,year_level,department,program) VALUES($1,$2,$3,'Learner','Sample','Sample Learner',1,'CIT','BSIT')", ['2026-0003', ids[3], email(3)])
    await as(2)
    const roster = await command({ action: 'block.add', assignment: assignment.record_key, expected_instructor: ids[0], block: 'A', days: 'TTH', time: '7:30 - 10:00', room: 'A310', students: [{ StudentID: '2026-0003' }] })
    assert.equal(roster.students, 1, 'the Dean confirms the class-list student on the assigned block')

    await as(0)
    const saved = (await db.query<{ revision: string; data: Record<string, any> }>('SELECT revision,data FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])).rows[0]
    assert.ok(saved, 'the instructor has a workspace from the confirmed class list')
    const original = Buffer.from('%PDF-1.4\nApproved IT 101 syllabus\n%%EOF')
    const syllabus = {
      id: 'flow-syllabus', courseCode: 'IT 101', courseTitle: 'Programming', status: 'active',
      courseInfo: { academicYear: '2026-2027', periodOffered: '1' },
      approvedFile: { approvalAttested: true, name: 'approved.pdf', size: original.length, sha256: createHash('sha256').update(original).digest('hex'), base64: original.toString('base64') },
      courseOutline: [{ week: 1, contents: ['Variables'], ilos: 'Explain how a named value is stored.', activities: 'Trace a value through a short program.', assessments: 'Variables check' }],
      references: [{ title: 'Instructor approved programming reference', url: 'https://example.invalid/programming' }],
    }
    const workspace: Record<string, any> = { ...saved.data, syllabi: [syllabus], content: {} }
    await db.query('SELECT public.edupulse_save_workspace($1,$2)', [Number(saved.revision), JSON.stringify(workspace)])
    assert.equal((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM public.edupulse_enrollments WHERE student_email=$1 AND block_section=$2', [email(3), 'A'])).rows[0].n, 1, 'saving the shared syllabus makes the listed learner eligible for the course')

    const current = (await db.query<{ revision: string; data: Record<string, any> }>('SELECT revision,data FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])).rows[0]
    const generated = {
      'a-material': { syllabusId: syllabus.id, week: 1, type: 'material', status: 'draft', content: {
        title: 'Variables: named values', sections: [{ heading: 'A named value', body: 'A variable gives a name to a stored value. Trace the name and its current value as each assignment runs.' }, { heading: 'Check the trace', body: 'Change the assigned value, then explain how the output changes.' }],
      } },
      'z-assessment': { syllabusId: syllabus.id, week: 1, type: 'assessment', status: 'draft', content: {
        title: 'Variables check', coverage: { materialIds: ['a-material'] }, assessmentPolicy: { maxAttempts: 2, durationSeconds: 0 }, questions: [
          { text: 'What does a variable give to a stored value?', options: ['A name', 'A loop', 'A file', 'A room'], correctIndex: 0, topic: 'Variables', explanation: 'The teaching material describes a variable as a name for a stored value.' },
          { text: 'Changing an assignment can change the value associated with a variable.', type: 'true_false', options: ['True', 'False'], correctIndex: 0, topic: 'Variables' },
          { text: 'A variable trace follows a name and its current value.', type: 'true_false', options: ['True', 'False'], correctIndex: 0, topic: 'Variables' },
          ...Array.from({ length: 45 }, (_, index) => ({ text: `After "total = ${index}", what does total hold?`, options: [String(index), String(index + 1), String(index + 2), String(index + 3)], correctIndex: 0, topic: 'Variables' })),
          { text: 'Explain why a trace names the current value.', type: 'short_answer', responseFormat: 'essay', options: [], correctIndex: null, topic: 'Variables', explanation: 'The value changes at each assignment.' },
          { text: 'Identify the name given to a stored value.', type: 'short_answer', responseFormat: 'identification', options: [], correctIndex: null, topic: 'Variables', explanation: 'Accept variable.' },
        ],
      } },
    }
    Object.assign(workspace, { ...current.data, content: generated })
    // An earlier wording is kept beside each item. It must never leave the instructor's workspace.
    for (const item of Object.values(workspace.content) as Record<string, any>[]) item.versions = [{ id: 'first', savedAt: '2026-12-29T02:00:00.000Z', note: 'Before a change by AI', title: item.title, content: { title: 'EARLIER WORDING' } }]
    await db.query('SELECT public.edupulse_save_workspace($1,$2)', [Number(current.revision), JSON.stringify(workspace)])

    const today = (await db.query<{ date: string }>("SELECT to_char(now() AT TIME ZONE 'Asia/Manila','YYYY-MM-DD') AS date")).rows[0].date
    const schedule = { operation: 'delivery-schedule', syllabus: syllabus.id, block: 'A', revision: 0, windows: weeklyDeliveryDates([1], today, '00:00') }
    await db.query('SELECT public.edupulse_delivery_schedule($1)', [JSON.stringify(schedule)])

    const reviewed = (await db.query<{ revision: string; data: Record<string, any> }>('SELECT revision,data FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])).rows[0]
    workspace.content['a-material'].status = 'checked'
    workspace.content['z-assessment'].status = 'checked'
    await db.query('SELECT public.edupulse_save_workspace($1,$2)', [Number(reviewed.revision), JSON.stringify(workspace)])
    const ready = (await db.query<{ revision: string }>('SELECT revision FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])).rows[0]
    workspace.content['a-material'].status = 'published'
    workspace.content['z-assessment'].status = 'published'
    Object.assign(workspace.content['a-material'], { deliveryMode: 'block_schedule' })
    Object.assign(workspace.content['z-assessment'], { deliveryMode: 'block_schedule' })
    await db.query('SELECT public.edupulse_save_workspace($1,$2)', [Number(ready.revision), JSON.stringify(workspace)])

    const publications = (await db.query<{ id: string; type: string; source_version: string; title: string }>('SELECT id,type,source_version,title FROM public.edupulse_publications ORDER BY CASE type WHEN \'material\' THEN 1 ELSE 2 END')).rows
    const lesson = publications.find(row => row.type === 'material')!
    const check = publications.find(row => row.type === 'assessment')!
    assert.ok(lesson && check, 'the reviewed weekly teaching and its assessment are both published')
    const kept = (await db.query<{ workspaces: string; publications: string }>('SELECT (SELECT string_agg(to_jsonb(w)::text,\'\') FROM public.edupulse_workspaces w) AS workspaces,(SELECT string_agg(to_jsonb(p)::text,\'\') FROM public.edupulse_publications p) AS publications')).rows[0]
    assert.deepEqual([kept.workspaces.includes('EARLIER WORDING'), /EARLIER WORDING|"versions"/.test(kept.publications)], [true, false], 'a publication holds no earlier version')
    await as(3)
    const studentPublications = (await db.query<{ value: Record<string, any>[] }>('SELECT public.edupulse_student_publications() AS value')).rows[0].value
    assert.equal(JSON.stringify(studentPublications).includes('EARLIER WORDING'), false, 'a student never receives an earlier version')
    assert.equal(studentPublications.find(row => row.id === lesson.id)?.delivery_state, 'open')
    assert.equal(studentPublications.find(row => row.id === lesson.id)?.content.sections[0].body, generated['a-material'].content.sections[0].body)
    assert.equal(studentPublications.find(row => row.id === check.id)?.content.questions[0].correctIndex, undefined, 'the learner receives the material-based assessment without its answer key')

    await db.query("SELECT public.edupulse_academic_action($1,$2,'[]'::jsonb,'open')", [lesson.id, lesson.source_version])
    const progress = (await db.query<{ value: { scroll_percent: number; completed_at: string | null } }>('SELECT public.edupulse_save_material_scroll($1,$2,100) AS value', [lesson.id, lesson.source_version])).rows[0].value
    assert.equal(progress.scroll_percent, 100)
    assert.ok(progress.completed_at, 'completed reading is recorded against the released material')
    const session = (await db.query<{ value: { id: string } }>('SELECT public.edupulse_assessment_command($1) AS value', [JSON.stringify({ operation: 'start', publication: check.id, version: check.source_version })])).rows[0].value
    const responses = Array.from({ length: 50 }, (_, index): number | string => index === 48 ? 'It shows what is stored now.' : index === 49 ? 'Variable' : index === 10 || index === 20 ? 1 : 0)
    const score = (await db.query<{ value: { id: string; score: number; max_score: number; grading_status: string } }>('SELECT public.edupulse_assessment_command($1) AS value', [JSON.stringify({ operation: 'submit', publication: check.id, version: check.source_version, session: session.id, responses })])).rows[0].value
    assert.deepEqual([score.score, score.max_score, score.grading_status], [46, 50, 'pending_review'], 'two wrong choices, and two written answers that wait for the instructor')

    // The instructor reads the written answers and accepts one of them.
    await as(0)
    const points = responses.map((answer, index) => index === 49 ? 1 : answer === 0 ? 1 : 0)
    const graded = (await db.query<{ value: { score: number } }>('SELECT public.edupulse_assessment_command($1) AS value', [JSON.stringify({ operation: 'grade', attempt: score.id, points, reason: 'The identification is right. The explanation does not name a value.' })])).rows[0].value
    assert.equal(graded.score, 47)
    await assert.rejects(db.query('SELECT public.edupulse_assessment_command($1)', [JSON.stringify({ operation: 'grade', attempt: score.id, points: points.slice(0, 5), reason: 'Only five marks' })]), { code: '22023' }, 'every question needs a mark')

    for (const [label, roleIndex] of [['instructor', 0], ['student', 3], ['Dean', 2]] as const) {
      await as(roleIndex)
      const marks = (await db.query<{ score: number; max_score: number }>('SELECT score,max_score FROM public.edupulse_attempts WHERE publication_id=$1 AND student_id=$2', [check.id, ids[3]])).rows
      const reads = (await db.query<{ scroll_percent: number; completed_at: string | null }>('SELECT scroll_percent,completed_at FROM public.edupulse_material_progress WHERE publication_id=$1 AND student_id=$2', [lesson.id, ids[3]])).rows
      assert.deepEqual(marks, [{ score: 47, max_score: 50 }], `the ${label} reads the same corrected score`)
      assert.equal(reads[0]?.scroll_percent, 100, `${label} monitoring reads the student's completed material progress`)
    }

    await as(2)
    const inspection = await command({ action: 'load.inspect', key: assignment.record_key, expected_instructor: ids[0] })
    assert.equal(inspection.syllabus.courseOutline[0].contents[0], 'Variables', 'Dean inspection resolves the instructor syllabus for its assigned load')
    assert.deepEqual(inspection.items.map((item: { type: string }) => item.type), ['material', 'assessment'])
    assert.equal(inspection.items.find((item: { type: string }) => item.type === 'assessment').content.questions[0].correctIndex, undefined, 'management inspection never receives the assessment key')
  } finally { await db.close() }
})

test('existing course loads read from teaching-load files receive their block sections in schedule order', async () => {
  const { db, ids, as, command, records, maintenance } = await blockDatabase()
  try {
    await command({ action: 'load.import_document', filename: 'older.pdf', reviewed: true, entries: [row({ course_code: 'CP 2', course_title: 'Computer Programming 2', subject_code: 'CP 2', time: '1:00 - 2:30', instructor_id: ids[1] }), row({ course_code: 'CP 2', course_title: 'Computer Programming 2', row: 2, subject_code: 'CP 2 A', instructor_id: ids[1] }), row({ course_code: 'CP 2', course_title: 'Computer Programming 2', row: 3, subject_code: 'CP 2', time: '10:00 - 11:30', instructor_id: ids[1] })] })
    assert.equal((await records(`data->>'LoadType'='class'`)).length, 0)
    await as(2)
    await assert.rejects(db.query('SELECT edupulse_private.backfill_load_block_sections()'))
    await maintenance()
    assert.equal((await db.query<{ n: number }>('SELECT edupulse_private.backfill_load_block_sections() n')).rows[0].n, 3)
    assert.deepEqual((await records(`data->>'LoadType'='class'`)).map(r => [r.record_key, r.data.ScheduleTime, r.data.AllocationSource]),
      [[key('CP 2', 'A'), '7:30 - 10:00', 'teaching-load-backfill'], [key('CP 2', 'B'), '10:00 - 11:30', 'teaching-load-backfill'], [key('CP 2', 'C'), '1:00 - 2:30', 'teaching-load-backfill']])
    assert.equal((await db.query<{ n: number }>('SELECT edupulse_private.backfill_load_block_sections() n')).rows[0].n, 0, 'a second run changes nothing')
  } finally { await db.close() }
})
