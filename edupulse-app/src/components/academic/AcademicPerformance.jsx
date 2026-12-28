import { LoadingStatus } from '../ui/LoadingFeedback'
import { useLocation, useSearchParams } from 'react-router-dom'
import InstructorRoster from './InstructorRoster'
import { useState } from 'react'
import { BarChart, Bar, LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { Panel, Empty, KPIs, Table, CsvButton, CourseFilter, useAcademicTabs } from './AcademicUI'
import { PagedTable } from './DeanCommon'
import { assessmentSummary, attemptLookup, axisLabels, gridLines, currentAttempts, enrollmentLookup, filterAcademic, learnerRows, percent, topicSummary, wideTable } from './academicData'
import ModalLayer from '../ui/ModalLayer'
import TopicMastery from './TopicMastery'
import AttemptReview from './AttemptReview'
import ItemAnalysis from './ItemAnalysis'
import { useWorkspace } from '../../context/WorkspaceContext'
import { useAcademicRecords } from '../../context/AcademicContext'

const tip = { background: 'var(--white)', color: 'var(--gray-800)', border: '1px solid var(--gray-200)', borderRadius: 8 }
const tick = { fill: 'var(--gray-600)', fontSize: 11 }
const short = (text, max = 24) => text.length > max ? `${text.slice(0, max - 1)}…` : text
export function AcademicReminders({data}) {
 const {command}=useAcademicRecords()
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const remind=async publication=>{setBusy(true);setError('');try{const result=await command({operation:'remind',publication});setMessage(`${result.sent} in-app reminders saved. Completed/opened items and reminders sent in the last day were excluded.`)}catch(failure){setError(failure.message)}finally{setBusy(false)}}
 return <Panel title="Remind about missing work"><p className="text-sm text-muted mb-16">Sends an in-app notice to enrolled student accounts with no current attempt or material open. Confirm the item before sending.</p>{busy&&<LoadingStatus label="Sending reminders..." />}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}<Table headers={['Publication','Due','Action']} rows={data.publications.filter(item=>item.active).map(item=>[item.title,item.due_at?new Date(item.due_at).toLocaleString():'No deadline',<button key={item.id} className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>remind(item.id)}>Confirm reminder</button>])}/></Panel>
}
/** More points than this cannot be told apart, and drawing them locks the browser. */
const HISTORY_POINTS = 500
export function ScoreCharts({ data, historyData=data }) {
  const summary = assessmentSummary(data).filter(item => item.score !== null).map(item => ({ ...item, name: short(item.label, 14) }))
  const history = [...historyData.attempts].filter(item => item.max_score > 0 && item.grading_status!=='pending_review').sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)).map(item => ({ name: new Date(item.submitted_at).toLocaleDateString(), score: percent(item.score, item.max_score) }))
  return <div className="academic-grid">
    <Panel title="Assessment score radar">
      <p className="text-sm text-muted mb-16">Average raw score per current published assessment. Unanswered assessments are excluded. This is assessment coverage, not inferred topic mastery.</p>
      {wideTable(summary.length) ? <Empty>{summary.length} scored assessments match. Choose a course to compare them on the radar.</Empty> : summary.length >= 3 ? <div role="img" aria-label={`Assessment score radar: ${summary.map(item => `${item.label} ${item.score}%`).join(', ')}`}><ResponsiveContainer width="100%" height={290}><RadarChart data={summary} outerRadius="50%"><PolarGrid stroke="var(--gray-200)" /><PolarAngleAxis dataKey="name" tick={tick} /><PolarRadiusAxis domain={[0, 100]} tick={tick} /><Radar name="Raw score (%)" dataKey="score" stroke="var(--sky-500)" fill="var(--sky-500)" fillOpacity={0.22} isAnimationActive={false} /><Tooltip contentStyle={tip} labelFormatter={(_, payload) => payload[0]?.payload.label || ''} /></RadarChart></ResponsiveContainer></div> : <Empty>At least three scored assessments are needed for a meaningful radar. {summary.length} available.</Empty>}
    </Panel>
    <Panel title="Assessment history">
      <p className="text-sm text-muted mb-16">Each point is a saved attempt, ordered by submission time. Retained earlier versions remain in history.</p>
      {history.length > HISTORY_POINTS ? <Empty>{history.length.toLocaleString()} attempts match. Choose a course, a block or shorter dates to see their history.</Empty> : history.length ? <div role="img" aria-label="Recorded assessment scores over time"><ResponsiveContainer width="100%" height={290}><LineChart data={history}><CartesianGrid stroke="var(--gray-200)" strokeDasharray="3 3" {...gridLines(history.length)} /><XAxis dataKey="name" tick={tick} {...axisLabels(history.length)} /><YAxis domain={[0, 100]} tick={tick} /><Tooltip contentStyle={tip} /><Line name="Raw score (%)" type="linear" dataKey="score" stroke="var(--sky-500)" strokeWidth={2} connectNulls={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div> : <Empty>No assessment attempts recorded.</Empty>}
    </Panel>
  </div>
}
export function CoverageChart({ data, material = false, completion = false }) {
  const opens = new Map()
  if (material) for (const access of data.accesses) opens.set(access.publication_id, (opens.get(access.publication_id) || 0) + 1)
  const values = material ? data.publications.filter(item => item.active && item.type !== 'assessment').map(item => ({ name: short(item.title), value: opens.get(item.id) || 0 })) : assessmentSummary(data).map(item => ({ name: short(item.label), value: completion ? item.completion : item.score }))
  return values.length ? <div role="img" aria-label={material ? 'Recorded material opens by publication' : completion ? 'Current assessment submission rate against confirmed roster' : 'Average raw assessment scores'}><ResponsiveContainer width="100%" height={280}><BarChart data={values}><CartesianGrid stroke="var(--gray-200)" strokeDasharray="3 3" {...gridLines(values.length)} /><XAxis dataKey="name" tick={tick} {...axisLabels(values.length)} /><YAxis domain={material ? [0, 'auto'] : [0, 100]} allowDecimals={false} tick={tick} /><Tooltip contentStyle={tip} /><Bar name={material ? 'Recorded opens' : completion ? 'Submitted (%)' : 'Raw score (%)'} dataKey="value" fill="var(--sky-500)" radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <Empty>No published {material ? 'materials' : 'assessments'} match this view.</Empty>
}
export function Attempts({ data, isStudent }) {
  const publications = new Map(data.publications.map(item => [item.id, item])), codes = new Map(data.courses.map(course => [course.id, course.course_code]))
  const names = new Map()
  for (const entry of data.enrollments) if (!names.has(entry.student_email)) names.set(entry.student_email, entry.display_name)
  const headers = ['Course', 'Assessment', ...(!isStudent ? ['Student account'] : []), 'Raw score', 'Submitted', 'Version', 'Marking']
  const rows = data.attempts.map(item => {
    const pub = publications.get(item.publication_id)
    return [codes.get(pub?.course_id) || 'Retained course', pub?.title || 'Retained assessment', ...(!isStudent ? [names.get(item.student_email) || item.student_email || 'Retained student account'] : []), `${item.score}/${item.max_score}`, new Date(item.submitted_at).toLocaleString(), pub && String(pub.source_version) === String(item.source_version) ? 'Current' : 'Earlier version', item.grading_status==='pending_review'?'Awaiting instructor marking':'Graded']
  })
  return <Panel title="Recorded assessment attempts" actions={<CsvButton headers={headers} rows={rows} name="assessment-scores" />}><PagedTable label="attempts" headers={headers} rows={rows} empty="No assessment attempts recorded." /><p className="text-sm text-muted mt-16">Objective items are scored on the server. These are raw assessment results; EduPulse does not calculate official grades or infer risk.</p></Panel>
}
export function MaterialAccess({ data, isStudent }) {
  const materials = data.publications.filter(item => item.active && item.type !== 'assessment')
  const enrolled = enrollmentLookup(data), titles = new Map(data.publications.map(item => [item.id, item.title]))
  const opened = new Set(data.accesses.map(access => `${access.publication_id}\0${access.student_email?.toLowerCase()}`))
  const learners = isStudent ? [] : learnerRows(data), wide = !isStudent && wideTable(materials.length)
  const read = (item, learner) => opened.has(`${item.id}\0${learner.student_email.toLowerCase()}`), nameOf = learner => learner.display_name || learner.student_email
  const learnerRow = learner => [nameOf(learner), ...materials.map(item => !enrolled(item.course_id, learner.student_email) ? 'Not enrolled' : read(item, learner) ? 'Opened' : 'No recorded open')]
  const totalRow = learner => { const mine = materials.filter(item => enrolled(item.course_id, learner.student_email)); return [nameOf(learner), `${mine.filter(item => read(item, learner)).length} of ${mine.length}`] }
  const rows = isStudent ? materials.map(item => [item.title, `Week ${item.week}`, data.accesses.find(access => access.publication_id === item.id)?.first_opened_at ? 'Opened' : 'Not opened']) : learners.length ? () => learners.map(learnerRow) : []
  const headers = isStudent ? ['Material', 'Week', 'Status'] : ['Student', ...materials.map(item => item.title)]
  return <><Panel title="Learning Material Access" actions={<CsvButton headers={headers} rows={rows} name="material-access" />}><p className="text-sm text-muted mb-16">A recorded open confirms the first access. It does not measure time spent or completion of the reading.{wide ? ' Choose a course to see each material.' : ''}</p><PagedTable label={isStudent ? 'materials' : 'students'} headers={wide ? ['Student', 'Materials opened'] : headers} rows={!materials.length ? [] : isStudent ? rows : learners.map(learner => () => (wide ? totalRow : learnerRow)(learner))} /></Panel><Panel title="Material access chart"><CoverageChart data={data} material /></Panel><Panel title="Recorded material access"><PagedTable label="opens" headers={['Material', ...(!isStudent ? ['Student'] : []), 'First opened']} rows={data.accesses.map(item => [titles.get(item.publication_id) || 'Retained material', ...(!isStudent ? [item.student_email || 'Retained student account'] : []), new Date(item.first_opened_at).toLocaleString()])} empty="No material opens recorded." /></Panel></>
}
export function ScoreMatrix({ data, onStudent }) {
  const assessments = data.publications.filter(item => item.active && item.type === 'assessment')
  const learners = learnerRows(data), enrolled = enrollmentLookup(data), attemptOf = attemptLookup(data), wide = wideTable(assessments.length)
  const total = learner => { const mine = assessments.filter(item => enrolled(item.course_id, learner.student_email)); return `${mine.filter(item => attemptOf(item.id, learner.student_email)).length} of ${mine.length}` }
  return <Panel title="Assessment scoring matrix"><p className="text-sm text-muted mb-16">Current published versions only. “No attempt” is distinct from a score of zero. Color intensity follows the raw score percentage. Select a student for their recorded history.{wide ? ' Choose a course to see each assessment.' : ''}</p><PagedTable label="students" headers={['Student', ...(wide ? ['Assessments taken'] : assessments.map(item => `W${item.week} · ${item.title}`))]} rows={assessments.length ? learners.map(learner => () => [<button key={learner.student_email} className="btn btn-ghost btn-sm" onClick={() => onStudent(learner)}>{learner.display_name || learner.student_email}</button>, ...(wide ? [total(learner)] : assessments.map(item => {
    if (!enrolled(item.course_id, learner.student_email)) return 'Not enrolled'
    const attempt = attemptOf(item.id, learner.student_email)
    return attempt ? <span key={item.id} className="academic-score" style={{ background: `color-mix(in srgb, var(--sky-500) ${10 + percent(attempt.score, attempt.max_score) * .3}%, var(--white))` }}>{attempt.score}/{attempt.max_score} · {percent(attempt.score, attempt.max_score)}%</span> : item.due_at&&new Date(item.due_at)<new Date()?'Missed':'No attempt'
  }))]) : []} /></Panel>
}
export default function AcademicPerformance({ data, role, monitoring = false }) {
  const isStudent = role === 'student'
  const workspace=useWorkspace()
  const [ackError,setAckError]=useState('')
  const [params,setParams]=useSearchParams()
  const courseId=data.courses.some(course=>course.id===params.get('course'))?params.get('course'):''
  const block=data.enrollments.some(entry=>(!courseId||entry.course_id===courseId)&&entry.block_section===params.get('block'))?params.get('block'):''
  const filterParam=(name,value)=>setParams(previous=>{const next=new URLSearchParams(previous);if(value)next.set(name,value);else next.delete(name);if(name==='course')next.delete('block');return next})
  const setCourseId=value=>filterParam('course',value),setBlock=value=>filterParam('block',value)
  const [since,setSince]=useState(''),[until,setUntil]=useState('')
  const [threshold, setThreshold] = useState(75), [student, setStudent] = useState(null)
  const topics=topicSummary(data).filter(item=>item.value<threshold)
  const location = useLocation()
  const { key, nav } = useAcademicTabs({ items: monitoring ? [['students', 'Students'], ['assessments', 'Assessment Scores'], ['materials', 'Learning Material Access']] : [['overview', 'Overview'], ['bytopic', 'By Topic'], ['materials', 'Learning Materials'], ['scores', 'Assessment Scores'], ...(!isStudent ? [['alerts', 'Alerts']] : [])], label: monitoring ? 'Student monitoring views' : 'Performance views', fallback: monitoring && location.pathname === '/scoring-sheet' ? 'assessments' : undefined })
  const filtered = filterAcademic(data, courseId, block, since, until)
  const validDates = !since || !until || since <= until
  const current = currentAttempts(filtered)
  const summary = assessmentSummary(filtered)
  const graded=current.filter(item=>item.grading_status!=='pending_review')
  const average = percent(graded.reduce((sum, item) => sum + item.score, 0), graded.reduce((sum, item) => sum + item.max_score, 0))
  const alerts = graded.filter(item => percent(item.score, item.max_score) < threshold)
  const detail = student && { ...filtered, enrollments: filtered.enrollments.filter(item => item.student_email === student.student_email), attempts: filtered.attempts.filter(item => item.student_email?.toLowerCase() === student.student_email.toLowerCase()), accesses: filtered.accesses.filter(item => item.student_email?.toLowerCase() === student.student_email.toLowerCase()) }
  if (monitoring && key === 'students') return <>{nav}<InstructorRoster /></>
  return <>
    <div className="academic-filters"><CourseFilter data={data} value={courseId} onChange={setCourseId} />{!isStudent && <label className="academic-filter">Block<select className="form-select" value={block} onChange={event => setBlock(event.target.value)}><option value="">All blocks</option>{[...new Set(data.enrollments.map(item => item.block_section).filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}</select></label>}<label className="academic-filter">From<input className="form-input" type="date" value={since} onChange={event => setSince(event.target.value)} /></label><label className="academic-filter">Through<input className="form-input" type="date" value={until} onChange={event => setUntil(event.target.value)} /></label></div>
    <p className="text-sm text-muted mb-16">Dates filter saved attempts and first opens. “No attempt” or “No recorded open” means no matching event in this date range.</p>
    {!validDates && <p role="alert">The start date must be on or before the end date.</p>}
    {nav}
    <KPIs items={[[isStudent ? 'My current attempts' : 'Current-version attempts', current.length], ['Average raw score', average === null ? '—' : `${average}%`], ['Published assessments', summary.length], ['Recorded material opens', filtered.accesses.length]]} />
    {(key === 'overview' || key === 'assessments') && <><ScoreCharts data={filtered} />{monitoring && <div className="academic-grid"><Panel title="Class average per assessment"><CoverageChart data={filtered} /></Panel><Panel title="Assessment submission rate"><CoverageChart data={filtered} completion /><p className="text-sm text-muted">Current-version attempts divided by the confirmed roster. This measures submission, not a pass rate.</p></Panel></div>}{!isStudent && <ScoreMatrix data={filtered} onStudent={setStudent} />}<Attempts data={filtered} isStudent={isStudent} /></>}
    {key === 'bytopic' && <><h2 className="mb-16">Topics and assessment coverage</h2><TopicMastery data={filtered} isStudent={isStudent} cutoff={threshold} onStudent={setStudent}/></>}
    {key === 'materials' && <MaterialAccess data={filtered} isStudent={isStudent} />}
    {key === 'scores' && <>{!isStudent && <ScoreMatrix data={filtered} onStudent={setStudent} />}{!isStudent && <ItemAnalysis data={filtered} />}<Attempts data={filtered} isStudent={isStudent} /></>}
    {role==='instructor' && (key==='scores'||key==='assessments') && <AttemptReview data={filtered}/>}
    {role==='instructor' && <AcademicReminders data={filtered}/>}
    {key === 'alerts' && <><Panel title="Score review threshold"><label className="academic-filter">Review scores below (%)<input className="form-input" type="number" min="0" max="100" value={threshold} onChange={event => setThreshold(Math.min(100, Math.max(0, Number(event.target.value))))} /></label><p className="text-sm text-muted mt-16">This is a local review filter, not a pass mark, official grade or automated risk classification.</p><Table headers={['Student', 'Assessment', 'Raw score']} rows={alerts.map(item => [item.student_email || 'Retained student account', filtered.publications.find(pub => pub.id === item.publication_id)?.title, `${item.score}/${item.max_score} (${percent(item.score, item.max_score)}%)`])} empty="No recorded current-version scores fall below this threshold." /></Panel><Panel title="Unanswered assessments"><Table headers={['Assessment', 'Current attempts', 'Roster size']} rows={summary.filter(item => item.attempts < item.expected).map(item => [item.title, item.attempts, item.expected])} empty="No unanswered assessment gaps in the available roster." /><p className="text-sm text-muted mt-16">No due dates are available. Unanswered does not mean overdue.</p></Panel></>}
    {key==='alerts'&&<Panel title="Topic mastery alerts"><p className="text-sm text-muted mb-16">Mapped, graded topic results below the selected cutoff. Acknowledgment is saved privately to this account and applies to this result and cutoff.</p>{workspace.saving&&<LoadingStatus label="Saving changes..." />}{ackError&&<p role="alert">{ackError}</p>}<Table headers={['Topic','Average mapped score','Action']} rows={topics.map(topic=>{const key=`${topic.id}:${topic.score}:${topic.max_score}:${threshold}`;return [topic.topic,`${topic.value}%`,<button key={key} className="btn btn-secondary btn-sm" disabled={workspace.loading||workspace.saving||(workspace.acknowledgments || []).includes(key)} onClick={async()=>{setAckError('');try{await workspace.commit(data=>({...data,acknowledgments:[...new Set([...(data.acknowledgments || []),key])].slice(-200)}))}catch(failure){setAckError(failure.message)}}}>{(workspace.acknowledgments || []).includes(key)?'Acknowledged':'Acknowledge topic alert'}</button>]})} empty="No mapped topic results below the cutoff."/></Panel>}
    {student && <ModalLayer onDismiss={() => setStudent(null)} onClick={() => setStudent(null)}><div className="modal-content academic-student-dialog" role="dialog" aria-modal="true" aria-label="Student performance detail" onClick={event => event.stopPropagation()}><div className="modal-header"><h2>{student.display_name || student.student_email}</h2><button className="modal-close" aria-label="Close student detail" onClick={() => setStudent(null)}>×</button></div><p className="text-sm text-muted mb-16">{student.student_email}</p><TopicMastery data={detail} isStudent compact/><ScoreCharts data={detail} /><Attempts data={detail} isStudent /></div></ModalLayer>}
  </>
}
