import {Fragment,useEffect,useState} from 'react'
import {useWorkspaceViewState} from '../../context/WorkspaceContext'
import {isOutlineExam} from '../../utils/outlineSections'
import {coversMaterial,isTeachingMaterial,teachingSequence,weekTopics} from '../../utils/instructorCourses'
import ResourceLinks from './StudentResourceLinks'
import {useLocation,useSearchParams} from 'react-router-dom'
import {currentAttempts} from './academicData'
import {deliveryState,deliveryTimeLabel} from '../../utils/blockDelivery'
import {courseProgress,dueOf,isDelivered,itemProgress,recordsNow} from './studentProgress'
import { assessmentTitle } from '../../data/assessmentFormats'
import StudentProgressBar from './StudentProgressBar'
import ClassResultMatrix, { classResults, ClassPerformanceSummary } from '../classroom/ClassResultMatrix'
import { useAuth } from '../../context/AuthContext'
import TeachingAttachments from '../courseware/TeachingAttachments'
import {Table} from './AcademicUI'
import TopicReader from '../classroom/TopicReader'
import ClassAnnouncement from '../classroom/ClassAnnouncement'
import ClassUpcomingCard from '../classroom/ClassUpcomingCard'
import '../classroom/classroom.css'
import './student-classroom.css'

const time=value=>value?new Date(value).toLocaleString('en-PH',{timeZone:'Asia/Manila'}):'No due date'
export default function StudentCoursePanels({course,data,onOpen,busy}){
 const {state:historyState}=useLocation()
 const {user}=useAuth()
 const [resourceFilter,setResourceFilter]=useState('all')
 const [params,setParams]=useSearchParams()
 const tabs=[['stream','Stream'],['scores','Scores'],['access','Teaching Material Access'],['performance','Performance'],['outline','Syllabus / Course Outline']]
 const requestedTab=params.get('studentTab')
 const tab=tabs.some(([id])=>id===requestedTab)?requestedTab:'stream'
 const posts=(course.suspended ? [] : data.announcements||[]).filter(a=>a.course_id===course.id).sort((a,b)=>b.created_at.localeCompare(a.created_at))
 const items=data.publications.filter(p=>p.active&&p.course_id===course.id).sort((a,b)=>a.week-b.week)
 const now=recordsNow(data)
 const results = tab === 'scores' || tab === 'access' || tab === 'performance' ? classResults({ ...data, publications: items }, { personal: true, includeDemonstrations: Boolean(user?.supportSubject) }) : null
 const attempts=new Map(currentAttempts(data).map(attempt=>[attempt.publication_id,attempt]))
 const attemptFor=item=>attempts.get(item.id)
 const state=item=>{
  if(item.content?.fileAssessment&&itemProgress(data,item).done)return 'Submitted'
  const attempt=attemptFor(item)
  if(attempt?.grading_status==='pending_review')return 'Pending Review'
  const delivery=deliveryState(item,now)
  const due=dueOf(item)
  const closed=delivery==='closed'||Boolean(due&&Date.parse(due)<now)
  if(!attempt&&delivery==='unconfigured')return 'Awaiting schedule'
  if(!attempt&&(delivery==='scheduled'||item.release_at&&Date.parse(item.release_at)>now))return 'Scheduled'
  const session=(data.sessions||[]).find(entry=>entry.publication_id===item.id&&String(entry.source_version)===String(item.source_version)&&entry.attempt_no>(attempt?.attempt_no||0))
  if(session&&!closed)return 'In progress'
  if(attempt)return 'Reviewed'
  if(closed)return 'Missing'
  return 'Not started'
 }
 const kindOf=item=>item.type==='assessment'?'assessment':item.content?.submissionOnly?'submission':'material'
 const resource=item=>{
  const progress=kindOf(item)==='material'?itemProgress(data,item):null
  return <article key={item.id} className="student-resource" data-kind={kindOf(item)}>
   {item.type==='assessment'?<><h3>{item.content?.fileAssessment ? 'Uploaded assessment' : assessmentTitle(item.content?.questions)}</h3><p className="student-resource-subtitle">{item.title}</p></>:<><p className="student-resource-kind">{item.content?.submissionOnly?'Submission bin':'Teaching material'}</p><h3>{item.title}</h3></>}
   {item.type==='assessment'&&item.content?.fileAssessment ? <p className="text-sm text-muted">{state(item)} ? Submit a file or link using the submission bin.</p> : item.type==='assessment'?<p className="text-sm text-muted">{state(item)} · {item.content?.questions?.length??'Unspecified'} questions · {item.content?.totalPoints??item.content?.questions?.length??'Unspecified'} points · {time(item.due_at)}{item.due_at?' (Philippine time)':''}</p>:<p>{item.content?.description}</p>}{progress?.total>0&&<StudentProgressBar value={progress.percent} total={100} label={item.title+' reading progress'} text={progress.done?'Done':`${progress.percent}% read`}/>}<ResourceLinks links={[...(item.content?.links||[]),...(item.content?.attachments||[]).filter(f=>f.url)]}/><TeachingAttachments attachments={(item.content?.attachments||[]).filter(f=>f.path)}/><button className="btn btn-secondary" disabled={busy} data-student-open={item.id} onClick={event=>onOpen(item,event.currentTarget)}>{item.type==='assessment'?(state(item)==='In progress'?'Resume assessment':attemptFor(item)?'Review assessment':'Open assessment'):item.content?.submissionOnly?'Open submission bin':'Open material'}</button>{!['legacy','open'].includes(deliveryState(item,now))&&<p className="text-sm text-muted">{deliveryState(item,now)==='scheduled'?'Scheduled for a later class':deliveryState(item,now)==='closed'?'Class delivery window closed':'Delivery schedule not yet available'}</p>}</article>
 }
 const delivered = course.suspended ? [] : items.filter(item => isDelivered(item, now))
 const teaching = delivered.filter(isTeachingMaterial)
 const announcedWeeks = posts.filter(post => post.week).map(post => post.week)
 const groupsByWeek = new Map([...new Set([...delivered.map(item => item.week), ...announcedWeeks])].map(week => {
  const row = course.outline?.find(entry => entry.week === week)
  const topics = row && !isOutlineExam(row) ? weekTopics(row) : []
  const weekly = delivered.filter(item => item.week === week)
  const groups = topics.map(topic => ({ week, topic, entries: [], posts: posts.filter(post => post.week === week && post.topic_id === topic.id) }))
  const other = { week, topic: { id: 'published', title: row && isOutlineExam(row) ? 'Examination' : 'Published content' }, entries: [], posts: [] }
  for (const item of weekly) {
   const topicId = item.content?.courseTopicId || item.content?.outlineSectionId
   const group = groups.find(group => group.topic.id === topicId) || (groups.length === 1 ? groups[0] : other)
   group.entries.push(item)
  }
  for (const group of [...groups, other]) {
   const hasTeaching = group.entries.some(isTeachingMaterial)
   group.entries = group.entries.filter(item => {
    if (kindOf(item) !== 'assessment') return true
    const sourceIds = item.content?.coverage?.materialIds
    if (!Array.isArray(sourceIds) || !sourceIds.length) return hasTeaching
    return sourceIds.every(id => teaching.some(material => material.week <= item.week &&
     (id === material.id || id === material.workspace_item_id || id === material.content?.courseItemId)))
   })
  }
  return [week, [...groups, other].filter(group => group.entries.length || group.posts.length)]
 }))
 const streamItems = [...groupsByWeek.values()].flatMap(groups => groups.flatMap(group => group.entries))
 const upcoming = []
 if (tab === 'stream' && !course.suspended) {
  const openings = new Map()
  for (const item of items) {
   if (!isTeachingMaterial(item) || deliveryState(item, now) !== 'scheduled') continue
   const at = item.delivery_open_at
   if (Date.parse(at) > now && (!openings.has(item.week) || Date.parse(at) < Date.parse(openings.get(item.week)))) openings.set(item.week, at)
  }
  for (const [week, at] of openings) upcoming.push({ key: `open:${week}`, at, text: `Week ${week} opens` })
  for (const item of streamItems) {
   const at = dueOf(item)
   if (item.type === 'assessment' && Date.parse(at) > now && !itemProgress(data, item).done) upcoming.push({ key: `due:${item.id}`, at, text: `Due: ${item.title}` })
  }
  upcoming.sort((first, second) => Date.parse(first.at) - Date.parse(second.at))
 }
 const weeks = [...new Set([...streamItems.map(item => item.week), ...announcedWeeks])].sort((a, b) => b - a)
 const progress = courseProgress({ ...data, publications: items }, course.id, now)
 const scope = `class:student:${course.id}`
 const [topicKey, setTopicKey] = useWorkspaceViewState(`${scope}:stream-topic-reader`, null)
 const focusedPost = tab === 'stream' ? posts.find(post => post.id === params.get('item')) : null
 const requestedWeek = tab === 'stream' ? Number(focusedPost?.week || params.get('week')) : 0
 const focusedWeek = weeks.includes(requestedWeek) ? requestedWeek : 0
 const activeFilter = focusedPost ? 'all' : resourceFilter
 const showPosts = ['all', 'announcement'].includes(activeFilter)
 const visibleWeeks = weeks.filter(week => (!focusedWeek || week === focusedWeek) &&
  (activeFilter === 'all' || (activeFilter === 'announcement' ? posts.some(post => post.week === week) : streamItems.some(item => item.week === week && kindOf(item) === activeFilter))))
 const groupKey = group => `${group.week}:${group.topic.id}`
 const openedTopic = [...groupsByWeek.values()].flat().find(group => groupKey(group) === topicKey && group.entries.length)
 useEffect(() => {
  if (focusedPost) document.getElementById('announcement-' + focusedPost.id)?.focus()
  else if (focusedWeek && historyState?.focusWeek !== false && !params.has('item') && !params.has('publication')) document.getElementById(`week-${focusedWeek}-heading`)?.focus()
 }, [focusedPost, focusedWeek, params, historyState?.focusWeek])
 const selectWeek = week => {
  const next = new URLSearchParams(params)
  if (week) next.set('week', week)
  else next.delete('week')
  next.delete('item')
  setParams(next, { replace: true, state: { ...historyState, focusWeek: false } })
 }
 const renderPosts = (announcements, before, topic) => showPosts && announcements
  .filter(post => (post.placement === 'before') === before)
  .map(post => <ClassAnnouncement key={post.id} post={post} authorName={course.instructor_name} topicTitle={topic} />)
 const topicProgress = (entries, kind, label) => {
  const relevant = entries.filter(item => kindOf(item) === kind)
  const done = relevant.filter(item => itemProgress(data, item).done).length
  return <div className="stream-topic-progress"><strong>{label}</strong>
   {relevant.length ? <StudentProgressBar value={done} total={relevant.length} label={label + ' completed'} text={`${done}/${relevant.length} done`}/> : <span className="text-sm text-muted">None delivered</span>}
  </div>
 }
 const topicResource = item => {
  if (kindOf(item) === 'material') return resource(item)
  const sources = teaching.filter(material => material.week <= item.week && coversMaterial(item, material))
  const overall = item.content?.overallAssessment || item.content?.overallSubmission
  if (!overall && !sources.length) return resource(item)
  return <section key={item.id} className={overall ? 'student-overall-work' : 'student-related'} aria-label={overall ? 'Overall assessment' : undefined}>
   {sources.length > 0 && <p className="text-sm text-muted">Covers {sources.map(source => source.title).join(', ')}</p>}
   {resource(item)}
  </section>
 }
 const changeSection=id=>{
  if(id===tab)return
  const next=new URLSearchParams(params)
  next.set('studentTab',id)
  next.delete('item')
  next.delete('assessmentTab')
  next.delete('week')
  setParams(next,{replace:true,state:{...historyState,focusWeek:false}})
 }
 function moveSectionFocus(event){
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
  const controls=Array.from(event.currentTarget.querySelectorAll('button'))
  const current=controls.indexOf(event.target)
  if(current===-1)return
  event.preventDefault()
  const next=event.key==='Home'?0:event.key==='End'?controls.length-1:
   (current+(event.key==='ArrowRight'?1:-1)+controls.length)%controls.length
  controls[next]?.focus()
 }
 return <>
 <nav className="student-course-tabs" aria-label="Student course sections" onKeyDown={moveSectionFocus}>
  {tabs.map(([id,label])=><button type="button" key={id} className={id===tab?'btn btn-primary':'btn btn-ghost'} aria-pressed={id===tab} onClick={event=>{
   if(id!==tab)event.currentTarget.closest('.page-modal-body')?.scrollTo(0,0)
   changeSection(id)
  }}>{label}</button>)}
 </nav>
 {tab==='stream'&&<div className="class-stream student-class-stream">
  <aside className="class-aside" aria-label="Class schedule reminders">
   <ClassUpcomingCard items={upcoming} formatDate={deliveryTimeLabel} emptyMessage="No upcoming openings or due dates for this class." />
  </aside>
  <div className="class-feed">
  {data.classroomError&&<p role="alert">{data.classroomError}</p>}
  {showPosts && !focusedWeek && posts.some(post => !post.week) && <section aria-label="Class announcements">
   {posts.filter(post => !post.week).map(post => <ClassAnnouncement key={post.id} post={post} authorName={course.instructor_name}/>)}
  </section>}
 <section aria-label="Weekly teaching materials and assessments" className="class-feed">
  {weeks.length > 0 && <div className="student-topic-filters">
   <label className="form-label">Week
    <select className="form-input" value={focusedWeek || ''} onChange={event => selectWeek(event.target.value)}>
     <option value="">All weeks</option>
     {[...weeks].reverse().map(week => <option key={week} value={week}>Week {week}</option>)}
    </select>
   </label>
   <label className="form-label">Show resources
    <select className="form-input" value={activeFilter} onChange={event => { if (focusedPost) selectWeek(String(focusedWeek || '')); setResourceFilter(event.target.value) }}>
     <option value="all">All resources</option>
     <option value="material">Teaching materials</option>
     <option value="assessment">Assessments</option>
     <option value="submission">Submission bins</option>
     <option value="announcement">Announcements</option>
    </select>
   </label>
  </div>}
  {visibleWeeks.map(week => {
   const weeklyGroups = groupsByWeek.get(week)
   const groups = weeklyGroups.filter(group => (showPosts && group.posts.length) ||
    group.entries.some(item => activeFilter === 'all' || kindOf(item) === activeFilter))
   const topicIds = new Set(weeklyGroups.map(group => group.topic.id))
   const weekPosts = posts.filter(post => post.week === week && !topicIds.has(post.topic_id))
   const single = groups.length === 1 ? groups[0] : null
   return <div key={week} className="class-stream-group">
    {renderPosts(weekPosts, true)}
    <section className="class-stream-week" aria-label={`Week ${week}`}>
     <header className="class-stream-heading">
      <div><h2 id={`week-${week}-heading`} tabIndex={-1}>{single?.topic.title || `Week ${week}`}</h2>{single && <p className="text-sm text-muted">Week {week}</p>}</div>
     </header>
     {renderPosts(weekPosts, false)}
     {groups.map(group => <Fragment key={group.topic.id}>
      {renderPosts(group.posts, true, group.topic.title)}
      <section className="class-stream-topic" aria-label={group.topic.title}>
       {(group.entries.length > 0 && activeFilter !== 'announcement') ? <div className={`stream-topic-summary${single ? ' student-single-topic' : ''}`}>
        {!single && <h3>{group.topic.title}</h3>}
        {topicProgress(group.entries, 'material', 'Teaching materials')}
        {topicProgress(group.entries, 'assessment', 'Assessments')}
        <button type="button" className="btn btn-secondary btn-sm" aria-label={`Open topic ${group.topic.title}, Week ${week}`} onClick={() => { if (focusedPost) selectWeek(String(week)); setTopicKey(groupKey(group)) }}>Open</button>
       </div> : !single && <h3>{group.topic.title}</h3>}
       {renderPosts(group.posts, false, group.topic.title)}
      </section>
     </Fragment>)}
    </section>
   </div>
  })}
  {!visibleWeeks.length && !(showPosts && posts.some(post => !post.week) && !focusedWeek) && <p role="status">{weeks.length ? 'No resources match these filters.' : 'No weekly resources have been delivered for this class.'}</p>}
  {!focusedPost && openedTopic && <TopicReader key={topicKey} scope={scope} group={openedTopic} items={teachingSequence(openedTopic.entries)}
   isAssessment={item => kindOf(item) !== 'material'} renderItem={topicResource} onClose={() => setTopicKey(null)}
   hideEmptyAssessments
   initialTab={['assessment', 'submission'].includes(activeFilter) || openedTopic.entries.every(item => kindOf(item) !== 'material') ? 'assessments' : 'materials'}/>}
 </section>
 </div>
 </div>}
 {tab==='performance'&&<ClassPerformanceSummary results={results} personal progress={progress}/>}
 {(tab==='scores'||tab==='access')&&<ClassResultMatrix results={results} kind={tab} personal onOpen={onOpen} busy={busy}/>}
 {tab==='outline'&&<section><h2>Published Course Outline</h2>{course.active&&course.outline?.length?<Table label="Published outline" headers={['Week','Contents','Learning outcomes']} rows={course.outline.map(row=>[row.week,Array.isArray(row.contents)?row.contents.join('\n'):row.contents,row.ilos||'Not recorded'])}/>:<p>No approved course outline has been published for this class.</p>}
  {course.active&&course.source_links?.length>0&&<section aria-label="Recorded course sources">
   <h3>Recorded sources</h3><ResourceLinks links={course.source_links}/>
  </section>}
 </section>}
 </>
}
