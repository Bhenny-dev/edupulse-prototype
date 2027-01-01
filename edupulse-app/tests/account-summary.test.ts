import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'
import { accountFacts, accountQuestion, summarizeAccount } from '../server/domains/accountContext'

test('staff account facts from the database match the same facts from every record', async () => {
  const { db, ids, roles, as, email } = await semesterDatabase()
  const read = async (sql: string, values: unknown[] = []) => (await db.query<{ r: any }>(`SELECT ${sql} r`, values)).rows[0].r
  try {
    await db.exec('RESET ROLE')
    // Only the gateway edits of these migrations matter here.
    const files = await readdir('supabase/migrations')
    for (const stamp of ['20261118061807', '20261118082233', '20261118090000', '20261119010000', '20261123120000', '20261125111555', '20261125112525', '20261125122500', '20261125123200', '20261123231913', '20261127120000', '20261128102811', '20261201090000',
      '20261201230000', '20261202020054', '20261227064700', '20261227070910', '20261227114629', '20261227115518', '20261227121545', '20261228015200', '20261228120000', '20261228130000', '20261228140000', '20261228150000', '20261228160000'])
      await db.exec(await readFile(`supabase/migrations/${files.find(name => name.startsWith(stamp))}`, 'utf8'))
    await db.exec('SET session_replication_role=replica')
    for (let course = 1; course <= 14; course++) {
      const id = `course-${String(course).padStart(2, '0')}`, owner = course > 12 ? 1 : 0
      await db.query(`INSERT INTO public.edupulse_courses(id,instructor_id,syllabus_id,course_code,course_title,active,source_revision,academic_year,semester,outline,instructor_name) VALUES($1,$2,$1,$3,'Synthetic',$4,1,'2026-2027','1st Semester',$5,'Instructor')`,
        [id, ids[owner], `SYN ${100 + course}`, course % 5 > 0, JSON.stringify(Array.from({ length: 20 }, (_, week) => ({ week: week + 1, contents: [`Topic ${week}`], ilos: 'Hidden' })))])
      await db.query(`INSERT INTO public.edupulse_publications(id,course_id,instructor_id,workspace_item_id,week,type,title,content,source_version) VALUES($1,$2,$3,$1,1,'assessment',$1,'{}','v2')`, [`${id}-quiz`, id, ids[owner]])
      for (const [student, block] of [[3, 'A'], [3, 'B'], [5, 'A']] as const) await db.query(`INSERT INTO public.edupulse_enrollments(course_id,instructor_id,student_email,student_ref,display_name,block_section) VALUES($1,$2,$3,$4,$5,$6)`, [id, ids[owner], email(student), `SYN-${student}`, `Learner ${student}`, block])
      const attempt = (student: number, version: string, number: number, status: string) => db.query(`INSERT INTO public.edupulse_attempts(publication_id,instructor_id,student_id,source_version,answers,score,max_score,submitted_at,student_email,grading_status,attempt_no)
        VALUES($1,$2,$3,$4,'[]',$5,3,$6,$7,$8,$9)`, [`${id}-quiz`, ids[owner], ids[student], version, number, `2026-11-${String(course).padStart(2, '0')}T0${number}:0${student}:00Z`, email(student), status, number])
      await attempt(3, 'v2', 1, 'graded'); await attempt(3, 'v2', 2, 'pending_review'); await attempt(5, 'v1', 1, 'graded')
    }
    await db.query(`INSERT INTO public.edupulse_material_access(publication_id,instructor_id,student_id,student_email) VALUES('course-01-quiz',$1,$2,$3)`, [ids[0], ids[3], email(3)])
    await db.exec('SET session_replication_role=DEFAULT')

    const rows = (table: string, order: string) => read(`(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY ${order}),'[]') FROM public.edupulse_${table} t)`)
    const questions = ['What are my courses?', 'Show the outline topics', 'List students', 'List students of SYN 103', 'Show scores and statistics', 'Who has scores for the outline in SYN 101 and SYN 102?']
    const lines = new Set<string>()
    for (const role of [0, 1, 2, 6]) for (const question of questions) {
      await as(role)
      const staff = roles[role] !== 'associate_dean'
      const records = { courses: await rows('courses', 'id'), enrollments: await rows('enrollments', 'course_id,student_email,block_section'), publications: await rows('publications', 'id'),
        attempts: staff ? await rows('attempts', 'id') : [], accesses: staff ? await rows('material_access', 'publication_id,student_id') : [] }
      const identity = { id: ids[role], role: roles[role], local: false } as any
      const input = { outlines: /outline/i.test(question), roster_question: /list|who/i.test(question) && staff ? question : null, results: /scores/i.test(question) }
      const summary = await read('public.edupulse_account_summary($1,$2,$3)', [input.outlines, input.roster_question, input.results])
      const facts = accountFacts(summary, identity)
      assert.equal(facts, accountFacts(summarizeAccount(records, roles[role], question), identity), `${roles[role]}: ${question}`)
      facts.split('\n').forEach(line => lines.add(line.split(/[:.]/)[0]))
      await as(4)
      assert.deepEqual(await read('public.edupulse_support_action($1,$2,$3)', [ids[role], 'account.summary', JSON.stringify(input)]), summary, 'the selected account gives the same facts')
    }
    for (const part of ['Enrolled student', 'Only the first 30 matching roster entries are included here', 'Only the first 12 course descriptions are included; totals cover all accessible records', 'Saved assessment result']) assert.ok([...lines].some(line => line.startsWith(part)), part)
    await as(3)
    await assert.rejects(read('public.edupulse_account_summary()'), { code: '42501' })
    await as(4)
    await assert.rejects(read(`public.edupulse_support_action('${ids[3]}','account.summary','{}')`), { code: '42501' })
  } finally { await db.close() }
})

test('a question about numbers of people or classes is a question about the account', () => {
  for (const question of ['can you provide me statistics of how many are the students and instructors?', 'How many students are there?', 'number of instructors', 'Show me the statistics of the classes', 'total number of courses'])
    assert.equal(accountQuestion(question), true, question)
  for (const question of ['How many students can a block hold?', 'What is the maximum number of students per block?', 'How many bits are in a byte?', 'In a class of 40 students, how many students passed if 75% passed?', 'How do I take the number of courses a library offers as a sample?'])
    assert.equal(accountQuestion(question), false, question)
})
