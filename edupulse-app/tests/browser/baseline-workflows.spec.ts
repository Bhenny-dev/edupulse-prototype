import { test,expect } from '@playwright/test'
import { baselineUI,baselineWorkspace } from '../baseline-fixture'
import { instructorCourseUI } from '../instructor-course-fixture'

test('syllabus-topic mastery uses mapped marks and restores radar, heatmap and status',async({page})=>{
 await baselineUI(page);await page.goto('/#/student-monitoring?course='+ 'a'.repeat(32)+'&block=BSIT-1A&tab=assessments');await page.getByText('Topic mastery and follow-up',{exact:true}).click()
 await expect(page.getByRole('img',{name:/^Syllabus topic mastery radar:/})).toBeVisible()
 await expect(page.getByRole('heading',{name:/^Topic mastery heatmap/})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Mastery / needs-review counts by topic'})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Per-topic status',exact:true})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})
test('instructor marks saved responses and the score and topic marks persist',async({page})=>{
 const fixture=await baselineUI(page);await page.goto('/#/student-monitoring?course='+ 'a'.repeat(32)+'&block=BSIT-1A&tab=assessments')
 await page.getByLabel('Assessment attempt',{exact:true}).selectOption(fixture.records.attempts[0].id!)
 await page.getByLabel('Question 2 points',{exact:true}).selectOption('1');await page.getByLabel('Review reason',{exact:true}).fill('Reviewed the function response against the approved topic.')
 await page.getByRole('button',{name:'Confirm reviewed marks',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Question marks saved'})).toBeVisible()
 expect(fixture.records.attempts[0].score).toBe(2);await page.reload();await page.getByLabel('Assessment attempt',{exact:true}).selectOption(fixture.records.attempts[0].id!);await expect(page.getByLabel('Question 2 points',{exact:true})).toHaveValue('1')
})
test('student starts a timed written-response assessment, submits, and appeals the saved result',async({page})=>{
 const fixture=await baselineUI(page,'student');fixture.records.attempts=[]
 const publication=fixture.records.publications.find(p=>p.type==='assessment')!;publication.content={...publication.content,assessmentPolicy:{durationSeconds:600,maxAttempts:2},questions:[{text:'Choose A',topic:'Variables',options:['A','B','C','D']},{text:'Explain a function',type:'short_answer',topic:'Functions'},{text:'An array holds only one value.',type:'true_false',topic:'Arrays',options:['True','False']}]}
 await page.goto('/#/courseware?course='+publication.course_id+'&item='+publication.id)
 const dialog=page.getByRole('dialog',{name:publication.title,exact:true});await expect(dialog.locator('.academic-question')).toHaveCount(3)
 await expect(dialog.getByRole('button',{name:/^(Next|Previous) question$/})).toHaveCount(0)
 await dialog.getByRole('button',{name:'Start assessment',exact:true}).click()
 await page.getByLabel('Question 1: A',{exact:true}).check();await page.getByRole('textbox',{name:'Written response for question 2',exact:true}).fill('A function groups reusable instructions.');await page.getByLabel('Question 3: False',{exact:true}).check();await expect(page.getByRole('textbox',{name:'Written response for question 2',exact:true})).toHaveValue('A function groups reusable instructions.')
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Confirm and submit responses',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Written responses await instructor marking.'})).toBeVisible();await expect(dialog.getByText('Pending Review',{exact:true})).toBeVisible();expect(fixture.records.attempts[0].score).toBe(2)
 await page.getByLabel('Appeal to instructor',{exact:true}).fill('Please check my function explanation.');await page.getByRole('button',{name:'Submit appeal',exact:true}).click();await expect(page.getByText('Appeal saved for your instructor.',{exact:true})).toBeVisible()
})
test('legacy Coordinator links resolve to current instructor and student workspaces',async({page})=>{
 await baselineUI(page,'associate_dean');await page.goto('/#/course-loading?tab=instructors')
 await expect(page).toHaveURL(/#\/instructors$/)
 await expect(page.getByRole('heading',{name:'Instructors',exact:true})).toBeVisible()
 await page.goto('/#/records?tab=sections')
 await expect(page).toHaveURL(/#\/records\?tab=sections$/)
 await expect(page.getByRole('heading',{name:'Blocks \/ Sections',exact:true})).toBeVisible()
})
test('removed Dean review link returns to oversight without correction controls',async({page})=>{
 await baselineUI(page,'dean');await page.goto('/#/monitor?tab=review');await expect(page).toHaveURL(/#\/syllabi-delivery/);await expect(page.getByRole('heading',{name:'Course delivery progress'})).toBeVisible();await expect(page.getByRole('button',{name:'Review Inbox',exact:true})).toHaveCount(0);await expect(page.getByLabel('Correction request',{exact:true})).toHaveCount(0)
})
test('removed syllabus history actions leave saved versions untouched',async({page})=>{
 const fixture=await baselineUI(page);fixture.setWorkspace(structuredClone(baselineWorkspace));await page.goto('/#/syllabus?tab=mine')
 await expect(page.getByTitle('Version History')).toHaveCount(0);await expect(page.getByTitle('Copy for next term')).toHaveCount(0)
 expect((fixture.getWorkspace() as typeof baselineWorkspace).syllabi[0].versions).toEqual(baselineWorkspace.syllabi[0].versions)
})

test('assessment topic mappings and delivery policy save through the instructor workspace',async({page})=>{
 const fixture=await instructorCourseUI(page)
 const workspace=fixture.getWorkspace() as {content:Record<string,{content:{questions:Array<{topic?:string;type?:string;text:string}>;coverage:{materialIds:string[]};assessmentPolicy?:{durationSeconds:number;maxAttempts:number}}}>}
 const savedWorkspace=()=>fixture.getWorkspace() as typeof workspace
 workspace.content.quiz.content.questions[0].topic=''
 fixture.setWorkspace(workspace)
 await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=stream`)
 await page.getByRole('button',{name:'Manage teaching plan',exact:true}).click()
 const planTopic=page.locator('[data-topic="variables"]')
 await planTopic.locator('summary').click()
 const draft=planTopic.locator('.instructor-sequence-item').filter({hasText:'Variable check'})
 await draft.getByRole('button',{name:'Edit draft',exact:true}).click()
 await page.getByRole('combobox',{name:'Question 1 syllabus topic',exact:true}).selectOption({label:'Variables and named values'})
 await page.getByRole('combobox',{name:'Question 2 response type',exact:true}).selectOption('multiple_choice')
 await page.getByLabel('Question 2 text',{exact:true}).fill('Which statement describes a named value?')
 await page.getByRole('button',{name:'Save Assessment',exact:true}).click()
 await expect.poll(()=>savedWorkspace().content.quiz.content.questions[0].topic).toBe('Variables and named values')
 await expect.poll(()=>savedWorkspace().content.quiz.content.questions[1].type).toBe('multiple_choice')
 await page.getByRole('button',{name:'Back',exact:true}).click()
 await page.getByRole('button',{name:'Close teaching plan',exact:true}).click()
 await page.getByRole('button',{name:'Open topic Variables and named values, Week 1',exact:true}).click()
 const topic=page.getByRole('dialog').filter({has:page.getByRole('navigation',{name:'Topic sections'})})
 await topic.getByRole('button',{name:'Assessments',exact:true}).click()
 const assessment=topic.locator('.class-stream-item').filter({hasText:'Variable check'})
 await assessment.getByRole('button',{name:'Actions for Variable check',exact:true}).click()
 await page.getByRole('menuitem',{name:'Delivery settings',exact:true}).click()
 await page.getByLabel('Release at',{exact:true}).fill('2026-12-01T08:00')
 await page.getByLabel('Due at',{exact:true}).fill('2026-12-08T08:00')
 await page.getByLabel('Time limit (minutes, 0 = none)',{exact:true}).fill('20')
 await page.getByRole('combobox',{name:/^Allowed attempts/}).selectOption('2')
 await page.getByRole('button',{name:'Save delivery settings',exact:true}).click()
 await expect(page.getByRole('status').filter({hasText:'Delivery settings saved'})).toBeVisible()
 const saved=savedWorkspace().content.quiz
 expect(saved.content.questions[0].topic).toBe('Variables and named values')
 expect(saved.content.questions[1].type).toBe('multiple_choice')
 expect(saved.content.questions[1].text).toBe('Which statement describes a named value?')
 expect(saved.content.coverage.materialIds).toEqual(['lesson'])
 expect(saved.content.assessmentPolicy).toEqual({durationSeconds:1200,maxAttempts:2})
})

test('authenticated Pulse guidance describes shared records and keeps Dean marks read-only',async({page})=>{
 await baselineUI(page,'associate_dean');await page.goto('/#/records');await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click();const pulse=page.getByRole('dialog',{name:'Pulse',exact:true});await pulse.getByRole('button', { name: 'Pulse options', exact: true }).click(); await pulse.getByRole('button',{name:'Guide this page',exact:true}).click();await expect(pulse.locator('.pulse-focus-heading strong')).toHaveText('Records');await expect(pulse.locator('.connected-pulse-warning').filter({hasText:'This workflow currently contains sample data.'})).toHaveCount(0);await pulse.getByRole('button',{name:'Upload an EduSuite file',exact:true}).click();await expect(pulse).toContainText('Upload course load (Excel)');await pulse.getByRole('button',{name:'Next step',exact:true}).click();await pulse.getByRole('button',{name:'Next step',exact:true}).click();await expect(pulse).toContainText('Confirm the reviewed rows to save the course loads or class lists in EduPulse');
})

test('Dean Performance guidance retains read-only marks',async({page})=>{
 await baselineUI(page,'dean');await page.goto('/#/performance');await expect(page.getByRole('heading',{name:'Performance',exact:true})).toBeVisible()
 const pulse=page.getByRole('dialog',{name:'Pulse',exact:true})
 if(!await pulse.isVisible())await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
 await pulse.getByRole('button',{name:'Pulse options',exact:true}).click();await pulse.getByRole('button',{name:'Guide this page',exact:true}).click()
 await pulse.getByRole('button',{name:"Explain what I'm looking at",exact:true}).click();await pulse.getByRole('button',{name:'Next step',exact:true}).click();await pulse.getByRole('button',{name:'Next step',exact:true}).click();await expect(pulse).toContainText('The Dean cannot change marks.');await expect(pulse.locator('.connected-pulse-warning').filter({hasText:'This workflow currently contains sample data.'})).toHaveCount(0)
})
