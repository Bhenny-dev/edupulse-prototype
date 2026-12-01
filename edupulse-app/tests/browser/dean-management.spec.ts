import { test, expect, type Locator } from '@playwright/test'
import { deanManagementUI } from '../dean-management-fixture'

const fillLoad=async(modal:Locator)=>{for(const [name,value]of Object.entries({'Time':'7:30 AM - 10:00 AM','Units':'3','Lecture units':'2','Lab units':'1','Number of hours':'2.5','Room':'A310','Program':'BSIT'}))await modal.getByLabel(name,{exact:true}).fill(value);await modal.getByText('Choose days',{exact:true}).click();await modal.getByRole('checkbox',{name:'Friday F',exact:true}).check()}

const csv = (name: string, lines: string[]) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(lines.join('\n')) })

test('Dean loads a course and removes an instructor from table actions',async({page})=>{
 const fixture=await deanManagementUI(page);await page.goto('/#/records')
 await page.getByRole('button',{name:'Course actions for IT 401',exact:true}).click();await page.getByRole('menuitem',{name:'Add instructor',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Load IT 401',exact:true});await dialog.getByLabel('Instructor',{exact:true}).selectOption('teacher-b');await fillLoad(dialog);await dialog.getByRole('button',{name:'Load course',exact:true}).click()
 expect(fixture.commands[0]).toMatchObject({action:'course-load.assign',course_code:'IT 401',instructor_id:'teacher-b'})
 await page.getByRole('button',{name:'Course actions for IT 102 Alex Sample Instructor',exact:true}).click();await page.getByRole('menuitem',{name:'Remove instructor load',exact:true}).click()
 await page.getByRole('dialog',{name:'Remove course load',exact:true}).getByRole('button',{name:'Remove load',exact:true}).click()
 expect(fixture.commands[1]).toMatchObject({action:'course-load.remove',expected_instructor:'teacher-a'})
 await expect(page.getByRole('row').filter({has:page.getByRole('cell',{name:'IT 102',exact:true})})).toContainText('Not assigned')
})

test('a faculty load upload is matched and reviewed before anything is saved', async ({ page }) => {
  const fixture = await deanManagementUI(page)
  await page.goto('/#/records?tab=loads')
  await page.locator('label.dean-upload', { hasText: 'Upload course load' }).locator('input[type=file]').setInputFiles(csv('faculty-load.csv', ['Faculty Load Report,,', 'Instructor,Subject Code,Section', 'Morgan Sample Instructor,IT301,BSIT 3-A', 'Unknown Person,IT 102,BSIT 1-B', 'Sample Instructor,IT 102,BSIT 1-A']))
  const review = page.getByRole('dialog', { name: 'Review course load upload' })
  await expect(review).toContainText('Add: 1')
  await expect(review).toContainText('No instructor account matches "Unknown Person"')
  await expect(review).toContainText('Several instructors match "Sample Instructor"')
  expect(fixture.commands).toHaveLength(0)
  await review.getByRole('button', { name: 'Add 1 course load' }).click()
  await expect(review).toHaveCount(0)
  expect(fixture.commands[0]).toEqual({ action: 'load.assign', filename: 'faculty-load.csv', loads: [{ course_code: 'IT 301', course_title: 'Systems analysis', instructor_id: 'teacher-b',semester:'1st Semester',academic_year:'2026-2027' }] })
})

test('instructor accounts record master’s degrees and are suspended before removal', async ({ page }) => {
  const fixture = await deanManagementUI(page)
  await page.goto('/#/instructors')
  await expect(page.locator('.kpi-card .glass-icon')).toHaveCount(4)
  const alex = page.getByRole('row').filter({has:page.getByRole('cell').filter({has:page.getByText('Alex Sample Instructor',{exact:true})})}).first()
  await expect(alex).toContainText('Master in Information Technology')
  await expect(alex.getByRole('button', { name: 'Remove' })).toHaveCount(0)
  await alex.getByRole('button',{name:'View course loads for Alex Sample Instructor',exact:true}).click()
  await expect(page.getByRole('dialog',{name:'Course loads - Alex Sample Instructor',exact:true})).toContainText('BSIT-1A')
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Add instructor' }).click()
  const form = page.getByRole('dialog', { name: 'Add instructor' })
  await form.getByLabel('Surname').fill('Rivera'); await form.getByLabel('First name').fill('Dana'); await form.getByLabel('Sign-in email').fill('rivera@edupulse.invalid')
  await form.getByLabel("Has a master's degree").check(); await form.getByLabel('Highest degree').fill('Master of Science in Computer Science')
  await form.getByRole('button', { name: 'Add instructor', exact: true }).click()
  const created = fixture.commands[0] as { action: string; account: Record<string, unknown> }
  expect(created.action).toBe('account.create')
  expect(created.account).toMatchObject({ role: 'instructor', surname: 'Rivera', first_name: 'Dana', email: 'rivera@edupulse.invalid', has_masters: true, degree: 'Master of Science in Computer Science' })
  expect(String(created.account.password)).toMatch(/^Ep9!.{14}$/)
  await expect(page.locator('.dean-notice')).toContainText(String(created.account.password))

  await alex.getByRole('button',{name:'Instructor actions for Alex Sample Instructor'}).click()
  await page.getByRole('menuitem',{name:'Suspend instructor',exact:true}).click()
  await page.getByRole('dialog', { name: 'Suspend instructor' }).getByRole('button', { name: 'Suspend', exact: true }).click()
  expect(fixture.commands[1]).toEqual({ action: 'account.status', id: 'teacher-a', status: 'suspended' })
  await expect(alex).toContainText('Suspended')
  await alex.getByRole('button',{name:'Instructor actions for Alex Sample Instructor'}).click()
  await page.getByRole('menuitem',{name:'Remove instructor',exact:true}).click()
  await page.getByRole('dialog', { name: 'Remove instructor' }).getByRole('button', { name: 'Remove account', exact: true }).click()
  expect(fixture.commands[2]).toEqual({ action: 'account.status', id: 'teacher-a', status: 'removed' })
})

test('student lists separate irregular students and show each student’s assessments and materials', async ({ page }) => {
  const fixture = await deanManagementUI(page)
  await page.goto('/#/students')
  await expect(page.getByRole('row').filter({ hasText: 'Sam Irregular' })).toContainText('Irregular')
  await page.getByRole('button', { name: 'View student Riley Example' }).click()
  const riley = page.getByRole('dialog', { name: 'Student Riley Example' })
  await expect(riley.locator('.dean-mini-stats')).toContainText('1 of 1 materials opened')
  await expect(riley.getByRole('row').filter({ hasText: 'IT 102 — Programming foundations' }).first()).toContainText('100%')
  await page.keyboard.press('Escape')

  await page.locator('input[type=file]').setInputFiles(csv('edusuite-class-list.csv', ['Class List,,,,,', 'Student No.,Name,Year Level,Section,Subject Code,Status', '2026-0101,"Ramos, Ana",1,BSIT 1-A,IT 102,Regular', '2025-0202,"Cruz, Ben",2,BSIT 1-A,IT 102,Irregular']))
  const review = page.getByRole('dialog', { name: 'Review student list upload' })
  await expect(review).toContainText('Irregular: 1')
  await review.getByRole('button', { name: 'Irregular (1)' }).click()
  await expect(review).toContainText('Marked irregular in the EduSuite list')
  await expect(review).toContainText('IT 102 · BSIT-1A (Alex Sample Instructor)')
  expect(fixture.commands).toHaveLength(0)
  await review.getByRole('button', { name: 'Save 2 students' }).click()
  const saved = fixture.commands[0] as { action: string; students: Record<string, unknown>[] }
  expect(saved.action).toBe('students.import')
  expect(saved.students).toEqual([
    expect.objectContaining({ student_number: '2026-0101', placement: 'block', block: 'BSIT-1A', password: 'ramos@123', courses: [] }),
    expect.objectContaining({ student_number: '2025-0202', placement: 'irregular', year_level: 2, courses: [{ course_code: 'IT 102', course_title: 'Programming foundations', block: 'BSIT-1A' }] })])

  await page.getByRole('button', { name: 'Irregular students', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Irregular students' })).toContainText('IT 102 · BSIT-1A')
})

test('Program Coordinator loads courses and manages accounts, without assessment or material activity columns', async ({ page }) => {
  const fixture = await deanManagementUI(page, 'associate_dean')
  await page.goto('/#/records?tab=loads')
  await page.getByRole('button',{name:'Course actions for IT 401',exact:true}).click()
  await page.getByRole('menuitem',{name:'Add instructor',exact:true}).click()
  const dialog = page.getByRole('dialog', { name: 'Load IT 401', exact: true })
  await dialog.getByRole('combobox', { name: 'Instructor' }).selectOption('teacher-b')
  await expect(dialog.getByLabel('Block',{exact:true})).toHaveCount(0)
  await fillLoad(dialog)
  await dialog.getByRole('button', { name: 'Load course',exact:true }).click()
  expect(fixture.commands[0]).toMatchObject({ action: 'course-load.assign' })
  await page.goto('/#/students')
  await expect(page.getByRole('button', { name: 'Add student' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Assessments taken' })).toHaveCount(0)
  await page.getByRole('button', { name: 'View student Riley Example' }).click()
  const riley = page.getByRole('dialog', { name: 'Student Riley Example' })
  await expect(riley.locator('.dean-mini-stats')).toHaveCount(0)
  await expect(riley.getByRole('columnheader', { name: 'Instructor' })).toBeVisible()
  await page.goto('/#/instructors')
  await expect(page.getByRole('button', { name: 'Add instructor' })).toBeVisible()
})

for (const role of ['dean', 'associate_dean']) test(`${role} edits loads and scans original syllabus, outline and content without learner activity`, async ({ page }, testInfo) => {
  const fixture = await deanManagementUI(page, role)
  const learnerWrites: string[] = []
  page.on('request', request => { if (request.method() === 'POST' && request.url().includes('action=academic')) { const operation = request.postDataJSON()?.operation; if (['open', 'start', 'respond', 'read-section', 'grade', 'submit'].includes(operation)) learnerWrites.push(operation) } })
  await page.goto('/#/records?tab=loads')
  await expect(page.getByRole('button', { name: 'Course loads', exact: true })).toHaveCount(0)
  await expect(page.locator('.kpi-card .glass-icon')).toHaveCount(4)
  const stats = await page.locator('.kpi-grid').boundingBox(), cards = await page.locator('.data-table').first().boundingBox()
  expect(stats!.y).toBeLessThan(cards!.y)
  await page.getByRole('button',{name:'Course actions for IT 102 Alex Sample Instructor',exact:true}).click()
  await page.getByRole('menuitem',{name:'Edit instructor load',exact:true}).click()
  const edit = page.getByRole('dialog', { name: 'Edit IT 102 instructor' })
  await page.reload(); await expect(edit).toBeVisible(); expect(fixture.commands).toHaveLength(0)
  await edit.getByRole('combobox', { name: 'Instructor', exact: true }).selectOption('teacher-b')
  await expect(edit.getByLabel('Block',{exact:true})).toHaveCount(0)
  await fillLoad(edit)
  await edit.getByRole('button', { name: 'Save instructor' }).click()
  await expect(edit).toHaveCount(0)
  expect(fixture.commands[0]).toMatchObject({ action: 'course-load.update', key: 'IT 102|BSIT-1A|1st Semester', expected_instructor: 'teacher-a', instructor_id: 'teacher-b' })
  await expect(page.getByRole('row').filter({has:page.getByRole('cell',{name:'IT 102',exact:true})})).toContainText('Morgan Sample Instructor')
  await page.getByRole('button',{name:'Course actions for IT 102 Morgan Sample Instructor',exact:true}).click()
  await page.getByRole('menuitem',{name:'View syllabus and contents',exact:true}).click()
  const scan = page.getByRole('dialog', { name: 'Syllabus and teaching contents', exact: true })
  await expect(scan.getByRole('heading', { name: 'Extracted course outline' })).toBeVisible()
  await expect(scan.getByRole('cell', { name: 'Guided examples', exact: true })).toBeVisible()
  await expect(scan.locator('.kpi-card .glass-icon')).toHaveCount(5)
  await scan.screenshot({ path: testInfo.outputPath('course-inspection.png') })
  await scan.getByRole('button', { name: 'View uploaded file' }).click()
  await expect(scan.getByRole('img', { name: 'Page 1 of 1 of the uploaded file' })).toBeVisible()
  await expect(scan.locator('.retained-page').first()).toHaveAttribute('data-drawn', 'true')
  await page.reload()
  await expect(scan.getByRole('img', { name: 'Page 1 of 1 of the uploaded file' })).toBeVisible()
  await scan.getByRole('button', { name: 'Back', exact: true }).click()
  await scan.getByRole('button', { name: 'View Function calls', exact: true }).click()
  await expect(scan).toContainText('A function can be called more than once.')
  await expect(scan.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0)
  await scan.getByRole('button', { name: 'Back', exact: true }).click()
  await scan.getByRole('button', { name: 'View Function quiz', exact: true }).click()
  await expect(scan).toContainText('Can a function be called twice?')
  await expect(scan.getByRole('radio')).toHaveCount(0)
  await expect(scan.getByRole('button', { name: /submit|deliver|mark checked|generate/i })).toHaveCount(0)
  expect(learnerWrites).toEqual([]); expect(fixture.commands).toHaveLength(1)
  const storage = await page.evaluate(() => JSON.stringify(Object.entries(sessionStorage)))
  expect(storage).not.toContain('A function can be called more than once.'); expect(storage).not.toContain(fixture.inspection.syllabus.approvedFile.base64)
  // Revocation must discard the restored old view, including on a browser reload.
  fixture.records.institutional = fixture.records.institutional!.filter(row => row.kind !== 'loads')
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Course load unavailable' })).toBeVisible()
  await expect(page.getByText('Can a function be called twice?')).toHaveCount(0)
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload(); await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('the course scan shows delivery by block and prepared items without any write', async ({ page }) => {
  const fixture = await deanManagementUI(page)
  const records = fixture.records, future = new Date(Date.now() + 5 * 86400000).toISOString()
  const base = { course_id: 'c1', active: true, source_version: 'v1', content: { title: 'Item' } }
  records.publications = [...records.publications.filter(p => p.course_id !== 'c1'),
    { ...base, id: 'w1', type: 'material', week: 1, title: 'Orientation', delivery_mode: 'legacy' },
    { ...base, id: 'w2', type: 'assessment', week: 2, title: 'Week 2 quiz', delivery_mode: 'block_schedule' }]
  records.deliverySchedules = [{ course_id: 'c1', instructor_id: 'teacher-a', syllabus_id: 's1', block_section: 'BSIT-1A', revision: 1, updated_at: '', windows: [{ week: 2, opens_at: future, closes_at: null }] }]
  await page.goto('/#/records')
  await page.getByRole('button', { name: 'Course actions for IT 102 Alex Sample Instructor', exact: true }).click()
  await page.getByRole('menuitem', { name: 'View syllabus and contents', exact: true }).click()
  const scan = page.getByRole('dialog', { name: 'Syllabus and teaching contents', exact: true })
  await expect(scan.getByRole('heading', { name: 'Extracted course outline' })).toBeVisible()
  await expect(scan.locator('.kpi-card').filter({ hasText: 'Prepared, not delivered' })).toContainText('2')
  const row = scan.getByRole('region', { name: 'IT 102 delivery by block', exact: true }).getByRole('row').filter({ hasText: 'BSIT-1A' })
  const cells = (await row.getByRole('cell').allInnerTexts()).map(text => text.trim())
  // Riley, Casey and the irregular student Sam are enrolled in IT 102 BSIT-1A
  expect(cells.slice(0, 7)).toEqual(['BSIT-1A', '3', '1', '2', '1', '1', '0'])
  expect(cells[7]).not.toBe('None scheduled')
  expect(fixture.commands).toEqual([])
})

for (const role of ['dean', 'associate_dean']) test(`${role} sees class delivery and learner access without scores`, async ({ page }) => {
  const fixture = await deanManagementUI(page, role)
  fixture.records.deliveryParticipation = [
    {publication_id:'p1',block:'bsit-1a',expected:2,completed:1},
    {publication_id:'p2',block:'bsit-1a',expected:2,completed:1},
  ]
  const term = encodeURIComponent('2026-2027|1st Semester')
  await page.goto(`/#/syllabi-delivery?term=${term}`)
  const table = page.getByRole('region', { name: 'Course delivery progress', exact: true })
  await expect(table.getByRole('row').filter({hasText:'IT 102'})).toContainText('2 of 4')
  await expect(table.getByRole('columnheader', { name: /Score|Grade/i })).toHaveCount(0)
  await page.goto(`/#/dashboard?tab=loads&term=${term}`)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Instructor course loads', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  expect(fixture.commands).toHaveLength(0)
})
