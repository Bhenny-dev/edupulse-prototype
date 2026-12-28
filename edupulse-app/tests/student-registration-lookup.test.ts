import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'

test('assigned courses from the registration lookup match the workspace documents through every class-list change', async () => {
  const { db, ids, as, email } = await semesterDatabase()
  const read = async <T = any>(sql: string) => (await db.query<{ result: T }>(`SELECT ${sql} result`)).rows[0].result
  const previous = (await read<string>("pg_get_functiondef('edupulse_private.student_course_loads()'::regprocedure)")).replace('edupulse_private.student_course_loads()', 'public.previous_course_loads()')
  const list = (key: string, block: string, students: object[], status = 'active') => ({ assignmentKey: key, blockSection: block, status, students })
  const learner = (index: number, extra: object = {}) => ({ StudentID: `SYN-${index}`, Email: email(index), ...extra })
  const document = (data: object) => JSON.stringify({ syllabi: [], content: {}, registrations: [], ...data })
  const save = async (owner: number, data: object) => { await db.exec('RESET ROLE'); await db.query('UPDATE public.edupulse_workspaces SET data=$2 WHERE owner_id=$1', [ids[owner], document(data)]) }
  const same = async (counts: [number, number]) => {
    for (const [index, student] of [3, 5].entries()) {
      await as(student)
      const now = await read<Record<string, unknown>[]>('public.edupulse_student_course_loads()')
      const order = (rows: Record<string, unknown>[]) => rows.map(row => JSON.stringify(row)).sort()
      assert.deepEqual(order(now), order(await read('public.previous_course_loads()')))
      assert.equal(now.length, counts[index])
    }
  }
  try {
    await db.exec(previous); await db.exec('GRANT EXECUTE ON FUNCTION public.previous_course_loads() TO authenticated')
    await db.exec('SET session_replication_role=replica')
    for (const [code, owner] of [['SYN 1', 0], ['SYN 2', 0], ['SYN 3', 1]] as const) await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by) VALUES('loads',$1,$2,$3)`, [`${code}|2026-2027`,
      JSON.stringify({ LoadType: 'course', CourseCode: code, CourseTitle: 'Synthetic', Units: 3, InstructorID: ids[owner], AcademicYear: '2026-2027', Semester: '1st Semester' }), ids[2]])
    // SYN 1 already has a delivered class for student 3, so its registration must not be listed twice.
    await db.query(`INSERT INTO public.edupulse_courses(id,instructor_id,syllabus_id,course_code,course_title,active,source_revision,academic_year,semester) VALUES('one',$1,'one','SYN 1','Synthetic',true,1,'2026-2027','1st Semester')`, [ids[0]])
    await db.query(`INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,student_ref,display_name,block_section) VALUES('one',$1,$2,'SYN-3','Learner','A')`, [ids[0], email(3)])
    const first = { registrations: [list('SYN 1|2026-2027', 'A', [learner(3), learner(5)]), list('SYN 2|2026-2027', 'B', [learner(3, { Email: email(3).toUpperCase(), Status: 'suspended' })]), { blockSection: 'C', status: 'active', students: [learner(3)] }] }
    for (const [owner, data] of [[0, first], [1, {}]] as const) await db.query(`INSERT INTO public.edupulse_workspaces(owner_id,revision,data) VALUES($1,1,$2)`, [ids[owner], document(data)])
    await db.exec('SET session_replication_role=DEFAULT')
    await db.exec(await readFile('supabase/migrations/20261228140000_student_registration_lookup.sql', 'utf8'))
    await db.exec('ALTER TABLE public.edupulse_workspaces DISABLE TRIGGER USER; ALTER TABLE public.edupulse_workspaces ENABLE TRIGGER edupulse_registration_students')
    await same([2, 1])

    const versions = async () => { await db.exec("RESET ROLE"); return read<string[]>("(SELECT array_agg(ctid::text ORDER BY ctid) FROM edupulse_private.workspace_registration_students)") }
    const untouched = await versions()
    await save(0, { ...first, content: { draft: { body: 'Changed' } } })
    assert.deepEqual(await versions(), untouched, 'a draft edit leaves the lookup alone')

    await save(1, { registrations: [list('SYN 3|2026-2027', 'A', [learner(5), { Name: 'No email' }])] }); await same([2, 2])
    await save(0, { registrations: [list('SYN 1|2026-2027', 'A', [learner(3)]), list('SYN 2|2026-2027', 'B', [learner(3)], 'removed')] }); await same([1, 1])
    await save(1, { registrations: [] }); await same([1, 0])

    await as(3)
    await assert.rejects(db.query('SELECT * FROM edupulse_private.workspace_registration_students'), { code: '42501' })
    await assert.rejects(db.query("SELECT * FROM edupulse_private.registration_students('{}')"), { code: '42501' })
    for (const role of [0, 2, 4, 6]) { await as(role); await assert.rejects(read('public.edupulse_student_course_loads()'), { code: '42501' }) }
    await db.exec('RESET ROLE'); await db.query('DELETE FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[0]])
    assert.equal(await read<number>('(SELECT count(*)::int FROM edupulse_private.workspace_registration_students)'), 0)
  } finally { await db.close() }
})
