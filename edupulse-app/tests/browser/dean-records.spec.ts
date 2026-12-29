import {test,expect} from '@playwright/test'
import {deanRecordsUI} from '../dean-records-fixture'
import {readFile} from 'node:fs/promises'

test('Dean Home shows course loading and exposes the five staff pages',async({page})=>{
 await deanRecordsUI(page);await page.goto('/#/dashboard')
 const mobile=page.viewportSize()!.width<800
 if(mobile)await page.getByRole('button',{name:'Open menu',exact:true}).click()
 const navigation=page.getByRole('navigation',{name:mobile?'Mobile navigation':'Main navigation'})
 for(const label of ['Home','Schedule','Syllabi & Delivery','Instructors'])await expect(navigation.getByRole('link',{name:label,exact:true})).toBeVisible()
 await expect(navigation.getByRole('link',{name:'Students',exact:true})).toHaveCount(0)
 if(mobile)await page.getByRole('button',{name:'Close menu',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Course loading',exact:true})).toBeVisible()
 const catalog=page.getByRole('region',{name:'Loaded courses and instructor loads',exact:true})
 await expect(catalog).toContainText('No course loads have been confirmed for 1st Semester · AY 2026-2027.')
 await expect(catalog.getByRole('row')).toHaveCount(0)
 await expect(page.getByText(/Not yet loaded/)).toHaveCount(0)
 await expect(page.getByRole('group',{name:'Course load filter'})).toHaveCount(0)
 await expect(page.locator('.kpi-card .glass-icon')).toHaveCount(4)
 await page.reload()
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 await expect(page.getByRole('region',{name:'Loaded courses and instructor loads',exact:true})).toContainText('No course loads have been confirmed for 1st Semester · AY 2026-2027.')
 await expect(page.getByRole('region',{name:'Loaded courses and instructor loads',exact:true}).getByRole('row')).toHaveCount(0)
 await expect(page.locator('label.dean-upload',{hasText:'Upload course load'}).locator('input[type=file]')).toHaveCount(1)
})

for(const role of ['dean','associate_dean'])test(`${role} Home starts every loading step, in order, before the first load`,async({page})=>{
 const {deanManagementUI}=await import('../dean-management-fixture'),fixture=await deanManagementUI(page,role)
 fixture.records.institutional=fixture.records.institutional!.filter(record=>record.kind!=='loads')
 await page.goto('/#/dashboard')
 const panel=page.locator('section.card').filter({has:page.getByRole('heading',{name:'Course loading',exact:true})})
 await expect(panel.getByRole('button',{name:'Set classes start for 1st Semester 2026-2027',exact:true})).toBeEnabled()
 await expect(panel.locator('label.dean-upload',{hasText:'Upload course load (Excel)'}).locator('input[type=file]')).toBeEnabled()
 // Class lists wait for a load, because they go into its blocks.
 await expect(panel.locator('label.dean-upload',{hasText:'Upload class lists'}).locator('input[type=file]')).toBeDisabled()
 await expect(panel.getByText('Confirm a course load first. Class lists go into its blocks.',{exact:true})).toBeVisible()
 await expect(panel.getByRole('region',{name:'Loaded courses and instructor loads',exact:true})).toContainText('To start: 1. Upload the course load. 2. Set when classes start. 3. Upload the class lists.')
 await panel.getByRole('link',{name:'All courses',exact:true}).click()
 await expect(page).toHaveURL(/#\/records\?term=2026-2027%7C1st\+Semester&tab=courses$/)
 // The Program Coordinator's Records page has tabs; the link opens the one with the courses.
 if(role==='dean')await expect(page.getByRole('region',{name:'Course catalog and instructor loads',exact:true})).toBeVisible()
 else await expect(page.getByRole('heading',{name:'Course records',exact:true})).toBeVisible()
})

for(const role of ['dean','associate_dean'])test(`${role} Home lists confirmed course loads and hides unassigned catalog courses`,async({page})=>{
 const {deanManagementUI}=await import('../dean-management-fixture')
 await deanManagementUI(page,role)
 const requestedTerms:(string|undefined)[]=[]
 page.on('request',request=>{
  if(request.method()==='GET'&&new URL(request.url()).searchParams.get('action')==='academic') requestedTerms.push(request.headers()['x-edupulse-management-term'])
 })
 await page.goto('/#/dashboard')
 const table=page.getByRole('region',{name:'Loaded courses and instructor loads',exact:true})
 await expect(table.getByRole('row').filter({hasText:'IT 102'})).toContainText('Programming foundations')
 for(const code of ['IT 202','IT 301','IT 401'])await expect(table.getByRole('row').filter({hasText:code})).toHaveCount(0)
 await expect(page.getByText(/Not yet loaded/)).toHaveCount(0)
 await expect(page.locator('.kpi-card .glass-icon')).toHaveCount(4)
 await expect(page.locator('label.dean-upload',{hasText:'Upload class lists'}).locator('input[type=file]')).toBeEnabled()
 await expect(page.getByText('Confirm a course load first.',{exact:false})).toHaveCount(0)
 expect(requestedTerms.length).toBeGreaterThan(0)
 expect(new Set(requestedTerms)).toEqual(new Set(['2026-2027|1st Semester']))
 await page.getByRole('combobox',{name:'Academic term',exact:true}).selectOption('2026-2027|2nd Semester')
 await expect.poll(()=>requestedTerms.at(-1)).toBe('2026-2027|2nd Semester')
 await expect(table.getByRole('row').filter({hasText:'IT 102'})).toHaveCount(0)
 await page.reload()
 await expect(page.getByRole('combobox',{name:'Academic term',exact:true})).toHaveValue('2026-2027|2nd Semester')
 await expect.poll(()=>requestedTerms.at(-1)).toBe('2026-2027|2nd Semester')
 // The other staff pages read every term once, so their term filter makes no request.
 await page.goto('/#/instructors')
 await expect.poll(()=>requestedTerms.at(-1)).toBe('all')
})

test('Program Coordinator Records exposes File Import and student directory and reaches instructor accounts',async({page})=>{
 await deanRecordsUI(page,'associate_dean');await page.goto('/#/dashboard')
 const mobile=page.viewportSize()!.width<800
 if(mobile)await page.getByRole('button',{name:'Open menu',exact:true}).click()
 const navigation=page.getByRole('navigation',{name:mobile?'Mobile navigation':'Main navigation'})
 for(const label of ['Home','Schedule','Syllabi & Delivery','Instructors'])await expect(navigation.getByRole('link',{name:label,exact:true})).toBeVisible()
 await expect(navigation.getByRole('link',{name:'Students',exact:true})).toHaveCount(0)
 if(mobile)await page.getByRole('button',{name:'Close menu',exact:true}).click()
 await page.goto('/#/records')
 await expect(page.getByRole('heading',{name:'Records',level:1,exact:true})).toBeVisible()
 await expect(page.getByRole('link',{name:'File Import',exact:true})).toBeVisible()
 await page.getByRole('link',{name:'Student directory',exact:true}).click();await expect(page).toHaveURL(/#\/students/);await expect(page.getByRole('heading',{name:'Student list',exact:true})).toBeVisible()
 await page.goto('/#/instructors');await expect(page).toHaveURL(/#\/instructors/);await expect(page.getByRole('link',{name:'View instructor Alex Sample Instructor',exact:true})).toBeVisible()
 await page.goto('/#/course-loading');await expect(page).toHaveURL(/#\/records\?tab=loads/)
})
test('one student directory keeps year/block filters, complete CSV membership, reload and withdrawn access consistent',async({page})=>{
 const fixture=await deanRecordsUI(page)
 fixture.records.enrollments.find(row=>row.student_ref==='SYN-002')!.display_name='=Sample learner'
 await page.goto('/#/students?tab=blocks')
 await expect(page.getByRole('navigation',{name:'Student views'})).toHaveCount(0)
 await page.getByRole('combobox',{name:'Department',exact:true}).selectOption('Department not recorded')
 for(const year of ['Year 1','Year 2','Year level not recorded'])await expect(page.getByRole('heading',{name:year,exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Filter students in BSIT-1A',exact:true}).click()
 const table=page.getByRole('region',{name:'Student list',exact:true})
 await expect(table.getByRole('row')).toHaveCount(3)
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download CSV',exact:true}).click()
 const file=await download,csv=await readFile((await file.path())!,'utf8')
 expect(csv).toContain('Riley Example');expect(csv).toContain("'=Sample learner");expect(csv).not.toContain('Taylor Example')
 fixture.calls.length=0;await page.reload();await expect(table.getByRole('row')).toHaveCount(3)
 expect(fixture.calls.every(call=>call.method==='GET')).toBe(true)
 await page.getByRole('button',{name:'View student Riley Example',exact:true}).click()
 const modal=page.getByRole('dialog',{name:'Student Riley Example',exact:true})
 await expect(modal).toBeVisible()
 fixture.records.enrollments=[];await page.reload()
 await expect(page.getByRole('dialog',{name:'Record unavailable',exact:true})).toBeVisible()
 await expect(page.getByText('Riley Example',{exact:true})).toHaveCount(0)
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0)
 await page.reload();await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('legacy Dean links resolve to the right workspace and instructor selection survives reload',async({page})=>{
 await deanRecordsUI(page)
 await page.goto('/#/course-loading?tab=instructors');await expect(page).toHaveURL(/#\/instructors$/)
 await page.getByRole('link',{name:'View instructor Alex Sample Instructor',exact:true}).click()
 await page.reload();await expect(page.getByRole('article',{name:'Alex Sample Instructor',exact:true})).toBeVisible()
 await expect(page.getByRole('article',{name:'Morgan Sample Instructor',exact:true})).toHaveCount(0)
 await page.goto('/#/records?tab=sections');await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Courses',level:2,exact:true})).toBeVisible()
 await page.goto('/#/performance');await expect(page.getByRole('heading',{name:'Performance',exact:true})).toBeVisible()
})

test('Dean record totals keep their values without test suffixes',async({page})=>{
 const fixture=await deanRecordsUI(page);await page.goto('/#/records');await expect(page.getByRole('heading',{name:'Courses',level:2,exact:true})).toBeVisible();await expect(page.locator('.academic-portal')).not.toContainText(/pipeline test|\d+ test/i);expect(fixture.records.attempts.some(a=>a.is_test)).toBe(true)
 await page.goto('/#/instructors');await expect(page.getByRole('link',{name:'View instructor Alex Sample Instructor',exact:true})).toBeVisible();await expect(page.locator('.academic-portal')).not.toContainText(/pipeline test|\d+ test/i)
})

test('Dean Students asks for results of the students on screen and recovers from a failed read',async({page})=>{
 const {records}=await deanRecordsUI(page)
 const requested:string[][]=[],reads:(string|undefined)[]=[]
 let unavailable=true
 await page.route('**/api/ai?action=academic',async route=>{
  const request=route.request()
  if(request.method()==='GET'){
   reads.push(request.headers()['x-edupulse-academic-view'])
   return route.fulfill({json:{...records,attempts:[],accesses:[],studentRecords:'on-request'}})
  }
  const input=request.postDataJSON()
  expect(input.operation).toBe('student-records')
  requested.push(input.emails)
  if(unavailable)return route.fulfill({status:503,json:{error:{code:'ACADEMIC_UNAVAILABLE',message:'Student results and reading records could not be loaded. Retry when connected.'}}})
  const mine=(row:{student_email?:string})=>input.emails.includes(row.student_email?.toLowerCase())
  return route.fulfill({json:{attempts:records.attempts.filter(mine),accesses:records.accesses.filter(mine)}})
 })
 await page.goto('/#/students')
 const list=page.getByRole('region',{name:'Student list',exact:true}),riley=list.getByRole('row').filter({hasText:'Riley Example'})
 const alert=page.getByRole('alert').filter({hasText:'Student results and reading records could not be loaded.'})
 await expect(alert).toBeVisible()
 // An unavailable read is never shown as zero.
 await expect(riley.getByRole('cell').nth(4)).toHaveText('—')
 unavailable=false
 await alert.getByRole('button',{name:'Retry',exact:true}).click()
 await expect(alert).toHaveCount(0)
 await expect(riley.getByRole('cell').nth(4)).toHaveText('1')
 await expect(riley.getByRole('cell').nth(5)).toHaveText('1')
 expect(requested.at(-1)).toContain('riley@example.invalid')
 await riley.getByRole('button',{name:'View student Riley Example',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Student Riley Example',exact:true}).locator('.dean-mini-stats')).toContainText('1 of 1 materials opened')
 expect(reads.every(view=>view==='people')).toBe(true)
 expect(new Set(requested.map(emails=>emails.join())).size,'the same students are read once more only after Retry').toBe(1)
})
