import { Spinner, LoadingStatus } from '../ui/LoadingFeedback'
import {useSearchParams} from 'react-router-dom'
import useAcademicTerm from './useAcademicTerm'
import {recordsForLoadTerm} from '../../utils/loadTerms'
import { useMemo, useRef, useState } from 'react'
import { Users, Layers, Shuffle, UserX, UserPlus, FileUp, UserRound } from 'lucide-react'
import { useWorkspaceViewState } from '../../context/WorkspaceContext'
import { Empty, Table, CsvButton } from './AcademicUI'
import { deanRecords, deanDirectory, studentCourseProgress, isIrregular, yearLabel, loadRows, directoryBlocks } from './deanRecordModel'
import GlassIcon from '../ui/GlassIcon'
import { useAuth } from '../../context/AuthContext'
import { DeanCards, DeanDialog, ActivityTable, DeanFeedback, ConfirmDialog, StatusBadge, Pager, UploadButton } from './DeanCommon'
import { useDeanAction } from './deanActions'
import useStudentRecords from './useStudentRecords'
import DeanAccountDialog from './DeanAccountDialog'
import { knownBlocks } from './DeanCourses'
import { readGrid, planStudentList, chunk } from './eduSuiteImport'

const PAGE = 25
const placementLabel = student => isIrregular(student) ? 'Irregular' : student.block || 'Not placed'
const percentText = value => value === null || value === undefined ? '—' : `${value}%`
const departmentLabel = student => student.department || 'Department not recorded'

export default function DeanStudents({ data:allData }) {
  const {term,writable}=useAcademicTerm()
  const data=useMemo(()=>recordsForLoadTerm(allData,term),[allData,term])
  const { user } = useAuth(), scores = user?.role !== 'associate_dean'
  const model = useMemo(() => deanRecords(data), [data])
  const directory = useMemo(() => deanDirectory(data, model), [data, model])
  const blocks = useMemo(() => knownBlocks(data, model), [data, model])
  const [detail, setDetail] = useWorkspaceViewState('dean-detail:students', null)
  const [params,setParams]=useSearchParams()
  const department=(params.get('department')||'').slice(0,150),search=(params.get('q')||'').slice(0,200)
  const year=/^[1-4]$/.test(params.get('year')||'')?params.get('year'):'',blockFilter=(params.get('block')||'').slice(0,80)
  const status=['active','suspended'].includes(params.get('status'))?params.get('status'):''
  const page=/^[1-9]\d{0,5}$/.test(params.get('page')||'')?Number(params.get('page')):1
  const departmentInput=useRef(null),list=useRef(null)
  const setFilters=changes=>setParams(previous=>{
    const next=new URLSearchParams(previous);next.delete('tab')
    if(!Object.hasOwn(changes,'page'))next.delete('page')
    for(const [key,value] of Object.entries(changes)){if(value)next.set(key,String(value));else next.delete(key)}
    return next
  })
  const clearFilters=()=>setFilters({department:'',q:'',year:'',block:'',status:''})
  const setPage=value=>setFilters({page:value>1?String(value):''})
  const [editing, setEditing] = useState(null), [confirm, setConfirm] = useState(null), [review, setReview] = useState(null)
  const action = useDeanAction()
  const students = directory.students
  const homeBlocks=useMemo(()=>directory.managed&&(writable||term==='all')?directoryBlocks(directory.students,data):model.blocks,[directory.managed,directory.students,data,model.blocks,writable,term])
  const departments=[...new Set(students.map(departmentLabel))].sort()
  const scopedStudents=students.filter(s=>(!department||departmentLabel(s)===department)&&(!year||String(s.year_level)===year))
  const blockOptions=[...new Set(scopedStudents.filter(s=>!isIrregular(s)).map(s=>s.block).filter(Boolean))].sort()
  const shownBlocks=department?homeBlocks.filter(b=>b.students.some(s=>departmentLabel(s)===department&&(!year||String(s.year_level??[...s.years||[]][0])===year))):[]
  const filtered = scopedStudents.filter(s => (!status||s.status===status) && (!blockFilter || (blockFilter==='irregular'?isIrregular(s):blockFilter==='unplaced'?!s.block:s.block===blockFilter))
    && `${s.name} ${s.student_number} ${s.email}`.toLowerCase().includes(search.trim().toLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE)), current = Math.min(page, pages), visible = filtered.slice((current - 1) * PAGE, current * PAGE)
  const irregular = students.filter(isIrregular), byId = id => students.find(s => s.id === id)
  const selected = typeof detail === 'string' && detail.startsWith('student:') ? byId(detail.slice(8)) : null
  const block = typeof detail === 'string' && detail.startsWith('block:') ? (detail.slice(6) === 'irregular' ? { id: 'irregular', name: 'Irregular students', irregular: true } : homeBlocks.find(b => b.id === detail.slice(6))) : null
  const blockStudents = block ? block.irregular ? irregular : students.filter(s => s.block && s.block.toLowerCase() === block.id) : []
  // Students on screen: this page of the list, the open block and the open student.
  const results = useStudentRecords(data, allData, [...visible, ...blockStudents, ...(selected ? [selected] : [])].map(s => s.email), scores)
  const resultModel = useMemo(() => results.data === data ? model : deanRecords(results.data), [results.data, data, model])
  const activity = s => results.loading || results.error ? { submissions: results.loading ? '…' : '—', opens: results.loading ? '…' : '—' } : resultModel.activity(new Set(data.enrollments.filter(e => e.student_email.toLowerCase() === s.email.toLowerCase()).map(e => e.course_id)), s.email.toLowerCase())
  const rosterCounts = useMemo(() => Object.fromEntries(blocks.map(name => [name, students.filter(s => s.block === name).length])), [blocks, students])
  const [reading,setReading]=useState(false)
  const upload = async file => {
    if(reading)return
    setReading(true)
    action.setError(''); action.setNotice(null)
    try { setReview({ filename: file.name, plan: planStudentList(await readGrid(file), { courses: model.courses, blocks, students, loads: loadRows(data), rosterCounts }) }) }
    catch (failure) { action.setError(failure.message || 'The file could not be read.') } finally { setReading(false) }
  }
  const filterBlock=value=>{setFilters({block:value});list.current?.scrollIntoView({block:'start',behavior:'auto'})}
  const manage = student => directory.managed && writable && <span className="dean-row-actions">
    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(student)}>Edit</button>
    {student.status === 'suspended' ? <><button className="btn btn-ghost btn-sm" onClick={() => setConfirm({ student, next: 'active' })}>Reactivate</button><button className="btn btn-ghost btn-sm dean-danger-text" onClick={() => setConfirm({ student, next: 'removed' })}>Remove</button></>
      : <button className="btn btn-ghost btn-sm" onClick={() => setConfirm({ student, next: 'suspended' })}>Suspend</button>}
  </span>
  return <>

    <DeanCards items={[
      { label: 'Registered students', value: students.filter(s => s.status === 'active').length, icon: Users, tone: 'sky', onClick:clearFilters },
      { label: 'Block sections', value: homeBlocks.length, icon: Layers, tone: 'purple', onClick:()=>departmentInput.current?.focus() },
      { label: 'Irregular students', value: irregular.length, icon: Shuffle, tone: 'amber', onClick: () => setDetail('block:irregular') },
      { label: 'Suspended', value: students.filter(s => s.status === 'suspended').length, icon: UserX, tone: 'red', onClick: () => setFilters({department:'',q:'',year:'',block:'',status:'suspended'}) }]} />
    <DeanFeedback action={action} />{reading && <LoadingStatus label="Reading student list..." />}
    {!directory.managed && <p className="text-sm text-muted mb-16">{data.directoryError || 'Preview sample. Account changes need a signed-in Dean account.'}</p>}
    <div className="dean-toolbar student-directory-filters">
      <label className="academic-filter">Search students<input className="form-input" type="search" value={search} maxLength={200} onChange={event=>setFilters({q:event.target.value})} placeholder="Name, student number or email" /></label>
      <label className="academic-filter">Department<select ref={departmentInput} className="form-select" value={department} onChange={event=>setFilters({department:event.target.value,block:''})}><option value="">All departments</option>{department&&!departments.includes(department)&&<option value={department} disabled>Unavailable department</option>}{departments.map(name=><option key={name}>{name}</option>)}</select></label>
      <label className="academic-filter">Year level<select className="form-select" value={year} onChange={event=>setFilters({year:event.target.value,block:''})}><option value="">All year levels</option>{[1,2,3,4].map(y=><option key={y} value={y}>Year {y}</option>)}</select></label>
      <label className="academic-filter">Block section<select className="form-select" value={blockFilter} onChange={event=>setFilters({block:event.target.value})}><option value="">All block sections</option>{blockFilter&&!['irregular','unplaced',...blockOptions].includes(blockFilter)&&<option value={blockFilter} disabled>Unavailable block section</option>}{blockOptions.map(name=><option key={name}>{name}</option>)}<option value="irregular">Irregular students</option><option value="unplaced">Not placed</option></select></label>
      <label className="academic-filter">Status<select className="form-select" value={status} onChange={event=>setFilters({status:event.target.value})}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label>
      <div className="academic-actions">{directory.managed&&writable&&<><UploadButton label={<><FileUp size={15} aria-hidden="true" /> Upload student list</>} onFile={upload} disabled={Boolean(action.busy)||reading}/><button className="btn btn-primary btn-sm" onClick={()=>setEditing('new')}><UserPlus size={15} aria-hidden="true"/> Add student</button></>}</div>
    </div>
    {department&&<section className="student-department-sections" aria-label="Department block sections">
      <div className="student-directory-heading"><h2>{department} sections</h2>{blockFilter&&<button className="btn btn-ghost btn-sm" onClick={()=>filterBlock('')}>All blocks in this department</button>}</div>
      {[...new Set(shownBlocks.map(yearLabel))].map(label=><section className="dean-year-group" key={label} aria-label={label}><h3>{label}</h3><div className="academic-card-grid">{shownBlocks.filter(b=>yearLabel(b)===label).map(b=><button className="card dean-record-card student-section-card" key={b.id} onClick={()=>filterBlock(b.name)} aria-label={`Filter students in ${b.name}`} aria-pressed={blockFilter===b.name}><GlassIcon icon={Users} color="var(--sky-500)"/><strong>{b.name}</strong>{b.program&&<span className="text-sm text-muted">{b.program}</span>}<span>{b.students.length} registered student{b.students.length===1?'':'s'}</span></button>)}</div></section>)}
      {!shownBlocks.length&&<Empty>No block sections match this department and year level.</Empty>}
    </section>}
    <section ref={list} className="student-directory-list">
      <div className="student-directory-heading"><h2>Student list</h2><span className="text-sm text-muted" role="status">{filtered.length} matching student{filtered.length===1?'':'s'}</span>{(department||search||year||blockFilter||status)&&<button className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear filters</button>}<CsvButton headers={['Student number','Name','Email','Department','Year level','Block','Classes','Status']} rows={filtered.map(s=>[s.student_number,s.name,s.email,departmentLabel(s),s.year_level,placementLabel(s),classesOf(directory,s).map(c=>`${c.CourseCode} ${c.Block}`).join('; '),s.status])} name="students"/></div>
      {!block && !selected && <ResultsStatus results={results} />}
      <ActivityTable scores={scores} label="Student list" headers={['Student number','Name','Year','Block','Assessments taken','Materials opened','Status','Actions']} rows={visible.map(s=>{const a=activity(s);return [s.student_number||'—',<button key="name" className="dean-link" onClick={()=>setDetail(`student:${s.id}`)} aria-label={`View student ${s.name}`}>{s.name}</button>,s.year_level?`Year ${s.year_level}`:'—',isIrregular(s)?<span key="p" className="dean-tag dean-tag-reassign">Irregular</span>:s.block||'—',a.submissions,a.opens,<StatusBadge key="s" status={s.status}/>,manage(s)||'—']})} empty={students.length?'No student matches these filters.':'No student accounts yet. Upload the EduSuite student list or add a student.'}/>
      <Pager page={current} pages={pages} onPage={setPage} total={filtered.length} label="students"/>
    </section>
    {block && <DeanDialog title={block.name} subtitle={block.irregular ? 'Students who attend classes by subject instead of one block' : `${yearLabel(block)} · ${blockStudents.length} registered student${blockStudents.length === 1 ? '' : 's'} · ${block.courseIds.size} course offering${block.courseIds.size === 1 ? '' : 's'}`} icon={block.irregular ? Shuffle : Users} tone={block.irregular ? 'amber' : 'sky'} label={block.irregular ? 'Irregular students' : `Block ${block.name}`} onClose={() => setDetail(null)}>
      <div className="academic-filters"><CsvButton headers={['Student number', 'Name', 'Email', 'Year level', 'Classes']} rows={blockStudents.map(s => [s.student_number, s.name, s.email, s.year_level, classesOf(directory, s).map(c => `${c.CourseCode} ${c.Block}`).join('; ')])} name={block.irregular ? 'irregular-students' : `block-${block.name}`} /></div>
      {!selected && <ResultsStatus results={results} />}
      <ActivityTable scores={scores} headers={['Student number', 'Name', 'Year', ...(block.irregular ? ['Classes'] : []), 'Assessments taken', 'Materials opened', 'Status']} rows={blockStudents.map(s => { const a = activity(s); return [s.student_number, <button key="n" className="dean-link" onClick={() => setDetail(`student:${s.id}`)}>{s.name}</button>, s.year_level || '—', ...(block.irregular ? [classesOf(directory, s).map(c => `${c.CourseCode} · ${c.Block}`).join(', ') || 'No classes yet'] : []), a.submissions, a.opens, <StatusBadge key="s" status={s.status} />] })} empty={block.irregular ? 'No irregular students are recorded.' : 'No registered students in this block.'} />
    </DeanDialog>}
    {typeof detail === 'string' && (detail.startsWith('block:') && !block || detail.startsWith('student:') && !selected) && <DeanDialog title="Record unavailable" size="narrow" onClose={() => setDetail(null)}><Empty>This record is no longer in your authorized view. Close this dialog and choose a current record.</Empty></DeanDialog>}
    {selected && <StudentDialog scores={scores} student={selected} data={results.data} model={resultModel} results={results} directory={directory} actions={manage(selected)} onClose={() => setDetail(null)} />}
    {writable&&editing && <DeanAccountDialog role="student" account={editing === 'new' ? null : editing} blocks={blocks} action={action} onClose={() => setEditing(null)} />}
    {writable&&confirm && <ConfirmDialog title={confirm.next === 'suspended' ? 'Suspend student' : confirm.next === 'active' ? 'Reactivate student' : 'Remove student'} confirmLabel={confirm.next === 'suspended' ? 'Suspend' : confirm.next === 'active' ? 'Reactivate' : 'Remove account'} danger={confirm.next !== 'active'} busy={action.busy}
      onClose={() => setConfirm(null)} onConfirm={async () => {
        const name = confirm.student.name
        if (await action.run(confirm.next === 'suspended' ? 'Suspending' : confirm.next === 'active' ? 'Reactivating' : 'Removing', { action: 'account.status', id: confirm.student.id, status: confirm.next }, () => ({ text: confirm.next === 'suspended' ? `${name} is suspended and signed out.` : confirm.next === 'active' ? `${name} can sign in again.` : `${name} was removed from the student list and class lists.` }))) { setConfirm(null); if (confirm.next === 'removed') setDetail(null) }
      }}>
      {confirm.next === 'suspended' && <p><strong>{confirm.student.name}</strong> is signed out and cannot open materials or take assessments until reactivated. Class memberships and scores stay recorded.</p>}
      {confirm.next === 'active' && <p><strong>{confirm.student.name}</strong> can sign in again with their existing password.</p>}
      {confirm.next === 'removed' && <><p>Remove <strong>{confirm.student.name}</strong> ({confirm.student.student_number})? Their sign-in access is revoked and they leave every block and class list.</p><p className="text-sm text-muted">Submitted assessment attempts stay in the records. Uploading the student again restores the account.</p></>}
    </ConfirmDialog>}
    {writable&&review && <StudentReview review={review} action={action} onClose={() => setReview(null)} />}
  </>
}

const classesOf = (directory, student) => directory.irregular.filter(row => row.StudentID === student.student_number)

function ResultsStatus({ results }) {
  if (results.loading) return <LoadingStatus label="Loading results and opened materials..." />
  return results.error ? <p role="alert">{results.error} <button className="btn btn-secondary btn-sm" onClick={results.retry}>Retry</button></p> : null
}

function StudentDialog({ student, data, model, results, directory, actions, scores, onClose }) {
  const shown = value => results.loading ? '…' : results.error ? '—' : value
  const rows = studentCourseProgress(data, model, student.email), classes = classesOf(directory, student)
  const total = key => rows.reduce((sum, row) => sum + row[key], 0)
  const scored = rows.filter(row => row.average !== null), average = scored.length ? Math.round(scored.reduce((sum, row) => sum + row.average, 0) / scored.length) : null
  return <DeanDialog title={student.name} subtitle={`${student.student_number || 'No student number'} · ${student.year_level ? `Year ${student.year_level}` : 'Year not recorded'} · ${placementLabel(student)}`} icon={UserRound} tone="green" label={`Student ${student.name}`} onClose={onClose}
    footer={<>{actions}<button className="btn btn-secondary" onClick={onClose}>Close</button></>}>
    <dl className="dean-facts">
      <div><dt>Sign-in email</dt><dd>{student.email}</dd></div>
      <div><dt>Program</dt><dd>{student.program || 'Not recorded'}</dd></div>
      <div><dt>Status</dt><dd><StatusBadge status={student.status} /></dd></div>
      <div><dt>Last sign-in</dt><dd>{student.last_sign_in_at ? new Date(student.last_sign_in_at).toLocaleDateString() : 'Never'}</dd></div>
    </dl>
    <ResultsStatus results={results} />
    {scores && <div className="dean-mini-stats">
      <span><strong>{rows.length}</strong> course{rows.length === 1 ? '' : 's'}</span>
      <span><strong>{shown(total('opened'))}</strong> of {total('materials')} materials opened</span>
      <span><strong>{shown(total('taken'))}</strong> of {total('assessments')} assessments taken</span>
      <span><strong>{shown(percentText(average))}</strong> average raw score</span>
    </div>}
    <h3 className="dean-subhead">{scores ? 'Assessments and learning materials by course' : 'Courses and class blocks'}</h3>
    <ActivityTable scores={scores} headers={['Course', 'Block', 'Instructor', 'Materials opened', 'Assessments taken', 'Average raw score']} rows={rows.map(row => [`${row.code} — ${row.title}`, row.block || '—', row.instructor || '—', `${shown(row.opened)} / ${row.materials}`, `${shown(row.taken)} / ${row.assessments}${row.pending ? ` (${row.pending} awaiting review)` : ''}`, shown(percentText(row.average))])} empty="Not in any class list yet." />
    {isIrregular(student) && <><h3 className="dean-subhead">Irregular classes</h3><ActivityTable scores={scores} headers={['Course', 'Class block', 'In class list']} rows={classes.map(c => [c.CourseCode, c.Block, rows.some(r => r.code === c.CourseCode && r.block === c.Block) ? 'Yes' : 'Waiting for the instructor’s course'])} empty="No classes recorded. Upload the EduSuite list with the subjects this student attends." /></>}
    {scores && <p className="text-xs text-muted mt-16">Raw scores from EduPulse assessments, not official grades.</p>}
  </DeanDialog>
}

function StudentReview({ review, action, onClose }) {
  const { plan } = review
  const [view, setView] = useState('summary')
  const over = plan.blocks.filter(b => b.count + Math.max(0, b.existing - plan.students.filter(s => s.placement === 'block' && s.block === b.block && s.account !== 'new').length) > 35)
  const count = test => plan.students.filter(test).length
  const apply = async () => {
    const totals = { created: 0, updated: 0, linked: 0, restored: 0, regular: 0, irregular: 0 }, skipped = []
    const parts = chunk(plan.students, 100)
    for (const [index, part] of parts.entries()) {
      const result = await action.run(`Saving students (${index + 1}/${parts.length})`, { action: 'students.import', filename: review.filename, students: part.map(s => ({ student_number: s.student_number, surname: s.surname, first_name: s.first_name, middle_name: s.middle_name, email: s.email, year_level: s.year_level, program: s.program, password: s.password, placement: s.placement, ...(s.block ? { block: s.block } : {}), courses: s.courses.map(c => ({ course_code: c.course_code, ...(c.course_title ? { course_title: c.course_title } : {}), block: c.block })) })) })
      if (!result) return
      Object.keys(totals).forEach(key => { totals[key] += result[key] || 0 }); skipped.push(...(result.skipped || []))
    }
    action.setNotice({ text: `${review.filename}: ${totals.created} accounts created, ${totals.updated + totals.linked + totals.restored} updated, ${totals.regular} placed in blocks, ${totals.irregular} irregular.${skipped.length ? ` Skipped: ${skipped.slice(0, 5).map(s => `${s.student_number} (${s.reason})`).join('; ')}${skipped.length > 5 ? '…' : ''}` : ''} New students sign in with their student number address and their surname followed by @123.` })
    onClose()
  }
  const tabs = [['summary', 'Summary'], ['irregular', `Irregular (${count(s => s.placement === 'irregular')})`], ['all', `All students (${plan.students.length})`], ...(plan.rejected.length ? [['rejected', `Rejected rows (${plan.rejected.length})`]] : [])]
  return <DeanDialog title="Review student list upload" subtitle={`${review.filename} · header found on row ${plan.header}`} icon={FileUp} tone="green" onClose={onClose}
    footer={<><button className="btn btn-secondary" onClick={onClose} disabled={Boolean(action.busy)}>Cancel</button><button aria-busy={Boolean(action.busy)} className="btn btn-primary" onClick={apply} disabled={!plan.students.length || over.length > 0 || Boolean(action.busy)}>{Boolean(action.busy) && <Spinner />}{action.busy ? `${action.busy}…` : `Save ${plan.students.length} student${plan.students.length === 1 ? '' : 's'}`}</button></>}>
    {action.error && <p role="alert" className="connected-pulse-warning">{action.error}</p>}
    <div className="dean-review-counts">
      <span className="dean-tag dean-tag-new">New accounts: {count(s => s.account === 'new')}</span><span className="dean-tag dean-tag-unchanged">Existing: {count(s => s.account !== 'new')}</span>
      <span className="dean-tag">In blocks: {count(s => s.placement === 'block')}</span><span className="dean-tag dean-tag-reassign">Irregular: {count(s => s.placement === 'irregular')}</span>
      <span className="dean-tag">Not placed: {count(s => s.placement === 'none')}</span>{plan.rejected.length > 0 && <span className="dean-tag dean-tag-problem">Rejected rows: {plan.rejected.length}</span>}
    </div>
    {over.length > 0 && <p className="dean-warning" role="alert">{over.map(b => b.block).join(', ')} would exceed 35 active students. Split the block in EduSuite or correct the file, then upload again.</p>}
    <nav className="tabs academic-tabs mb-16" aria-label="Upload review views">{tabs.map(([id, title]) => <button key={id} className={`tab ${view === id ? 'active' : ''}`} aria-pressed={view === id} onClick={() => setView(id)}>{title}</button>)}</nav>
    {view === 'summary' && <Table headers={['Block', 'Students in this file', 'Already recorded in the block']} rows={plan.blocks.map(b => [b.block, b.count, b.existing])} empty="No student in this file has a single block section." />}
    {view === 'irregular' && <Table headers={['Student', 'Year', 'Why irregular', 'Classes (instructor)']} rows={plan.students.filter(s => s.placement === 'irregular').map(s => [`${s.name} (${s.student_number})`, s.year_level, s.reasons.join('; '), s.courses.map(c => `${c.course_code} · ${c.block}${c.instructor ? ` (${c.instructor})` : ' (not loaded yet)'}`).join(', ') || '—'])} empty="No irregular students were detected." />}
    {view === 'all' && <Table headers={['Student number', 'Name', 'Year', 'Placement', 'Account']} rows={plan.students.map(s => [s.student_number, s.name, s.year_level, s.placement === 'irregular' ? 'Irregular' : s.block || 'Not placed', s.account === 'new' ? 'New' : s.account === 'suspended' ? 'Existing (suspended)' : 'Existing'])} />}
    {view === 'rejected' && <Table headers={['Row', 'Reason']} rows={plan.rejected.map(r => [r.row, r.reason])} />}
    <p className="text-sm text-muted mt-16">Irregular students are detected from an Irregular mark, classes in more than one block, a year level that differs from the block, or subjects without a block. Nothing is saved until you choose Save.</p>
  </DeanDialog>
}
