import { test,expect,type Page } from './fixtures'
import { mkdir } from 'node:fs/promises'
import { baselineUI,baselineWorkspace } from '../baseline-fixture'
import { deanRecordsUI } from '../dean-records-fixture'
import { collegeStore } from '../college-performance-fixture'
import { monitoringUI } from '../monitoring-fixture'
import { instructorCourseUI, openTopicAssessmentGeneration, routeTopicAssessmentBatches } from '../instructor-course-fixture'

const root='../feature-documentation/system-walkthrough/09-restored-role-pages'
async function shot(page:Page,name:string,selector?:string) {
 await mkdir(root,{recursive:true});await expect(page.getByRole('region',{name:'Loading academic records'})).toHaveCount(0);await page.mouse.move(2,400);await page.evaluate(()=>window.scrollTo({top:0,left:0,behavior:'instant'}));await (selector?page.locator(selector):page).screenshot({path:`${root}/${name}.png`,animations:'disabled',fullPage:!selector,style:'.app-topbar{position:static !important}'})
}
async function openTeachingWeek(page:Page,week:number) {
 await page.goto(`/#/dashboard?course=IT%20102&block=BSIT-1A&week=${week}`)
 await page.getByRole('button',{name:'Manage teaching plan',exact:true}).click()
 const plan=page.getByRole('dialog',{name:'Manage teaching plan',exact:true}),section=plan.locator(`[data-week="${week}"]`),topic=section.locator('details.instructor-topic').first()
 if(!(await topic.getAttribute('open')))await topic.locator('summary').click()
 return {plan,section}
}
test('synthetic college performance for the Dean',async({page})=>{
 await page.setViewportSize({width:1440,height:1500})
 await monitoringUI(page,'dean',collegeStore())
 await page.goto('/#/performance')
 await expect(page.getByRole('navigation',{name:'students pages',exact:true})).toContainText('Page 1 of 26')
 await page.mouse.move(2,400)
 await page.screenshot({path:`${root}/51-college-performance.png`,animations:'disabled',style:'.app-topbar{position:static !important}'})
})
test('synthetic baseline topic mastery and reviewed-response controls',async({page})=>{
 await page.setViewportSize({width:1440,height:1400})
 await baselineUI(page);await page.goto('/#/student-monitoring?course='+ 'a'.repeat(32)+'&block=BSIT-1A&tab=assessments');await page.getByText('Topic mastery and follow-up',{exact:true}).click();await expect(page.getByRole('img',{name:/^Syllabus topic mastery radar:/})).toBeVisible();await shot(page,'36-topic-mastery-heatmap','.card:has(h2:text-matches("^Topic mastery heatmap"))')
 await page.getByLabel('Assessment attempt',{exact:true}).selectOption('00000000-0000-4000-8000-000000000001');await page.getByLabel('Review reason',{exact:true}).fill('Checked all responses against the approved syllabus.');await shot(page,'37-instructor-response-marking','.card:has(h2:text-is("Review responses and score adjustments"))')
 await page.getByRole('button',{name:'Confirm reviewed marks',exact:true}).click();await page.getByRole('button',{name:'Confirm reminder',exact:true}).first().click();await expect(page.getByRole('status').filter({hasText:'in-app reminders saved'})).toBeVisible();await shot(page,'38-confirmed-in-app-reminder','.card:has(h2:text-is("Remind about missing work"))')
})
test('Program Coordinator course loads and catalog use the current shared workspace',async({page})=>{
 await deanRecordsUI(page,'associate_dean')
 await page.goto('/#/dashboard')
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Course loading',exact:true})).toBeVisible()
 await expect(page.getByRole('region',{name:'Loaded courses and instructor loads',exact:true})).toContainText('No course loads have been confirmed')
 await shot(page,'39-loading-proposals')
 await page.goto('/#/records')
 await expect(page.getByRole('heading',{name:'Records',level:1,exact:true})).toBeVisible()
 await expect(page.getByRole('link',{name:'File Import',exact:true})).toBeVisible()
 await expect(page.getByRole('link',{name:'Student directory',exact:true})).toBeVisible()
 await page.getByRole('navigation',{name:'Records views'}).getByRole('button',{name:'Courses',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Course records',exact:true})).toBeVisible()
 await expect(page.getByRole('table').last()).toContainText('IT 102')
 await shot(page,'40-course-records')
})

test('synthetic baseline student timed written response and saved notice',async({page})=>{
 const fixture=await baselineUI(page,'student');fixture.records.attempts=[];const publication=fixture.records.publications.find(p=>p.type==='assessment')!;publication.content={...publication.content,assessmentPolicy:{durationSeconds:600,maxAttempts:2},questions:[{text:'Choose the named variable.',topic:'Variables',options:['A','B','C','D']},{text:'Explain how a function groups reusable instructions.',type:'short_answer',topic:'Functions'},{text:'An array holds only one value.',type:'true_false',topic:'Arrays',options:['True','False']}]};
 await page.goto('/#/courseware?course='+publication.course_id+'&item='+publication.id);await page.getByRole('button',{name:'Start assessment',exact:true}).click();await page.getByRole('textbox',{name:'Written response for question 2',exact:true}).fill('A function groups a reusable sequence of instructions.');await shot(page,'42-timed-written-assessment','[role="dialog"]:has(#opened-publication)')
 await page.getByLabel('Question 1: A',{exact:true}).check();await page.getByLabel('Question 3: False',{exact:true}).check();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Confirm and submit responses',exact:true}).click();await page.getByLabel('Appeal to instructor',{exact:true}).fill('Please review the explanation.');await shot(page,'43-assessment-pending-review-and-appeal','[role="dialog"]:has(#opened-publication)')
 await page.goto('/#/notifications');await expect(page.getByRole('heading',{name:'Notifications',exact:true})).toBeVisible();await shot(page,'44-persisted-academic-notices')
})
test('synthetic baseline assessment mappings and delivery settings',async({page})=>{
 const fixture=await baselineUI(page);fixture.setWorkspace(structuredClone(baselineWorkspace))
 fixture.records.courses[0].syllabus_id='baseline-syllabus'
 const {plan,section}=await openTeachingWeek(page,1),assessment=section.locator('.instructor-sequence-item').filter({hasText:'Mapped programming quiz'})
 await assessment.getByRole('button',{name:'Open',exact:true}).click();await expect(page.getByRole('button',{name:'Save Assessment'})).toBeVisible();await page.getByRole('combobox',{name:'Question 2 response type'}).selectOption('true_false');await page.locator('.assessment-question-input').nth(1).fill('Functions group reusable instructions.');await page.getByText('True',{exact:true}).click();await shot(page,'46-assessment-topic-mapping')
 await page.getByRole('button',{name:'Save Assessment',exact:true}).click();await expect(page.locator('.toast').filter({hasText:'Assessment saved'})).toBeVisible();await page.getByRole('button',{name:'Close course content',exact:true}).click();await expect(plan).toBeVisible()
 await assessment.getByRole('button',{name:'Mark checked',exact:true}).click();await assessment.getByRole('button',{name:'Deliver to students',exact:true}).click();await page.getByRole('dialog',{name:'Deliver course content'}).getByRole('button',{name:'Set delivery',exact:true}).click();await expect(page.getByRole('heading',{name:'Set delivery',exact:true})).toBeVisible();await shot(page,'47-publication-delivery-settings')
})

test('synthetic editor fields grow to display full section text and answer explanations',async({page})=>{
 const fixture=await baselineUI(page)
 const workspace=structuredClone(baselineWorkspace)
 const explanation=Array.from({length:8},(_,i)=>`${i+1}. Explain the answer using the approved course topic and a worked example.`).join('\n')
 workspace.content['baseline-quiz'].content.questions[0].explanation=explanation
 fixture.setWorkspace({...workspace,content:{...workspace.content,'editor-material':{syllabusId:'baseline-syllabus',week:2,type:'material',status:'draft',title:'Synthetic editor material',content:{title:'Synthetic editor material',sections:[{heading:'Worked explanation',body:explanation}]}}}})
 fixture.records.courses[0].syllabus_id='baseline-syllabus'
 const dir='../feature-documentation/system-manual/03-courseware-generation-and-review'
 await mkdir(dir,{recursive:true})
 const first=await openTeachingWeek(page,2)
 await first.section.locator('.instructor-sequence-item').filter({hasText:'Synthetic editor material'}).getByRole('button',{name:'Open',exact:true}).click()
 await page.getByRole('button',{name:'Edit',exact:true}).click()
 const section=page.getByLabel('Section 1 content',{exact:true})
 await expect(section).toHaveValue(explanation)
 await expect.poll(()=>section.evaluate(el=>el.scrollHeight<=el.clientHeight+1)).toBe(true)
 await section.scrollIntoViewIfNeeded()
 await page.screenshot({path:`${dir}/07-edit-material-growing-field.png`,animations:'disabled',fullPage:true})
 await page.getByRole('button',{name:'Cancel',exact:true}).click()
 await page.getByRole('button',{name:'Close course content',exact:true}).click()
 const second=await openTeachingWeek(page,1)
 await second.section.locator('.instructor-sequence-item').filter({hasText:'Mapped programming quiz'}).getByRole('button',{name:'Open',exact:true}).click()
 const answer=page.getByLabel('Question 1 explanation',{exact:true})
 await expect(answer).toHaveValue(explanation)
 await expect.poll(()=>answer.evaluate(el=>el.scrollHeight<=el.clientHeight+1)).toBe(true)
 expect(await answer.evaluate(el=>el.clientWidth / (el.parentElement?.clientWidth || 1))).toBeGreaterThan(.9)
 await answer.scrollIntoViewIfNeeded()
 await page.screenshot({path:`${dir}/08-edit-assessment-growing-explanation.png`,animations:'disabled'})
})

test('synthetic generation failure keeps the course open with actionable recovery',async({page})=>{
 const fixture=await baselineUI(page);fixture.setWorkspace(structuredClone(baselineWorkspace))
 fixture.records.courses[0].syllabus_id='baseline-syllabus'
 await page.route('**/api/ai?action=health',route=>route.fulfill({json:{ready:false,provider:'retrieval',model:null,message:'Connect a hosted provider in AI settings, then retry.',database:{ready:true,kind:'synthetic',message:'Synthetic source store'},pipeline:{retrieval:'Keyword ranking.',extraction:{sandbox:'Isolated text extraction',formats:['pdf','docx'],maxBytes:750000}},identity:{mode:'synthetic',role:'instructor'},checkedAt:'2026-12-13T00:00:00.000Z'}}))
 const {section}=await openTeachingWeek(page,3)
 await section.getByRole('button',{name:'Generate teaching material with AI',exact:true}).click()
 await page.getByRole('button',{name:'Generate draft',exact:true}).click()
 const issue=page.getByRole('alert').filter({hasText:'Connect a hosted provider in AI settings'})
 await expect(issue).toBeVisible()
 const dir='../feature-documentation/system-manual/03-courseware-generation-and-review';await mkdir(dir,{recursive:true})
 await page.screenshot({path:`${dir}/09-generation-recovery.png`,animations:'disabled',fullPage:true})
 await expect(page).toHaveURL(/course=(?:IT%20102|IT\+102)&block=BSIT-1A/)
 await page.getByRole('button',{name:'Cancel',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Manage teaching plan',exact:true})).toBeVisible()
})

test('generated assessment keeps its validated draft when the workspace save fails', async ({ page }) => {
 await page.setViewportSize({ width: 1440, height: 1150 })
 const fixture = await instructorCourseUI(page)
 const counts = await routeTopicAssessmentBatches(page)
 await page.route('**/api/ai?action=workspace', route => route.request().method() === 'PUT'
  ? route.fulfill({ status: 503, json: { error: { code: 'WORKSPACE_UNAVAILABLE', message: 'The workspace save was not confirmed.' } } })
  : route.fallback())
 const form = await openTopicAssessmentGeneration(page, fixture.syllabus.id, '12')
 await form.getByRole('button', { name: 'Generate draft', exact: true }).click()
 await expect(form.getByRole('alert')).toContainText('The workspace save was not confirmed.', { timeout: 30_000 })
 const retry = form.getByRole('button', { name: 'Retry save', exact: true })
 await expect(retry).toBeEnabled()
 await retry.scrollIntoViewIfNeeded()
 expect(counts).toEqual([10, 3])
 const modal = page.getByRole('dialog', { name: 'Add assessment', exact: true })
 await modal.screenshot({ path: '../feature-documentation/system-manual/03-courseware-generation-and-review/16-retry-generated-draft-save.png', animations: 'disabled' })
})

test('synthetic account Pulse guidance matches shared records',async({page})=>{
 await baselineUI(page,'associate_dean');await page.goto('/#/records');await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click();const pulse=page.getByRole('dialog',{name:'Pulse',exact:true});await pulse.getByRole('button', { name: 'Pulse options', exact: true }).click(); await pulse.getByRole('button',{name:'Guide this page',exact:true}).click();await expect(pulse.locator('.pulse-focus-heading strong')).toHaveText('Records');await pulse.getByRole('button',{name:'Upload an EduSuite file',exact:true}).click();await expect(pulse).toContainText('Upload course load (Excel)');await pulse.getByRole('button',{name:'Next step',exact:true}).click();await pulse.getByRole('button',{name:'Next step',exact:true}).click();await expect(pulse).toContainText('Confirm the reviewed rows to save the course loads or class lists in EduPulse');await shot(page,'50-account-pulse-guidance')
})
