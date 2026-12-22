import type {Page} from '@playwright/test'
import {deanManagementUI} from './dean-management-fixture'

const teacher='22222222-2222-4222-8222-222222222222'
/** A real searchable PDF table with fictional identities. */
export async function teachingLoadPdf(subject:[string,string]=['IT 102 A','Programming foundations']){
 const width=1000,height=650,xs=[30,55,155,385,535,580,620,660,705,770,835,895,970],ys=[520,480,440,400]
 const texts:[string,number,number][]=[['CONFIRMATION OF TEACHING LOAD',280,615],['First Semester, AY 2026-2027',310,590],['Instructor: ALEX SAMPLE',30,565],['Highest Degree Earned: Masters',30,545],...['SUBJECT','DESCRIPTIVE TITLE','TIME','DAY','UNIT','LEC','LAB','HOURS','ROOM','STUDENT','COURSE'].map((s,i)=>[s,xs[i+1]+3,500] as [string,number,number]),['1',35,460],...[...subject,'7:30 - 10:00','TTH','3','2','1','5','A310','35','BSIT'].map((s,i)=>[s,xs[i+1]+3,460] as [string,number,number]),['TOTAL UNITS:',385,420],['3',583,420],['TOTAL HOURS:',625,420],['5',708,420],['Conforme:',30,375]]
 const escape=(s:string)=>s.replace(/[\\()]/g,m=>'\\'+m)
 const stream=['0.6 w',...xs.map(x=>`${x} 400 m ${x} 520 l S`),...ys.map(y=>`30 ${y} m 970 ${y} l S`),...texts.map(([s,x,y])=>`BT /F1 10 Tf ${x} ${y} Td (${escape(s)}) Tj ET`)].join('\n')
 const objects=['','<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>`,`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
 let pdf='%PDF-1.4\n';const offsets:number[]=[]
 for(let i=1;i<objects.length;i++){offsets[i]=Buffer.byteLength(pdf);pdf+=`${i} 0 obj\n${objects[i]}\nendobj\n`}
 const start=Buffer.byteLength(pdf);pdf+=`xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map(n=>`${String(n).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`
 return new Uint8Array(Buffer.from(pdf))
}
export async function teachingLoadUI(page:Page,role='dean',loseFirstReceipt=false){
 const fixture=await deanManagementUI(page,role)
 fixture.records.institutional=fixture.records.institutional!.filter(r=>r.kind!=='loads')
 fixture.records.directory.instructors.push({id:teacher,name:'Alex Sample',email:'alex@example.invalid',status:'active',has_masters:true,degree:'Masters'})
 const commands:any[]=[],inference:string[]=[], receipts=new Map<string,object>()
 await page.route('**/api/ai?*',async route=>{
  const request=route.request(),action=new URL(request.url()).searchParams.get('action')
  if(['chat','operator','courseware','web-search','system-chat'].includes(action||'')){inference.push(action!);return route.fulfill({status:500,json:{error:{message:'No model call is permitted for load extraction.'}}})}
  if(action==='extract'){
   return route.fulfill({json:{kind:'pdf',text:'CONFIRMATION OF TEACHING LOAD',quality:{metrics:{pages:1},warnings:[]},meta:{},stages:[]}})
  }
  if(action==='academic'&&request.method()==='POST'&&request.postDataJSON()?.command?.action==='load.import_document'){
   const command=request.postDataJSON().command;commands.push(command)
   const previous=receipts.get(command.request_id)
   if(previous)return route.fulfill({json:previous})
   for(const course of command.new_courses||[])fixture.records.institutional!.push({kind:'course_terms',record_key:[course.code,course.semester,course.academic_year].join('|'),data:{CourseCode:course.code,CourseTitle:course.title,Units:String(course.units),Semester:course.semester,AcademicYear:course.academic_year}})
   for(const e of command.entries)fixture.records.institutional!.push({kind:'loads',record_key:'course:'+e.course_code+':'+e.instructor_id,data:{CourseCode:e.course_code,Block:'',LoadType:'course',Semester:e.semester,AcademicYear:e.academic_year,InstructorID:e.instructor_id,InstructorName:'Alex Sample',ScheduleTime:e.time,ScheduleDays:e.days,Room:e.room,Units:String(e.units),LectureUnits:String(e.lecture),LabUnits:String(e.lab),DeclaredHours:String(e.hours),ComputedHours:String(e.computed_hours),StudentCount:String(e.students),Program:e.program,SourceFile:command.filename,SourcePage:String(e.page)}})
   const receipt={imported:command.entries.length,created:command.entries.length,updated:0,unchanged:0,courses_created:command.new_courses?.length||0}
   receipts.set(command.request_id,receipt)
   if(loseFirstReceipt&&commands.length===1)return route.fulfill({status:503,json:{error:{message:'Response lost'}}})
   return route.fulfill({json:receipt})
  }
  return route.fallback()
 })
 return {...fixture,commands,inference}
}
