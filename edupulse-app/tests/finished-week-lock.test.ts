import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { semesterDatabase } from './semester-fixture'
import { finishedMessage, finishedWeeks } from '../src/utils/finishedWeeks.js'

const chain = ['20261118061807', '20261118082233', '20261118090000', '20261119010000', '20261123120000', '20261125111555', '20261125112525', '20261125122500', '20261125123200', '20261123231913',
  '20261127120000', '20261128102811', '20261201090000', '20261201230000', '20261202020054', '20261227064700', '20261227070910', '20261227114629', '20261227115518', '20261227121545', '20261228015200',
  '20261228120000', '20261228130000', '20261228140000', '20261228150000', '20261229090000']
const DAY = 86_400_000, manila = (time: number) => new Date(time + 8 * 3_600_000).toISOString().slice(0, 10)

test('the database keeps finished weeks as they were taught, with the same rule as the browser', async () => {
  const { db, ids, as } = await semesterDatabase(), files = await readdir('supabase/migrations'), owner = ids[0]!, now = Date.now()
  const run = async (sql: string, values?: unknown[]) => (await db.query<any>(sql, values)).rows
  try {
    await db.exec('RESET ROLE')
    for (const stamp of chain) await db.exec(await readFile(`supabase/migrations/${files.find(name => name.startsWith(stamp))}`, 'utf8'))
    const load = (code: string, block: string, extra = {}) => run(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by) VALUES('loads',$1,$2,$3)`, [`${code}|${block}|1st Semester|2026-2027`,
      JSON.stringify({ LoadType: 'class', CourseCode: code, Block: block, InstructorID: owner, AcademicYear: '2026-2027', Semester: '1st Semester', ...extra }), ids[2]])
    await db.exec('SET session_replication_role=replica')
    await load('SYN 1', 'A'); await load('SYN 1', 'B'); await load('SYN 2', 'C', { Schedules: [{ days: 'MW', time: '7:30 - 9:00' }] })
    await db.exec('SET session_replication_role=DEFAULT')

    const row = (week: number) => ({ week, ilos: `Outcome ${week}`, contents: [`Topic ${week}`, 'Second line'], activities: 'Read', assessments: 'Quiz' })
    const syllabus = (id: string, code: string) => ({ id, courseCode: code, courseTitle: code, status: 'active', lastUpdated: '2026-11-01', approvedFile: { approvalAttested: true }, courseInfo: { academicYear: '2026-2027', periodOffered: '1st Semester' }, onlineReferences: [] as string[], courseOutline: [1, 2, 3, 4].map(row) as any[] })
    const item = (week: number, status: string, extra = {}) => ({ syllabusId: 'one', week, type: 'material', status, position: 0, title: 'Lesson', deliveryMode: 'manual', releaseAt: '2026-11-02T00:00:00.000Z', content: { title: 'Lesson', sections: [{ heading: 'First', body: `Taught in week ${week}` }] }, ...extra })
    const data: any = { syllabi: [syllabus('one', 'SYN 1'), syllabus('two', 'SYN 2')], registrations: [], enrollmentOverrides: [], content: { past: item(1, 'published'), pastDraft: item(1, 'draft'), current: item(2, 'published'), next: item(3, 'draft') } }
    let revision = 0
    const attempt = async (change: (value: any) => void) => { const next = structuredClone(data); change(next); return { next, rows: await run('SELECT revision FROM public.edupulse_save_workspace($1,$2)', [revision, JSON.stringify(next)]) } }
    const allowed = async (label: string, change: (value: any) => void) => { await as(0); const { next, rows } = await attempt(change); assert.equal(Number(rows[0].revision), ++revision, label); for (const key of Object.keys(data)) data[key] = next[key] }
    const refused = async (label: string, weeks: number[], change: (value: any) => void) => { await as(0); await assert.rejects(attempt(change), (error: any) => { assert.equal(error.code, '22023', `${label}: ${error.message}`); assert.equal(error.message, finishedMessage(weeks), label); return true }) }

    // Publication needs a checked draft saved first.
    const published = Object.values(data.content).filter((entry: any) => entry.status === 'published') as any[]
    for (const entry of published) entry.status = 'checked'
    await allowed('nothing is finished before any dates exist', () => {})
    await allowed('delivery', value => { value.content.past.status = 'published'; value.content.current.status = 'published' })
    await allowed('so a first week can still be edited', value => { value.content.pastDraft.content.sections[0].body = 'Prepared' })

    // Block A has reached week 2; block B is still in week 1. The shared week 1 is finished, week 2 is running.
    await db.exec('RESET ROLE'); await db.exec('SET session_replication_role=replica')
    const windows = (first: number) => [1, 2, 3, 4].map(week => ({ week, opens_at: new Date(first + (week - 1) * 7 * DAY).toISOString(), closes_at: null }))
    const saved = [{ block_section: 'A', windows: windows(now - 9 * DAY) }, { block_section: 'B', windows: windows(now - 2 * DAY) }]
    const schedule = async (rows: typeof saved) => { await run('DELETE FROM public.edupulse_delivery_schedules'); for (const entry of rows) await run('INSERT INTO public.edupulse_delivery_schedules(course_id,instructor_id,syllabus_id,block_section,revision,windows) VALUES($1,$2,$3,$4,1,$5)', [createHash('md5').update(`${owner}:one`).digest('hex'), owner, 'one', entry.block_section, JSON.stringify(entry.windows)]) }
    await schedule(saved)
    await db.exec('SET session_replication_role=DEFAULT')
    const lockedIn = async (value: object, weeks: number[]) => { await db.exec('RESET ROLE'); return (await run('SELECT edupulse_private.finished_teaching_weeks($1,$2,$3) w', [owner, JSON.stringify(value), weeks]))[0].w }
    assert.deepEqual(await lockedIn(data.syllabi[0], [1, 2, 3, 4]), [...finishedWeeks({ blocks: ['A', 'B'], saved, calendar: null, now }).keys()])

    await refused('editing a delivered lesson', [1], value => { value.content.past.content.sections[0].body = 'Rewritten' })
    await refused('editing a draft', [1], value => { value.content.pastDraft.content.sections[0].body = 'Rewritten' })
    await refused('adding content', [1], value => { value.content.late = item(1, 'draft') })
    await refused('removing content', [1], value => { delete value.content.pastDraft })
    await refused('moving content in', [1], value => { value.content.next.week = 1 })
    await refused('moving content out', [1], value => { value.content.pastDraft.week = 3 })
    await refused('reordering', [1], value => { value.content.pastDraft.position = 9 })
    await refused('reopening a delivered lesson', [1], value => { value.content.past.status = 'draft' })
    await refused('editing the outline', [1], value => { value.syllabi[0].courseOutline[0].ilos = 'Another outcome' })
    await refused('removing the outline week', [1], value => { value.syllabi[0].courseOutline.shift() })
    await refused('swapping two weeks', [1], value => { const rows = value.syllabi[0].courseOutline; [rows[0].week, rows[1].week] = [2, 1] })
    assert.equal(Number((await run('SELECT revision FROM public.edupulse_workspaces'))[0].revision), revision, 'a refused save changes nothing')

    await allowed('the running and coming weeks stay editable', value => { value.content.current.status = 'draft'; value.content.next.content.sections[0].body = 'Better'; value.content.more = item(4, 'draft'); value.syllabi[0].courseOutline[2].ilos = 'Clearer outcome' })
    await allowed('coming weeks can trade places', value => { const rows = value.syllabi[0].courseOutline; [rows[2].week, rows[3].week] = [4, 3] })
    await allowed('storing the topic list or other spacing is not a change of teaching', value => { const first = value.syllabi[0].courseOutline[0]; first.sections = [{ id: 'week-1', ...row(1) }]; first.ilos = ' Outcome  1\n' })
    await allowed('marking checked', value => { value.content.pastDraft.status = 'checked' })
    await allowed('delivery settings', value => { value.content.past.dueAt = '2027-01-20T00:00:00.000Z'; value.content.pastDraft.content.assessmentPolicy = { maxAttempts: 2 } })
    await allowed('late delivery', value => { value.content.pastDraft.status = 'published' })
    await allowed('removing from delivery', value => { value.content.past.status = 'hidden' })
    await allowed('references', value => { value.syllabi[0].onlineReferences = ['https://example.invalid/book'] })

    // Turning the syllabus back into a draft does not reopen what was taught with it.
    await allowed('a revision that keeps the finished week', value => { const before = structuredClone(value.syllabi[0]); Object.assign(value.syllabi[0], { status: 'drafted', versions: [before] }); for (const entry of Object.values(value.content) as any[]) if (entry.status === 'published') entry.status = 'checked' })
    await refused('changing the finished week in the revision', [1], value => { value.syllabi[0].courseOutline[0].contents = ['Something else'] })

    await allowed('activating it again', value => { value.syllabi[0].status = 'active' })
    await allowed('delivering it again', value => { value.content.pastDraft.status = 'published' })
    await refused('withdrawing one delivered item to edit it', [1], value => { value.content.pastDraft.status = 'checked' })
    await allowed('suspending the syllabus', value => { Object.assign(value.syllabi[0], { suspended: true, suspendedStatus: 'active', status: 'archived', versions: [] }); value.content.pastDraft.status = 'checked' })
    await refused('changing the finished week while it is suspended', [1], value => { value.content.pastDraft.title = 'Renamed' })
    await allowed('resuming it', value => { Object.assign(value.syllabi[0], { suspended: false, suspendedStatus: undefined, status: 'active' }) })

    // The verified Admin's Switch View follows the same rule.
    await as(4)
    const patch = (items: object) => run('SELECT public.edupulse_support_action($1,$2,$3) r', [owner, 'workspace.patch', JSON.stringify({ revision, patch: { items } })])
    await assert.rejects(patch({ past: { ...data.content.past, title: 'Renamed' } }), { code: '22023', message: finishedMessage([1]) })
    assert.equal((await patch({ next: { ...data.content.next, title: 'Renamed' } }))[0].r[0].revision, ++revision)
    data.content.next.title = 'Renamed'

    // Later openings finish more weeks, and the last week ends when it closes.
    await db.exec('RESET ROLE'); await db.exec('SET session_replication_role=replica')
    const over = [{ block_section: 'A', windows: windows(now - 40 * DAY) }]; over[0]!.windows[3]!.closes_at = new Date(now - DAY).toISOString() as never
    await schedule(over); await db.exec('SET session_replication_role=DEFAULT')
    assert.deepEqual(await lockedIn(data.syllabi[0], [1, 2, 3, 4]), [1, 2, 3, 4])
    assert.deepEqual([...finishedWeeks({ blocks: ['A'], saved: over, calendar: null, now }).keys()], [1, 2, 3, 4])
    await refused('several weeks are named together', [2, 3], value => { value.content.next.week = 2; value.content.current.week = 3; value.content.next.title = 'x' })

    // A block without saved dates follows its class schedule, exactly as the browser computes it.
    assert.deepEqual(await lockedIn(data.syllabi[1], [1, 2, 3]), [], 'no first day of classes, no finished week')
    for (const start of [now - 24 * DAY, now - 3 * DAY, now + 5 * DAY]) {
      await db.exec('RESET ROLE'); await db.exec('SET session_replication_role=replica')
      await run(`DELETE FROM public.edupulse_institutional_records WHERE kind='term_calendar'`)
      await run(`INSERT INTO public.edupulse_institutional_records(kind,record_key,data,updated_by) VALUES('term_calendar','1st Semester|2026-2027',$1,$2)`, [JSON.stringify({ ClassesStart: manila(start) }), ids[2]])
      await db.exec('SET session_replication_role=DEFAULT')
      const browser = [...finishedWeeks({ blocks: ['C'], slots: { C: [{ days: 'MW', time: '7:30 - 9:00' }] }, saved: [], calendar: { classesStart: manila(start), weeks: 18 }, now }).keys()]
      assert.deepEqual(await lockedIn(data.syllabi[1], Array.from({ length: 18 }, (_, index) => index + 1)), browser, manila(start))
    }
    await as(0)
    for (const sql of [`SELECT edupulse_private.finished_teaching_weeks('${owner}','{}',ARRAY[1])`, `SELECT * FROM edupulse_private.outline_week_text('{}')`]) await assert.rejects(run(sql), { code: '42501' })
  } finally { await db.close() }
})
