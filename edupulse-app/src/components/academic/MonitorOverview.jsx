import {BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer} from 'recharts'
import {Panel,Empty,Table,CsvButton} from './AcademicUI'
import {currentAttempts,deliverySummary} from './academicData'
import {courseAssignments,syllabusState} from './deanRecordModel'
import {courseDelivery} from './deliveryOversight'
import {termCalendar} from '../../utils/blockCalendar'
import ReadinessCharts from './ReadinessCharts'
import {SYLLABUS_STATUS_META} from '../../data/syllabusStatus'

function CourseTick({x,y,payload}) {
 const [code,name,blocks]=String(payload.value).split(' - '),detail=blocks||name||''
 return <text x={x-8} y={y} textAnchor="end" fill="var(--gray-600)" fontSize={11}><title>{payload.value}</title><tspan x={x-8} dy={-4}>{code}</tspan><tspan x={x-8} dy={14}>{detail.length>18?detail.slice(0,15)+'...':detail}</tspan></text>
}
const address=value=>String(value||'').trim().toLowerCase()
const classKey=(course,block)=>`${course}\0${String(block||'').trim().toLowerCase()}`

function activityByClass(data,released) {
 const publicationById=new Map(released.map(item=>[item.id,item]))
 const blocksByStudent=new Map()
 for(const row of data.enrollments||[]){
  if(row.suspended||!address(row.student_email)||!row.block_section)continue
  const key=`${row.course_id}\0${address(row.student_email)}`
  const blocks=blocksByStudent.get(key)||new Set()
  blocks.add(classKey(row.course_id,row.block_section));blocksByStudent.set(key,blocks)
 }
 const counts=new Map()
 const record=(publicationId,studentEmail,field,isTest)=>{
  if(isTest)return
  const publication=publicationById.get(publicationId)
  if(!publication)return
  const blocks=blocksByStudent.get(`${publication.course_id}\0${address(studentEmail)}`)
  if(!blocks)return
  for(const key of blocks){const count=counts.get(key)||{opens:0,attempts:0};count[field]++;counts.set(key,count)}
 }
 for(const access of data.accesses||[]){
  const publication=publicationById.get(access.publication_id)
  if(publication&&publication.type!=='assessment')record(access.publication_id,access.student_email,'opens',access.is_test)
 }
 for(const attempt of currentAttempts({...data,attempts:(data.attempts||[]).filter(attempt=>!attempt.is_test),publications:released})){
  const publication=publicationById.get(attempt.publication_id)
  if(publication?.type==='assessment')record(attempt.publication_id,attempt.student_email,'attempts',attempt.is_test)
 }
 return counts
}

function weekProgress(data,load,now) {
 const calendar=termCalendar(data.institutional||[],load.semester,load.academicYear)
 if(!calendar)return <span className="text-muted">Term calendar not recorded</span>
 const start=Date.parse(`${calendar.classesStart}T00:00:00+08:00`)
 if(!Number.isFinite(start)||calendar.weeks<1)return <span className="text-muted">Term calendar not recorded</span>
 const week=Math.floor((now-start)/604800000)+1,position=Math.max(0,Math.min(calendar.weeks,week))
 const label=week<1?`Before week 1 of ${calendar.weeks}`:week>calendar.weeks?`After week ${calendar.weeks} of ${calendar.weeks}`:`Week ${week} of ${calendar.weeks}`
 return <div className="class-week-progress"><span>{label}</span><progress max={calendar.weeks} value={position} aria-label={`Term progress for ${load.code}: ${label}`}/></div>
}

export default function MonitorOverview({data,courseId='',search=''}) {
 const summaries=deliverySummary(data)
 const instructor=course=>course.instructor_name||data.faculty?.find(person=>person.id===course.instructor_id)?.name||'No instructor recorded'
 const now=Date.now()+(data.clockOffset||0)
 // Blocks and class lists belong to the Course and Students pages; this table is about syllabus and delivery only.
 const headers=['Course','Title','Instructor','Syllabus','Released materials','Released assessments','Released teaching weeks','Planned teaching weeks','Coverage']
 const rows=summaries.map(course=>[course.course_code,course.course_title,instructor(course),course.syllabus_status?.replaceAll('_',' ')||(course.active?'Active':'Not active'),course.materials,course.assessments,course.coveredWeeks,course.plannedWeeks,course.coverage===null?'No outline recorded':`${course.coverage}%`])
 const publications=data.publications.filter(item=>item.active&&(!item.release_at||Date.parse(item.release_at)<=now))
 const released=publications
 const activity=activityByClass(data,released)
 const loads=courseAssignments(data).filter(load=>
  (!courseId||data.courses.some(course=>course.id===courseId&&course.course_code.toLowerCase()===load.code.toLowerCase()))&&
  (!search||`${load.code} ${load.title||''} ${load.instructorName}`.toLowerCase().includes(search.trim().toLowerCase())))
 const classHeaders=['Instructor','Course / class','Syllabus','Released materials','Material opens','Released assessments','Assessment attempts','Term and delivery progress']
 const classRows=loads.flatMap(load=>{
  const delivery=courseDelivery(data,load,now),syllabus=delivery.syllabus
  const items=syllabus?released.filter(item=>item.course_id===syllabus.id):[]
  const materialCount=items.filter(item=>item.type!=='assessment').length
  const assessmentCount=items.filter(item=>item.type==='assessment').length
  const sections=delivery.blocks.length?delivery.blocks:[{block:'No block section',students:0,plannedWeeks:delivery.plannedWeeks,deliveredWeeks:0,scheduledWeeks:0,unscheduledWeeks:0}]
  return sections.map(section=>{
   const counts=activity.get(classKey(syllabus?.id||'',section.block))||{opens:0,attempts:0}
   const syllabusLabel=syllabus?(SYLLABUS_STATUS_META[syllabusState(syllabus)]?.label||'Status not recorded'):'No syllabus'
   return [load.instructorName,`${load.code} — ${load.title||syllabus?.course_title||'Title not recorded'} · ${section.block}`,syllabusLabel,materialCount,counts.opens,assessmentCount,counts.attempts,<div key={`${load.key}:${section.block}`} className="class-delivery-progress">{weekProgress(data,load,now)}<span>{section.deliveredWeeks} of {section.plannedWeeks} planned teaching weeks delivered{section.scheduledWeeks?` · ${section.scheduledWeeks} scheduled`:''}{section.unscheduledWeeks?` · ${section.unscheduledWeeks} without a class window`:''}</span></div>]
  })
 })
 return <>
  <ReadinessCharts data={data}><Panel title="Released courseware by course">{summaries.length?<div role="img" aria-label="Released materials and assessments by course"><ResponsiveContainer width="100%" height={Math.max(260,summaries.length*52)}><BarChart layout="vertical" data={summaries.map(course=>({...course,label:`${course.course_code} - ${instructor(course)}${course.blocks.length?' - '+course.blocks.join(', '):''}`}))}><CartesianGrid stroke="var(--gray-200)" strokeDasharray="3 3"/><XAxis type="number" allowDecimals={false} tick={{fill:'var(--gray-600)'}}/><YAxis type="category" dataKey="label" width={112} interval={0} tick={<CourseTick/>}/><Tooltip contentStyle={{background:'var(--white)',borderColor:'var(--gray-200)',color:'var(--gray-800)'}}/><Bar name="Materials / activities" dataKey="materials" fill="var(--sky-500)" isAnimationActive={false}/><Bar name="Assessments" dataKey="assessments" fill="var(--purple-500)" isAnimationActive={false}/></BarChart></ResponsiveContainer></div>:<Empty/>}</Panel></ReadinessCharts>
  <Panel title="Syllabus and delivery overview" actions={<CsvButton headers={headers} rows={rows} name="syllabus-and-delivery"/>}><Table label="Syllabus and delivery by course" headers={headers} rows={rows}/><p className="text-sm text-muted mt-16">Coverage counts planned teaching weeks with at least one released item. Examination or unplanned weeks, future releases and drafts do not raise it. Coverage does not establish completion of every planned activity. Approval remains offline.</p>
   {summaries.map(course=><details className="academic-details" key={course.id}><summary>{course.course_code} - {course.course_title} - {instructor(course)} - View course details</summary><p>{course.active?'Active syllabus':'Syllabus not active'}</p><Table headers={['Publication','Week','Type','Status']} rows={data.publications.filter(item=>item.course_id===course.id).map(item=>[item.title,item.week,item.type,!item.active?'Retained':item.release_at&&new Date(item.release_at).getTime()>Date.now()?'Scheduled':'Released'])}/></details>)}
  </Panel>
  <details className="academic-details"><summary>Released courseware titles ({publications.length})</summary><Table headers={['Course','Instructor','Title','Week','Type']} rows={publications.map(item=>{const course=data.courses.find(course=>course.id===item.course_id);return [course?.course_code,course?instructor(course):'No instructor recorded',item.title,item.week,item.type]})}/></details>
  <Panel title="Instructor delivery and learner access by class"><Table label="Instructor delivery and access by class" headers={classHeaders} rows={classRows} empty="No instructor classes are recorded for this term."/><p className="text-sm text-muted mt-16">Material opens and assessment attempts exclude Admin demonstrations. Term progress uses the recorded academic calendar; teaching-week counts use the assigned syllabus and saved delivery windows.</p></Panel>
 </>
}
