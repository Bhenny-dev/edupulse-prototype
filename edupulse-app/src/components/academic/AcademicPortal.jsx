import { LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import {Link,Navigate,useLocation,useNavigate,useSearchParams} from 'react-router-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useWorkspaceViewState } from '../../context/WorkspaceContext'
import { useAuth } from '../../context/AuthContext'
import { useAcademicRecords } from '../../context/AcademicContext'
import { pulse } from '../pulse/pulseBus'
import { SkeletonKPI, SkeletonTable } from '../ui/LoadingSkeleton'
import AcademicPerformance from './AcademicPerformance'
import InstructorMonitoring from './InstructorMonitoring'
import AcademicManagement from './AcademicManagement'
import MonitorOverview from './MonitorOverview'
import { enrolledCourses, StudentClassDetail, studentClassSubtitle } from './StudentClassDetail'
import StudentPractice from './StudentPractice'
import {studentClassPath} from '../../utils/studentClassPath'
import AcademicLibrary, { OpenedPublication } from './AcademicLibrary'
import TopicWorkPanel from '../classroom/TopicWorkPanel'
import PageModal from '../ui/PageModal'
import DocumentViewer from '../courseware/DocumentViewer'
import AcademicSyncStatus from './AcademicSyncStatus'
import DeanRecords from './DeanRecords'
import { deanPreview } from './deanPreview'
import GlassIcon from '../ui/GlassIcon'
import { BookOpen, GraduationCap, Users } from 'lucide-react'
import useAcademicTerm from './useAcademicTerm'
import LoadTermFilter from './LoadTermFilter'
import {loadTerm,recordsForLoadTerm} from '../../utils/loadTerms'
import { deliveryState } from '../../utils/blockDelivery'
import { assessmentTitle } from '../../data/assessmentFormats'

const DEAN_HEADERS = {
  records: [BookOpen, 'var(--sky-500)', 'Review the course catalog and instructor loadings for the selected academic term.'],
  instructors: [GraduationCap, 'var(--purple-500)', 'Manage instructor accounts and qualifications. Select an instructor to open their course loads.'],
  students: [Users, 'var(--green-500)', 'Manage student accounts, find block rosters and check class membership.'],
  monitor: [BookOpen, 'var(--sky-500)', 'Track assessment submissions and material access by course.'],
}
import './academic.css'

const TITLES = { instructors:'Instructors', students:'Students', performance: 'Performance', monitoring: 'Student Monitoring', monitor: 'Syllabi & Delivery', courses: 'Course Loading', records: 'Academic Records', 'academic-records': 'Records', courseware: 'Published Courseware', assessment: 'Assessments' }

// Live sections share the account-scoped RLS projection. Missing live records
// never fall back to the separate preview persona's sample scores. The account
// dashboard lives in pages/Dashboard.jsx with the preview role dashboards.
export default function AcademicPortal({ view, classModal = false, onCloseClass }) {
  const { user } = useAuth()
  const [pageParams,setPageParams]=useSearchParams()
  const {state} = useLocation()
  const navigate = useNavigate()
  const records = useAcademicRecords()
  const staff=['dean','associate_dean'].includes(user?.role)
  const preview=!user?.authenticated&&(staff||user?.role==='instructor'&&view==='monitoring')
  const allData=useMemo(()=>preview?deanPreview():records.data,[preview,records.data])
  const isStudent=user?.role==='student'
  const linkedCourse=isStudent&&view==='courseware'&&!pageParams.has('term')
    ? enrolledCourses(allData).find(course=>course.id===pageParams.get('course')) : null
  const linkedTerm=linkedCourse?.academic_year&&linkedCourse?.semester
    ? loadTerm(linkedCourse.academic_year,linkedCourse.semester) : null
  const {term,writable}=useAcademicTerm(linkedTerm)
  const data=useMemo(()=>recordsForLoadTerm(allData,term),[allData,term]), loadError=records.error, loading=records.loading, loaded=records.loaded||preview, execute=records.command
  const deanPage=staff&&['records','instructors','students','monitor'].includes(view)
  const title=user?.role==='student'&&view==='courseware'?'My Courses':user?.role==='student'&&view==='assessment'?'Practice Assessments':staff&&view==='records'?'Home':TITLES[view]
  const [readerId,setReaderId]=useWorkspaceViewState(`academic-reader:${view}`,null)
  const practicePage=isStudent&&view==='assessment'
  const selected=!practicePage&&data.publications.find(item=>item.active&&item.id===(pageParams.get('item')||(user?.role==='student'?null:readerId))&&(view!=='courseware'||user?.role!=='student'||item.course_id===pageParams.get('course')))||null
  const readerOpener=useRef(null)
  const itemId=pageParams.get('item')
  const oldAssessment=practicePage&&loaded&&itemId?allData.publications.find(item=>item.id===itemId&&item.active&&item.type==='assessment'):null
  const linkedAnnouncement=isStudent&&data.announcements.some(post=>post.id===itemId&&post.course_id===pageParams.get('course'))
  const sourcePreview = data.publications.find(item => item.id === pageParams.get('publication') && item.active && item.type !== 'assessment' && item.course_id === pageParams.get('course') && item.content && (!isScheduledStudent(item) || deliveryState(item)==='open'))
  function isScheduledStudent(item){return user?.role==='student'&&item.delivery_mode==='block_schedule'}
  const closeSourcePreview = () => { const query = new URLSearchParams(pageParams); query.delete('publication'); setPageParams(query,{replace:classModal,state}) }
  const [answerDraft,setAnswerDraft]=useState(null), [busy, setBusy] = useState(false), [result, setResult] = useState(null), [error, setError] = useState('')
  const selectAssessmentTab = tab => {
    const next = new URLSearchParams(pageParams)
    next.set('assessmentTab',tab)
    setPageParams(next,{replace:true,state})
  }
  useEffect(()=>{
    if(!classModal||selected?.id||busy||!readerOpener.current)return
    const {element,id}=readerOpener.current
    const selector = `[data-student-open="${CSS.escape(id)}"]`
    const deadline = performance.now() + 1000
    let attempts = 0
    let frame
    const restore = () => {
      // The class and topic can both contain a shortcut to the same item.
      // Restore focus in the current layer after the reader has left the stack.
      const layer = [...document.querySelectorAll('.overlay-backdrop')].at(-1)
      const opener = layer?.contains(element) ? element : layer?.querySelector(selector)
      if (!opener) return
      const active = document.activeElement
      // Mobile browser history can clear focus just after the first animation
      // frame, after React has already restored the opener. Check two more
      // frames and reclaim focus only if the browser left it on the document.
      if (attempts === 0 || active === document.body) opener.focus({ preventScroll: true })
      attempts += 1
      if (attempts < 3 || document.activeElement === document.body && performance.now() < deadline) frame = requestAnimationFrame(restore)
    }
    frame=requestAnimationFrame(restore)
    return ()=>cancelAnimationFrame(frame)
  },[classModal,selected?.id,busy])
  const [startedSession,setSession]=useState(null)
  const session=startedSession?.publication_id===selected?.id&&startedSession?.source_version===selected?.source_version?startedSession:(data.sessions||[]).filter(s=>s.student_id===user?.id&&s.publication_id===selected?.id&&s.source_version===selected?.source_version).sort((a,b)=>b.attempt_no-a.attempt_no)[0]||null
  // The form is ephemeral and tied to the exact version and session. History
  // navigation can change the reader without remounting the academic page.
  const answerScope=selected&&session?`${selected.id}:${selected.source_version}:${session.id}`:null
  const answers=answerDraft?.scope===answerScope?answerDraft.values:{}
  const setAnswers=update=>{
    if(answerScope) setAnswerDraft(previous=>({scope:answerScope,values:update(previous?.scope===answerScope?previous.values:{})}))
  }
  useEffect(()=>{setAnswerDraft(previous=>previous?.scope===answerScope?previous:null)},[answerScope])
  const adminTest=user?.role==='student'&&Boolean(user?.supportSubject)
  const learnerControls=writable&&user?.role==='student'&&(!user?.supportSubject||adminTest)
  const commandLock=useRef(false), readingExit=useRef(null), materialOpening=useRef(null)
  const run = async command => {
    if(commandLock.current)return null
    commandLock.current=true
    setBusy(true); setError('')
    try { const response = await execute({...command,...(user?.supportSubject&&adminTest?{adminTest:true}:{})}); if(command.operation==='respond'&&response?.id){setResult({...response,publication_id:command.publication,source_version:command.version});setAnswerDraft(null)} pulse.progress('academic-command-complete', command.operation); return response }
    catch (failure) { setError(failure.message); return null }
    finally { commandLock.current=false;setBusy(false) }
  }
  const unsaved=isStudent&&selected?.type==='assessment'&&Object.keys(answers).length>0&&!data.attempts.some(a=>a.publication_id===selected.id&&String(a.source_version)===String(selected.source_version)&&a.attempt_no===(session?.attempt_no||1))
  useEffect(()=>{if(!unsaved)return;const warn=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[unsaved])
  const closeReader = () => {
    if (busy || (unsaved && !window.confirm('Leave this assessment? Your unsaved responses will be lost.'))) return
    readingExit.current?.()
    setReaderId(null)
    setAnswerDraft(null)
    if (classModal && state?.itemEntry) return navigate(-1)
    const next = new URLSearchParams(pageParams)
    next.delete('item')
    next.delete('assessmentTab')
    setPageParams(next,{replace:classModal,state})
  }
  const showReader = (id, assessmentTab) => {
    const previousItem = pageParams.get('item')
    if (previousItem === id) return
    if (!isStudent) setReaderId(id)
    const next = new URLSearchParams(pageParams)
    next.set('item',id)
    if (assessmentTab) next.set('assessmentTab',assessmentTab)
    else next.delete('assessmentTab')
    setPageParams(next,classModal ? {
      replace:Boolean(previousItem),
      state:{...state,itemEntry:!previousItem || Boolean(state?.itemEntry)},
    } : undefined)
  }
  const open = async (item, opener, assessmentTab) => {
    readingExit.current?.()
    if (classModal && opener) readerOpener.current={element:opener,id:item.id}
    if(writable&&isScheduledStudent(item)){
      const current=await run({operation:'read-publication',publication:item.id,version:item.source_version})
      if(!current)return
      item=current
      if(deliveryState(item)!=='open'||!item.content){showReader(item.id,assessmentTab);setResult(null);setAnswerDraft(null);return}
    }
    if(isStudent&&item.type!=='assessment'){
      showReader(item.id);setResult(null);setAnswerDraft(null);
      if(learnerControls){
        const entry={publication:item.id,version:item.source_version,promise:run({operation:'open',publication:item.id,version:item.source_version})}
        materialOpening.current=entry
        void entry.promise.finally(()=>{if(materialOpening.current===entry)materialOpening.current=null})
      }
      return
    }
    showReader(item.id,assessmentTab); setAnswerDraft(null); setResult(null)
  }
  const startAssessment = async (retake = false) => {
    if (!learnerControls || selected?.type !== 'assessment' || selected.content?.fileAssessment) return
    const started = await run({ operation: 'start', publication: selected.id, version: selected.source_version, ...(retake && { retake: true }) })
    if (!started) return
    setSession({ ...started, publication_id: selected.id, source_version: selected.source_version })
    setAnswerDraft(null)
    setResult(null)
    selectAssessmentTab('questions')
  }
  const submitAssessment = async () => {
    if (!window.confirm('Submit this assessment? Check your responses before confirming.')) return
    const saved = await run({operation:'respond', publication:selected.id, version:selected.source_version,
      session:session?.id, responses:selected.content.questions.map((_, index) => answers[index])})
    if (saved?.id) selectAssessmentTab('scores')
  }
  const assessment=selected?.type==='assessment'
  const reader = selected && <PageModal
    title={assessment&&!selected.content?.fileAssessment?assessmentTitle(selected.content?.questions):selected.title}
    label={assessment?selected.title:undefined}
    subtitle={`${data.courses.find(course=>course.id===selected.course_id)?.course_code||'Course'} / Week ${selected.week} · ${assessment?selected.title:selected.content?.submissionOnly?'Submission bin':'Teaching material'}`}
    closeLabel={assessment?'Close assessment':'Close material'} onClose={closeReader}
    returnFocusKey={classModal && selected ? `student-item-${selected.id}` : undefined}
    bodyClassName="reader-page-body"
    className={assessment?'student-assessment-reader':'material-scroll-reader'}>
    <div id="opened-publication">
      {error&&<p role="alert" className="connected-pulse-warning">{error}</p>}
      <OpenedPublication pageModal readingExit={readingExit} materialOpening={materialOpening}
        onStart={()=>startAssessment()} onRecheck={()=>open(selected)} onNext={open}
        key={`${selected.id}:${selected.source_version}:${session?.id || 'reader'}`}
        selected={selected} data={data} isStudent={isStudent} canAttempt={learnerControls}
        adminTest={adminTest} answers={answers} setAnswers={setAnswers} result={result} session={session} busy={busy}
        assessmentTab={pageParams.get('assessmentTab')||(pageParams.get('studentTab')==='scores'?'scores':null)} onAssessmentTab={selectAssessmentTab}
        onClose={closeReader} onRetake={()=>startAssessment(true)} onSubmit={submitAssessment} />
      {isStudent&&user?.authenticated&&!user.supportSubject&&<TopicWorkPanel key={selected.id} publication={selected} readOnly={!writable}/>}
    </div>
  </PageModal>
  const sourceReader = sourcePreview && <PageModal title={sourcePreview.title} label="Referenced teaching material" subtitle="Source preview" closeLabel="Close source material" onClose={closeSourcePreview} bodyClassName="reader-page-body"><DocumentViewer embedded readOnly isStudent content={sourcePreview.content} onBack={closeSourcePreview} /></PageModal>
  if (classModal) {
    const course = enrolledCourses(data).find(item => item.id === pageParams.get('course'))
    const title = course ? [course.course_code,course.course_title].join(' — ') : loading ? 'Opening class' : 'Class unavailable'
    return <PageModal title={title} subtitle={course && studentClassSubtitle(course,data)} closeLabel="Close class and return to Home" onClose={onCloseClass} className="class-modal" bodyClassName="student-learning">
      <div data-pulse-zone="courseware" data-pulse-target={course?.course_title || 'Class'}>
        {loadError && <div role="alert">{loadError} <button className="btn btn-secondary" onClick={() => records.load(true)}>Retry loading class</button></div>}
        {loading && !loaded && <LoadingStatus label="Loading your class..." />}
        {course ? <StudentClassDetail selected={course} data={data} onOpen={open} busy={busy}/> : loaded && <p role="alert">This class is unavailable in the selected term or is no longer assigned to your account.</p>}
        {course && error && !selected && <p role="alert">{error}</p>}
        {course && loaded && itemId && !selected && !linkedAnnouncement && <p role="alert">This item is unavailable in your class.</p>}
        {course && reader}
        {course && pageParams.has('publication') && !sourcePreview && <p role="alert">This teaching source is unavailable in your class.</p>}
        {course && sourceReader}
      </div>
    </PageModal>
  }
  if(oldAssessment)return <Navigate replace to={studentClassPath(oldAssessment.course_id,{item:oldAssessment.id,studentTab:'stream'})}/>
  return <div className={`container academic-portal${isStudent?' student-learning':''}${staff&&view==='records'?' dean-course-home':''}`} aria-busy={loading || busy} data-pulse-target={title} data-pulse-zone={staff&&view==='monitor'?'monitor':deanPage?'records':view === 'performance' ? 'performance' : view === 'courseware' ? 'courseware' : view === 'monitor' ? 'monitor' : view === 'records' || view === 'academic-records' ? 'records' : view === 'courses' ? 'course-loading' : view === 'monitoring' ? 'performance' : undefined}>
    <div className="page-header"><div className={deanPage?'dean-page-title':undefined}>{deanPage&&<GlassIcon icon={DEAN_HEADERS[view][0]} color={DEAN_HEADERS[view][1]} size="lg"/>}<div><h1>{title}</h1><p className="text-sm text-muted">{preview?'Preview sample records':deanPage?DEAN_HEADERS[view][2]:view==='academic-records'?'Manage confirmed course records, imports, templates, history and block corrections.':practicePage?'Choose a course to practise and track your progress':isStudent?'Your courses, learning activities and personal results':'Account records · Instructor-confirmed EduSuite exports · No institutional grade computations'}</p></div></div><div className="academic-actions academic-header-actions">{(deanPage||isStudent)&&<LoadTermFilter data={allData}/>}{!preview&&<AcademicSyncStatus/>}{user?.role==='associate_dean'&&['courses','academic-records'].includes(view)&&<><Link className="btn btn-secondary btn-sm" to="/records?tab=import">File Import</Link><Link className="btn btn-secondary btn-sm" to={`/students?${new URLSearchParams({ term })}`}>Student directory</Link></>}{deanPage&&view==='students'&&<Link className="btn btn-secondary btn-sm" to={`/records?${new URLSearchParams({ term })}`}>Course class lists</Link>}{user?.role==='dean'&&view==='students'&&<Link className="btn btn-secondary btn-sm" to={`/performance?${new URLSearchParams({ term })}`}>View student performance</Link>}</div></div>
    {!deanPage&&!isStudent&&<LoadTermFilter data={allData}/>}
    {((error && !selected) || loadError) && <div role="alert" className="connected-pulse-warning">{error || loadError}</div>}
    {loading && !loaded && <section className="academic-loading" aria-label="Loading academic records"><p role="status" className="text-sm text-muted mb-16">Loading authorized academic records…</p><div aria-hidden="true"><div className="kpi-grid mb-24">{Array.from({ length: user?.role === 'associate_dean' ? 3 : 4 }, (_, index) => <SkeletonKPI key={index} />)}</div><SkeletonTable rows={4} cols={4} /></div></section>}
    {busy && <p role="status" className="text-sm text-muted mb-16"><Spinner /> Saving your request…</p>}
    {(loaded || (!loading && !loadError)) && <>
      {!deanPage && view!=='academic-records' && !loadError && !data.courses.length && !data.assignedCourses?.length && <div className="empty-state" role="status"><h2>No authorized academic records yet</h2><p>Instructors register confirmed class lists, activate an approved syllabus, review courseware and publish it. Students need a matching account email in the registered class list. Saved workspaces synchronize automatically.</p></div>}
      {view==='monitoring'&&user?.role==='instructor'?<InstructorMonitoring data={data} readOnly={!writable}/>:['performance', 'monitoring'].includes(view) && user?.role !== 'associate_dean' && <AcademicPerformance data={data} role={user?.role} monitoring={view === 'monitoring'} />}
      {view==='monitor'?<MonitorOverview data={data} term={term}/>:deanPage?<DeanRecords data={allData} view={view}/>:['records', 'courses'].includes(view) && <AcademicManagement data={data} role={user?.role} view={view} />}
      {view==='academic-records'&&<AcademicManagement data={data} role={user?.role} view="records"/>}
      {practicePage?<StudentPractice key={user.id} data={data} adminTest={adminTest}/>:['courseware', 'assessment'].includes(view) && <AcademicLibrary data={data} assessments={view === 'assessment'} onOpen={open} busy={busy} />}
      {isStudent&&!practicePage&&loaded&&itemId&&!selected&&!linkedAnnouncement&&<p role="alert">This item is unavailable in your class.</p>}
      {reader}
    </>}
    {sourceReader}
  </div>
}
