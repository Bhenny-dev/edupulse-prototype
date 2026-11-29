import { test, expect } from '@playwright/test'
import { deanManagementUI, openMeetingEdit } from '../dean-management-fixture'

test('a Program Coordinator can correct a class meeting and reload without saving a conflicting time', async ({ page }) => {
  const { commands, dialog, scan, key, version } = await openMeetingEdit(page, 'associate_dean')
  const time = dialog.getByLabel('Start and end time')
  await time.fill('9:00 - 10:30')
  await dialog.getByRole('button', { name: 'Save meeting' }).click()
  await expect(dialog.getByRole('alert')).toContainText('IT 301 A on Tuesday from 8:00 AM to 10:00 AM')
  await expect(time).toHaveValue('9:00 - 10:30')
  await page.reload()
  await expect(dialog).toBeVisible()
  await expect(time).toHaveValue('10:00 - 11:30')
  expect(commands).toHaveLength(1)
  await time.fill('10:00 - 12:00')
  await dialog.getByRole('button', { name: 'Save meeting' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(scan.getByRole('region', { name: 'IT 202 block A' })).toContainText('10:00 - 12:00')
  expect(commands.at(-1)).toEqual({ action:'block.schedule',key,expected_instructor:'teacher-b',expected_updated_at:version,slot:0,days:'T',time:'10:00 - 12:00',room:'Lab 1' })
})

test('an instructor’s course cards open the course with its blocks, and the Dean adds a block with home-block and irregular students', async ({ page }) => {
  const fixture = await deanManagementUI(page)
  // A course load read from a teaching-load file: IT 202 A is block A; the unprinted IT 202 row takes the next free letter.
  fixture.records.institutional!.push({ kind: 'loads', record_key: 'course:IT 202:teacher-b', data: { CourseCode: 'IT 202', CourseTitle: 'Network foundations', InstructorID: 'teacher-b', InstructorName: 'Morgan Sample Instructor', Block: '', LoadType: 'course', AcademicYear: '2026-2027', Semester: '1st Semester',
    SourceRows: [{ subject_code: 'IT 202 A', days: 'TTH', time: '7:30 - 10:00', room: 'A310', units: 3 }, { subject_code: 'IT 202', days: 'MW', time: '1:00 - 2:30', room: 'A311', units: 3 }] as unknown as string } })
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'View IT 202 syllabus and delivery' }).click()
  const course = page.getByRole('dialog', { name: 'Syllabus and teaching contents' })
  await expect(course.getByRole('heading', { name: 'Uploaded syllabus' })).toBeVisible()
  await expect(course.getByRole('region', { name: 'IT 202 block A' })).toContainText('TTH · 7:30 - 10:00 · Room A310')
  await expect(course.getByRole('region', { name: 'IT 202 block B' })).toContainText('MW · 1:00 - 2:30 · Room A311')
  await expect(course.getByRole('region', { name: 'IT 202 block A' })).toContainText('Class list not added yet.')
  await expect(course.getByRole('heading', { name: 'Extracted course outline' })).toBeVisible()
  await expect(course).toContainText('Function quiz')

  await course.getByRole('button', { name: 'Add students to IT 202 A' }).click()
  const add = page.getByRole('dialog', { name: 'Add students to IT 202 A' })
  await add.getByRole('combobox', { name: 'Students from a home block' }).selectOption('BSIT-1A')
  await add.getByRole('checkbox', { name: /Sam Irregular/ }).check()
  await expect(add).toContainText('3 students will join IT 202 A (3 of 35).')
  await add.getByRole('button', { name: 'Add 3 students' }).click()
  await expect(add).toHaveCount(0)
  expect(fixture.commands.at(-1)).toEqual({ action: 'block.add', assignment: 'course:IT 202:teacher-b', expected_instructor: 'teacher-b', block: 'A', students: [{ StudentID: 'SYN-002' }, { StudentID: 'SYN-001' }, { StudentID: 'SYN-005' }] })
  await expect(course).toContainText('IT 202 A: 3 students on the class list of Morgan Sample Instructor.')
  const listed = course.getByRole('region', { name: 'IT 202 block A' })
  await expect(listed).toContainText('Casey Example'); await expect(listed).toContainText('Sam Irregular')
  await expect(listed.locator('.dean-tag')).toHaveText(['Irregular'])
  await expect(course).toContainText('1 irregular student joined this course.')

  await course.getByRole('button', { name: 'Add block section' }).click()
  const fresh = page.getByRole('dialog', { name: 'Add block section' })
  await expect(fresh.getByRole('textbox', { name: 'Block section' })).toHaveValue('C')
  await fresh.getByText('Choose days', {exact:true}).click(); await fresh.getByRole('checkbox', {name:'Friday F',exact:true}).check(); await fresh.getByRole('textbox', { name: 'Time' }).fill('8:00 - 11:00')
  await fresh.getByRole('button', { name: 'Add block without a class list' }).click()
  expect(fixture.commands.at(-1)).toEqual({ action: 'block.add', assignment: 'course:IT 202:teacher-b', expected_instructor: 'teacher-b', block: 'C', days: 'F', time: '8:00 - 11:00', students: [] })
  await expect(course.getByRole('region', { name: 'IT 202 block C' })).toContainText('F · 8:00 - 11:00')
})

test('the course page lists each block section independently with its class list', async ({ page }) => {
  const fixture = await deanManagementUI(page)
  fixture.records.institutional!.push({ kind: 'loads', record_key: 'course:IT 202:teacher-b', data: { CourseCode: 'IT 202', CourseTitle: 'Network foundations', InstructorID: 'teacher-b', InstructorName: 'Morgan Sample Instructor', Block: '', LoadType: 'course', AcademicYear: '2026-2027', Semester: '1st Semester' } },
    { kind: 'loads', record_key: 'IT 202|A|1st Semester|2026-2027', data: { CourseCode: 'IT 202', InstructorID: 'teacher-b', InstructorName: 'Morgan Sample Instructor', Block: 'A', LoadType: 'class', ParentLoadKey: 'course:IT 202:teacher-b', AcademicYear: '2026-2027', Semester: '1st Semester', ScheduleDays: 'TTH', ScheduleTime: '7:30 - 10:00', Room: 'A310',
      Students: [{ StudentID: 'SYN-003', Email: 'taylor@example.invalid', Name: 'Taylor Example' }] as unknown as string } },
    { kind: 'loads', record_key: 'IT 202|B|1st Semester|2026-2027', data: { CourseCode: 'IT 202', InstructorID: 'teacher-b', InstructorName: 'Morgan Sample Instructor', Block: 'B', LoadType: 'class', ParentLoadKey: 'course:IT 202:teacher-b', AcademicYear: '2026-2027', Semester: '1st Semester', ScheduleDays: 'MW', ScheduleTime: '1:00 - 2:30' } })
  await page.goto('/#/records?tab=loads')
  await page.getByRole('button', { name: 'Course actions for IT 202 Morgan Sample Instructor' }).click()
  await page.getByRole('menuitem', { name: 'View syllabus and contents' }).click()
  const course = page.getByRole('dialog', { name: 'Syllabus and teaching contents' })
  const first = course.getByRole('region', { name: 'IT 202 block A' })
  const second = course.getByRole('region', { name: 'IT 202 block B' })
  await expect(first).toContainText('TTH · 7:30 - 10:00 · Room A310')
  await expect(first).toContainText('Taylor Example')
  await expect(second).toContainText('Class list not added')
  await second.getByRole('button', { name: 'Add students to IT 202 B' }).click()
  await expect(page.getByRole('dialog', { name: 'Add students to IT 202 B' })).toBeVisible()
})
