import{expect,type Page}from'@playwright/test'
import{deanManagementUI}from'./dean-management-fixture'

export async function historicalLoadsScene(page:Page,role:string,capture:(name:string)=>Promise<void>){
 const fixture=await deanManagementUI(page,role)
 const add=(id:string,name:string,degree:string)=>{
  fixture.records.institutional!.push({kind:'loads',record_key:`past:${id}`,data:{LoadType:'course',Block:'',CourseCode:'QA PAST',InstructorID:id,InstructorName:name,Email:`${id}@example.invalid`,Semester:'2nd Semester',AcademicYear:'2025-2026',SourceFile:'approved-past.pdf',HighestDegree:degree,HasMasters:degree==='Masters'?'Yes':'No',AllocationSource:'approved-historical-teaching-load',SourceRows:[{page:1,row:1,subject_code:'QA PAST-2',source_title:'Historical course',degree,time:'7:30 - 10:30',days:'M',units:3,hours:3,computed_hours:3,students:60}] as any,SourceForms:[{page:1,units:6,computedUnits:3,hours:3,computedHours:3}] as any}})
 }
 fixture.records.institutional!.push({kind:'course_terms',record_key:'past-course',data:{CourseCode:'QA PAST',CourseTitle:'Historical course',Units:'3',AcademicYear:'2025-2026',Semester:'2nd Semester',Status:'active'}})
 add('teacher-a','Alex Sample Instructor','Bachelor');add('archive-only','Archived Teacher','Masters');add('manager-id','Past Teaching Manager','Bachelor')
 await page.goto('/#/instructors')
 await expect(page.getByRole('row').filter({hasText:'Master in Information Technology'})).toBeVisible()
 await expect(page.getByRole('link',{name:'View instructor Archived Teacher',exact:true})).toHaveCount(0)
 await page.getByLabel('Academic term',{exact:true}).selectOption('2025-2026|2nd Semester')
 await expect(page.getByRole('link',{name:/View instructor /})).toHaveCount(3)
 await expect(page.getByRole('button',{name:'Add instructor',exact:true})).toHaveCount(0)
 await expect(page.getByRole('button',{name:/Instructor actions for/})).toHaveCount(3)
 await page.getByRole('button',{name:'Instructor actions for Alex Sample Instructor',exact:true}).click()
 await expect(page.getByRole('menuitem',{name:/^View /})).toBeVisible()
 for(const label of ['Edit instructor','Suspend instructor','Reactivate instructor','Remove instructor'])await expect(page.getByRole('menuitem',{name:label,exact:true})).toHaveCount(0)
 await page.keyboard.press('Escape')
 await page.getByRole('link',{name:'View instructor Alex Sample Instructor',exact:true}).click()
 await expect(page.getByRole('region',{name:'Instructor course loads'})).toContainText('QA PAST')
 await page.goto('/#/instructors?term=2025-2026%7C2nd%20Semester')
 const row=page.getByRole('row').filter({has:page.getByText('Alex Sample Instructor',{exact:true})}).first()
 await expect(row).toContainText('Historical teaching record');await expect(row).toContainText('Bachelor')
 await row.getByRole('button',{name:'Instructor actions for Alex Sample Instructor',exact:true}).click()
 await page.getByRole('menuitem',{name:'View QA PAST syllabus and contents',exact:true}).click()
 const modal=page.getByRole('dialog',{name:'Syllabus and teaching contents',exact:true})
 // The authorized course scan preserves historical block and source details as a read.
 const course=modal
 await expect(course.getByRole('region',{name:'QA PAST block 2'})).toContainText('M · 7:30 - 10:30')
 await course.getByText('1 retained source schedule row',{exact:true}).click()
 await expect(course).toContainText('approved-past.pdf');await expect(course).toContainText('Students listed');await expect(course).toContainText('60')
 await expect(course).toContainText('printed units total differs')
 expect(await course.locator('.teaching-load-source').evaluate(el=>el.clientWidth<=window.innerWidth-80)).toBe(true)
 await capture('historical-instructor')
 await page.reload();await expect(page.getByRole('dialog',{name:'Syllabus and teaching contents',exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'QA PAST block 2'})).toBeVisible()
 await page.keyboard.press('Escape')
 await page.goto('/#/records')
 if(role==='associate_dean'){
  await page.getByRole('navigation',{name:'File import views'}).getByRole('button',{name:'Course Loads',exact:true}).click()
  const imported=page.getByRole('table').getByRole('row').filter({hasText:'teacher-a'}).filter({hasText:'QA PAST'})
  await expect(imported).toContainText('Alex Sample Instructor')
 }else{
  const historicalCourse=page.getByRole('region',{name:'Course catalog and instructor loads'}).getByRole('row').filter({hasText:'QA PAST'}).filter({hasText:'Alex Sample Instructor'})
  await expect(historicalCourse).toBeVisible();await expect(historicalCourse.getByRole('button',{name:'Course actions for QA PAST Alex Sample Instructor',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Add Course',exact:true})).toHaveCount(0)
 }
 await page.getByLabel('Academic term',{exact:true}).selectOption('2026-2027|1st Semester')
 await page.goto('/#/instructors');await expect(page.getByRole('row').filter({hasText:'Master in Information Technology'})).toBeVisible()
 expect(fixture.commands).toHaveLength(0)
}
