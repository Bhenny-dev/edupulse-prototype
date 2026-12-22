import {test,expect,type Page} from './fixtures'
import {mkdir} from 'node:fs/promises'
import {monitoringUI} from '../monitoring-fixture'
import {academicUI} from '../academic-ui-fixture'
import {makePdf} from '../fixtures'
const root='../feature-documentation/system-manual/12-interface-and-loading'
async function shot(page:Page,name:string,selector?:string){await mkdir(root,{recursive:true});await(selector?page.locator(selector):page).screenshot({path:`${root}/${name}.png`,animations:'disabled'})}
export function interfaceCaptures(mobile=false){
 test('interface: monitor subviews remain reachable without a sidebar',async({page})=>{
  await page.goto('/');await page.getByRole('button',{name:'Dean',exact:true}).click();await page.goto('/#/monitor')
  const directory='../feature-documentation/system-walkthrough/03-dean-and-associate-dean'
  await expect(page.getByRole('heading',{name:'Course delivery progress',exact:true})).toBeVisible()
  await expect(page.locator('.app-sidebar')).toHaveCount(0)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
  if(!mobile)await page.screenshot({path:`${directory}/04-monitor-syllabus-status.png`,animations:'disabled',fullPage:true})
  else await shot(page,'09-mobile-delivery-progress')
  if(!mobile){
   await monitoringUI(page);await page.goto('/');await page.goto('/#/student-monitoring?course='+ 'a'.repeat(32)+'&block=BSIT-1A&tab=materials');await expect(page.getByRole('heading',{name:'Class access per material',exact:true})).toBeVisible()
   await page.locator('.monitoring-course-modal').screenshot({path:'../feature-documentation/system-walkthrough/04-instructor/10-student-monitoring-material-access.png',animations:'disabled'})
  }
 })
 test('interface: avatar launcher and dialog beside Pulse',async({page})=>{
  await page.goto('/');await page.getByRole('button',{name:'Instructor',exact:true}).click();await page.goto('/#/syllabus?tab=mine');await expect(page.getByRole('heading',{name:'Syllabus',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Upload syllabi',exact:true})).toBeVisible();await expect(page.getByTitle('View Syllabus',{exact:true}).first()).toBeVisible();await expect(page.locator('.app-sidebar')).toHaveCount(0)
  await shot(page,mobile?'06-mobile-page-tabs':'01-page-tabs');if(!mobile)await shot(page,'02-avatar-launcher','[data-pulse-ui="mascot"]')
  await page.getByTitle('View Syllabus',{exact:true}).first().click();await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click();const modal=page.locator('.overlay-backdrop > .modal-content'),panel=page.getByRole('dialog',{name:'Pulse',exact:true});await expect(panel).toBeVisible();const a=(await modal.boundingBox())!,b=(await panel.boundingBox())!;expect(mobile?a.y+a.height<=b.y:a.x+a.width<=b.x).toBe(true);await panel.getByRole('button', { name: 'Pulse options', exact: true }).click(); await panel.getByRole('button',{name:'Open workspace buddies',exact:true}).click();await expect(page.getByRole('dialog',{name:'Meet your crew.',exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('[data-pulse-ui="office"]')).toHaveCount(0);await expect(modal).toBeVisible();await shot(page,mobile?'07-mobile-dialog-and-pulse':'03-dialog-and-pulse')
 })
 test('interface: academic skeleton during an actual pending request',async({page})=>{
  let release!:()=>void;const held=new Promise<void>(r=>release=r);await academicUI(page,async()=>{await held;return {json:{courses:[],publications:[],enrollments:[],attempts:[],accesses:[]}}})
  try{await page.goto('/#/dashboard');await expect(page.getByRole('region',{name:'Loading academic records'})).toBeVisible();await shot(page,mobile?'08-mobile-records-loading':'04-records-loading')}finally{release()}
 })
 if(!mobile)test('interface: searchable syllabus text is extracted for review',async({page})=>{
  const lines=['Section 1: Course Information','Course Code: IT 102','Course Title: Computer Programming 1','Section 5: Course Outline','Week 1','ILOs: Explain variable declarations.','Topics: Variables and assignment']
  await page.goto('/');await page.getByRole('button',{name:'Instructor',exact:true}).click();await page.goto('/#/syllabus?tab=builder');await page.getByLabel('Upload syllabus DOCX or PDF').setInputFiles({name:'searchable-syllabus.pdf',mimeType:'application/pdf',buffer:Buffer.from(makePdf([lines]))});await expect(page.getByText('Extracted Sections Preview',{exact:true})).toBeVisible({timeout:30000});await shot(page,'05-searchable-syllabus-review','.upload-zone');await shot(page,'05-file-scan-progress','.upload-zone')
 })
}
export function academicCaptures(){test('academic UI fixtures: current records screens, no hosted authorization claim',async({browser})=>{
 test.setTimeout(120000)
 const course={id:'course-1',instructor_id:'fe67b9d2-719b-4b10-91cd-76031ab115fe',course_code:'IT 102',course_title:'Computer Programming 1',active:true,source_revision:4}
 const material={id:'pub-material',course_id:course.id,active:true,type:'material',week:1,source_version:1,title:'Canary variables lesson',content:{sections:[{heading:'Variables',body:'A variable stores a value.'}]}}
 const assessment={id:'pub-assessment',course_id:course.id,active:true,type:'assessment',week:1,source_version:1,title:'Canary variables assessment',content:{questions:[{text:'Which declaration creates a binding?',options:['let','if','else','return']},{text:'Which value is a number?',options:['42','true','null','undefined']},{text:'Which operator assigns a value?',options:['=','===','!==','>']}]}}
 const data={courses:[course],publications:[material,assessment],enrollments:[{course_id:course.id,student_email:'learner@example.invalid',student_ref:'SYN-001',display_name:'Synthetic learner',block_section:'BSIT-1A'}],attempts:[{publication_id:assessment.id,source_version:1,student_email:'learner@example.invalid',score:3,max_score:3,submitted_at:'2026-10-27T03:00:00Z'}],accesses:[{publication_id:material.id,student_id:'synthetic-learner',first_opened_at:'2026-10-27T02:00:00Z'}]}
 const problems:string[]=[];const dir='../feature-documentation/system-walkthrough/08-authenticated-records';await mkdir(dir,{recursive:true})
 const studentCourse=`dashboard?course=${course.id}&studentTab=stream`
 for(const [role,route,name,open] of [
  ['instructor','student-monitoring','01-instructor-records',''],
  ['student',studentCourse,'02-student-material','Open material'],
  ['student',studentCourse,'03-student-assessment','Review assessment'],
  ['student','performance','04-student-performance',''],
  ['dean','performance','05-dean-performance',''],
  ['associate_dean','monitor','06-associate-dean-oversight','']
 ]){
  const page=await browser.newPage({viewport:{width:1440,height:900},baseURL:test.info().project.use.baseURL})
  try{
   page.on('pageerror',e=>problems.push(e.message))
   page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|Refused to/.test(m.text()))problems.push(m.text())})
   await academicUI(page,async()=>({json:{...data,...(role==='associate_dean'?{attempts:[]}: {})}}),role)
   await page.goto('/#/'+route)
   await expect(page.getByText('Loading authorized academic records…')).toHaveCount(0)
   await expect(page.locator('h1')).toBeVisible()
   if(role==='student'&&route.startsWith('dashboard?')){
    const courseView=page.getByRole('dialog',{name:/IT 102/})
    const week=courseView.getByRole('region',{name:'Week 1',exact:true})
    await week.getByRole('button',{name:/^Open topic/}).first().click()
    if(name==='03-student-assessment'){
     const topic=page.getByRole('dialog',{name:'Published content',exact:true})
     await topic.getByRole('button',{name:'Assessments',exact:true}).click()
     await topic.getByRole('button',{name:open,exact:true}).click()
     await expect(page).toHaveURL(/item=pub-assessment/)
     const review=page.getByRole('dialog',{name:'Canary variables assessment',exact:true})
     await expect(review.getByText('Saved score: 3/3.',{exact:false})).toBeVisible()
    }else{
     await page.getByRole('button',{name:open,exact:true}).click()
    }
   }else if(open)await page.getByRole('button',{name:open,exact:true}).first().click()
   await page.screenshot({path:`${dir}/${name}.png`,animations:'disabled',fullPage:true})
  }finally{await page.close()}
 }
 expect(problems).toEqual([])
})}
