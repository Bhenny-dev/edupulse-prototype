import type { Page } from '@playwright/test'
import { academicUI } from './academic-ui-fixture'
export const DIRECTORY_PROGRAM='Bachelor of Science in Information Technology with Specialization in Web and Mobile Application Development'
export const DIRECTORY_DEPARTMENT='College of Information Technology'
type DirectoryStudent = { student_number: string; email: string; full_name: string; year_level: number; department: string; program: string }
type RosterStudent = { Email: string; Name: string; StudentID: string; YearLevel: string; Block: string; Program: string; Department: string }
type Registration = { courseCode: string; blockSection: string; students: RosterStudent[] }

export async function directoryFixture(page: Page, extraStudents: DirectoryStudent[] = []) {
 const instructorId='fe67b9d2-719b-4b10-91cd-76031ab115fe',course={id:'a'.repeat(32),course_code:'IT 102',course_title:'Computer Programming 1',instructor_id:instructorId,active:true,academic_year:'2026-2027',semester:'1st Semester'}
 const institutional=[{kind:'courses',record_key:'IT 102',data:{CourseCode:'IT 102',CourseTitle:'Computer Programming 1',Units:'3',Semester:'1st Semester',AcademicYear:'2026-2027'}},{kind:'loads',record_key:'IT 102|1st Semester|2026-2027',data:{LoadType:'course',InstructorID:instructorId,CourseCode:'IT 102',CourseTitle:'Computer Programming 1',Semester:'1st Semester',AcademicYear:'2026-2027'}},{kind:'loads',record_key:'IT 102|BSIT-1A|1st Semester|2026-2027',data:{LoadType:'class',ParentLoadKey:'IT 102|1st Semester|2026-2027',InstructorID:instructorId,CourseCode:'IT 102',Block:'BSIT-1A',Semester:'1st Semester',AcademicYear:'2026-2027'}}]
 const enrollments:Record<string,unknown>[]=[]
 await academicUI(page,async()=>({json:{courses:[course],publications:[],enrollments,attempts:[],accesses:[],institutional}}))
 const rows=[...Array.from({length:52},(_,i)=>({student_number:`SAMPLE-${String(i+1).padStart(3,'0')}`,email:`student${i+1}@example.invalid`,full_name:i===0?'Riley Demo':i===1?'Taylor Sample':`Synthetic Student ${i+1}`,year_level:i%2+1,department:DIRECTORY_DEPARTMENT,program:DIRECTORY_PROGRAM})),...extraStudents]
 let workspace={revision:0,data:{syllabi:[],content:{},registrations:[] as Registration[]},mode:'cloud'}
 let failed=false
 await page.route('**/api/ai?*',async route=>{
  const url=new URL(route.request().url()),action=url.searchParams.get('action')
  if(action==='students') {
   const q=(url.searchParams.get('q') || '').toLowerCase()
   const filtered=rows.filter(row=>(!q || `${row.full_name} ${row.student_number}`.toLowerCase().includes(q)) && (!url.searchParams.get('year') || String(row.year_level)===url.searchParams.get('year')) && (!url.searchParams.get('department') || row.department===url.searchParams.get('department')) && (!url.searchParams.get('program') || row.program===url.searchParams.get('program')))
   const offset=Number(url.searchParams.get('offset') || 0)
   return route.fulfill({json:{students:filtered.slice(offset,offset+50),total:filtered.length,offset,pageSize:50}})
  }
  if(action==='academic'){
   if(route.request().method()!=='GET'){
    const input=route.request().postDataJSON()
    if(input.operation==='class-list'){
     if(failed)return route.fulfill({status:503,json:{error:{code:'WORKSPACE_UNAVAILABLE',message:'Synthetic save failure: retry when connected.'}}})
     const candidates: { Email?: string; StudentID?: string }[] = input.students || []
     const students: RosterStudent[] = candidates.flatMap(student => {
      const row = rows.find(candidate => candidate.email === student.Email || candidate.student_number === student.StudentID)
      return row ? [{ Email: row.email, Name: row.full_name, StudentID: row.student_number, YearLevel: String(row.year_level), Block: input.block, Program: row.program, Department: row.department }] : []
     })
     const registration={assignmentKey:'IT 102|1st Semester|2026-2027',courseCode:'IT 102',courseTitle:'Computer Programming 1',blockSection:input.block,academicYear:'2026-2027',semester:'1st Semester',students,status:'active',uploadedBy:instructorId}
     const previous=workspace.data.registrations.find(item=>item.courseCode==='IT 102'&&item.blockSection===input.block)
     const savedStudents=previous?.students||[]
     const merged=input.mode==='replace'?students:[...savedStudents,...students.filter(incoming=>!savedStudents.some(saved=>saved.StudentID===incoming.StudentID||saved.Email===incoming.Email))]
     workspace.data.registrations=[...workspace.data.registrations.filter(item=>item.blockSection!==input.block),{...registration,students:merged}]
     enrollments.splice(0,enrollments.length,...merged.map(student=>({course_id:course.id,student_email:student.Email,display_name:student.Name,student_ref:student.StudentID,block_section:input.block,year_level:Number(student.YearLevel)})))
     return route.fulfill({json:{students:students.length,registration}})
    }
    return route.fulfill({json:{synced:true}})
   }
   return route.fulfill({json:{courses:[course],publications:[],enrollments,institutional,attempts:[],accesses:[]}})
  }
  if(action==='workspace') {
   if(route.request().method()==='PUT') {
    if(failed)return route.fulfill({status:503,json:{error:{code:'WORKSPACE_UNAVAILABLE',message:'Synthetic save failure: retry when connected.'}}})
    const input=route.request().postDataJSON();workspace={revision:workspace.revision+1,data:input.data,mode:'cloud'}
   }
   return route.fulfill({json:workspace})
  }
  return route.fallback()
 })
 return {failSaves:(value:boolean)=>{failed=value},workspace:()=>workspace}
}
