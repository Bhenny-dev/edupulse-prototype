import {SYLLABUS_STATUS_META} from '../../data/syllabusStatus'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import PageModal from '../ui/PageModal'
import { useAuth } from '../../context/AuthContext'
import { useWorkspace } from '../../context/WorkspaceContext'
import { useAcademicRecords, useClassActivity } from '../../context/AcademicContext'
import { instructorCourses, instructorRecords, syllabusForCourse, approvedSyllabusForCourse, sameCourseCode } from '../../utils/instructorCourses'
import { LoadingStatus } from '../ui/LoadingFeedback'
import CourseBlockSections from './CourseBlockSections'
import CourseTopicWeeks from './CourseTopicWeeks'
import DraftingReason from './DraftingReason'
import ReferenceReadingNotice from './ReferenceReadingNotice'
import useReferenceReading, { showReferences } from './useReferenceReading'
import useAcademicTerm from '../academic/useAcademicTerm'
import { draftingReason } from '../../utils/draftingReason'
import {recordsForLoadTerm} from '../../utils/loadTerms'
import {loadRows} from '../academic/deanRecordModel'
import TeachingLoadFacts from '../academic/TeachingLoadFacts'
import { classOf, classStudents, classTone, studentCount } from '../../utils/classroom'
import ClassStream, { classAnnouncements } from '../classroom/ClassStream'
import { classTeachingPlan } from '../../utils/classTeachingPlan'
import { courseFinishedWeeks, NO_FINISHED_WEEKS } from '../../utils/finishedWeeks'
import ClassPeople, { ClassScores } from '../classroom/ClassPeople'
import ClassActivityStatus from '../classroom/ClassActivityStatus'
import ClassSyllabus from '../classroom/ClassSyllabus'
import ClassWorkspaceNavigation from '../classroom/ClassWorkspaceNavigation'
import ApprovedSyllabusIntake from '../syllabus/ApprovedSyllabusIntake'
import './instructor-courses.css'
import '../classroom/classroom.css'

const TABS = [['stream', 'Stream'], ['drafting', 'Drafting'], ['scores', 'Scores'], ['access', 'Teaching Material Access'], ['class-list', 'Class List'], ['performance', 'Performance']]

/** The class as a page over Home (`/dashboard?course=`). `onClose` returns to Home. */
export default function InstructorCourses({ onClose }) {
  const { user } = useAuth(), workspace = useWorkspace(), records = useAcademicRecords()
  const [params, setParams] = useSearchParams()
  const [error, setError] = useState(''), [notice, setNotice] = useState('')
  const { reading, readReferences } = useReferenceReading(), toReferences = useRef(false)
  const {term,writable}=useAcademicTerm()
  const termData = useMemo(() => recordsForLoadTerm(records.data,term), [records.data,term])
  const courses = useMemo(() => instructorCourses(termData, user.id, workspace.syllabi), [termData, user.id, workspace.syllabi])
  const requested = params.get('course'), legacySyllabus = workspace.syllabi.find(item => item.id === requested)
  const exact = courses.filter(course => course.id === requested)
  const matching = exact.length ? exact : courses.filter(course => requested===course.id.split('~').slice(0,3).join('~') || course.courseIds.includes(requested) || (legacySyllabus && syllabusForCourse([legacySyllabus], course)) || sameCourseCode(course.code, requested || ''))
  const course = matching.length===1?matching[0]:undefined
  // A class is one block section: ?block= picks it; without a valid one the course's first block is used.
  const blockParam = params.get('block') || '', block = course ? (course.blocks.includes(blockParam) ? blockParam : course.blocks[0] || '') : ''
  const selected = course ? classOf(course, block) : undefined
  const activityCurrent = useClassActivity(selected?.courseIds)
  const syllabus = selected && approvedSyllabusForCourse(workspace.syllabi, selected)
  const ready = Boolean(syllabus)
  const schedules=selected?loadRows(records.data,true).filter(load=>load.instructorId===user.id&&sameCourseCode(load.code,selected.code)&&(load.loadType==='course'||selected.blocks.includes(load.block))&&load.academicYear===selected.academicYear&&load.semester===selected.semester&&(load.time||load.source||load.sourceRows?.length)):[]
  const rawView = params.get('view') || ''
  const tab = params.get('tab'), section = rawView === 'blocks' ? 'blocks' : rawView === 'class-syllabus' ? 'class-syllabus' : tab === 'materials' ? 'drafting' : TABS.some(([key]) => key === tab) ? tab : 'stream'
  const own = selected ? { course: selected.id, ...(selected.block ? { block: selected.block } : {}) } : {}
  const go = next => { setError(''); setNotice(''); setParams({ ...own, term, ...(next === 'blocks' || next === 'class-syllabus' ? { view: next } : { tab: next }) }) }
  const scoped = useMemo(() => instructorRecords(termData, course ? [classOf(course, block)] : courses), [termData, course, block, courses])
  const plan = selected && classTeachingPlan(syllabus, workspace.content, records.projectionCurrent ? scoped : { ...scoped, publications: [] })
  // Every block of the course shares one teaching plan, so all of its blocks decide which weeks are finished.
  const finished = course ? courseFinishedWeeks(termData, course, syllabus?.id) : NO_FINISHED_WEEKS
  const useApproved = async candidate => {
    if (!writable || !selected || !sameCourseCode(candidate.courseCode, selected.code)) throw new Error('Choose the approved syllabus for this editable assigned course.')
    const teaching = { ...candidate, status: 'active', sample: false, courseInfo: { ...candidate.courseInfo, academicYear: candidate.courseInfo?.academicYear || selected.academicYear, periodOffered: candidate.courseInfo?.periodOffered || selected.semester } }
    if (!approvedSyllabusForCourse([teaching], selected)) throw new Error('Choose the approved syllabus for this class, academic year and semester.')
    await workspace.commit(data => {
      if (approvedSyllabusForCourse(data.syllabi, selected)) throw new Error('This class already has an uploaded approved syllabus. Reopen the class to view it.')
      return { ...data, syllabi: [...data.syllabi, teaching] }
    })
    await records.load(true)
    go('stream')
    setNotice('Approved syllabus saved. The extracted outline is ready for this class.')
    void readReferences(teaching)
  }
  const openReferences = () => { toReferences.current = true; go('drafting') }
  // The references stand below the weeks, so the page goes to them once Drafting is drawn.
  useEffect(() => { if (section === 'drafting' && toReferences.current && showReferences()) toReferences.current = false })
  if (rawView === 'syllabus' || ['mine', 'repository', 'builder', 'register'].includes(tab)) {
    const query = new URLSearchParams(params)
    for (const key of ['view', 'course', 'picker', 'week']) query.delete(key)
    return <Navigate replace to={`/syllabus?${query}`} />
  }
  if (selected && ['review','drafts'].includes(rawView)) {
    const query = new URLSearchParams(params); query.set('view', 'blocks')
    return <Navigate replace to={`/dashboard?${query}`} />
  }
  if (selected && tab === 'announcements') {
    const query = new URLSearchParams(params)
    query.set('tab', 'stream')
    return <Navigate replace to={`/dashboard?${query}`} />
  }
  if (selected && tab === 'materials') {
    const query = new URLSearchParams(params)
    query.set('tab', 'drafting')
    query.delete('view')
    return <Navigate replace to={`/dashboard?${query}`} />
  }
  if (selected && workspace.mode && !workspace.loading && rawView === 'topics') {
    const query = new URLSearchParams(params)
    query.set('tab', 'stream')
    query.delete('view')
    if (!['item', 'publication', 'add'].some(key => query.has(key))) query.set(ready ? 'plan' : 'intake', '1')
    return <Navigate replace to={`/dashboard?${query}`} />
  }
  // A link to a course with several blocks (older links, Pulse, notifications) lands on one class: name its block in the address.
  if (course && block && blockParam !== block) {
    const query = new URLSearchParams(params); query.set('block', block)
    return <Navigate replace to={`/dashboard?${query}`} />
  }
  // The class is a page over Home: without ?course= there is nothing to show.
  if (!requested) return null
  const counts = selected ? classStudents(selected, workspace.registrations, termData.enrollments) : new Map()
  const title = !records.loaded ? 'Opening class' : selected ? `${selected.code} ${selected.title}` : 'Class unavailable'
  const facts = selected ? [selected.block && `Block ${selected.block}`, selected.semester, selected.academicYear && `AY ${selected.academicYear}`, selected.units && `${selected.units} units`].filter(Boolean).join(' · ') : ''
  const termFacts = selected ? [selected.semester, selected.academicYear && `AY ${selected.academicYear}`, selected.units && `${selected.units} units`].filter(Boolean).join(' · ') : ''
  const openAnnouncement = id => setParams({ ...own, term, tab: 'stream', announcement: id })
  const openIntake = () => setParams({ ...own, term, tab: 'stream', intake: '1' })
  const renderStream = authoring => <ClassStream key={selected.id + ':' + selected.block} course={selected} syllabus={syllabus} plan={plan} data={scoped} readOnly={!writable} highlight={params.get('announcement')} onOpenIntake={openIntake} authoring={authoring} finished={finished} />
  return <PageModal title={selected ? 'Class workspace' : title} label={selected ? `Class ${selected.code}${selected.block ? ` block ${selected.block}` : ''}` : title} closeLabel="Close class and return to Home" onClose={onClose} className="class-modal" bodyClassName="classroom">
    <div data-pulse-zone="courseware" data-pulse-target={selected ? `${selected.code} course` : 'Loaded courses'}>
    {!records.loaded ? <LoadingStatus label="Loading your class..." /> : !selected ? <section className="class-empty" aria-label="Class unavailable">
      <p role="alert">{matching.length>1?'Choose the block-labelled course you want to open from Home.':'This course is not in your current teaching load. Choose one of your assigned classes on Home.'}</p>
      <div className="class-empty-actions"><button type="button" className="btn btn-primary" onClick={onClose}>Back to Home</button></div>
    </section> : <>
      {records.error && <p role="alert">{records.error}</p>}{error && <p role="alert">{error}</p>}{notice && <p role="status" className="mb-16">{notice}</p>}
      {reading?.id === syllabus?.id && section !== 'drafting' && <ReferenceReadingNotice reading={reading} onOpen={openReferences} />}
      {!writable&&<p className="text-sm text-muted mb-16">This semester is view-only.</p>}
      {syllabus?.handedOverFrom?.instructorName&&<p className="text-sm text-muted mb-16">Continued from {syllabus.handedOverFrom.instructorName} for {selected.blocks.join(', ')}.</p>}
      <ClassWorkspaceNavigation tone={classTone(selected.code, selected.block)} title={`${selected.code} ${selected.title}`} description={syllabus?.courseDescription || facts}
        meta={[selected.block ? `Block ${selected.block} · ${studentCount(counts.get(selected.block)?.size || 0)}` : 'No block section yet', ...(syllabus?.courseDescription ? [termFacts] : [])]}
        syllabusStatus={syllabus ? SYLLABUS_STATUS_META[syllabus.status]?.label || syllabus.status : undefined}
        showSyllabus={Boolean(syllabus?.approvedFile)} tabs={TABS} activeTab={section} onSelect={go} />
      {section === 'stream' && (workspace.loading && !workspace.mode ? <LoadingStatus label="Loading the teaching plan..." /> : ready && syllabus.courseOutline?.length > 0
        ? <CourseTopicWeeks key={selected.id + ':' + selected.block} readOnly={!writable} syllabus={syllabus} plan={plan} data={scoped} course={selected} finished={finished} announcements={classAnnouncements(scoped, selected)} onOpenAnnouncement={openAnnouncement} onSchedule={() => go('blocks')} renderStream={renderStream} />
        : <>{renderStream(null)}{!ready && writable && params.get('intake') === '1' && <PageModal title="Upload approved syllabus" onClose={() => go('stream')}>
          <ApprovedSyllabusIntake key={selected.id} courseCode={selected.code} onUse={useApproved} />
        </PageModal>}</>)}
      {section === 'drafting' && (workspace.loading && !workspace.mode ? <LoadingStatus label="Loading the approved teaching plan..." /> : ready && syllabus.courseOutline?.length > 0
        ? <CourseTopicWeeks key={selected.id + ':' + selected.block + ':drafting'} planDisplay="inline" readOnly={!writable} syllabus={syllabus} plan={plan} data={scoped} course={selected} finished={finished} announcements={classAnnouncements(scoped, selected)} onOpenAnnouncement={openAnnouncement} onSchedule={() => go('blocks')} />
        : ready || !writable ? <DraftingReason reason={draftingReason({ readOnly: !writable, syllabus, missing: true })} /> : <section className="class-empty" aria-label="Approved syllabus needed for drafting">
          <h2>Drafting needs an approved syllabus</h2>
          <p>Upload the approved syllabus for this assigned course first. Its saved weeks and topics will guide teaching materials and assessments.</p>
          <button type="button" className="btn btn-primary" onClick={() => setParams({ ...own, term, tab: 'stream', intake: '1' })}>Upload approved syllabus</button>
        </section>)}
      {section === 'class-syllabus' && (syllabus?.approvedFile ? <ClassSyllabus course={selected} syllabus={syllabus} onOpenStream={() => go('stream')} /> : <p>No uploaded syllabus is recorded for this class.</p>)}
      {section === 'class-list' && <ClassPeople course={selected} data={scoped} readOnly={!writable} />}
      {['scores', 'access', 'performance'].includes(section) && (records.projectionCurrent && !activityCurrent ? <ClassActivityStatus /> : records.projectionCurrent ? <ClassScores course={selected} data={scoped} view={section} /> : records.loading ? <LoadingStatus label="Loading class results..." /> : <button type="button" className="btn btn-secondary" disabled={!records.online} onClick={() => void records.load(true)}>Retry loading class results</button>)}
      {section === 'blocks' && <>
        <div className="class-section-heading"><h2>Block section</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => go('stream')}>Back to Stream</button></div>
        {schedules.length>0&&<section className="card mb-24"><div className="card-header"><h2>Teaching schedule and load</h2></div><div className="card-body">{schedules.map(load=><div key={load.key} className="mb-16"><strong>{load.block}</strong><TeachingLoadFacts load={load}/></div>)}<p className="text-sm text-muted">These are the reviewed load records. Set actual class dates and delivery times below.</p></div></section>}
        <CourseBlockSections course={selected} syllabus={syllabus} data={scoped} readOnly={!writable}/>
      </>}
    </>}
    </div>
  </PageModal>
}
