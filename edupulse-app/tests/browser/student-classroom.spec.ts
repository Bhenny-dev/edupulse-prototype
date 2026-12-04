import {test,expect,type Page} from '@playwright/test'
import {baselineUI} from '../baseline-fixture'
import {accountSupportUI, supportAccounts} from '../account-support-fixture'

function trackCommands(page:Page){
 const commands:any[]=[]
 page.on('request',request=>{if(request.url().includes('/api/ai?action=academic')&&request.method()==='POST')commands.push(request.postDataJSON())})
 return commands
}

test('student support restores the empty join form and explicitly enrolls the verified selected account', async ({page}) => {
 test.setTimeout(90_000)
 const fixture = await accountSupportUI(page)
 const student = supportAccounts[0]!
 const commands: {action:string,code:string,subject?:string}[] = []
 await page.route('**/api/ai?action=academic', async route => {
  const request = route.request()
  const input = request.method() === 'POST' ? request.postDataJSON() : null
  if(input?.operation !== 'class-join') return route.fallback()
  const {action,code} = input
  commands.push({action,code,subject:request.headers()['x-edupulse-subject']})
  if(action === 'join' && commands.filter(item => item.action === 'join').length === 1)
   return route.fulfill({status:503,json:{error:{message:'The class action could not be confirmed. Retry with this student.'}}})
  return route.fulfill({json:{status:action === 'lookup' ? 'joinable' : 'joined', course_code:'IT 102',course_title:'Programming',block:'A',academic_year:'2026-2027',semester:'1st Semester',instructor_name:'Synthetic Instructor',course_open:false}})
 })
 await page.goto('/#/dashboard')
 await page.getByRole('button',{name:'Account menu',exact:true}).click()
 await page.getByRole('button',{name:'Switch view',exact:true}).click()
 await page.locator('.popover-content').getByRole('button',{name:/^Student\b/}).click()
 const picker = page.getByRole('dialog', {name: 'Choose student account'})
 await picker.getByRole('button', {name: 'View ' + student.name, exact: true}).click()
 const empty = page.getByRole('region', {name: 'No classes in this term'})
 await expect(empty).toContainText('Have a class code?')
 const trigger = page.getByRole('button', {name: 'Join Class', exact: true})
 await trigger.click()
 const dialog = page.getByRole('dialog', {name: 'Join Class', exact: true})
 await expect(dialog).toContainText('Confirming adds '+student.name)
 const input = dialog.getByRole('textbox',{name:'Class code'})
 await input.fill('K7M2QXP')
 const release = fixture.holdResolve()
 try {
  await page.reload({waitUntil: 'domcontentloaded'})
  await expect.poll(() => fixture.calls.some(call => call.action === 'support' && call.lookupSubject === student.id)).toBe(true)
  await expect(dialog).toHaveCount(0)
 } finally {
  release()
 }
 await expect(dialog).toContainText('Confirming adds '+student.name)
 await expect(page.getByRole('button', {name: 'Account menu', exact: true})).toHaveAttribute('title', student.name)
 await expect(input).toHaveValue('')
 expect(commands).toHaveLength(0)
 await input.fill('K7M2QXP')
 await dialog.getByRole('button',{name:'Find class',exact:true}).click()
 await expect(dialog.getByRole('region',{name:'Class found'})).toContainText('IT 102 Programming')
 expect(commands).toEqual([{action:'lookup',code:'K7M2QXP',subject:student.id}])
 const confirm = dialog.getByRole('button',{name:'Confirm Join Class',exact:true})
 await confirm.click()
 await expect(dialog.getByRole('alert')).toContainText('Retry with this student')
 await expect(input).toHaveValue('K7M2QXP')
 await confirm.click()
 await expect(dialog).toHaveCount(0)
 await expect(page.getByText(student.name+'’s membership is saved.',{exact:false})).toBeVisible()
 expect(commands.slice(1)).toEqual(Array.from({length:2},()=>({action:'join',code:'K7M2QXP',subject:student.id})))
 expect(fixture.calls.filter(call => call.operation === 'enter')).toHaveLength(1)
})

test('student Stream shows only relevant upcoming dates beside the feed or below it on phones', async ({page,isMobile}) => {
 const now = new Date('2026-11-27T08:00:00+08:00')
 await page.clock.setFixedTime(now)
 const commands = trackCommands(page)
 const { records } = await baselineUI(page, 'student')
 const [lesson, quiz, orphan] = records.publications
 const due = '2026-11-28T02:00:00Z'
 const opens = '2026-11-29T03:00:00Z'
 quiz.due_at = due
 orphan.due_at = due
 records.attempts = records.attempts.filter(attempt => attempt.publication_id !== quiz.id)
 const scheduled = { ...lesson, id: 'scheduled-teaching', week: 2, title: 'Future lesson', content: null, delivery_mode: 'block_schedule', delivery_open_at: opens }
 records.publications.push(scheduled, { ...scheduled, id: 'second-lesson' },
  { ...scheduled, id: 'other-class-lesson', course_id: 'other-class', week: 3 },
  { ...quiz, id: 'finished-quiz', title: 'Completed quiz', due_at: due })
 records.attempts.push({ ...records.attempts[0], publication_id: 'finished-quiz', source_version: quiz.source_version })

 await page.goto(`/#/courseware?course=${lesson.course_id}`)
 const card = page.getByRole('region', { name: 'Upcoming', exact: true })
 const feed = page.getByRole('region', { name: 'Weekly teaching materials and assessments' })
 await expect(card.locator('time')).toHaveCount(2)
 await expect(card.locator('p')).toHaveText([/Due: Variables quiz/, /Week 2 opens/])
 await expect(card.locator('time').first()).toHaveAttribute('datetime', due)
 await expect(feed.getByRole('region', { name: 'Week 2', exact: true })).toHaveCount(0)
 await expect(page.getByRole('heading', { name: 'Class assessments', exact: true })).toHaveCount(0)
 const panel = await card.boundingBox(), content = await feed.boundingBox()
 expect(panel && content).toBeTruthy()
 if (isMobile) expect(panel!.y).toBeGreaterThan(content!.y)
 else expect(panel!.x + panel!.width).toBeLessThan(content!.x)
 await page.reload()
 await expect(card.locator('p')).toHaveText([/Due: Variables quiz/, /Week 2 opens/])
 expect(commands.filter(command => ['open', 'respond', 'class-join'].includes(command.operation))).toHaveLength(0)
})

test('student Home opens Stream and preserves Performance and outline tabs',async({page},info)=>{
 const commands=trackCommands(page),fixture=await baselineUI(page,'student');Object.assign(fixture.records.courses[0],{academic_year:'2026-2027',semester:'1st Semester'});(fixture.records as any).classSchedule=[{load_key:'IT 102|BSIT-1A|1st Semester|2026-2027',course_code:'IT 102',course_title:'Computer Programming 1',block:'BSIT-1A',academic_year:'2026-2027',semester:'1st Semester',slots:[{days:'MWF',time:'7:30 - 10:00'}]}];await page.goto('/#/dashboard');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible({timeout:20000});await expect(page.getByRole('button',{name:'Join Class',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Create Class',exact:true})).toHaveCount(0)
 const opener=page.getByRole('region',{name:'Your classes'}).getByRole('button').first()
 await expect(opener.locator('.class-card-code')).toHaveText('IT 102 - BSIT-1A')
 await expect(opener.locator('.class-card-schedule')).toHaveText('MWF 7:30-10:00 AM')
 await expect(opener.locator('.class-card-schedule')).toHaveCSS('font-weight','700')
 await expect(opener).not.toContainText('1st Semester')
 await expect(opener).not.toContainText('3 units')
 await expect(opener.locator('.class-card-body')).not.toContainText('BSIT-1A')
 await opener.click()
 const classPage=page.getByRole('dialog',{name:/IT 102/})
 await expect(classPage.getByRole('navigation',{name:'Student course sections'})).toBeVisible()
 await expect(page).toHaveURL(/#\/dashboard\?course=/)
 await expect(opener).toBeVisible()
 await expect(classPage.getByRole('button',{name:'Stream',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByText('Variables lesson',{exact:true})).not.toBeVisible();await classPage.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).click();await expect(page.getByText('Variables lesson',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Close topic',exact:true}).click();await expect(page.getByText('Variables lesson',{exact:true})).not.toBeVisible()
 await classPage.getByRole('button',{name:'Scores',exact:true}).click()
 await expect(classPage.getByRole('table')).toContainText('Average score')
 await expect(classPage.getByRole('table')).toContainText('Variables quiz')
 await classPage.getByRole('button',{name:'Teaching Material Access',exact:true}).click()
 await expect(classPage.getByRole('table')).toContainText('Variables lesson')
 await classPage.getByRole('button',{name:'Performance',exact:true}).click()
 const performance=classPage.getByRole('region',{name:'Course performance'})
 await expect(classPage.getByRole('navigation',{name:'Student course sections'}).getByRole('progressbar')).toHaveCount(0)
 await expect(performance.getByRole('region',{name:'Overall course progress'})).toBeVisible()
 await expect(performance.getByRole('progressbar',{name:'Overall course progress'})).toBeVisible()
 await expect(performance).toContainText(/\d+%/)
 expect(await performance.locator('h3, .class-result-summary dt').allTextContents()).toEqual(['Overall course progress','Your material access','Your average score'])
 await expect(classPage.getByRole('table')).toHaveCount(0)
 await page.reload();await expect(classPage.getByRole('button',{name:'Performance',exact:true})).toHaveAttribute('aria-pressed','true',{timeout:20000});await page.screenshot({path:`.data/student-classroom-scores-${info.project.name}.png`})
 await page.getByRole('button',{name:'Syllabus / Course Outline',exact:true}).click();await expect(page.getByRole('region',{name:'Published outline'})).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(classPage).toHaveCount(0)
 await expect(opener).toBeVisible()
 expect(commands.filter(c=>['respond','class-join'].includes(c.operation))).toHaveLength(0)
})

test('student Home alert circles group unanswered work and unopened materials by course and restore after reload',async({page,isMobile})=>{
 const fixture=await baselineUI(page,'student'),records=fixture.records as any
 const course=records.courses[0],member=records.enrollments.find((entry:any)=>entry.course_id===course.id)
 const other={...structuredClone(course),id:'b'.repeat(32),course_code:'IT 201',course_title:'Data Structures'}
 records.courses.push(other)
 records.enrollments.push({...member,course_id:other.id})
 const material=records.publications.find((item:any)=>item.type!=='assessment')
 const assessment=records.publications.find((item:any)=>item.type==='assessment')
 const publication=(source:any,id:string,title:string,courseId:string,due?:string)=>({
  ...structuredClone(source),id,course_id:courseId,title,active:true,release_at:undefined,
  delivery_mode:'legacy',delivery_open_at:null,delivery_close_at:null,due_at:due,week:2,
 })
 records.publications=[
  publication(assessment,'quiz-critical','Variables quiz',course.id,new Date(Date.now()-86400000).toISOString()),
  publication(assessment,'quiz-safe','Arrays quiz',other.id,new Date(Date.now()+10*86400000).toISOString()),
  publication(material,'reading-soon','Variables reading',course.id,new Date(Date.now()+2*86400000).toISOString()),
  publication(material,'reading-safe','Arrays reading',other.id),
 ]
 records.attempts=[];records.accesses=[];records.reading=[]
 await page.goto('/#/dashboard')
 const rail=page.getByRole('navigation',{name:'Student alerts',exact:true})
 const assessments=rail.getByRole('button',{name:'Assessments, 2 unanswered',exact:true})
 const materials=rail.getByRole('button',{name:'Learning materials, 2 unopened',exact:true})
 await expect(assessments).toBeVisible();await expect(materials).toBeVisible()
 const circle=await assessments.boundingBox(),grid=await page.getByRole('region',{name:'Your classes',exact:true}).boundingBox()
 expect(Math.abs(circle!.width-circle!.height)).toBeLessThan(1)
 if(!isMobile){expect(circle!.x).toBeLessThan(30);expect(circle!.x+circle!.width).toBeLessThanOrEqual(grid!.x)}

 await assessments.click()
 const assessmentPanel=page.getByRole('dialog',{name:'Assessment alerts',exact:true})
 await expect(assessmentPanel).toContainText('Variables quiz')
 await expect(assessmentPanel).toContainText('Arrays quiz')
 await expect(page).toHaveURL(/panel=assessments/)
 await assessmentPanel.getByRole('combobox',{name:'Urgency',exact:true}).selectOption('red')
 await expect(assessmentPanel).toContainText('Variables quiz')
 await expect(assessmentPanel).not.toContainText('Arrays quiz')
 await assessmentPanel.getByRole('searchbox',{name:'Search assessments',exact:true}).fill('not found')
 await expect(assessmentPanel.getByRole('status')).toContainText('No alerts match')
 await page.reload()
 await expect(assessmentPanel).toBeVisible()
 await expect(assessmentPanel).toContainText('Variables quiz')
 await expect(assessmentPanel).toContainText('Arrays quiz')
 await assessmentPanel.getByRole('button',{name:'Close Assessment alerts and return to Home',exact:true}).click()
 await expect(assessmentPanel).toHaveCount(0)

 await materials.click()
 const materialPanel=page.getByRole('dialog',{name:'Learning material access',exact:true})
 await expect(materialPanel).toContainText('Variables reading')
 await expect(materialPanel).toContainText('Arrays reading')
 await expect(materialPanel.getByRole('region',{name:'IT 102 Computer Programming 1',exact:true})).toContainText('Due soon')
 await expect(materialPanel.getByRole('region',{name:'IT 201 Data Structures',exact:true})).toContainText('Safe')
 await materialPanel.getByRole('link',{name:'Go to IT 102, Week 2: Variables reading',exact:true}).click()
 await expect(page).toHaveURL(/course=.*week=2/)
 await expect(page.getByRole('dialog',{name:/IT 102/})).toBeVisible()
 await page.getByRole('region',{name:'Week 2',exact:true}).getByRole('button',{name:/^Open topic/}).click()
 await expect(page.getByRole('dialog',{name:'Variables',exact:true})).toContainText('Variables reading')
})

test('class joining invalid codes give feedback and existing membership opens without a write',async({page})=>{
 const f=await baselineUI(page,'student');const commands:any[]=[]
 await page.route('**/api/ai?action=academic',async route=>{if(route.request().method()!=='POST')return route.fallback();const c=route.request().postDataJSON();if(c.operation!=='class-join')return route.fallback();commands.push(c);if(c.code==='BAD2345')return route.fulfill({status:400,json:{error:{code:'CLASSROOM_ACTION_FAILED',message:'Check the code with your instructor.'}}});return route.fulfill({json:{status:'member',course_open:true,course_id:f.records.courses[0].id,course_code:'IT 102',course_title:'Computer Programming 1',instructor_name:'Synthetic instructor',block:'BSIT-1A',academic_year:'2026-2027',semester:'1st Semester'}})})
 await page.goto('/#/dashboard');await page.getByRole('button',{name:'Join Class',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Join Class',exact:true});await dialog.getByLabel('Class code',{exact:true}).fill('BAD2345');await dialog.getByRole('button',{name:'Find class'}).click();await expect(dialog.getByRole('alert')).toContainText('Check the code');await dialog.getByLabel('Class code',{exact:true}).fill('ABC2345');await dialog.getByRole('button',{name:'Find class'}).click();await expect(dialog).toContainText('already a member');expect(commands.filter(c=>c.action==='join')).toHaveLength(0);await dialog.getByRole('button',{name:'Open class',exact:true}).click();await expect(page.getByRole('navigation',{name:'Student course sections'})).toBeVisible();expect(commands.filter(c=>c.action==='join')).toHaveLength(0);await expect(page.getByRole('status').filter({hasText:'already a member'})).toBeVisible()
})

test('an assessment deep link does not start or submit on reload, and manual scores remain pending',async({page})=>{
 const commands=trackCommands(page);const f=await baselineUI(page,'student');const p=f.records.publications.find(p=>p.type==='assessment')!;const a=f.records.attempts.find(a=>a.publication_id===p.id)!;a.grading_status='pending_review'
 await page.route('**/api/ai?action=academic',r=>{if(r.request().method()==='POST'&&r.request().postDataJSON().operation==='feedback')return r.fulfill({json:{available:false,reason:'Pending instructor review'}});return r.fallback()})
 await page.goto(`/#/courseware?course=${p.course_id}&studentTab=scores&item=${p.id}`);const reader=page.getByRole('dialog',{name:p.title,exact:true});await expect(reader).toBeVisible({timeout:20000});await expect(reader).toContainText('Score pending review');await page.reload();await expect(reader).toBeVisible({timeout:20000})
 await reader.getByRole('button',{name:'Close assessment',exact:true}).click()
 const scores=page.getByRole('region',{name:'Scores',exact:true})
 await expect(scores.getByRole('row',{name:/Your results/})).toContainText('Pending review')
 await scores.getByRole('button',{name:p.title,exact:true}).click()
 await expect(reader).toBeVisible()
 await expect(reader.getByRole('button',{name:'Scores',exact:true})).toHaveAttribute('aria-pressed','true',{timeout:20000})
 await expect(reader.getByRole('region',{name:'Submitted answers'})).toContainText('Option A')
 await reader.getByRole('button',{name:'Assessment',exact:true}).click()
 await expect(reader.getByRole('radio',{name:'Question 1: Option A'})).toBeChecked()
 await reader.getByRole('button',{name:'Scores',exact:true}).click()
 await page.reload()
 await expect(reader.getByRole('button',{name:'Scores',exact:true})).toHaveAttribute('aria-pressed','true',{timeout:20000})
 expect(commands.filter(c=>['start','respond'].includes(c.operation))).toHaveLength(0)
})


test('published topic coverage, canonical notices and provider links preserve course context',async({page})=>{
 const f=await baselineUI(page,'student'),course=f.records.courses[0],material=f.records.publications[0],quiz=f.records.publications[1]
 course.source_links=['https://drive.google.com/file/d/recorded-source/view']
 course.outline=[{week:1,contents:['Variables'],sections:[{id:'variables-topic',contents:['Variables topic'],ilos:'Use variables',activities:'Read and practice',assessments:'Quiz',assessmentTypes:[]}]}] as any
 material.content={...material.content,courseItemId:'material-a',courseTopicId:'variables-topic',links:[{title:'Reference document',url:'https://docs.google.com/document/d/authorized-resource/edit'}]}
 quiz.content={...quiz.content,courseTopicId:'variables-topic',teachingOrder:-1,coverage:{materialIds:['material-a','material-b']}}
 f.records.publications.push({...material,id:'material-b',title:'Variables worked example',content:{courseItemId:'material-b',courseTopicId:'variables-topic',teachingOrder:3000}})
 f.records.announcements=[{id:'notice-a',course_id:course.id,course_code:course.course_code,academic_year:'2026-2027',semester:'1st Semester',block:'BSIT-1A',week:1,title:'Class reading notice',body:'Read the published material before class.',attachments:[],created_at:'2026-11-20T01:00:00Z',updated_at:'2026-11-20T01:00:00Z'}]
 const notice=f.records.announcements[0]
 f.records.announcements.push({...notice,id:'notice-week',title:'Before week notice',placement:'before'},{...notice,id:'notice-topic',title:'Before topic notice',topic_id:'variables-topic',placement:'before'},{...notice,id:'notice-inside',title:'In topic notice',topic_id:'variables-topic',placement:'within'})
 f.records.publications.push({...material,id:'unpublished',active:false,title:'Private draft'})
 await page.goto(`/#/courseware?course=${course.id}`)
 const resources=page.getByRole('region',{name:'Weekly teaching materials and assessments'})
 const week=resources.getByRole('region',{name:'Week 1',exact:true})
 const summary=week.getByRole('region',{name:'Variables topic',exact:true})
 await expect(resources.locator('#announcement-notice-week + .class-stream-week')).toHaveCount(1)
 await expect(resources.locator('#announcement-notice-topic + .class-stream-topic')).toHaveCount(1)
 await expect(summary.getByRole('heading',{name:'In topic notice',exact:true})).toBeVisible()
 await expect(summary.getByRole('progressbar',{name:'Teaching materials completed'})).toHaveAttribute('max','2')
 await resources.getByRole('combobox',{name:'Week',exact:true}).selectOption('1')
 await summary.getByRole('button',{name:/^Open topic/}).click()
 const topic=page.getByRole('dialog',{name:'Variables topic',exact:true})
 await expect(topic.getByRole('heading',{level:3})).toHaveText(['Variables lesson','Variables worked example'])
 await expect(topic.getByRole('link',{name:'Open in Google Docs'})).toHaveAttribute('target','_blank')
 await topic.getByRole('button',{name:'Assessments',exact:true}).click()
 await expect(topic.getByText('Covers Variables lesson, Variables worked example',{exact:true})).toBeVisible()
 await page.reload()
 await expect(topic.getByRole('button',{name:'Assessments',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(topic.locator('.student-resource-subtitle')).toHaveText(['Variables quiz'])
 const secondMaterial=f.records.publications.find(item=>item.id==='material-b')!
 secondMaterial.active=false
 await page.reload()
 await expect(topic.getByRole('button',{name:'Teaching materials',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(topic.getByRole('button',{name:'Assessments',exact:true})).toHaveCount(0)
 await expect(summary.getByRole('progressbar',{name:'Assessments completed'})).toHaveCount(0)
 await page.keyboard.press('Escape')
 await expect(topic).toHaveCount(0)
 await resources.getByLabel('Show resources').selectOption('announcement')
 await expect(summary.getByRole('button',{name:/^Open topic/})).toHaveCount(0)
 await resources.getByLabel('Show resources').selectOption('all')
 await expect(page.getByText('Private draft',{exact:true})).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'Class reading notice',exact:true})).toHaveCount(1)
 await page.goto(`/#/dashboard?course=${course.id}&studentTab=announcements&item=notice-inside`)
 await expect(page.getByRole('button',{name:'Stream',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(page.locator('#announcement-notice-inside')).toBeFocused()
 const tabs=page.getByRole('navigation',{name:'Student course sections'})
 await expect(tabs.getByRole('button')).toHaveText(['Stream','Scores','Teaching Material Access','Performance','Syllabus / Course Outline'])
 await expect(tabs.getByRole('button',{name:'Class List',exact:true})).toHaveCount(0)
 await expect(page.getByRole('region',{name:'Your class membership'})).toHaveCount(0)
 await page.goto(`/#/dashboard?course=${course.id}&studentTab=classlist`)
 await expect(page.getByRole('button',{name:'Stream',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(page.getByRole('heading',{name:'Class List',exact:true})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Class List',exact:true})).toHaveCount(0)
 await page.getByRole('button',{name:'Syllabus / Course Outline',exact:true}).click()
 const sources=page.getByRole('region',{name:'Recorded course sources'})
 await expect(sources.getByRole('link',{name:'Open in Google Drive'})).toHaveAttribute('href',course.source_links[0])
})

test('a failed submission keeps responses and does not display a receipt or answer review',async({page})=>{
 const f=await baselineUI(page,'student');f.records.attempts=[]
 const publication=f.records.publications.find(p=>p.type==='assessment')!
 const commands=trackCommands(page)
 await page.route('**/api/ai?action=academic',r=>r.request().method()==='POST'&&r.request().postDataJSON().operation==='respond'?r.fulfill({status:503,json:{error:{code:'UNAVAILABLE',message:'Submission could not be confirmed. Try again.'}}}):r.fallback())
 await page.goto(`/#/courseware?course=${publication.course_id}&item=${publication.id}`)
 const reader=page.getByRole('dialog',{name:publication.title,exact:true})
 await reader.getByRole('button',{name:'Start assessment',exact:true}).click()
 for(let i=1;i<=3;i++)await reader.getByLabel(`Question ${i}: Option A`,{exact:true}).check()
 page.once('dialog',dialog=>dialog.accept())
 await reader.getByRole('button',{name:'Confirm and submit responses',exact:true}).click()
 await expect(reader.getByRole('alert')).toContainText('Submission could not be confirmed')
 await expect(reader.getByLabel('Question 1: Option A',{exact:true})).toBeChecked()
 await expect(reader.locator('.academic-result')).toHaveCount(0)
 expect(commands.filter(c=>c.operation==='feedback')).toHaveLength(0)
 page.once('dialog',dialog=>dialog.dismiss())
 await reader.getByRole('button',{name:'Close assessment',exact:true}).click()
 await expect(reader).toBeVisible()
})


test('a newly joined class refreshes Home after explicit confirmation',async({page})=>{
 test.setTimeout(60000)
 const fixture=await baselineUI(page,'student')
 const course=fixture.records.courses[0]
 const enrollments=fixture.records.enrollments.slice()
 fixture.records.courses=[]
 fixture.records.enrollments=[]
 fixture.records.publications=[]
 const commands=trackCommands(page)
 await page.route('**/api/ai?action=academic',async route=>{
  if(route.request().method()!=='POST')return route.fallback()
  const input=route.request().postDataJSON()
  if(input.operation!=='class-join')return route.fallback()
  const joined=input.action==='join'
  if(joined){
   fixture.records.courses=[course]
   fixture.records.enrollments=enrollments
  }
  return route.fulfill({json:{
   status:joined?'joined':'joinable',course_open:true,course_id:course.id,
   course_code:course.course_code,course_title:course.course_title,block:'BSIT-1A',
   academic_year:'2026-2027',semester:'1st Semester',instructor_name:'Synthetic instructor'
  }})
 })
 await page.goto('/#/dashboard')
 await expect(page.getByRole('heading',{name:'No classes in this term'})).toBeVisible({timeout:20000})
 await expect(page.getByText('Have a code from your instructor? Select Join Class to enter it.')).toBeVisible()
 await page.getByRole('button',{name:'Join Class',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Join Class',exact:true})
 await dialog.getByLabel('Class code',{exact:true}).fill('ABC2345')
 await page.reload({waitUntil:'domcontentloaded'})
 await expect(dialog.getByLabel('Class code',{exact:true})).toHaveValue('',{timeout:20000})
 expect(commands.filter(command=>command.operation==='class-join')).toHaveLength(0)
 await dialog.getByLabel('Class code',{exact:true}).fill('ABC2345')
 await dialog.getByLabel('Class code',{exact:true}).press('Enter')
 await expect(dialog.getByRole('region',{name:'Class found'})).toContainText(course.course_title)
 expect(commands.filter(command=>command.action==='join')).toHaveLength(0)
 await dialog.getByRole('button',{name:'Confirm Join Class'}).click()
 await expect(page.getByRole('navigation',{name:'Student course sections'})).toBeVisible()
 expect(commands.filter(command=>command.action==='join')).toHaveLength(1)
 await page.getByRole('button',{name:'Close class and return to Home',exact:true}).click()
 await expect(page.getByRole('region',{name:'Your classes'}).getByRole('button')).toHaveCount(1)
})


test('a published course notice links directly to its material without recording an open',async({page})=>{
 const commands=trackCommands(page)
 const fixture=await baselineUI(page,'student')
 const material=fixture.records.publications[0]
 Object.assign(fixture.records.notices![0],{publication_id:material.id})
 await page.goto('/#/notifications')
 const notice=page.getByText(/New published material: Variables lesson/).locator('..')
 await notice.getByRole('link',{name:'Open course item'}).click()
 await expect(page.getByRole('dialog',{name:'Variables lesson',exact:true})).toBeVisible({timeout:20000})
 expect(commands.filter(command=>command.operation==='open')).toHaveLength(0)
})


test('assessment history navigation never carries answers into another attempt',async({page})=>{
 const fixture=await baselineUI(page,'student')
 fixture.records.attempts=[]
 const [first,second]=fixture.records.publications.filter(item=>item.type==='assessment')
 const commands=trackCommands(page)
 fixture.records.sessions=[first,second].map((publication,index)=>({
  id:`00000000-1111-4000-8111-00000000000${index}`,student_id:'fe67b9d2-719b-4b10-91cd-76031ab115fe',
  publication_id:publication.id,source_version:String(publication.source_version),attempt_no:1,started_at:new Date().toISOString(),
 }))
 const path=(publication:typeof first)=>`/#/courseware?course=${publication.course_id}&item=${publication.id}`
 await page.goto(path(first))
 const firstReader=page.getByRole('dialog',{name:first.title,exact:true})
 await firstReader.getByLabel('Question 1: Option B',{exact:true}).check()
 await expect(firstReader.getByLabel('Question 1: Option B',{exact:true})).toBeChecked()

 await page.goto(path(second))
 const secondReader=page.getByRole('dialog',{name:second.title,exact:true})
 await expect(secondReader.getByLabel('Question 1: Option B',{exact:true})).not.toBeChecked()
 await expect(secondReader.getByRole('status',{name:'Assessment progress'})).toContainText('0/3 answered')
 await page.goBack()
 await expect(firstReader.getByLabel('Question 1: Option B',{exact:true})).not.toBeChecked()
 expect(commands.filter(command=>['start','respond'].includes(command.operation))).toEqual([])
})


test('class and item history return to the originating Home card',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'})
 const fixture=await baselineUI(page,'student')
 const material=fixture.records.publications.find(p=>p.type==='material')!
 await page.goto('/#/dashboard')
 const opener=page.getByRole('button',{name:'Open IT 102 - BSIT-1A Computer Programming 1',exact:true})
 await opener.click()
 const classPage=page.getByRole('dialog',{name:/IT 102/})
 await expect(classPage.getByRole('button',{name:'Stream',exact:true})).toHaveAttribute('aria-pressed','true')
 await classPage.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).click()
 const materialButton=page.getByRole('button',{name:'Open material',exact:true}).first()
 await materialButton.click()
 const reader=page.getByRole('dialog',{name:material.title,exact:true})
 await expect(reader).toBeVisible()
 await page.goBack()
 await expect(reader).toHaveCount(0)
 await expect(materialButton).toBeFocused()
 await page.goForward()
 await expect(reader).toBeVisible()
 await reader.getByRole('button',{name:'Close material',exact:true}).click()
 await expect(reader).toHaveCount(0)
 await page.getByRole('button',{name:'Close topic',exact:true}).click()
 await classPage.getByRole('button',{name:'Close class and return to Home'}).click()
 await expect(page).toHaveURL(/#\/dashboard$/)
 await expect(opener).toBeFocused()
 await page.goForward()
 await expect(classPage.getByRole('button',{name:'Stream',exact:true})).toHaveAttribute('aria-pressed','true')
})


test('class section navigation supports the keyboard and reflows at 320 pixels',async({page})=>{
 const f=await baselineUI(page,'student')
 await page.setViewportSize({width:320,height:680})
 await page.goto('/#/dashboard?course='+f.records.courses[0].id)
 const nav=page.getByRole('navigation',{name:'Student course sections'})
 const first=nav.getByRole('button',{name:'Stream',exact:true})
 const last=nav.getByRole('button',{name:'Syllabus / Course Outline',exact:true})
 await first.focus()
 await page.keyboard.press('End')
 await expect(last).toBeFocused()
 await page.keyboard.press('Enter')
 await expect(last).toHaveAttribute('aria-pressed','true')
 await expect(page.getByRole('heading',{name:'Published Course Outline'})).toBeVisible()
 await page.keyboard.press('Home')
 await expect(first).toBeFocused()
 await page.keyboard.press('ArrowRight')
 await expect(nav.getByRole('button',{name:'Scores',exact:true})).toBeFocused()
 await first.focus()
 expect(await nav.evaluate(element=>element.scrollWidth)).toBeLessThanOrEqual(await nav.evaluate(element=>element.clientWidth))
 await page.keyboard.press('Enter')
 await page.getByRole('combobox',{name:'Week',exact:true}).selectOption('1')
 const openTopic=page.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/})
 await openTopic.press('Enter')
 await expect(page.getByRole('navigation',{name:'Topic sections'})).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(page.getByRole('navigation',{name:'Topic sections'})).toHaveCount(0)
})


test('Home search keeps the class filter when the modal closes',async({page})=>{
 const f=await baselineUI(page,'student')
 const course=f.records.courses[0]
 course.instructor_name='T\u00e9a Instructor'
 await page.goto('/#/dashboard')
 const search=page.getByRole('searchbox',{name:'Find a class'})
 await search.fill('tea   IT-102')
 const opener=page.getByRole('button',{name:'Open IT 102 - BSIT-1A Computer Programming 1',exact:true})
 await expect(opener).toBeVisible()
 await expect(page.getByRole('status').filter({hasText:'1 class matches'})).toBeVisible()
 await opener.click()
 await page.getByRole('button',{name:'Close class and return to Home'}).click()
 await expect(search).toHaveValue('tea   IT-102')
 await search.fill('unassigned section')
 await expect(page.getByText('No classes match your search.')).toBeVisible()
 await expect(opener).toHaveCount(0)
 await page.getByRole('button',{name:'Clear search'}).click()
 await expect(opener).toBeVisible()
})


test('an unauthorized course or foreign publication link cannot open a reader',async({page})=>{
 const commands=trackCommands(page)
 const f=await baselineUI(page,'student')
 const own=f.records.courses[0].id
 const foreign={...f.records.publications[0],id:'foreign-item',course_id:'foreign-class',title:'Foreign material'}
 f.records.publications.push(foreign)
 await page.goto('/#/dashboard?course=foreign-class')
 await expect(page.getByRole('dialog',{name:'Class unavailable'})).toContainText('no longer assigned')
 await page.goto('/#/dashboard?course='+own+'&studentTab=materials&item='+foreign.id)
 await expect(page.getByText('This item is unavailable in your class.',{exact:true})).toBeVisible()
 await expect(page.getByRole('dialog',{name:foreign.title})).toHaveCount(0)
 expect(commands.filter(command=>['open','start','respond'].includes(command.operation))).toHaveLength(0)
})
