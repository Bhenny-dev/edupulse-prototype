import { useEffect, useMemo, useRef, useState } from 'react'
import { Users, FolderPlus, Sparkles, Search, Info, Check, Undo2, Loader2, Paperclip, ExternalLink, MessageSquare, BookOpenCheck } from 'lucide-react'
import { mergeStudents } from '../../utils/rosterParser'
import { rankCourses } from '../../agents/operator'
import { Done } from './ActionParts'
import ClassChangeCard from './ClassChangeCard'
import ClassCommandCard, { ClassChoices } from './ClassCommandCard'
import ClassSourceCard from './ClassSourceCard'
import PulseToolAction from './PulseToolActions'
import SyllabusFollowups from './SyllabusFollowups'
import { SwitchKey } from '../ai/SavedKeyMenu'
import { AI_PROVIDER_RECOVERY_ERRORS } from '../../lib/aiProviderRecovery'
import { ROLE_TITLES } from '../../lib/authRoles'
import { keyName } from '../../lib/savedKeys'
import { approvedUploadScope, handOffUpload } from '../../lib/uploadHandoff'
import { useAcademicRecords } from '../../context/AcademicContext'
import { useWorkspace } from '../../context/WorkspaceContext'
import { instructorCourses, sameCourseCode } from '../../utils/instructorCourses'
import { isWritableLoadTerm, loadTerm } from '../../utils/loadTerms'
import { finishedMessage, syllabusFinishedWeeks } from '../../utils/finishedWeeks'
import { DEFAULT_QUESTIONS, draftTasks } from '../../utils/topicGeneration'

// Action cards for the Operator's proposals (src/agents/operator.js). A card that
// changes data shows exactly what will happen and runs only when the user presses
// its confirm button; afterwards it links to the page where the result is visible.

const STRENGTH = { named: 'Named in the file', strong: 'Strong match', possible: 'Possible match' }
const isExam = row => !row?.ilos && /examination/i.test(row?.assessments || '')
// A long address wraps after its "@", never inside the name or domain.
const Email = ({ value }) => { const at = value.indexOf('@'); return at > 0 ? <>{value.slice(0, at + 1)}<wbr />{value.slice(at + 1)}</> : value }

function CourseOptions({ catalog }) {
  const yours = catalog.filter(c => c.yours), others = catalog.filter(c => !c.yours)
  return <>
    <option value="">Choose a course…</option>
    {yours.length > 0 && <optgroup label="Your courses">{yours.map(c => <option key={c.code} value={c.code}>{c.code} — {c.title}</option>)}</optgroup>}
    <optgroup label={yours.length ? 'All curriculum courses' : 'Curriculum courses'}>{others.map(c => <option key={c.code} value={c.code}>{c.code} — {c.title}</option>)}</optgroup>
  </>
}

function RegisterCard({ proposal, ctx }) {
  const { roster, fileName } = proposal.attachment
  const [courseCode, setCourseCode] = useState(proposal.courseCode), [block, setBlock] = useState(proposal.block || '')
  const [state, setState] = useState({ status: 'pending' })
  const course = ctx.catalog.find(c => c.code === courseCode)
  const existing = ctx.registrations.find(r => r.courseCode === courseCode && r.blockSection === block.trim() && r.uploadedBy === ctx.userId)
  const preview = existing ? mergeStudents(existing.students || [], roster.students) : null
  async function confirm() {
    setState({ status: 'running' }); ctx.finishTicket?.(proposal.ticketId, 'working')
    try { setState({ status: 'done', result: await ctx.runRegister({ courseCode, courseTitle: course?.title || '', blockSection: block.trim(), students: roster.students, fileName }) }); ctx.finishTicket?.(proposal.ticketId) }
    catch (error) { setState({ status: 'error', message: error.message }); ctx.finishTicket?.(proposal.ticketId, 'error') }
  }
  async function undo() {
    setState(previous => ({ ...previous, undoing: true }))
    try {
      if (await ctx.undoRegister(state.result) === false) setState(previous => ({ ...previous, undoing: false, notice: 'This class list changed after confirmation. Its newer changes were preserved.' }))
      else setState({ status: 'undone' })
    } catch (error) { setState(previous => ({ ...previous, undoing: false, notice: error.message })) }
  }
  if (state.status === 'cancelled') return <p className="pulse-action-note">Registration cancelled. Nothing was changed.</p>
  if (state.status === 'undone') return <p className="pulse-action-note">Registration undone. The course roster is back to how it was.</p>
  if (state.status === 'done') {
    const { registration, added, already } = state.result
    return <Done actions={<><button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate('/student-monitoring?tab=students')}><ExternalLink size={13} /> Open course students</button><button type="button" className="btn btn-ghost btn-sm" disabled={state.undoing} onClick={undo}><Undo2 size={13} /> Undo</button></>}>
      <strong>Registered.</strong> {registration.courseCode} · {registration.blockSection} now lists {registration.studentCount} student{registration.studentCount === 1 ? '' : 's'} ({added} new{already ? `, ${already} already registered` : ''}). Source: {fileName}.
      {state.notice && <p role="status">{state.notice}</p>}
    </Done>
  }
  return <section className="pulse-action" aria-label={`Register class list ${fileName}`}>
    <header><Users size={15} aria-hidden="true" /><strong>Register students from {fileName}</strong></header>
    <p>{roster.students.length} students found ({roster.format}).</p>
    {roster.warnings.length > 0 && <ul className="pulse-action-warnings">{roster.warnings.map(w => <li key={w}>{w}</li>)}</ul>}
    <div className="pulse-action-fields">
      <label className="form-label">Course<select className="form-input" aria-label="Course to register" value={courseCode} onChange={e => setCourseCode(e.target.value)}><CourseOptions catalog={ctx.catalog} /></select></label>
      <label className="form-label">Block section<input className="form-input" aria-label="Block section" value={block} maxLength={20} placeholder="e.g. BSIT-1A" onChange={e => setBlock(e.target.value.toUpperCase())} /></label>
    </div>
    <div className="pulse-action-table"><table><thead><tr><th scope="col">Student ID</th><th scope="col">Name</th><th scope="col">Email</th></tr></thead>
      <tbody>{roster.students.slice(0, 5).map(s => <tr key={`${s.StudentID}-${s.Name}`}><td>{s.StudentID || '—'}</td><td>{s.Name}</td><td>{s.Email ? <Email value={s.Email} /> : '—'}</td></tr>)}</tbody></table>
      {roster.students.length > 5 && <small>and {roster.students.length - 5} more</small>}</div>
    <p className="pulse-action-note">{!courseCode || !block.trim() ? 'Choose the course and block to see what will change.' : preview ? `${courseCode} · ${block.trim()} already lists ${existing.studentCount} students: ${preview.added} new will be added and ${preview.already} already registered will be kept once.` : `This adds a new class list for ${courseCode} · ${block.trim()} to Student Monitoring → Students.`}</p>
    {state.status === 'error' && <p role="alert" className="connected-pulse-warning">{state.message}</p>}
    <div className="ai-actions">
      <button type="button" className="btn btn-primary btn-sm" disabled={!courseCode || !block.trim() || state.status === 'running'} onClick={confirm}>{state.status === 'running' ? <Loader2 size={13} className="spin" /> : <Check size={13} />} Register {roster.students.length} students</button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setState({ status: 'cancelled' }); ctx.finishTicket?.(proposal.ticketId, 'stopped') }}>Cancel</button>
    </div>
  </section>
}

function FileCard({ proposal, ctx }) {
  const { attachment } = proposal
  const lexical = useMemo(() => rankCourses(attachment.text, ctx.catalog, { fileName: attachment.fileName }), [attachment, ctx.catalog])
  const [open, setOpen] = useState(!proposal.compact)
  const [courseCode, setCourseCode] = useState(proposal.courseCode || lexical[0]?.code || '')
  // Once the user picks a course, a later ranking never changes it.
  const choose = code => setCourseCode(code)
  const [title, setTitle] = useState(attachment.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120))
  const [state, setState] = useState({ status: 'pending' })
  const top = lexical[0]
  async function confirm() {
    setState({ status: 'running' }); ctx.finishTicket?.(proposal.ticketId, 'working')
    try { setState({ status: 'done', result: await ctx.runFile({ attachment, courseCode, title: title.trim() }) }); ctx.finishTicket?.(proposal.ticketId) }
    catch (error) { setState({ status: 'error', message: error.message }); ctx.finishTicket?.(proposal.ticketId, 'error') }
  }
  if (state.status === 'cancelled') return <p className="pulse-action-note">Not added. The file stays only in this conversation.</p>
  if (state.status === 'done') {
    const r = state.result
    return <Done actions={<>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.ask(`Summarize “${r.title}” and list its key points.`, { documentIds: [r.id], task: 'summarize', label: r.title })}><MessageSquare size={13} /> Ask about it</button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.ask(`Make a study guide from “${r.title}”: key terms, main ideas and three self-check questions, with citations.`, { documentIds: [r.id], task: 'draft', label: r.title })}><BookOpenCheck size={13} /> Make a study guide</button>
      </>}>
      {r.duplicate ? <><strong>Already in your library.</strong> “{r.title}” was indexed before; nothing was added.</> : <><strong>Added to your knowledge library.</strong> “{r.title}” · {r.chunks} passage{r.chunks === 1 ? '' : 's'}{r.pages ? ` from ${r.pages} page${r.pages === 1 ? '' : 's'}` : ''}{r.course ? `, filed under ${r.course}` : ''}. Pulse cites it by title{r.pages ? ' and page' : ''}.</>}
      {r.originalRetained===true&&<p>The original file is available from its citations.</p>}
      {r.originalRetained===false&&<p>This library entry contains searchable text. Its original file is unavailable from citations.</p>}
    </Done>
  }
  if (!open) return <div className="pulse-action pulse-action-compact"><FolderPlus size={14} aria-hidden="true" /><span>Keep <strong>{attachment.fileName}</strong> for later?{top ? <> Suggested course: <strong>{top.code}</strong> ({STRENGTH[top.strength].toLowerCase()}).</> : ''}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>Review and add</button></div>
  return <section className="pulse-action" aria-label={`Add ${attachment.fileName} to a course`}>
    <header><FolderPlus size={15} aria-hidden="true" /><strong>Add {attachment.fileName} to your knowledge library</strong></header>
    <fieldset className="pulse-action-courses"><legend>Which course is it for?</legend>
      {lexical.length === 0 && <p className="pulse-action-note">No course matched the file’s words. Choose one below, or add it without a course.</p>}
      {lexical.map(entry => <label key={entry.code} className={courseCode === entry.code ? 'is-selected' : ''}>
        <input type="radio" name={`course-${attachment.fileName}`} checked={courseCode === entry.code} onChange={() => choose(entry.code)} />
        <span><strong>{entry.code} — {entry.title}</strong> <em className={`pulse-match is-${entry.strength}`}>{STRENGTH[entry.strength]}</em>{entry.yours && <em className="pulse-match">Your course</em>}
          {entry.matched.length > 0 && <small>Matches {entry.matched.slice(0, 4).map(m => `“${m.word}” (${m.where})`).join(', ')}</small>}</span>
      </label>)}
      <label className="form-label">Another course<select className="form-input" aria-label="Another course" value={lexical.some(e => e.code === courseCode) ? '' : courseCode} onChange={e => choose(e.target.value)}><CourseOptions catalog={ctx.catalog} /></select></label>
      <small>Ranked by keyword matches from the file against course titles, outcomes and syllabus topics. Matched words show where they appear.</small>
    </fieldset>
    <label className="form-label">Title<input className="form-input" aria-label="Document title" value={title} maxLength={140} onChange={e => setTitle(e.target.value)} /></label>
    <p className="pulse-action-note">{courseCode ? `Saved as “${courseCode} · ${title.trim() || 'Untitled'}” so answers about ${courseCode} can cite it.` : `Saved as “${title.trim() || 'Untitled'}” with no course.`}</p>
    {state.status === 'error' && <p role="alert" className="connected-pulse-warning">{state.message}</p>}
    <div className="ai-actions">
      <button type="button" className="btn btn-primary btn-sm" disabled={!title.trim() || state.status === 'running'} onClick={confirm}>{state.status === 'running' ? <Loader2 size={13} className="spin" /> : <Check size={13} />} {courseCode ? `Add to library under ${courseCode}` : 'Add to library'}</button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setState({ status: 'cancelled' }); ctx.finishTicket?.(proposal.ticketId, 'stopped') }}>Cancel</button>
    </div>
  </section>
}

function GenerateCard({ proposal, ctx }) {
  const course = ctx.catalog.find(c => c.code === proposal.courseCode)
  const syllabus = course?.syllabus
  const academic = useAcademicRecords()
  const finished = useMemo(() => syllabusFinishedWeeks(academic.data, ctx.userId, syllabus), [academic.data, ctx.userId, syllabus])
  const teaching = (syllabus?.courseOutline || []).filter(row => !isExam(row)), weeks = teaching.filter(row => !finished.has(row.week))
  const itemsFor = week => Object.values(ctx.content).filter(item => item.syllabusId === syllabus?.id && item.week === week)
  const [week, setWeek] = useState(() => weeks.some(r => r.week === proposal.week) ? proposal.week : (weeks.find(r => !itemsFor(r.week).length) || weeks[0])?.week)
  const [state, setState] = useState({ status: 'pending' })
  const [types, setTypes] = useState({ material: true, assessment: true })
  const controller = useRef(null), generate = useRef(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => { if (state.switched) generate.current?.focus() }, [state])
  // After a switch the card shows what is still missing, also when a part was saved before the key failed.
  const keySwitched = key => setState({ status: 'pending', message: `“${keyName(key)}” is now in use. Generate the drafts that are still missing.`, switched: true })
  if (!syllabus || syllabus.status !== 'active' || !teaching.length) return <section className="pulse-action" aria-label="Generate courseware">
    <header><Info size={15} aria-hidden="true" /><strong>{proposal.courseCode} cannot be generated yet</strong></header>
    <p className="pulse-action-note">{syllabus ? `The ${proposal.courseCode} syllabus in your workspace is ${syllabus.status.replace(/_/g, ' ')}.` : `There is no ${proposal.courseCode} syllabus in your workspace.`} Courseware is generated from the course outline of an active syllabus.</p>
    <div className="ai-actions"><button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(syllabus ? '/syllabus?tab=mine' : '/syllabus?tab=builder')}><ExternalLink size={13} /> {syllabus ? 'Open My Syllabus' : 'Open Syllabus Builder'}</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => ctx.chat(proposal.request)}>Draft in chat instead</button></div>
  </section>
  const row = weeks.find(r => r.week === week)
  const missing = row ? draftTasks({ syllabi: [syllabus], content: ctx.content }, syllabus, [week], finished) : []
  const tasks = missing.map(task => ({ ...task, material: task.material && types.material, assessment: task.assessment && types.assessment })).filter(task => task.material || task.assessment)
  const count = type => { const total = missing.filter(task => task[type]).length; return `${total} ${type === 'material' ? 'teaching material' : 'assessment'}${total === 1 ? '' : 's'}` }
  async function confirm(limited = false) {
    controller.current = new AbortController()
    const { signal } = controller.current
    setState({ status: 'running' }); ctx.finishTicket?.(proposal.ticketId, 'working')
    const onStatus = message => { if (!signal.aborted) setState({ status: 'running', message }) }
    try { setState({ status: 'done', result: await ctx.runGenerate({ syllabus, week, tasks, finished, limited, request: proposal.request, onStatus }, signal) }); ctx.finishTicket?.(proposal.ticketId) }
    catch (error) { setState(signal.aborted ? { status: 'pending', message: 'Generation stopped. Nothing was saved.' } : { status: 'error', message: error.message, needsSource: error.needsSource, code: error.code }) }
  }
  if (state.status === 'cancelled') return <p className="pulse-action-note">Generation cancelled. Nothing was changed.</p>
  if (state.status === 'done') {
    const r = state.result
    return <>
      <Done actions={<button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(r.path)}><ExternalLink size={13} /> Review in Course</button>}>
        <strong>{r.saved} draft{r.saved === 1 ? '' : 's'} saved for your review</strong> in {syllabus.courseCode}, Week {week}: {r.titles.join('; ')}.{r.problem && ` ${r.problem}`}
      </Done>
      {AI_PROVIDER_RECOVERY_ERRORS.has(r.code) && <SwitchKey onSwitched={keySwitched} />}
    </>
  }
  if (!weeks.length) return <p className="pulse-action-note">Every teaching week of {syllabus.courseCode} is finished, so there is nothing left to draft.</p>
  return <section className="pulse-action" aria-label="Generate courseware">
    <header><Sparkles size={15} aria-hidden="true" /><strong>Generate courseware drafts for {syllabus.courseCode}</strong></header>
    <label className="form-label">Week<select className="form-input" aria-label="Week to generate" disabled={state.status === 'running'} value={week ?? ''} onChange={e => setWeek(Number(e.target.value))}>{weeks.map(r => <option key={r.week} value={r.week}>Week {r.week}{itemsFor(r.week).length ? ' (has content)' : ''}</option>)}</select></label>
    {row && <blockquote className="pulse-action-source"><small>Source: {syllabus.courseCode} syllabus{syllabus.version ? ` v${syllabus.version}` : ''} · Active{syllabus.sample ? ' · sample record' : ''} · Course Outline, Week {row.week}</small>
      <p><strong>Topics:</strong> {(row.contents || []).filter(Boolean).join('; ') || 'not set'}</p>
      {row.ilos && <p><strong>Learning outcomes:</strong> {row.ilos}</p>}
      {row.activities && <p><strong>Activities:</strong> {row.activities}</p>}
      {row.assessments && <p><strong>Assessments:</strong> {row.assessments}</p>}</blockquote>}
    {finished.has(proposal.week) && <p className="pulse-action-note" role="note">{finishedMessage([proposal.week])} Choose another week.</p>}
    <div className="pulse-action-choices">{[['material', 'Teaching materials'], ['assessment', 'Assessments']].map(([type, label]) => <label key={type}><input type="checkbox" checked={types[type]} disabled={state.status === 'running'} onChange={event => setTypes(previous => ({ ...previous, [type]: event.target.checked }))} /> {label}</label>)}</div>
    <p className="pulse-action-note">{missing.some(task => task.material || task.assessment) ? `This week still lacks ${count('material')} and ${count('assessment')}. Pulse writes each teaching material from the syllabus topic and its readable references, then up to ${DEFAULT_QUESTIONS} questions from that material. Everything is saved as a draft for your review, and nothing you already saved is replaced.` : 'Every topic of this week already has a teaching material and an assessment.'}</p>
    {state.status === 'pending' && state.message && <p role="status" className="pulse-action-note">{state.message}</p>}
    {state.status === 'error' && <p role="alert" className="connected-pulse-warning">{state.message}</p>}
    {state.status === 'error' && AI_PROVIDER_RECOVERY_ERRORS.has(state.code) && <SwitchKey onSwitched={keySwitched} />}
    <div className="ai-actions">
      {state.status === 'error' && state.needsSource && <button type="button" className="btn btn-primary btn-sm" onClick={() => void confirm(true)}>Generate from what is available</button>}
      {state.status === 'running'
        ? <><span role="status"><Loader2 size={13} className="spin" /> {state.message || `Generating Week ${week} with the connected provider…`}</span><button type="button" className="btn btn-secondary btn-sm" onClick={() => controller.current?.abort()}>Stop</button></>
        : <><button ref={generate} type="button" className="btn btn-primary btn-sm" disabled={!tasks.length} onClick={() => void confirm()}><Check size={13} /> Generate Week {week} drafts</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.chat(proposal.request)}>Draft in chat instead</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setState({ status: 'cancelled' }); ctx.finishTicket?.(proposal.ticketId, 'stopped') }}>Cancel</button></>}
    </div>
  </section>
}

function SearchResults({ proposal, ctx }) {
  const groups = [...new Set(proposal.results.map(r => r.group))]
  return <section className="pulse-action" aria-label="Search results">
    <header><Search size={15} aria-hidden="true" /><strong>Results for “{proposal.query}”</strong></header>
    {!proposal.results.length && <p className="pulse-action-note">No matching student, course, courseware or library title.{proposal.fallbackToChat ? ' Searching inside your documents instead.' : ''}</p>}
    {groups.map(group => <div key={group} className="pulse-action-results"><h5>{group}</h5><ul>{proposal.results.filter(r => r.group === group).map(hit => <li key={`${hit.title}-${hit.detail}`}>
      <div><strong>{hit.title}</strong>{hit.detail && <span>{hit.detail}</span>}<small>Source: {hit.source}</small></div>
      <div className="ai-actions">{hit.documentId && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.ask(`Summarize “${hit.title}” and list its key points.`, { documentIds: [hit.documentId], task: 'summarize', label: hit.title })}><MessageSquare size={13} /> Ask about it</button>}
        {hit.path && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(hit.path)} aria-label={`Open ${hit.title}`}><ExternalLink size={13} /> Open</button>}</div>
    </li>)}</ul></div>)}
  </section>
}

function Notice({ proposal, ctx }) {
  return <section className="pulse-action pulse-action-notice" aria-label="Pulse note">
    <p><Info size={14} aria-hidden="true" /> {proposal.text}</p>
    {(proposal.attach || proposal.path) && <div className="ai-actions">
      {proposal.attach && <button type="button" className="btn btn-primary btn-sm" onClick={ctx.attach}><Paperclip size={13} /> Attach a file</button>}
      {proposal.path && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(proposal.path)}><ExternalLink size={13} /> {proposal.pathLabel || 'Open'}</button>}
    </div>}
  </section>
}

function StudyOptions({ proposal, ctx }) {
  const names = proposal.attachments.map(a => a.fileName).join(', ')
  return <section className="pulse-action" aria-label="Use the attached file">
    <header><BookOpenCheck size={15} aria-hidden="true" /><strong>Or use {names} now</strong></header>
    <p className="pulse-action-note">Answers quote and cite the file.</p>
    <div className="ai-actions">
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.study(`Summarize ${names} and list its key points.`, proposal.attachments, 'summarize')}>Summarize it</button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.study(`Make a study guide from ${names}: key terms, main ideas and three self-check questions.`, proposal.attachments, 'draft')}>Make a study guide</button>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.study(`Write five practice questions with explanations from ${names} to check my understanding.`, proposal.attachments, 'draft')}>Make practice questions</button>
    </div>
  </section>
}

const accountDetail = account => [ROLE_TITLES[account.role], account.student_number || account.email, account.year_level ? `Year ${account.year_level}` : ''].filter(Boolean).join(' · ')

// Several accounts fit the name Pulse was given: the System Admin picks one, then its view opens.
function AccountChoices({ proposal, ctx }) {
  const [opening, setOpening] = useState(''), [error, setError] = useState('')
  const open = async account => {
    setOpening(account.id); setError('')
    try { await ctx.openAccount(account) }
    catch (failure) { setError(failure.message); setOpening('') }
  }
  return <section className="pulse-action" aria-label="Matching accounts">
    <p className="pulse-action-note">{proposal.text}</p>
    <div className="pulse-action-results"><ul>{proposal.accounts.map(account => <li key={account.id}>
      <div><strong>{account.name}</strong><span>{accountDetail(account)}</span>{account.program && <small>{account.program}</small>}</div>
      <div className="ai-actions"><button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(opening)} onClick={() => void open(account)} aria-label={`Open ${account.name}`}>{opening === account.id ? <Loader2 size={13} className="spin" /> : <ExternalLink size={13} />} Open view</button></div>
    </li>)}</ul></div>
    {error && <p className="pulse-action-note" role="alert">{error}</p>}
  </section>
}

/** A syllabus file goes to My Syllabus' approved intake, which reads it, shows the extracted outline and saves it
 *  only after the instructor confirms it is the approved copy. */
function ApprovedSyllabusCard({ proposal, ctx }) {
  const scope = approvedUploadScope(ctx.user)
  const file = ctx.fileFor?.(proposal.attachment)
  const open = async () => {
    if (!scope) return
    await ctx.navigate('/syllabus?tab=mine&upload=approved', undefined, 'Syllabus → My Syllabus')
    if (file) handOffUpload(scope, file)
  }
  return <section className="pulse-action" aria-label="Approved syllabus">
    <p>{proposal.attachment.fileName} reads as the syllabus{proposal.courseCode ? ` for ${proposal.courseCode}` : ''}. The approved syllabus intake shows its extracted outline; nothing is saved until you confirm it is the approved copy.</p>
    <div className="ai-actions"><button className="btn btn-primary btn-sm" disabled={!scope} onClick={open}>{file ? 'Review in the approved syllabus intake' : 'Open the approved syllabus intake'}</button></div>
    {!file && <p className="pulse-action-note">This conversation no longer holds the file. Upload it again in the intake.</p>}
  </section>
}

function RegistrarRegisterCard({ attachment, ctx }) {
  const { loaded, data, command } = useAcademicRecords()
  const workspace = useWorkspace()
  const { classList: report, fileName, roster } = attachment
  const [selection, setSelection] = useState(''), [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(''), [error, setError] = useState('')
  const lock = useRef(false)
  const choices = useMemo(() => loaded && ctx.role === 'instructor' ? instructorCourses(data, ctx.userId, workspace.syllabi).flatMap(course => {
    const term = loadTerm(course.academicYear, course.semester)
    if (!course.assignmentKey || !sameCourseCode(course.code, report.courseCode) || !isWritableLoadTerm(term)) return []
    if ((report.academicYear && course.academicYear !== report.academicYear) || (report.semester && term !== loadTerm(course.academicYear, report.semester))) return []
    const semester = term.split('|')[1]
    return course.blocks.map(block => ({ course, block, semester, key: JSON.stringify([course.assignmentKey, block]) }))
  }) : [], [ctx.role, ctx.userId, data, loaded, report, workspace.syllabi])
  const selected = choices.find(choice => choice.key === selection)
  const ready = selected && roster.students.length && !workspace.loading && !workspace.saving && !workspace.dirty
  const confirm = async () => {
    if (!ready || lock.current) return
    lock.current = true
    setBusy(true); setError('')
    try {
      const { block, course } = selected
      const saved = await command({ operation: 'class-list', assignment: course.assignmentKey, revision: workspace.revision, block, filename: fileName, mode: 'append', students: roster.students.map(student => ({ StudentID: student.StudentID })) })
      setReceipt(`${course.code} ${block}: ${saved.students} registered students saved.`)
      await workspace.refresh()
    } catch (failure) { setError(failure.message) }
    finally { lock.current = false; setBusy(false) }
  }
  return <section className="pulse-action" aria-label="Register registrar class list">
    <p><strong>{report.label}</strong> · {roster.students.length} enrolled · {fileName}</p>
    {receipt ? <p role="status">{receipt}</p> : <>
      {roster.warnings.map(warning => <p key={warning} className="pulse-action-note">{warning}</p>)}
      {choices.length ? <label className="form-label">Assigned block<select className="form-input" value={selection} onChange={event => setSelection(event.target.value)} disabled={busy}>
        <option value="">Choose a block section</option>
        {choices.map(({ key, course, block, semester }) => <option value={key} key={key}>{course.code} · {block} · {semester} {course.academicYear}</option>)}
      </select></label> : <p className="pulse-action-note">{loaded ? 'There is no assigned block for this course and term.' : 'Reading assigned blocks…'}</p>}
      <button type="button" className="btn btn-primary btn-sm" disabled={!ready || busy} onClick={confirm}>{busy ? 'Registering…' : `Register ${roster.students.length} students`}</button>
      {error && <p role="alert" className="connected-pulse-warning">{error}</p>}
    </>}
  </section>
}

export default function PulseAction({ proposal, ctx }) {
  if (proposal.type === 'confirm-navigation') return <section className="pulse-action"><p>{proposal.text}</p><button className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(proposal.path, proposal.viewRole)}>Open {proposal.label}</button></section>
  if(['syllabus-followups','open-editable-syllabus'].includes(proposal.type))return <SyllabusFollowups proposal={proposal} ctx={ctx}/>
  if (['guide', 'syllabus-import', 'editor-edit', 'roster-edit', 'recall','teaching-load-import','class-list-import'].includes(proposal.type)) return <PulseToolAction proposal={proposal} ctx={ctx} />
  if (proposal.type === 'approved-syllabus') return <ApprovedSyllabusCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'register') return proposal.attachment.classList ? <RegistrarRegisterCard attachment={proposal.attachment} ctx={ctx} /> : <RegisterCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'file') return <FileCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'generate-week') return <GenerateCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'class-command') return <ClassCommandCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'class-change') return <ClassChangeCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'class-source') return <ClassSourceCard proposal={proposal} ctx={ctx} />
  if (proposal.type === 'class-choices') return <ClassChoices proposal={proposal} ctx={ctx} />
  if (proposal.type === 'search') return <SearchResults proposal={proposal} ctx={ctx} />
  if (proposal.type === 'study') return <StudyOptions proposal={proposal} ctx={ctx} />
  if (proposal.type === 'navigate') return <p className="pulse-action-note" role="status">Opened <strong>{proposal.label}</strong>.</p>
  if (proposal.type === 'account-choices') return <AccountChoices proposal={proposal} ctx={ctx} />
  return <Notice proposal={proposal} ctx={ctx} />
}
