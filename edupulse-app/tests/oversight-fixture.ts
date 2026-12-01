import type {Page} from '@playwright/test'
import {restorationUI} from './role-restoration-fixture'
import type {AcademicData} from '../src/components/academic/academicData'
export async function oversightUI(page:Page,role='dean') {
 const fixture=await restorationUI(page,role),data=fixture.records,first=data.courses[0],material=data.publications[0]
 first.academic_year='2026-2027';first.semester='1st Semester'
 first.outline=[1,2].map(week=>({week,contents:['Networks'],ilos:'Explain networking concepts.'}))
 const second={...structuredClone(first),id:'c'.repeat(32),instructor_id:'second-sample-instructor',instructor_name:'Second sample instructor',active:false,syllabus_status:'drafted',outline:[1,2,3].map(week=>({week,contents:['Networks'],ilos:'Explain networking concepts.'}))}
 data.courses.push(second)
 data.enrollments=[data.enrollments[0],{...data.enrollments[1],course_id:second.id}]
 const assessment={...structuredClone(material),id:'assessment-sample',type:'assessment',title:'Published assessment',source_version:'v1'}
 data.publications=[material,assessment,{...structuredClone(material),id:'future-sample',week:2,title:'Scheduled example',release_at:'2999-01-01T00:00:00Z'},{...structuredClone(material),id:'outside-outline',week:9,title:'Unplanned-week example'},{...structuredClone(material),id:'retained-sample',active:false,week:2,title:'Retained example'}]
 if(role==='dean'){
  data.attempts=[{id:'recorded-attempt',publication_id:assessment.id,source_version:'v1',student_email:data.enrollments[0].student_email,score:2,max_score:3,submitted_at:'2026-10-25T00:00:00Z'},{id:'admin-test-attempt',publication_id:assessment.id,source_version:'v1',student_email:data.enrollments[0].student_email,score:3,max_score:3,is_test:true,submitted_at:'2999-01-01T00:00:00Z'}]
  data.accesses=[{publication_id:material.id,student_email:data.enrollments[0].student_email,first_opened_at:'2026-10-24T00:00:00Z'},{publication_id:material.id,student_email:data.enrollments[0].student_email,first_opened_at:'2999-01-01T00:00:00Z',is_test:true}]
 }
 data.deliveryParticipation=[{publication_id:material.id,block:'bsit-1a',expected:2,completed:1},{publication_id:assessment.id,block:'bsit-1a',expected:2,completed:1},{publication_id:'outside-outline',block:'bsit-1a',expected:2,completed:0}]
 const assigned:NonNullable<AcademicData['institutional']>=[]
 for(const [index,course] of [first,second].entries()){
  const instructorId=String(course.instructor_id||''),instructorName=String(course.instructor_name||course.instructor_id||'')
  const parent=`course:${course.course_code}:${instructorId}`,block=index===0?'BSIT-1A':'BSIT-2A'
  assigned.push(
   {kind:'loads',record_key:parent,data:{CourseCode:course.course_code,CourseTitle:course.course_title,InstructorID:instructorId,InstructorName:instructorName,LoadType:'course',AcademicYear:'2026-2027',Semester:'1st Semester'}},
   {kind:'loads',record_key:`${course.course_code}|${block}|1st Semester|2026-2027`,data:{CourseCode:course.course_code,InstructorID:instructorId,InstructorName:instructorName,LoadType:'class',ParentLoadKey:parent,Block:block,AcademicYear:'2026-2027',Semester:'1st Semester',ScheduleDays:index===0?'M':'T',ScheduleTime:index===0?'7:30 - 9:00':'10:00 - 11:30',Room:index===0?'A310':'B204'}}
  )
 }
 data.institutional=[{kind:'term_calendar',record_key:'1st Semester|2026-2027',data:{ClassesStart:'2026-08-03',Weeks:'18'}},...assigned]
 return fixture
}
