import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'

// Applied after the shared fixture, these produce the save functions that run in production.
const chain = ['20261118061807', '20261118082233', '20261118090000', '20261119010000', '20261123120000', '20261125111555', '20261125112525', '20261125122500', '20261125123200', '20261123231913',
  '20261127120000', '20261128102811', '20261201090000', '20261201230000', '20261202020054', '20261227064700', '20261227070910', '20261227114629', '20261227115518', '20261227121545', '20261228015200',
  '20261228120000', '20261228130000', '20261228140000']
type Database = Awaited<ReturnType<typeof semesterDatabase>> & { run: (sql: string, values?: unknown[]) => Promise<any[]> }

async function database(changed: boolean): Promise<Database> {
  const made = await semesterDatabase(), files = await readdir('supabase/migrations'), { db, ids, email } = made
  await db.exec('RESET ROLE')
  for (const stamp of changed ? [...chain, '20261228150000'] : chain) await db.exec(await readFile(`supabase/migrations/${files.find(name => name.startsWith(stamp))}`, 'utf8'))
  const load = (code: string, block: string, owner: number) => db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by) VALUES('loads',$1,$2,$3)`, [`${code}|${block}|1st Semester|2026-2027`,
    JSON.stringify({ LoadType: 'class', CourseCode: code, Block: block, InstructorID: ids[owner], AcademicYear: '2026-2027', Semester: '1st Semester' }), ids[2]])
  await db.exec('SET session_replication_role=replica')
  for (const [code, block, owner] of [['SYN 1', 'A', 0], ['SYN 1', 'B', 0], ['SYN 2', 'A', 0], ['SYN 9', 'A', 1]] as const) await load(code, block, owner)
  // One older load type takes its students from an imported class list.
  await db.query(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by) VALUES('loads','SYN 2|IMPORTED',$1,$2),('rosters','SYN-90',$3,$2)`, [
    JSON.stringify({ CourseCode: 'SYN 2', Block: 'IMPORTED', InstructorID: ids[0], AcademicYear: '2026-2027', Semester: '1st Semester' }), ids[2],
    JSON.stringify({ StudentID: 'SYN-90', Name: 'Imported Learner', Email: email(5), Block: 'IMPORTED' })])
  await db.exec('SET session_replication_role=DEFAULT')
  return { ...made, run: async (sql, values) => (await db.query<any>(sql, values)).rows }
}

const syllabus = (id: string, code: string, extra: object = {}) => ({ id, courseCode: code, courseTitle: `Course ${code}`, status: 'active', lastUpdated: '2026-11-01', approvedFile: { approvalAttested: true },
  courseInfo: { academicYear: '2026-2027', periodOffered: '1st Semester' }, onlineReferences: [], courseOutline: [{ week: 1, ilos: 'One', contents: ['Values'] }, { week: 2, ilos: 'Two', contents: ['Loops'] }], ...extra })
const item = (syllabusId: string, status: string, body = 'Body', extra: object = {}) => ({ syllabusId, week: 1, type: 'material', status, deliveryMode: 'manual', releaseAt: '2026-11-02T00:00:00.000Z', content: { title: 'Lesson', sections: [{ heading: 'First', body }] }, ...extra })
const quiz = (syllabusId: string, status: string) => item(syllabusId, status, '', { type: 'assessment', content: { title: 'Quiz', questions: [0, 1, 2].map(n => ({ text: `Question ${n}`, topic: 'Values', options: ['A', 'B', 'C', 'D'], correctIndex: n })) } })
const learners = (from: number, count: number) => Array.from({ length: count }, (_, index) => ({ StudentID: `SYN-${from + index}`, Name: `Learner ${from + index}`, Email: `learner${from + index}@example.invalid` }))
const roster = (code: string, block: string, students: object[]) => ({ courseCode: code, courseTitle: code, blockSection: block, status: 'active', academicYear: '2026-2027', semester: '1st Semester', students })

test('a save writes only what changed and leaves the same records as the complete projection', async context => {
  const [before, after] = await Promise.all([database(false), database(true)]), both = [before, after]
  const visible = async ({ db, run }: Database) => {
    await db.exec('RESET ROLE')
    const rows = (table: string, drop: string[], order: string) => run(`SELECT to_jsonb(t)-$1::text[] r FROM ${table} t ORDER BY ${order}`, [drop]).then(list => list.map(row => row.r))
    return {
      // The revision and time of a course row describe its last projection, not teaching data.
      courses: await rows('public.edupulse_courses', ['updated_at', 'source_revision'], 'id'),
      publications: await rows('public.edupulse_publications', ['updated_at'], 'id'),
      enrollments: await rows('public.edupulse_enrollments', [], 'course_id,student_email,block_section'),
      keys: await rows('edupulse_private.assessment_keys', [], 'publication_id'),
      notices: await rows('public.edupulse_notices', ['id', 'created_at'], 'event_key,recipient_id'),
      events: (await run(`SELECT kind,title,detail FROM public.edupulse_academic_events ORDER BY kind,title,detail`)),
      registered: await rows('edupulse_private.workspace_registration_students', [], 'assignment_key,student_email'),
    }
  }
  /** Physical row versions: any write, even of equal values, changes them. */
  const versions = async ({ db, run }: Database) => {
    await db.exec('RESET ROLE')
    const of = async (table: string) => (await run(`SELECT string_agg(ctid::text||xmin::text,',' ORDER BY ctid) v FROM public.edupulse_${table}`))[0].v
    return { courses: await of('courses'), publications: await of('publications'), enrollments: await of('enrollments') }
  }
  const data: any = { syllabi: [syllabus('one', 'SYN 1'), syllabus('two', 'SYN 2')], registrations: [roster('SYN 1', 'A', learners(1, 30)), roster('SYN 1', 'B', learners(40, 20)), roster('SYN 2', 'A', learners(1, 25))], enrollmentOverrides: [],
    content: { lesson: item('one', 'checked'), quiz: quiz('one', 'checked'), draft: item('two', 'draft'), other: item('two', 'checked') } }
  let revision = 0
  const save = async (label: string, patch?: object) => {
    await Promise.all(both.map(async target => {
      await target.as(0)
      const rows = patch && target === after ? await target.run('SELECT * FROM public.edupulse_patch_workspace($1,$2)', [revision, JSON.stringify(patch)])
        : await target.run('SELECT revision FROM public.edupulse_save_workspace($1,$2)', [revision, JSON.stringify(data)])
      assert.equal(Number(rows[0].revision), revision + 1, label)
      if (patch && target === after) { assert.deepEqual(Object.keys(rows[0]).sort(), ['records_changed', 'revision', 'updated_at']); assert.equal(rows[0].records_changed, !label.startsWith('draft') || label.includes('withdrawal'), label) }
    }))
    revision++
    const [old, now] = await Promise.all(both.map(visible))
    assert.deepEqual(now, old, label)
    assert.deepEqual((await after.run('SELECT data FROM public.edupulse_workspaces WHERE owner_id=$1', [after.ids[0]]))[0].data, JSON.parse(JSON.stringify(data)), label)
    assert.equal((await after.run('SELECT count(*)::int n FROM edupulse_private.workspace_save_scope'))[0].n, 0, 'no classification outlives its save')
    return now
  }
  try {
    const first = await save('first save')
    assert.equal(first.enrollments.length, 76, 'three class lists and one imported student')
    data.content.lesson.status = 'published'; data.content.quiz.status = 'published'
    assert.equal((await save('publish')).publications.length, 2)

    let stable = await versions(after)
    data.content.draft.content.sections[0].body = 'Changed paragraph'
    await save('draft edit', { items: { draft: data.content.draft } })
    assert.deepEqual(await versions(after), stable, 'a draft edit writes no course, publication or enrollment row')
    assert.notDeepEqual((await versions(before)).enrollments, stable.enrollments)

    data.content.draft.status = 'checked'; data.content.extra = item('one', 'draft')
    await save('draft checked and added', { items: { draft: data.content.draft, extra: data.content.extra } })
    const counted = await versions(after)
    assert.deepEqual([counted.publications, counted.enrollments], [stable.publications, stable.enrollments])
    assert.notEqual(counted.courses, stable.courses, 'the course shows its new draft counts')
    delete data.content.extra
    await save('draft removed', { remove: ['extra'] })

    stable = await versions(after)
    data.content.other.status = 'published'
    await save('publish one more', { items: { other: data.content.other } })
    assert.equal((await versions(after)).enrollments, stable.enrollments, 'publishing leaves enrollments alone')
    data.content.other = { ...data.content.other, dueAt: '2026-12-20T00:00:00.000Z' }; await save('due date', { items: { other: data.content.other } })
    data.syllabi[0].onlineReferences = ['https://example.invalid/book']; data.syllabi[0].lastUpdated = '2026-12-01'
    await save('reference added', { set: { syllabi: data.syllabi } })
    // Changing the outline of a delivered week withdraws it; the next save returns it, in both versions.
    data.syllabi[1].courseOutline[0].ilos = 'Revised'
    assert.equal((await save('outline revised', { set: { syllabi: data.syllabi } })).publications.filter((row: any) => !row.active).length, 1)
    data.content.draft.content.sections[0].body = 'Another paragraph'
    assert.equal((await save('draft edit after a withdrawal', { items: { draft: data.content.draft } })).publications.filter((row: any) => !row.active).length, 0)

    data.enrollmentOverrides = [{ courseCode: 'SYN 1', studentEmail: 'learner1@example.invalid', excluded: false, suspended: true }]; await save('student suspended', { set: { enrollmentOverrides: data.enrollmentOverrides } })
    data.registrations[1].students = learners(40, 22); await save('students added', { set: { registrations: data.registrations } })
    data.content.lesson.status = 'draft'; await save('item withdrawn', { items: { lesson: data.content.lesson } })
    data.syllabi[1].status = 'archived'; data.syllabi[1].suspended = true; await save('syllabus suspended', { set: { syllabi: data.syllabi } })
    await Promise.all(both.map(async target => { await target.as(0); await target.run('SELECT public.edupulse_sync_academic_workspace()') }))
    assert.deepEqual(...await Promise.all(both.map(visible)) as [unknown, unknown], 'an explicit sync rebuilds everything')

    // Refusals are the same with a patch, and leave nothing behind.
    await after.as(0)
    const refused = (patch: unknown, code: string, at = revision) => assert.rejects(after.run('SELECT * FROM public.edupulse_patch_workspace($1,$2)', [at, JSON.stringify(patch)]), { code })
    await refused({ items: { draft: data.content.draft } }, '40001', revision - 1)
    await refused({ set: { content: {} } }, '22023'); await refused({ owner: 'x' }, '22023'); await refused([], '22023')
    await refused({ items: { sneaky: item('one', 'published') } }, '22023')
    await refused({ set: { registrations: [roster('SYN 1', 'B', learners(40, 40))] } }, '22023')
    await refused({ items: { big: item('one', 'draft', 'x'.repeat(3_000_000)) } }, '54000')
    for (const role of [3, 2]) { await after.as(role); await refused({ items: {} }, '40001') }
    await after.as(4)
    const patched = (await after.run('SELECT public.edupulse_support_action($1,$2,$3) r', [after.ids[0], 'workspace.patch', JSON.stringify({ revision, patch: { items: { draft: data.content.draft } } })]))[0].r
    assert.equal(patched[0].revision, revision + 1); assert.equal('data' in patched[0], false)
    await assert.rejects(after.run('SELECT public.edupulse_support_action($1,$2,$3)', [after.ids[3], 'workspace.patch', JSON.stringify({ revision: 1, patch: {} })]), { code: '42501' })
    await after.db.exec('RESET ROLE')
    assert.equal((await after.run(`SELECT count(*)::int n FROM public.edupulse_support_events WHERE operation='workspace.patch'`))[0].n, 1, 'the support save is recorded')
    await after.as(0)
    for (const sql of ['SELECT * FROM edupulse_private.workspace_save_scope', `SELECT edupulse_private.save_changes_only('${after.ids[0]}','drafts')`]) await assert.rejects(after.run(sql), { code: '42501' })

    const timed = async (target: Database, sql: string, value: () => unknown) => { await target.as(0); const at = Number((await target.run('SELECT revision FROM public.edupulse_workspaces'))[0].revision), started = performance.now(); await target.run(sql, [at, JSON.stringify(value())]); return Math.round(performance.now() - started) }
    data.content.draft.content.sections[0].body = 'Timed'
    context.diagnostic(`Synthetic draft save: complete ${await timed(before, 'SELECT * FROM public.edupulse_save_workspace($1,$2)', () => data)} ms, changed only ${await timed(after, 'SELECT * FROM public.edupulse_patch_workspace($1,$2)', () => ({ items: { draft: data.content.draft } }))} ms`)
  } finally { await Promise.all(both.map(({ db }) => db.close())) }
})

test('reassigning a class block leaves the same teaching, students and scores as the complete projection', async () => {
  const both = await Promise.all([database(false), database(true)])
  /** Copied classes receive random ids, so records are compared by their content. */
  const summary = async ({ db, run }: Database) => {
    await db.exec('RESET ROLE')
    return {
      courses: await run(`SELECT to_jsonb(c)-'{id,syllabus_id,updated_at,source_revision}'::text[] r FROM public.edupulse_courses c ORDER BY c.instructor_id,c.course_code,c.active,(to_jsonb(c)-'{id,syllabus_id,updated_at,source_revision}'::text[])::text`),
      publications: await run('SELECT c.instructor_id,c.course_code,p.type,p.title,p.week,p.active FROM public.edupulse_publications p JOIN public.edupulse_courses c ON c.id=p.course_id ORDER BY 1,2,3,4,5,6'),
      enrollments: await run(`SELECT e.instructor_id,c.course_code,e.block_section,e.student_email,to_jsonb(e)-'course_id' r FROM public.edupulse_enrollments e JOIN public.edupulse_courses c ON c.id=e.course_id ORDER BY 1,2,3,4`),
      attempts: await run('SELECT a.instructor_id,a.student_id,a.score,a.max_score,a.source_version=p.source_version current,a.handover_origin IS NOT NULL carried FROM public.edupulse_attempts a JOIN public.edupulse_publications p ON p.id=a.publication_id ORDER BY 1,2,3,6'),
      registered: await run('SELECT owner_id,block_section,student_email,suspended FROM edupulse_private.workspace_registration_students ORDER BY 1,2,3,4'),
      loads: await run(`SELECT data->>'InstructorID' instructor,data->>'Block' block FROM public.edupulse_institutional_records WHERE kind='loads' ORDER BY record_key`),
      workspaces: await run(`SELECT w.owner_id,w.revision,(SELECT jsonb_agg(jsonb_build_array(s->'courseCode',s->'status',s->'suspended') ORDER BY s->>'courseCode',s->>'status') FROM jsonb_array_elements(w.data->'syllabi') s) syllabi,
        (SELECT jsonb_agg(jsonb_build_array(value->'type',value->'status',value->'content'->'title') ORDER BY value->>'type',value->>'status') FROM jsonb_each(w.data->'content')) content,
        (SELECT jsonb_agg(jsonb_build_array(r->'courseCode',r->'blockSection',r->'status',jsonb_array_length(r->'students')) ORDER BY r->>'courseCode',r->>'blockSection') FROM jsonb_array_elements(w.data->'registrations') r) registrations
        FROM public.edupulse_workspaces w ORDER BY 1`),
    }
  }
  const agree = async (label: string) => { const [old, now] = await Promise.all(both.map(summary)); assert.deepEqual(now, old, label); return now }
  const each = (work: (target: Database) => Promise<unknown>) => Promise.all(both.map(work))
  const save = (target: Database, data: unknown, owner = 0) => target.as(owner).then(async () => {
    const revision = Number((await target.run('SELECT revision FROM public.edupulse_workspaces WHERE owner_id=$1', [target.ids[owner]]))[0]?.revision || 0)
    return target.run('SELECT revision FROM public.edupulse_save_workspace($1,$2)', [revision, JSON.stringify(data)])
  })
  try {
    const [{ ids, email }] = both, term = { academic_year: '2026-2027', semester: '1st Semester' }
    const own = async (target: Database, owner: number) => { await target.db.exec('RESET ROLE'); return (await target.run('SELECT data,revision FROM public.edupulse_workspaces WHERE owner_id=$1', [ids[owner]]))[0] }
    const keys = new Map<Database, string>(), bytes = Buffer.from('%PDF-1.4\nSynthetic approved syllabus\n%%EOF')
    const file = { approvalAttested: true, name: 'approved.pdf', size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), base64: bytes.toString('base64') }
    await each(async target => {
      await target.db.exec('RESET ROLE')
      await target.run(`INSERT INTO public.edupulse_students(student_number,user_id,email,surname,first_name,middle_name,full_name,year_level,department,program,active) VALUES('S-3',$1,$2,'Sample','First','','First Sample',1,'CIT','BSIT',true),('S-5',$3,$4,'Sample','Other','','Other Sample',2,'CIT','BSIT',true)`, [ids[3], email(3), ids[5], email(5)])
      await target.as(2)
      await target.command({ action: 'course.create', ...term, course: { code: 'QA 101', title: 'Course QA 101', units: 3 } })
      keys.set(target, (await target.command({ action: 'course-load.assign', ...term, course_code: 'QA 101', instructor_id: ids[0] })).key)
      await save(target, { syllabi: [syllabus('one', 'QA 101', { approvedFile: file })], content: {}, registrations: [] })
      for (const [block, students] of [['BSIT-1A', ['S-3']], ['BSIT-1B', ['S-5']]] as const) {
        const { revision } = await own(target, 0)
        await target.as(0)
        await target.run('SELECT public.edupulse_register_class($1)', [JSON.stringify({ assignment: keys.get(target), block, revision: Number(revision), mode: 'replace', students: students.map(StudentID => ({ StudentID })) })])
      }
      const { data } = await own(target, 0)
      data.content = { lesson: item('one', 'checked'), quiz: quiz('one', 'checked'), draft: item('one', 'draft') }
      await save(target, data)
      data.content.lesson.status = data.content.quiz.status = 'published'
      await save(target, data)
      await target.db.exec('RESET ROLE')
      const [taken] = await target.run(`SELECT id,source_version FROM public.edupulse_publications WHERE type='assessment'`)
      await target.as(3)
      const command = async (input: object) => (await target.run('SELECT public.edupulse_assessment_command($1) r', [JSON.stringify(input)]))[0].r
      const session = await command({ operation: 'start', publication: taken.id, version: taken.source_version })
      await command({ operation: 'submit', publication: taken.id, version: taken.source_version, session: session.id, responses: [0, 0, 0] })
    })
    const start = await agree('before the transfer'), seats = (rows: any[], owner: number) => rows.filter(row => row.instructor_id === ids[owner]).map(row => [row.block_section, row.student_email])
    assert.equal(start.enrollments.length, 2)

    const transfer = (from: number, to: number) => each(async target => { await target.as(2); await target.command({ action: 'course-load.update', ...term, key: keys.get(target), expected_instructor: ids[from], instructor_id: ids[to] }) })
    await transfer(0, 1)
    const moved = await agree('after the transfer')
    assert.deepEqual([seats(moved.enrollments, 1), seats(moved.enrollments, 0)], [seats(start.enrollments, 0), []], 'every student follows the class')
    assert.equal(moved.attempts.filter(row => row.instructor_id === ids[1] && row.carried && row.current).length, 1, 'the score moves with the class')
    assert.equal(moved.publications.filter(row => row.instructor_id === ids[1] && row.active).length, 2, 'released work moves with the class')
    assert.ok(moved.workspaces.find(row => row.owner_id === ids[0]).syllabi.length, 'the former instructor keeps the syllabus')

    // Draft saves by both instructors must not disturb the class that moved.
    await each(async target => {
      for (const owner of [0, 1]) {
        const { data } = await own(target, owner)
        data.content.added = item(data.syllabi[0].id, 'draft')
        await save(target, data, owner)
      }
    })
    const kept = await agree('draft saves after the transfer')
    assert.deepEqual([kept.enrollments, kept.attempts, kept.publications], [moved.enrollments, moved.attempts, moved.publications])
    await transfer(1, 0)
    const returned = await agree('after the class returns')
    assert.deepEqual([seats(returned.enrollments, 0), seats(returned.enrollments, 1)], [seats(start.enrollments, 0), []])
    assert.deepEqual(returned.attempts.filter(row => row.instructor_id === ids[0]).map(row => [row.student_id, row.score, row.max_score]).at(-1), start.attempts.map(row => [row.student_id, row.score, row.max_score])[0], `the score is still there: ${JSON.stringify(returned.attempts)}`)
  } finally { await Promise.all(both.map(({ db }) => db.close())) }
})
