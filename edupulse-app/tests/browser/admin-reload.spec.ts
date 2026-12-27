import {test,expect,type Page} from '@playwright/test'
import {ADMIN_VIEW_KEY,ADMIN_ACTOR_ID,adminReloadUI,roleReloadCases} from '../admin-reload-fixture'
import {accountSupportUI,supportAccounts} from '../account-support-fixture'
import {ADMIN_PICKER_KEY} from '../../src/lib/adminViewState'
import {ACADEMIC_CACHE_SCOPE,academicCacheKey} from '../../src/lib/academicSnapshotCache'

type Fixture=Awaited<ReturnType<typeof adminReloadUI>>
const noReplayedActions=(fixture:Pick<Fixture,'calls'>)=>{
  expect(fixture.calls.filter(call=>call.action==='support'&&call.method==='POST')).toEqual([])
  expect(fixture.calls.filter(call=>['chat','operator','courseware','provider-test'].includes(call.action))).toEqual([])
  expect(fixture.calls.filter(call=>['start','respond','submit','open','grade','publish'].includes(call.operation||''))).toEqual([])
}
async function viewHint(page:Page){return page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)||'null'),ADMIN_VIEW_KEY)}

for(const {role} of roleReloadCases)test(`reload reopens the ${role} account picker without selecting a person`,async({page})=>{
  const fixture=await accountSupportUI(page)
  const index={dean:1,associate_dean:2,instructor:3,student:4}[role]
  const title={dean:'dean',associate_dean:'program coordinator',instructor:'instructor',student:'student'}[role]
  await page.goto('/#/dashboard')
  await page.getByRole('button',{name:'Open view',exact:true}).nth(index).click()
  const picker=page.getByRole('dialog',{name:`Choose ${title} account`,exact:true})
  await expect(picker).toBeVisible()
  await picker.getByRole('searchbox',{name:'Search accounts',exact:true}).fill('not retained')
  expect(await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)||'null'),ADMIN_PICKER_KEY)).toEqual({accountId:ADMIN_ACTOR_ID,role})
  fixture.calls.length=0
  await page.reload()
  await expect(picker).toBeVisible()
  await expect(picker.getByRole('searchbox',{name:'Search accounts',exact:true})).toHaveValue('')
  expect(new URL(page.url()).hash).toBe('#/dashboard')
  expect(await viewHint(page)).toBeNull()
  noReplayedActions(fixture)
  await picker.getByRole('button',{name:'Close account selection',exact:true}).click()
  expect(await page.evaluate(key=>sessionStorage.getItem(key),ADMIN_PICKER_KEY)).toBeNull()
  await page.reload()
  await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  await expect(picker).toHaveCount(0)
})

for(const {role,path} of roleReloadCases)test(`hard reload preserves the selected ${role} account and protected URL`,async({page})=>{
  const fixture=await adminReloadUI(page,role)
  await page.goto('/#'+path)
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Return to System Admin',exact:true})).toHaveCount(0)
  expect(await viewHint(page)).toEqual(fixture.hint)
  fixture.calls.length=0
  const visits:string[]=[];let reloaded=false
  page.on('framenavigated',frame=>{if(frame===page.mainFrame()){visits.push(frame.url());if(!reloaded){fixture.calls.length=0;reloaded=true}}})
  const release=fixture.holdResolve()
  await page.reload()
  await expect.poll(()=>fixture.calls.filter(call=>call.lookupSubject===fixture.account.id).length).toBeGreaterThan(0)
  expect(new URL(page.url()).hash).toBe('#'+path)
  expect(visits.every(url=>!new URL(url).hash.startsWith('#/dashboard'))).toBe(true)
  expect(fixture.calls.filter(call=>['workspace','academic'].includes(call.action))).toEqual([])
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  release()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
  expect(new URL(page.url()).hash).toBe('#'+path)
  const lookup=fixture.calls.find(call=>call.lookupSubject===fixture.account.id)!
  expect(lookup.subject).toBeUndefined()
  expect(JSON.parse(Buffer.from(lookup.authorization!.slice(7).split('.')[1],'base64url').toString()).sub).toBe(ADMIN_ACTOR_ID)
  await expect.poll(()=>fixture.calls.filter(call=>['workspace','academic'].includes(call.action)&&call.subject===fixture.account.id).length).toBeGreaterThan(0)
  expect(fixture.calls.filter(call=>call.action==='conversations')).toEqual([])
  if(role==='instructor'){
    const archive=page.waitForRequest(req=>req.method()==='GET'&&new URL(req.url()).searchParams.get('action')==='conversations')
    await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
    const archiveRequest=await archive
    expect(archiveRequest.headers()['x-edupulse-subject']).toBe(fixture.account.id)
  }
  noReplayedActions(fixture)
})

test('choosing a person records only minimal view hints and restores that choice on reload',async({page})=>{
  const fixture=await accountSupportUI(page),account=supportAccounts[1]
  await page.goto('/#/dashboard')
  await page.getByRole('button',{name:'Open view',exact:true}).last().click()
  const picker=page.getByRole('dialog',{name:'Choose student account',exact:true})
  await picker.getByRole('button',{name:'View Sam Example',exact:true}).click()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',account.name)
  expect(await viewHint(page)).toEqual({accountId:ADMIN_ACTOR_ID,role:'student',subjectId:account.id})
  await page.goto('/#/assessment')
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',account.name)
  fixture.calls.length=0
  await page.reload()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',account.name)
  expect(new URL(page.url()).hash).toBe('#/assessment')
  expect(fixture.calls.filter(call=>call.lookupSubject===account.id).length).toBeGreaterThan(0)
  noReplayedActions(fixture)
})

test('academic snapshots stay scoped to the verified support subject and remain hidden during verification',async({page})=>{
  const subjectA=supportAccounts[0],subjectB=supportAccounts[1]
  const viewA={id:subjectA.id,accountId:ADMIN_ACTOR_ID,supportActor:ADMIN_ACTOR_ID,supportSubject:subjectA.id,role:'student'}
  const viewB={id:subjectB.id,accountId:ADMIN_ACTOR_ID,supportActor:ADMIN_ACTOR_ID,supportSubject:subjectB.id,role:'student'}
  const keyA=academicCacheKey(viewA,'student')!,keyB=academicCacheKey(viewB,'student')!
  expect(keyA).not.toBe(keyB)
  const snapshot=(courseCode:string)=>({classSchedule:[],announcements:[],classCodes:[],classJoins:[],courses:[{id:courseCode,course_code:courseCode,course_title:`Private ${courseCode}`,academic_year:'2026-2027',semester:'1st Semester',active:true}],assignedCourses:[],publications:[],deliverySchedules:[],enrollments:[],attempts:[],accesses:[],reading:[],sessions:[],institutional:[],faculty:[],events:[],notices:[]})
  const legacyKey=`edupulse-academic-snapshot:v1:${ADMIN_ACTOR_ID}:student`
  const legacyData=snapshot('LEGACY-LEAK')
  const validData=snapshot('AUTHORIZED-B')
  const fixture=await adminReloadUI(page,'student',{subjectId:subjectB.id})
  await page.addInitScript(({legacyKey,legacyData,keyA,keyB,validData,scope})=>{
    sessionStorage.setItem(legacyKey,JSON.stringify({savedAt:Date.now(),data:legacyData}))
    sessionStorage.setItem(keyA,JSON.stringify({cacheKey:keyA,scope,savedAt:Date.now(),data:{...legacyData,courses:[{...legacyData.courses[0],course_code:'SUBJECT-A-PRIVATE'}]}}))
    sessionStorage.setItem(keyB,JSON.stringify({cacheKey:keyB,scope,savedAt:Date.now(),data:validData}))
  },{legacyKey,legacyData,keyA,keyB,validData,scope:ACADEMIC_CACHE_SCOPE})
  const releaseVerification=fixture.holdResolve()
  const releaseAcademic=fixture.holdAcademic(subjectB.id)
  await page.goto('/#/dashboard')
  await expect(page.getByText('Restoring your session…',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/SUBJECT-A-PRIVATE|LEGACY-LEAK|AUTHORIZED-B/})).toHaveCount(0)
  releaseVerification()
  await expect(page.getByRole('button',{name:/^Open AUTHORIZED-B/})).toBeVisible()
  await expect(page.getByRole('button',{name:/SUBJECT-A-PRIVATE|LEGACY-LEAK/})).toHaveCount(0)
  expect(await page.evaluate(key=>sessionStorage.getItem(key),legacyKey)).toBeNull()
  expect(fixture.calls.some(call=>call.action==='academic'&&call.subject===subjectB.id)).toBe(true)
  releaseAcademic()
})

test('switching between instructors discards a late response from the previous account',async({page})=>{
  const instructorA=supportAccounts.find(account=>account.name==='Rowan Instructor Demo')!
  const instructorB={id:'77777777-7777-4777-8777-777777777777',name:'Morgan Instructor Demo',role:'instructor',email:'teacher2@example.invalid',department:'College of IT',program:'BSIT'}
  const fixture=await adminReloadUI(page,'instructor',{additionalAccounts:[instructorB]})
  const snapshot=(subject:string,code:string)=>({classSchedule:[],classCodes:[],classJoins:[],courses:[],assignedCourses:[],publications:[],deliverySchedules:[],enrollments:[],attempts:[],accesses:[],reading:[],sessions:[],institutional:[
    {kind:'loads',record_key:`load:${subject}`,data:{LoadType:'course',CourseCode:code,CourseTitle:`Private ${code}`,InstructorID:subject,TeachingSyllabusID:`syllabus:${subject}`,AcademicYear:'2026-2027',Semester:'1st Semester'}},
    {kind:'loads',record_key:`load:${subject}|BSIT-1A`,data:{LoadType:'class',ParentLoadKey:`load:${subject}`,CourseCode:code,CourseTitle:`Private ${code}`,InstructorID:subject,AcademicYear:'2026-2027',Semester:'1st Semester',Block:'BSIT-1A'}}
  ],faculty:[],events:[],notices:[]})
  const dataA=snapshot(instructorA.id,'LATE-A-COURSE'),dataB=snapshot(instructorB.id,'AUTHORIZED-B-COURSE')
  fixture.setAcademic(instructorA.id,dataA);fixture.setAcademic(instructorB.id,dataB)
  const userA={id:instructorA.id,accountId:ADMIN_ACTOR_ID,supportActor:ADMIN_ACTOR_ID,supportSubject:instructorA.id,role:'instructor'}
  const keyA=academicCacheKey(userA,'instructor')!
  await page.addInitScript(({key,scope,data})=>sessionStorage.setItem(key,JSON.stringify({cacheKey:key,scope,savedAt:Date.now(),data})),{key:keyA,scope:ACADEMIC_CACHE_SCOPE,data:dataA})
  // Model a transport that ignores AbortSignal so the prior request can return after the new view.
  await page.addInitScript(subjectA=>{
    const state=window as any,realFetch=window.fetch.bind(window)
    state.__heldAcademicPending=false
    window.fetch=((input:RequestInfo|URL,init?:RequestInit)=>{
      const requestUrl=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,window.location.href)
      const subject=new Headers(init?.headers).get('X-EduPulse-Subject')
      if(requestUrl.searchParams.get('action')!=='academic'||subject!==subjectA||state.__heldAcademicRelease)return realFetch(input,init)
      state.__heldAcademicPending=true
      return new Promise<Response>((resolve,reject)=>{
        state.__heldAcademicRelease=async()=>{
          state.__heldAcademicPending=false
          state.__heldAcademicRelease=null
          try{resolve(await realFetch(input,{...init,signal:undefined}))}catch(error){reject(error)}finally{state.__heldAcademicPending=false}
        }
      })
    }) as typeof window.fetch
  },instructorA.id)

  await page.goto('/#/dashboard',{waitUntil:'domcontentloaded'})
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',instructorA.name)
  await expect(page.getByRole('button',{name:'Open course LATE-A-COURSE - BSIT-1A',exact:true})).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__heldAcademicPending))).toBe(true)

  await page.getByRole('button',{name:'Account menu',exact:true}).click()
  await page.getByRole('button',{name:'Switch view',exact:true}).click()
  await page.locator('.popover-content').getByRole('button',{name:/^Instructor\b/}).click()
  const picker=page.getByRole('dialog',{name:'Choose instructor account',exact:true})
  await picker.getByRole('button',{name:`View ${instructorB.name}`,exact:true}).click()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',instructorB.name)
  await expect(page.getByRole('button',{name:'Open course AUTHORIZED-B-COURSE - BSIT-1A',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/Open course LATE-A-COURSE/})).toHaveCount(0)

  await page.evaluate(async()=>{await (window as any).__heldAcademicRelease()})
  await expect.poll(()=>fixture.calls.some(call=>call.action==='academic'&&call.subject===instructorA.id)).toBe(true)
  await expect(page.getByRole('button',{name:'Open course AUTHORIZED-B-COURSE - BSIT-1A',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/Open course LATE-A-COURSE/})).toHaveCount(0)
  await page.getByRole('button',{name:'Open course AUTHORIZED-B-COURSE - BSIT-1A',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'Class AUTHORIZED-B-COURSE block BSIT-1A',exact:true})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',instructorB.name)
  await expect(page.getByRole('dialog',{name:'Class AUTHORIZED-B-COURSE block BSIT-1A',exact:true})).toBeVisible()
  expect(fixture.calls.filter(call=>call.action==='support'&&call.method==='POST').map(call=>call.operation)).toEqual(['enter'])
  expect(fixture.calls.filter(call=>call.action==='academic'&&call.method==='POST')).toEqual([])
})

test('an unavailable Courseware reference stays in the verified Admin instructor view after reload', async ({ page }) => {
  const instructor = supportAccounts.find(account => account.role === 'instructor')!
  const fixture = await adminReloadUI(page, 'instructor', { subjectId: instructor.id })
  fixture.setAcademic(instructor.id, {
    classSchedule: [], classCodes: [], classJoins: [], courses: [], assignedCourses: [], publications: [], deliverySchedules: [],
    enrollments: [], attempts: [], accesses: [], reading: [], sessions: [], faculty: [], events: [], notices: [],
    institutional: [
      { kind: 'loads', record_key: 'SUPPORT-COURSE', data: { LoadType: 'course', CourseCode: 'SUPPORT-COURSE', InstructorID: instructor.id, AcademicYear: '2026-2027', Semester: '1st Semester' } },
      { kind: 'loads', record_key: 'SUPPORT-COURSE|BSIT-1A', data: { LoadType: 'class', ParentLoadKey: 'SUPPORT-COURSE', CourseCode: 'SUPPORT-COURSE', InstructorID: instructor.id, AcademicYear: '2026-2027', Semester: '1st Semester', Block: 'BSIT-1A' } },
    ],
  })

  await page.goto('/#/courseware?course=UNKNOWN-COURSE')
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', instructor.name)
  const unavailable = page.getByRole('dialog', { name: 'Class unavailable' })
  await expect(unavailable).toContainText('This course is not in your current teaching load.')
  expect(new URL(page.url()).hash).toBe('#/dashboard?course=UNKNOWN-COURSE')
  fixture.calls.length = 0
  await page.reload()
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', instructor.name)
  await expect(unavailable).toContainText('This course is not in your current teaching load.')
  expect(new URL(page.url()).hash).toBe('#/dashboard?course=UNKNOWN-COURSE')
  expect(fixture.calls.filter(call => call.action === 'academic' && call.subject === instructor.id).length).toBeGreaterThan(0)
  noReplayedActions(fixture)
})

test('a legacy subjectless role hint returns to System Admin without entering an account',async({page})=>{
  const fixture=await adminReloadUI(page,'instructor',{subjectId:null})
  await page.goto('/#/syllabus?tab=mine')
  await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  await page.reload();await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  expect(await viewHint(page)).toBeNull()
  expect(fixture.calls.filter(call=>call.lookupSubject||call.subject)).toEqual([])
  noReplayedActions(fixture)
})

test('a restore transport failure keeps the URL and hint until an explicit retry succeeds',async({page})=>{
  const fixture=await adminReloadUI(page,'instructor');fixture.failResolve('network')
  await page.goto('/#/syllabus?tab=mine')
  await expect(page.getByRole('heading',{name:'Could not restore your view',exact:true})).toBeVisible()
  for(const button of await page.locator('.session-recovery button').all())expect(await button.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true)
  expect(new URL(page.url()).hash).toBe('#/syllabus?tab=mine')
  expect(await viewHint(page)).toEqual(fixture.hint)
  expect(fixture.calls.filter(call=>['workspace','academic'].includes(call.action))).toEqual([])
  fixture.failResolve(0)
  await page.getByRole('button',{name:'Retry restoring view',exact:true}).click()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
  expect(new URL(page.url()).hash).toBe('#/syllabus?tab=mine')
  noReplayedActions(fixture)
})

for(const failure of ['unavailable','role changed','empty response'] as const)test(`a saved account that is ${failure} stays gated and explicit exit clears the hint`,async({page})=>{
  const fixture=await adminReloadUI(page,'student')
  if(failure==='unavailable')fixture.failResolve(403)
  else if(failure==='role changed')fixture.resolveRole('instructor')
  else await page.route('**/api/ai?*',route=>new URL(route.request().url()).searchParams.has('subject')?route.fulfill({json:null}):route.fallback())
  await page.goto('/#/assessment')
  await expect(page.getByRole('heading',{name:'Could not restore your view',exact:true})).toBeVisible()
  expect(new URL(page.url()).hash).toBe('#/assessment')
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  expect(fixture.calls.filter(call=>['workspace','academic'].includes(call.action))).toEqual([])
  await page.getByRole('button',{name:'Return to System Admin',exact:true}).click()
  await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  expect(await viewHint(page)).toBeNull()
  fixture.calls.length=0
  await page.reload()
  await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  expect(await viewHint(page)).toBeNull()
  expect(fixture.calls.filter(call=>call.lookupSubject||call.subject)).toEqual([])
  noReplayedActions(fixture)
})

test('returning from a restored subject view clears its persisted selection before another reload',async({page})=>{
  const fixture=await adminReloadUI(page,'student')
  await page.goto('/#/assessment')
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',fixture.account.name)
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByRole('button',{name:'Switch view',exact:true}).click();await page.locator('.popover-content').getByRole('button',{name:/^System Admin\b/}).click()
  await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  expect(await viewHint(page)).toBeNull()
  fixture.calls.length=0
  await page.reload()
  await expect(page.getByRole('heading',{name:'System Admin',exact:true})).toBeVisible()
  expect(fixture.calls.filter(call=>call.lookupSubject||call.subject)).toEqual([])
  noReplayedActions(fixture)
})
