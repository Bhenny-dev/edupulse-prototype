import { useEffect, useMemo } from 'react'
import { FileUp } from 'lucide-react'
import { useSearchParams, useNavigationType, Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useWorkspace, useWorkspaceViewState } from '../context/WorkspaceContext'
import { useAcademicRecords } from '../context/AcademicContext'
import { useContentStore } from '../context/ContentStoreContext'
import { pulse as pulseBus } from '../components/pulse/pulseBus'
import AcademicPortal from '../components/academic/AcademicPortal'
import CourseOutlineViewer from '../components/courseware/CourseOutlineViewer'
import CourseWorkspace from '../components/courseware/CourseWorkspace'
import CoursewareLibrary from '../components/courseware/CoursewareLibrary'
import { instructorCourses, syllabusForCourse } from '../utils/instructorCourses'
import { recordsForLoadTerm } from '../utils/loadTerms'
import useAcademicTerm from '../components/academic/useAcademicTerm'
import { LoadingStatus } from '../components/ui/LoadingFeedback'

export default function Courseware() {
  const { user } = useAuth()
  const { syllabi, loading: workspaceLoading, error: workspaceError, retry: retryWorkspace } = useWorkspace()
  const records = useAcademicRecords()
  const { term } = useAcademicTerm()
  const [searchParams, setSearchParams] = useSearchParams()
  const { store: contentStore, commitWeekDrafts, checkItem, bulkCheck, toggleVisibility } = useContentStore()
  // Old ?tab=mine/builder links still resolve here; only course/week select a view.
  const navigationType=useNavigationType()
  const [lastCourse,setLastCourse]=useWorkspaceViewState('course-location',null)
  const selectedCourseId = searchParams.get('course') || (navigationType==='PUSH'&&!searchParams.size&&syllabi.some(item=>item.id===lastCourse)?lastCourse:null)
  useEffect(()=>{if(searchParams.get('course'))setLastCourse(searchParams.get('course'))},[searchParams,setLastCourse])
  useEffect(()=>{if(navigationType==='PUSH'&&!searchParams.size&&selectedCourseId)setSearchParams({course:selectedCourseId},{replace:true})},[navigationType,searchParams,selectedCourseId,setSearchParams])
  const focusWeek = Number(searchParams.get('week')) || null
  const isStudent = user?.role === 'student'
  const currentRecords = useMemo(() => recordsForLoadTerm(records.data, term), [records.data, term])
  const selectedSyllabus = syllabi.find(item => item.id === selectedCourseId)
  const assignedClass = useMemo(() => {
    if (user?.role !== 'instructor' || !selectedSyllabus || selectedSyllabus.status !== 'active' || !records.projectionCurrent || records.error) return undefined
    return instructorCourses(currentRecords, user.id, syllabi).find(course => course.blocks.length > 0 && syllabusForCourse([selectedSyllabus], course))
  }, [currentRecords, records.error, records.projectionCurrent, selectedSyllabus, syllabi, user?.id, user?.role])
  if (user?.authenticated && user?.role === 'instructor' && selectedCourseId && !selectedSyllabus) {
    if (workspaceLoading || workspaceError) return <div className="container" aria-busy={workspaceLoading}>
      {workspaceError ? <section className="empty-state" role="alert"><h2>Could not verify this course reference</h2><p>{workspaceError}</p><button type="button" className="btn btn-secondary" disabled={workspaceLoading} onClick={() => void retryWorkspace()}>Retry course access</button><Link className="btn btn-ghost" to="/dashboard">Back to Home</Link></section> : <LoadingStatus label="Checking your course reference..." />}
    </div>
    if (records.error) return <div className="container" aria-busy={records.loading}>
      <section className="empty-state" role="alert"><h2>Could not verify your current teaching load</h2><p>{records.error}</p><button type="button" className="btn btn-secondary" disabled={records.loading} onClick={() => void records.load(true)}>Retry course access</button><Link className="btn btn-ghost" to="/dashboard">Back to Home</Link></section>
    </div>
    if (records.loading || !records.projectionCurrent) return <div className="container" aria-busy={records.loading}>
      <LoadingStatus label="Checking your current teaching load..." />
      {!records.loading && <button type="button" className="btn btn-secondary" onClick={() => void records.load(true)}>Retry course access</button>}
    </div>
    return <Navigate replace to={`/dashboard?course=${encodeURIComponent(selectedCourseId)}`} />
  }
  const itemStatus = !isStudent && ['draft', 'published'].includes(searchParams.get('status')) ? searchParams.get('status') : ''
  const selectCourse = (id, week) => setSearchParams({ course: id, ...(week ? { week: String(week) } : {}) })
  const back = () => {setLastCourse(null);setSearchParams({})}
  const handleCheckItem = id => { checkItem(id); pulseBus.progress('courseware-checked', id) }
  const handleBulkCheck = ids => { bulkCheck(ids); if (ids.length) pulseBus.progress('courseware-checked') }
  // Active assigned classes use the shared Home → Drafting plan. Retain this
  // workspace for instructors' unapproved/prepared syllabi and library review.
  if (user?.authenticated && user?.role === 'instructor' && selectedSyllabus?.status === 'active' && (!records.projectionCurrent || records.error)) return <div className="container" aria-busy={records.loading}>{records.error ? <section className="empty-state" role="alert"><h2>Could not verify this assigned course</h2><p>{records.error}</p><button type="button" className="btn btn-secondary" disabled={records.loading} onClick={() => void records.load(true)}>Retry course access</button><Link className="btn btn-ghost" to="/dashboard">Back to Home</Link></section> : <><LoadingStatus label="Checking your assigned course..." />{!records.loading && <button type="button" className="btn btn-secondary" onClick={() => void records.load(true)}>Retry course access</button>}</>}</div>
  if (user?.authenticated && user?.role === 'instructor' && assignedClass) {
    const requestedBlock = searchParams.get('block')
    const block = assignedClass.blocks.includes(requestedBlock) ? requestedBlock : assignedClass.blocks[0]
    const requestedView = searchParams.get('view') || ''
    const requestedTab = searchParams.get('tab')
    const classView = ['review', 'drafts', 'blocks'].includes(requestedView)
      ? 'blocks'
      : ['class-syllabus', 'syllabus', 'topics'].includes(requestedView) ? requestedView : ''
    const syllabusTab = ['mine', 'repository', 'builder', 'register'].includes(requestedTab)
    const syllabusRoute = requestedView === 'syllabus' || syllabusTab
    const tabAlias = requestedTab === 'announcements' ? 'stream' : requestedTab
    const supportedTab = ['stream', 'drafting', 'scores', 'access', 'class-list', 'performance'].includes(tabAlias)
    const target = new URLSearchParams({
      course: assignedClass.id,
      ...(!syllabusRoute ? { ...(block ? { block } : {}), term } : {}),
      ...(!classView && !syllabusTab ? { tab: supportedTab ? tabAlias : 'drafting' } : {}),
      ...(requestedTab && syllabusTab ? { tab: requestedTab } : {}),
      ...(classView ? { view: classView } : {}),
      ...(focusWeek ? { week: String(focusWeek) } : {}),
    })
    for (const key of ['item', 'publication', 'focusTopic', ...(requestedView === 'syllabus' || syllabusTab ? ['edit', 'upload', 'import'] : [])]) {
      const value = searchParams.get(key)
      if (value) target.set(key, value)
    }
    return <Navigate replace to={`/dashboard?${target}`} />
  }
  if ((user?.authenticated && user?.role !== 'instructor') || !['instructor', 'student'].includes(user?.role)) return <AcademicPortal view="courseware" />
  return (<div className="container" data-pulse-zone="courseware">
    <div className="page-header"><h1>{isStudent ? 'My Courses' : 'Course'}</h1>{!isStudent && !selectedCourseId && syllabi.some(item => item.status === 'active' && item.courseOutline?.length) && <Link className="btn btn-primary" to="/syllabus?tab=mine&upload=approved"><FileUp size={16} />Upload syllabi</Link>}</div>
    {!selectedCourseId && itemStatus && <div className="flex flex-wrap items-center gap-16 mb-16" role="status"><strong>{itemStatus === 'draft' ? 'Courses with drafts to review' : 'Courses with published items'}</strong><button className="btn btn-secondary btn-sm" onClick={() => setSearchParams({})}>Show all courses</button></div>}
    {selectedCourseId ? isStudent ? <CourseOutlineViewer syllabusId={selectedCourseId} onBack={back} isStudent contentStore={contentStore} /> :
      <CourseWorkspace key={selectedCourseId} syllabusId={selectedCourseId} focusWeek={focusWeek} contentStore={contentStore} onBack={back} onGenerateWeek={commitWeekDrafts} onCheckItem={handleCheckItem} onBulkCheck={handleBulkCheck} onToggleVisibility={toggleVisibility} /> :
      <CoursewareLibrary syllabi={syllabi} contentStore={contentStore} user={user} onSelectCourse={selectCourse} itemStatus={itemStatus} />}
  </div>
  )
}
