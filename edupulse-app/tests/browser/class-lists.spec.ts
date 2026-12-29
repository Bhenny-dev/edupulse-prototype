import { test, expect, type Page } from '@playwright/test'
import { deanManagementUI } from '../dean-management-fixture'
import { instructorCourseUI } from '../instructor-course-fixture'
import { buildXls, classListRows } from '../xls-fixture'
import { instructorRegistrarCard, registrarCard, registrarFile, registrarLoad } from '../pulse-official-documents-ui'
import { managementSupportScene } from '../management-support-ui'

// The registrar numbers sections (IT 202 - 7, IT 202 - 8); the teaching load letters the same blocks (IT 202 A, B).
const classList = (section: string, meetings: [string, string, string][], students: [string, string, string, string?][], code = 'IT 202', title = 'Network foundations') => ({
  name: `${code} - ${section} Class List Report for First Semester   S.Y. 2026-2027.xls`, mimeType: 'application/vnd.ms-excel',
  buffer: Buffer.from(buildXls([{ name: `Class List for ${code} - ${section}`, rows: classListRows({ code, title, section, meetings, faculty: 'INSTRUCTOR, Morgan Sample', students }) }])),
})
const upload = (page: Page) => page.locator('label.dean-upload', { hasText: 'Upload class lists' }).locator('input[type=file]')

// Home has every loading step, for the Dean and the Program Coordinator. All courses keeps the same tools.
for (const [role, start] of [['dean', 'dashboard'], ['associate_dean', 'dashboard'], ['dean', 'records']] as const) test(`${role} uploads the registrar class lists from ${start === 'dashboard' ? 'Home' : 'All courses'} and each one lands on its teaching-load block`, async ({ page }, info) => {
  const fixture = await deanManagementUI(page, role)
  fixture.records.institutional!.push({ kind: 'loads', record_key: 'course:IT 202:teacher-b', data: { CourseCode: 'IT 202', CourseTitle: 'Network foundations', InstructorID: 'teacher-b', InstructorName: 'Morgan Sample Instructor', Block: '', LoadType: 'course', AcademicYear: '2026-2027', Semester: '1st Semester',
    SourceRows: [{ subject_code: 'IT 202 A', days: 'TTH', time: '7:30 - 10:00', room: 'A310', units: 3 }, { subject_code: 'IT 202 B', days: 'MW', time: '1:00 - 2:30', room: 'A311', units: 3 }] as unknown as string } })
  await page.goto(`/#/${start}`)
  await upload(page).setInputFiles([
    classList('7', [['Tue', '07:30 am', 'A310'], ['Thu', '07:30 am', 'A310']], [['EXAMPLE, CASEY', 'F', 'SYN-002'], ['EXAMPLE, RILEY', 'M', 'SYN-001'], ['NEWCOMER, PAT', 'M', 'SYN-404'], ['LEAVER, DREW', 'F', 'SYN-009', 'Dropped']]),
    classList('8', [['Mon', '01:00 pm', 'A311'], ['Wed', '01:00 pm', 'A311']], [['EXAMPLE, TAYLOR', 'M', 'SYN-003']]),
  ])
  const dialog = page.getByRole('dialog', { name: 'Class lists' })
  const first = dialog.getByRole('group', { name: /IT 202 - 7/ }), second = dialog.getByRole('group', { name: /IT 202 - 8/ })
  await expect(first).toContainText('IT 202 - 7 · Network foundations · Faculty: INSTRUCTOR, Morgan Sample · Tue 07:30 A310, Thu 07:30 A310 · 1st Semester 2026-2027')
  await expect(first.getByRole('combobox', { name: 'Add to block section' })).toHaveValue('course:IT 202:teacher-b|A')
  await expect(first.getByRole('combobox', { name: 'Add to block section' }).locator('option:checked')).toHaveText('IT 202 A · Morgan Sample Instructor · TTH · 7:30 - 10:00 · Room A310 · same instructor, same days, same start time, same room')
  await expect(first).toContainText('2 students will be added · 1 without an EduPulse account yet · 1 not enrolled')
  await expect(second.getByRole('combobox', { name: 'Add to block section' })).toHaveValue('course:IT 202:teacher-b|B')
  await first.getByText('Students on this list (4)').click()
  await expect(first.getByRole('region', { name: 'Students on IT 202 - 7' }).locator('.dean-tag')).toHaveText(['Will be added', 'Will be added', 'No EduPulse account yet', 'Not enrolled (Dropped)'])
  await page.screenshot({ path: info.outputPath('class-lists-preview.jpg'), type: 'jpeg', quality: 70, animations: 'disabled' })

  await dialog.getByRole('button', { name: 'Add 3 students' }).click()
  await expect(dialog).toHaveCount(0)
  expect(fixture.commands.slice(-2)).toEqual([
    { action: 'block.add', assignment: 'course:IT 202:teacher-b', expected_instructor: 'teacher-b', block: 'A', days: 'TTH', time: '7:30 - 10:00', room: 'A310', students: [{ StudentID: 'SYN-002' }, { StudentID: 'SYN-001' }] },
    { action: 'block.add', assignment: 'course:IT 202:teacher-b', expected_instructor: 'teacher-b', block: 'B', days: 'MW', time: '1:00 - 2:30', room: 'A311', students: [{ StudentID: 'SYN-003' }] },
  ])
  await expect(page.getByText('Class lists added: IT 202 A (2 students), IT 202 B (1 student). 1 listed student has no EduPulse account yet; upload the same list again after their accounts are created.')).toBeVisible()

  // Uploading the same list again adds nobody twice.
  await upload(page).setInputFiles([classList('7', [['Tue', '07:30 am', 'A310'], ['Thu', '07:30 am', 'A310']], [['EXAMPLE, CASEY', 'F', 'SYN-002'], ['EXAMPLE, RILEY', 'M', 'SYN-001']])])
  const again = page.getByRole('dialog', { name: 'Class lists' })
  await expect(again.getByRole('group', { name: /IT 202 - 7/ })).toContainText('0 students will be added · 2 already on the block')
  await expect(again.getByRole('button', { name: 'Nothing to add' })).toBeDisabled()
})

for (const role of ['dean', 'associate_dean']) test(`${role} reviews a registrar list from Pulse and confirms the matched block`, async ({ page }) => {
  const fixture = await deanManagementUI(page, role)
  fixture.records.institutional!.push(structuredClone(registrarLoad))
  await page.goto('/#/records')
  const { card } = await registrarCard(page)
  expect(fixture.commands).toEqual([])
  await card.getByRole('button', { name: 'Review block matches' }).click()
  const dialog = page.getByRole('dialog', { name: 'Class lists' })
  await expect(dialog.getByRole('group', { name: /IT 202 - 7/ }).getByRole('combobox', { name: 'Add to block section' })).toHaveValue('course:IT 202:teacher-b|A')
  if (role === 'associate_dean') {
    await page.reload()
    await expect(dialog).toContainText('Choose the registrar class list files again')
    expect(fixture.commands).toEqual([])
    await dialog.locator('input[type=file]').setInputFiles(registrarFile)
  }
  await dialog.getByRole('button', { name: 'Add 2 students' }).click()
  await expect(dialog).toHaveCount(0)
  expect(fixture.commands.at(-1)).toMatchObject({ action: 'block.add', assignment: 'course:IT 202:teacher-b', block: 'A', students: [{ StudentID: 'SYN-002' }, { StudentID: 'SYN-001' }] })
  await expect(role === 'dean' ? card : page.locator('.toast')).toContainText('Class lists added: IT 202 A (2 students)')
})

test('Pulse on management Schedule requests the class-list review records only after opening the review', async ({ page }) => {
  const fixture = await deanManagementUI(page, 'dean')
  fixture.records.institutional!.push(structuredClone(registrarLoad))
  const reads: string[] = []
  await page.route('**/api/ai?action=academic', route => {
    const request = route.request()
    if (request.method() !== 'GET') return route.fallback()
    if (request.headers()['x-edupulse-academic-view'] === 'schedule') {
      reads.push('schedule')
      return route.fulfill({ json: { institutional: [registrarLoad], termChoices: ['2026-2027|1st Semester'], managementAlerts: [] } })
    }
    reads.push('review')
    return route.fallback()
  })
  await page.goto('/#/schedule')
  await expect(page.getByRole('heading', { name: 'Schedule', exact: true })).toBeVisible()
  const { card } = await registrarCard(page)
  expect(reads).toContain('schedule')
  expect(reads).not.toContain('review')
  await card.getByRole('button', { name: 'Review block matches' }).click()
  const dialog = page.getByRole('dialog', { name: 'Class lists' })
  await expect(dialog.getByRole('combobox', { name: 'Add to block section' })).toHaveValue('course:IT 202:teacher-b|A')
  expect(reads.filter(read => read === 'review')).toHaveLength(1)
  expect(fixture.commands).toEqual([])
})

test('verified Admin class-list review restores only for the same management subject', async ({ page }) => {
  const { fixture, subject, directory, institutional } = await managementSupportScene(page, 'dean')
  institutional.push(structuredClone(registrarLoad))
  directory.students.push(...Array.from({ length: 2100 }, (_, index) => ({ id: `test-${index}`, student_number: `SYN-${String(index + 1).padStart(3, '0')}`, name: `Student ${index}`, email: `demo-${index}@example.invalid`, status: 'active' })))
  const commands: Record<string, unknown>[] = []
  await page.route('**/api/ai?action=academic', async route => {
    if (route.request().method() !== 'POST') return route.fallback()
    const { command } = route.request().postDataJSON()
    if (command?.action !== 'block.add') return route.fallback()
    expect(route.request().headers()['x-edupulse-subject']).toBe(subject.id)
    commands.push(command)
    return route.fulfill({ json: { block: 'A', students: 2 } })
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Loaded courses and instructor loads', exact: true })).toBeVisible()
  const { card } = await registrarCard(page)
  await card.getByRole('button', { name: 'Review block matches' }).click()
  const dialog = page.getByRole('dialog', { name: 'Class lists', exact: true })
  await expect(dialog.getByRole('button', { name: 'Add 2 students' })).toBeEnabled()
  await page.reload()
  await expect(dialog).toContainText('Choose the registrar class list files again')
  expect(commands).toHaveLength(0)
  await dialog.locator('input[type=file]').setInputFiles(registrarFile)
  await dialog.getByRole('button', { name: 'Add 2 students' }).click()
  await expect(dialog).toHaveCount(0)
  expect(commands).toHaveLength(1)
  const next = await registrarCard(page)
  await next.card.getByRole('button', { name: 'Review block matches' }).click()
  await expect(dialog).toBeVisible()
  fixture.failResolve(403)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Could not restore your view' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Return to System Admin' })).toBeVisible()
  await expect(dialog).toHaveCount(0)
  expect(commands).toHaveLength(1)
})

test('an instructor reads the registrar .xls class list, keeps enrolled students in the existing block', async ({ page }) => {
  await instructorCourseUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: /^Open course IT 201 - BSIT-2A/ }).click()
  await page.getByRole('button', { name: 'Class List', exact: true }).click()
  await page.getByRole('button', { name: 'Add students', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Course class list', exact: true })
  const meetings: [string, string, string][] = [['Mon', '07:30 am', 'A324'], ['Wed', '07:30 am', 'A324']]
  await dialog.locator('input[type=file]').setInputFiles(classList('3', meetings, [['EXAMPLE, CASEY', 'F', 'SYN-002'], ['EXAMPLE, RILEY', 'M', 'SYN-001'], ['LEAVER, DREW', 'F', 'SYN-009', 'Withdrawn']], 'IT 201', 'Data structures'))
  await expect(dialog.getByText('Student Preview (2 records)')).toBeVisible()
  await expect(dialog).toContainText('1 student not enrolled with the registrar was left out.')
  await expect(dialog).toContainText('IT 201')
  await expect(dialog.getByLabel('Block Section *')).toHaveValue('BSIT-2A')
  await dialog.locator('input[type=file]').setInputFiles(classList('7', meetings, [['EXAMPLE, CASEY', 'F', 'SYN-002']]))
  await expect(dialog).toContainText('This class list is for IT 202, not IT 201. Check that you chose the right file.')
})

test('an instructor confirms the Pulse registrar list through the assigned-block command', async ({ page }) => {
  await instructorCourseUI(page)
  const writes: Record<string, unknown>[] = []
  await page.route('**/api/ai?action=academic', async route => {
    if (route.request().method() !== 'POST') return route.fallback()
    const body = route.request().postDataJSON()
    if (body.operation !== 'class-list') return route.fallback()
    writes.push(body)
    return route.fulfill({ json: { students: 2 } })
  })
  await page.goto('/#/dashboard')
  const card = await instructorRegistrarCard(page)
  expect(writes).toEqual([])
  await card.getByRole('button', { name: 'Register 2 students' }).click()
  await expect(card).toContainText('IT 201 BSIT-2A: 2 registered students saved.')
  expect(writes).toEqual([expect.objectContaining({ assignment: 'IT 201|BSIT-2A|1', block: 'BSIT-2A', mode: 'append', students: [{ StudentID: 'SYN-002' }, { StudentID: 'SYN-001' }] })])
  await page.reload()
  await expect(page.getByRole('button', { name: /^Open course IT 201 - BSIT-2A/ })).toBeVisible()
  expect(writes).toHaveLength(1)
})

test('a file that is not a class list, and a list whose course has no load, explain themselves and add nothing', async ({ page }) => {
  await deanManagementUI(page)
  await page.goto('/#/records')
  await upload(page).setInputFiles([{ name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from('Topic,Week\nNetworks,1\n') }, classList('9', [['Fri', '08:00 am', 'B201']], [['EXAMPLE, CASEY', 'F', 'SYN-002']])])
  const dialog = page.getByRole('dialog', { name: 'Class lists' })
  await expect(dialog.getByRole('group', { name: 'notes.csv' })).toContainText('This is not a registrar class list.')
  await expect(dialog.getByRole('group', { name: /IT 202 - 9/ })).toContainText('No course load for IT 202 in 1st Semester 2026-2027 was found. Upload the teaching load first.')
  await expect(dialog.getByRole('button', { name: 'Nothing to add' })).toBeDisabled()
})
