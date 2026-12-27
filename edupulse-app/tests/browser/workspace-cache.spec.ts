import {test,expect,type Request} from '@playwright/test'
import {automaticRecordsUI} from '../automatic-records-fixture'
import {holdTopicRequest,instructorCourseUI} from '../instructor-course-fixture'
import {restorationUI} from '../role-restoration-fixture'
import {adminReloadUI} from '../admin-reload-fixture'

async function openInstructorClass(page:any){
 await page.goto('/#/dashboard')
 const opener=page.getByRole('button',{name:'Open course IT 102 - BSIT-1A',exact:true})
 await expect(opener).toBeVisible()
 await opener.click()
 const course=page.getByRole('dialog',{name:/IT 102/})
 await expect(course).toBeVisible()
 return course
}

async function openInstructorLesson(page:any){
 const week=page.getByRole('region',{name:'Week 1',exact:true})
 const topic=week.getByRole('region',{name:'Variables and named values',exact:true})
 await topic.getByRole('button',{name:/^Open topic Variables and named values/}).click()
 const topicReader=page.getByRole('dialog',{name:'Variables and named values',exact:true})
 await expect(topicReader).toBeVisible()
 const lesson=topicReader.getByRole('button',{name:'Open Variables lesson',exact:true})
 await expect(lesson).toBeVisible()
 await lesson.click()
 const reader=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(reader).toContainText('A variable stores a value.')
 return reader
}

async function openStudentMaterial(page:any,courseId:string){
 await page.goto(`/#/dashboard?course=${courseId}&studentTab=stream`)
 const course=page.getByRole('dialog',{name:/IT 102/})
 const week=course.getByRole('region',{name:'Week 1',exact:true})
 await week.getByRole('button',{name:/^Open topic/}).first().click()
 await page.getByRole('button',{name:'Open material',exact:true}).click()
 const reader=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(reader).toBeVisible()
 return {course,reader}
}

test('instructor reader restores when returning to the assigned class and foreground events do not reload workspace',async({page})=>{
 const fixture=await instructorCourseUI(page)
 fixture.records.courses[0].outline=fixture.syllabus.courseOutline
 await page.clock.install()
 let reads=0;page.on('request',request=>{if(new URL(request.url()).searchParams.get('action')==='workspace'&&request.method()==='GET')reads++})
 await openInstructorClass(page)
 let reader=await openInstructorLesson(page)
 const before=reads
 await page.clock.fastForward(601000)
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('online'));document.dispatchEvent(new Event('visibilitychange'))})
 expect(reads).toBe(before)
 await expect(reader).toContainText('A variable stores a value.')

 // Back closes the class page; reopening the same assigned class restores its reader hint.
 await page.goBack()
 await expect(page.getByRole('dialog',{name:/IT 102/})).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Open course IT 102 - BSIT-1A',exact:true}).click()
 reader=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(reader).toContainText('A variable stores a value.')
 expect(fixture.forbidden).toEqual([])
})

test('hard reload restores instructor presentation mode and slide without generating, publishing or saving',async({page})=>{
 const fixture=await instructorCourseUI(page)
 fixture.records.courses[0].outline=fixture.syllabus.courseOutline
 const writes:string[]=[]
 page.on('request',request=>{
  const url=new URL(request.url()),action=url.searchParams.get('action')
  if(request.method()==='PUT'&&action==='workspace')writes.push('workspace')
  if(request.method()==='POST'&&['academic','courseware','operator','chat','provider-test'].includes(action||''))writes.push(action||'')
 })
 await openInstructorClass(page)
 const reader=await openInstructorLesson(page)
 await reader.getByRole('button',{name:'Presentation',exact:true}).click()
 await reader.getByRole('button',{name:'Next slide',exact:true}).click()
 await expect(page.locator('.pres-topbar-counter')).toHaveText('2 / 2')
 const address=new URL(page.url()).hash
 expect(address).toContain('course=')
 await page.reload()
 const restoredReader=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(restoredReader.getByRole('button',{name:'Presentation',exact:true})).toHaveAttribute('aria-pressed','true')
 await expect(page.locator('.pres-topbar-counter')).toHaveText('2 / 2')
 await expect(restoredReader).toContainText('A variable stores a value.')
 expect(new URL(page.url()).hash).toBe(address)
 expect(writes).toEqual([])
 expect(fixture.forbidden).toEqual([])
})

test('student reader back and forward restores Presentation without recording another material open',async({page})=>{
 const fixture=await restorationUI(page,'student'),operations:string[]=[]
 const courseId=fixture.records.courses[0].id
 page.on('request',request=>{
  if(request.method()==='POST'&&request.url().includes('action=academic')){
   const operation=request.postDataJSON()?.operation
   if(operation)operations.push(operation)
  }
 })
 const {reader}=await openStudentMaterial(page,courseId)
 await reader.getByRole('button',{name:'Presentation',exact:true}).click()
 await reader.getByRole('button',{name:'Next slide',exact:true}).click()
 const counter=await page.locator('.pres-topbar-counter').textContent()
 expect(counter).toBe('2 / 3')
 expect(operations.filter(operation=>operation==='open')).toHaveLength(1)

 await page.goBack()
 await expect(page.getByRole('dialog',{name:'Variables lesson',exact:true})).toHaveCount(0)
 const topic=page.getByRole('dialog',{name:'Variables',exact:true})
 await expect(topic.getByRole('navigation',{name:'Topic sections'})).toBeVisible()
 await expect(topic.getByRole('button',{name:'Open material',exact:true})).toBeVisible()
 await page.goForward()
 const restored=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(restored).toBeVisible()
 await expect(page.locator('.pres-topbar-counter')).toHaveText(counter!)
 expect(operations.filter(operation=>operation==='open')).toHaveLength(1)
})

test('hard reload restores the current student reader and slide without another access or attempt',async({page})=>{
 const fixture=await restorationUI(page,'student'),operations:string[]=[]
 const courseId=fixture.records.courses[0].id
 page.on('request',request=>{
  if(request.method()==='POST'&&request.url().includes('action=academic')){
   const operation=request.postDataJSON()?.operation
   if(operation)operations.push(operation)
  }
 })
 const {reader}=await openStudentMaterial(page,courseId)
 await reader.getByRole('button',{name:'Presentation',exact:true}).click()
 await reader.getByRole('button',{name:'Next slide',exact:true}).click()
 const counter=await page.locator('.pres-topbar-counter').textContent()
 expect(operations.filter(operation=>operation==='open')).toHaveLength(1)
 operations.length=0
 await page.reload()
 const restored=page.getByRole('dialog',{name:'Variables lesson',exact:true})
 await expect(restored).toBeVisible()
 await expect(page.locator('.pres-topbar-counter')).toHaveText(counter!)
 expect(operations.filter(operation=>['open','start','respond','submit'].includes(operation))).toEqual([])
})

test('Settings manual refresh revalidates data without business commands or writes',async({page})=>{
 const fixture=await automaticRecordsUI(page)
 const revisions: (string|null)[]=[]
 await page.route('**/api/ai?*',route=>{
  const url=new URL(route.request().url())
  if(url.searchParams.get('action')!=='workspace'||route.request().method()!=='GET')return route.fallback()
  const known=url.searchParams.get('known')
  revisions.push(known)
  return known==='1'
   ? route.fulfill({json:{revision:1,updated_at:null,data:null,mode:'cloud',unchanged:true}})
   : route.fallback()
 })
 await page.goto('/#/settings?tab=privacy')
 const refresh=page.getByRole('button',{name:'Refresh workspace and records',exact:true})
 await expect(refresh).toBeEnabled()
 expect(revisions.length).toBeGreaterThan(0)
 expect(revisions.every(known=>known===null)).toBe(true)
 const initialReads=revisions.length
 await refresh.click()
 await expect.poll(()=>revisions.slice(initialReads)).toEqual(['1'])
 await expect(refresh).toBeEnabled()
 const beforeReload=revisions.length
 await page.reload()
 await expect(refresh).toBeEnabled()
 expect(revisions.length).toBeGreaterThan(beforeReload)
 expect(revisions.slice(beforeReload).every(known=>known==='1')).toBe(true)
 expect(fixture.counts().puts).toBe(0);expect(fixture.counts().business).toBe(0)
})

test('Settings refresh and reload check the revision through the verified support workspace',async({page})=>{
 const fixture=await adminReloadUI(page,'instructor')
 const reads:{known:string|null;subject:string|undefined}[]=[]
 await page.route('**/api/ai?*',route=>{
  const request=route.request()
  const url=new URL(request.url())
  if(url.searchParams.get('action')==='workspace'&&request.method()==='GET'){
   const known=url.searchParams.get('known')
   const subject=request.headers()['x-edupulse-subject']
   reads.push({known,subject})
   if(known==='1'&&subject===fixture.account.id)return route.fulfill({json:{revision:1,updated_at:null,data:null,mode:'cloud',unchanged:true}})
  }
  return route.fallback()
 })
 await page.goto('/#/settings?tab=privacy')
 const refresh=page.getByRole('button',{name:'Refresh workspace and records',exact:true})
 await expect(refresh).toBeEnabled()
 const authorizedRead={known:null,subject:fixture.account.id}
 expect(reads.length).toBeGreaterThan(0)
 for(const read of reads)expect(read).toEqual(authorizedRead)
 const initialReads=reads.length
 await refresh.click()
 const conditionalRead={known:'1',subject:fixture.account.id}
 await expect.poll(()=>reads.slice(initialReads)).toEqual([conditionalRead])
 await expect(refresh).toBeEnabled()
 const beforeReload=reads.length
 await page.reload()
 await expect(refresh).toBeEnabled()
 expect(reads.length).toBeGreaterThan(beforeReload)
 for(const read of reads.slice(beforeReload))expect(read).toEqual(conditionalRead)
 expect(fixture.calls.filter(call=>call.method==='PUT')).toEqual([])
})

for (const delegated of [false, true]) test(`workspaces confirm unchanged academic projections in ${delegated ? 'verified Admin' : 'ordinary instructor'} view`, async ({ page }) => {
  const admin = delegated ? await adminReloadUI(page, 'instructor') : null
  const ordinary = admin ? null : await automaticRecordsUI(page)
  const subject = admin?.account.id
  let workspaceRevision = 1
  let gate: ReturnType<typeof holdTopicRequest> | null = null
  const workspaceReads: {known: string | null; subject?: string}[] = []
  const academicReads: (string | undefined)[] = []
  const isAcademicRead = (request: Request) =>
    request.method() === 'GET' && new URL(request.url()).searchParams.get('action') === 'academic'

  await page.route('**/api/ai?*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.searchParams.get('action') !== 'workspace' || request.method() !== 'GET') return route.fallback()
    const known = url.searchParams.get('known')
    workspaceReads.push({ known, subject: request.headers()['x-edupulse-subject'] })
    await gate?.pending
    const unchanged = known === String(workspaceRevision)
    return route.fulfill({ json: {
      mode: 'cloud', revision: workspaceRevision, unchanged,
      data: unchanged ? null : ordinary?.workspace().data || { syllabi: [], content: {}, registrations: [] },
    } })
  })
  page.on('response', response => {
    if (response.ok() && isAcademicRead(response.request())) academicReads.push(response.request().headers()['x-edupulse-subject'])
  })

  await page.goto('/#/settings?tab=privacy')
  const refresh = page.getByRole('button', { name: 'Refresh workspace and records', exact: true })
  await expect(refresh).toBeEnabled()
  expect(academicReads.length).toBeGreaterThan(0)

  for (const revision of [1, 2]) {
    workspaceRevision = revision
    workspaceReads.length = 0
    academicReads.length = 0
    gate = holdTopicRequest()
    const firstRead = page.waitForResponse(response => response.ok() && isAcademicRead(response.request()))
    await page.reload()
    await firstRead
    await expect.poll(() => workspaceReads.length).toBeGreaterThan(0)
    await expect(refresh).toBeDisabled()
    gate.release()
    await expect(refresh).toBeEnabled()
    expect(workspaceReads.every(read => read.known === '1' && read.subject === subject)).toBe(true)
    // Let the workspace confirmation effect settle before checking for an extra read.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await expect.poll(() => academicReads).toEqual(revision === 1 ? [subject] : [subject, subject])
  }
  if (admin) expect(admin.calls.filter(call => call.method === 'PUT' || call.action === 'support' && call.method === 'POST')).toEqual([])
  if (ordinary) expect(ordinary.counts().puts).toBe(0)
})
