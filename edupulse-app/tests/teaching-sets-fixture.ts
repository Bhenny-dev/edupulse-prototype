import type {Page} from '@playwright/test'
import {deliveryFixtureInput} from './delivery-fixture-data'
import {deliveryPlan} from '../scripts/lib/delivery-plan'
import {instructorUpdatesUI,sharedStore,sender} from './instructor-updates-fixture'
type TeachingSetSyllabus = { id:string; courseCode:string; courseTitle:string; status:string; teachingSetRole?:string; approvedFile?:unknown; courseInfo:{academicYear:string;periodOffered:string;creditUnits:number|string}; courseOutline:unknown[] }
export async function teachingSetsUI(page:Page){
 const input=deliveryFixtureInput(),plan=deliveryPlan(input),store=sharedStore()
 store.workspaces=Object.fromEntries(plan.owners.map(o=>[o.id,o.workspace.data]));store.revisions=Object.fromEntries(plan.owners.map(o=>[o.id,1]))
 store.shares=plan.shares.map((share,index)=>{
  const from=plan.owners.find(o=>o.id===share.sender)!,to=plan.owners.find(o=>o.id===share.recipient)!,source=from.workspace.data.syllabi.find(s=>s.id===share.syllabus)! as TeachingSetSyllabus
  const {approvedFile:_file,...snapshot}=source
  return {id:`${String(index+1).padStart(8,'0')}-1111-4111-8111-111111111111`,sender_id:from.id,recipient_id:to.id,syllabus_id:source.id,sender_name:'Synthetic '+from.name,recipient_name:'Synthetic '+to.name,created_at:'2026-11-12T04:00:00Z',courseCode:source.courseCode,courseTitle:source.courseTitle,snapshot,recipient_hidden:false}
 })
 const owner=plan.owners.find(o=>o.id===sender)!,draft=owner.workspace.data.syllabi.find(s=>(s as TeachingSetSyllabus).teachingSetRole==='draft')! as TeachingSetSyllabus
 // One saved check exposes the disabled Publish action before actual approval.
 owner.workspace.data.content[`gen-mat-${draft.id}-w1`].status='checked'
 const fixture=await instructorUpdatesUI(page,sender,store)
 const activeCourses=input.courses.filter(c=>c.instructor_id===sender),syllabusById=new Map(owner.workspace.data.syllabi.map(s=>{const row=s as TeachingSetSyllabus;return[row.id,row] as const}))
 fixture.records.institutional=[];fixture.records.attempts=[];fixture.records.accesses=[];fixture.records.publications=[];fixture.records.notices=[];fixture.records.events=[]
 fixture.records.courses=activeCourses.map(c=>{const syllabus=syllabusById.get(c.syllabus_id)!;return {id:c.id,course_code:c.course_code,course_title:syllabus.courseTitle,active:true,instructor_id:sender,syllabus_id:syllabus.id,academic_year:syllabus.courseInfo.academicYear,semester:syllabus.courseInfo.periodOffered}})
 fixture.records.institutional=activeCourses.flatMap(c=>{
  const syllabus=syllabusById.get(c.syllabus_id)!,parent=`${c.course_code}|${syllabus.courseInfo.periodOffered}|${syllabus.courseInfo.academicYear}`
  const rows:NonNullable<typeof fixture.records.institutional>=[
   {kind:'courses',record_key:c.course_code,data:{CourseCode:c.course_code,CourseTitle:syllabus.courseTitle,Units:String(syllabus.courseInfo.creditUnits),Semester:syllabus.courseInfo.periodOffered,AcademicYear:syllabus.courseInfo.academicYear}},
   {kind:'loads',record_key:parent,data:{LoadType:'course',InstructorID:sender,InstructorName:'Synthetic sender',CourseCode:c.course_code,CourseTitle:syllabus.courseTitle,TeachingSyllabusID:syllabus.id,Semester:syllabus.courseInfo.periodOffered,AcademicYear:syllabus.courseInfo.academicYear}},
   {kind:'loads',record_key:`${parent}|BSIT-1A`,data:{LoadType:'class',ParentLoadKey:parent,InstructorID:sender,CourseCode:c.course_code,Block:'BSIT-1A',Semester:syllabus.courseInfo.periodOffered,AcademicYear:syllabus.courseInfo.academicYear}},
  ]
  return rows
 })
 await page.route('**/api/ai?action=syllabus-sources',route=>route.fulfill({json:{sources:[]}}))
 return {...fixture,owner,draft,plan}
}
