import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'

const term = { academic_year: '2026-2027', semester: '1st Semester' }
const key = (code: string, block: string) => `${code}|${block}|1st Semester|2026-2027`
const chain = ['20261118061807', '20261118082233', '20261118090000', '20261119010000', '20261123120000', '20261125010000', '20261125111555', '20261125112525', '20261125122500', '20261125123200', '20261123231913',
  '20261127120000', '20261128102811', '20261129105500', '20261201090000', '20261201230000', '20261202020054', '20261227064700', '20261227070910', '20261227114629', '20261227115518', '20261227121545', '20261228015200',
  '20261228120000', '20261228130000', '20261228140000', '20261228150000', '20270102090000']

test('no student or named block has two classes at once, whichever way the class list or the hours change', async () => {
  const { db, ids, email, as, command } = await semesterDatabase(), files = await readdir('supabase/migrations')
  try {
    await db.exec('RESET ROLE')
    for (const stamp of chain) await db.exec(await readFile(`supabase/migrations/${files.find(name => name.startsWith(stamp))}`, 'utf8'))
    const owner = async <T>(work: () => Promise<T>) => { await db.exec("RESET ROLE;SELECT set_config('request.jwt.claim.sub','',false),set_config('request.jwt.claims','{}',false)"); return work() }
    const one = async (sql: string, values: unknown[] = []) => (await owner(() => db.query<any>(sql, values))).rows[0]
    const list = async (code: string, block: string) => ((await one("SELECT data FROM public.edupulse_institutional_records WHERE kind='loads' AND record_key=$1", [key(code, block)])).data.Students || []).map((s: any) => s.StudentID).sort()
    await owner(async () => { for (const [i, number] of [[3, 'S-3'], [5, 'S-5']] as const) await db.query("INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,full_name,year_level,department,program) VALUES($1,$2,$3,'Learner','Sample','Sample Learner',1,'CIT','BSIT')", [number, ids[i], email(i)]) })
    await as(2)
    const parents: Record<string, string> = {}
    for (const [code, teacher] of [['IT 101', 0], ['IT 102', 1], ['IT 103', 1]] as const) {
      await command({ action: 'course.create', ...term, course: { code, title: `Course ${code}`, units: 3 } })
      parents[code] = (await command({ action: 'course-load.assign', ...term, course_code: code, instructor_id: ids[teacher] })).key
    }
    const teacher = (code: string) => ids[code === 'IT 101' ? 0 : 1]
    const block = async (code: string, name: string, days?: string, time?: string, students: string[] = []) => { await as(2); return command({ action: 'block.add', assignment: parents[code], expected_instructor: teacher(code), block: name, days, time, students: students.map(StudentID => ({ StudentID })) }) }

    // Dean block with a class list, against another instructor's class.
    await block('IT 101', 'A', 'TTH', '8:00 - 10:00', ['S-3'])
    await assert.rejects(block('IT 102', 'A', 'TH', '9:30 - 11:00', ['S-3', 'S-5']), /Schedule conflict\. Student S-3 already has IT 101 A on Thursday from 8:00 AM to 10:00 AM/)
    await block('IT 102', 'A', 'TH', '10:00 - 12:00', ['S-3'])

    // Changing the hours of a class whose student is busy.
    const edit = async (code: string, name: string, days: string, time: string) => {
      const { stamp } = await one("SELECT replace(updated_at::text,' ','T') stamp FROM public.edupulse_institutional_records WHERE kind='loads' AND record_key=$1", [key(code, name)])
      await as(2); return command({ action: 'block.schedule', key: key(code, name), expected_instructor: teacher(code), expected_updated_at: stamp, slot: 0, days, time, room: 'Lab 2' })
    }
    await assert.rejects(edit('IT 102', 'A', 'T', '9:00 - 11:00'), /Student S-3 already has IT 101 A on Tuesday/)
    await edit('IT 102', 'A', 'F', '8:00 - 10:00')

    // A student joining with the class code.
    await block('IT 101', 'B', 'F', '9:00 - 11:00')
    await block('IT 103', 'B', 'F', '10:00 - 12:00', ['S-5'])
    const { code } = await one('SELECT code FROM edupulse_private.class_codes WHERE load_key=$1 AND disabled_at IS NULL', [key('IT 101', 'B')])
    await as(5)
    await assert.rejects(db.query('SELECT public.edupulse_class_join($1)', [JSON.stringify({ action: 'join', code })]), /Student S-5 already has IT 103 B on Friday/)
    assert.deepEqual(await list('IT 101', 'B'), [])

    // An instructor moving a student to another block saves only the workspace; the rule and the class lists follow it.
    const workspace = (i: number) => one('SELECT revision::int revision,data FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[i]])
    const move = async (to: string | null) => {
      const { revision, data } = await workspace(0), student = data.registrations.flatMap((r: any) => r.students).find((s: any) => s.StudentID === 'S-3')
      const registrations = data.registrations.map((r: any) => ({ ...r, students: r.students.filter((s: any) => s.StudentID !== 'S-3') }))
      if (to) { const target = registrations.find((r: any) => r.blockSection === to); if (target) target.students.push(student); else registrations.push({ ...registrations[0], id: `reg-${to}`, blockSection: to, students: [student] }) }
      await as(0); return db.query('SELECT public.edupulse_save_workspace($1,$2)', [revision, JSON.stringify({ ...data, registrations })])
    }
    await assert.rejects(move('B'), /Student S-3 already has IT 102 A on Friday/)
    assert.deepEqual(await list('IT 101', 'A'), ['S-3'])
    await block('IT 101', 'C', 'W', '8:00 - 10:00')
    await move('C')
    assert.deepEqual([await list('IT 101', 'A'), await list('IT 101', 'C')], [[], ['S-3']])
    await block('IT 103', 'C', 'T', '8:00 - 10:00', ['S-3'])

    // A named section is one group of students even before its class list; a letter block repeats by year.
    await block('IT 101', 'BSIT-1-1', 'S', '8:00 - 10:00')
    await assert.rejects(block('IT 102', 'BSIT-1-1', 'S', '9:00 - 11:00'), /Schedule conflict\. Block BSIT-1-1 already has IT 101 BSIT-1-1 on Saturday/)
    await block('IT 102', 'C', 'W', '9:00 - 11:00')

    // A clash recorded before the rule is kept until someone corrects it, and never stops an unrelated save.
    await owner(async () => { await db.exec('SET session_replication_role=replica'); await db.query("UPDATE public.edupulse_institutional_records SET data=data||'{\"ScheduleDays\":\"W\",\"ScheduleTime\":\"9:00 - 11:00\"}' WHERE record_key=$1", [key('IT 103', 'C')]); await db.exec('SET session_replication_role=DEFAULT') })
    await edit('IT 103', 'B', 'F', '13:00 - 15:00')
    await block('IT 103', 'C', undefined, undefined, ['S-5'])
    assert.deepEqual([await list('IT 103', 'B'), await list('IT 103', 'C')], [[], ['S-3', 'S-5']], 'the recorded clash of S-3 stays and S-5 moves between the blocks')
  } finally { await db.close() }
})
