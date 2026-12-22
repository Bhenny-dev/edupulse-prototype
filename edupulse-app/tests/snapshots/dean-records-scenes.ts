import { copyFile, mkdir } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { expect } from './fixtures'
import { deanManagementUI, openMeetingEdit } from '../dean-management-fixture'
import { instructorCourseUI } from '../instructor-course-fixture'
import { registerTaskWalkthroughImages } from './walkthrough-manifest'

const docs = '../feature-documentation'
const folder = `${docs}/system-manual/36-dean-activity-records`
const walkthrough = `${docs}/system-walkthrough`
const walkthroughTitles: Record<string, string> = {
  '02-course-records': 'Course catalog and instructor loads',
  '05-instructors': 'Instructor directory',
  '10-all-students': 'Student directory',
}

export async function timetableConflictScene(page: Page, mobile = false) {
  const { dialog } = await openMeetingEdit(page)
  await dialog.getByLabel('Start and end time').fill('9:00 - 10:30')
  await dialog.getByRole('button', { name: 'Save meeting' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Schedule conflict.')
  await page.mouse.move(2, 2)
  await dialog.screenshot({ path: `${docs}/system-manual/46-course-load-workspace/${mobile ? 'phone-' : ''}class-meeting-conflict.png`, animations: 'disabled' })
}

export async function adjacentMeetingsScene(page: Page, mobile = false) {
  await page.clock.setFixedTime(new Date('2026-11-23T07:00:00+08:00'))
  const { records } = await instructorCourseUI(page)
  const slots = { 'IT 102': '07:30 - 08:15', 'IT 201': '08:15 - 09:45' }
  for (const row of records.institutional || []) if (row.kind === 'loads' && row.data.CourseCode in slots) {
    Object.assign(row.data, { ScheduleDays: 'M', ScheduleTime: slots[row.data.CourseCode as keyof typeof slots] })
  }
  await page.goto('/#/schedule')
  const first = page.getByRole('button', { name: /^IT 102 block BSIT-1A, Monday 7:30 AM - 8:15 AM/ })
  const second = page.getByRole('button', { name: /^IT 201.*Monday 8:15 AM - 9:45 AM/ })
  await expect(first).toBeVisible()
  await expect(second).toBeVisible()
  if (!mobile) {
    const above = (await first.boundingBox())!, below = (await second.boundingBox())!
    expect(above.y + above.height).toBeLessThanOrEqual(below.y)
  }
  if (mobile) await second.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${docs}/system-manual/44-instructor-course-workspace/${mobile ? 'phone-' : ''}adjacent-class-meetings.png`, animations: 'disabled' })
}

export async function deanRecordScenes(page: Page, mobile = false, role = 'dean') {
  const fixture = await deanManagementUI(page, role)
  fixture.records.publications.push({ course_id: 'c1', id: 'p-scheduled', week: 2, type: 'material', title: 'Scheduled practice', active: true, source_version: 'v1', delivery_mode: 'block_schedule' })
  fixture.records.deliverySchedules = [{ course_id: 'c1', syllabus_id: 's1', instructor_id: 'teacher-a', block_section: 'BSIT-1A', revision: 1, updated_at: '', windows: [{ week: 2, opens_at: '2027-01-08T02:00:00Z', closes_at: null }] }]
  await mkdir(folder, { recursive: true })
  const shot = async (name: string, aliases: string[] = [], dialog = false) => {
    if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
    await page.mouse.move(2, 2)
    await expect(page.locator('.academic-loading')).toHaveCount(0)
    await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
    const path = `${folder}/${mobile ? 'mobile-' : ''}${name}.png`
    if (dialog) await page.getByRole('dialog').screenshot({ path, animations: 'disabled' })
    else await page.screenshot({ path, animations: 'disabled', fullPage: true, style: '.app-topbar{position:static!important}' })
    if (!mobile && aliases.length) {
      for (const alias of aliases) await copyFile(path, `${walkthrough}/${alias}.png`)
      const title = walkthroughTitles[name] || 'Staff course load and delivery'
      await registerTaskWalkthroughImages(aliases, role === 'associate_dean' ? 'Program Coordinator' : 'Dean', title, page.url())
    }
  }
  const staff = '03-dean-and-associate-dean'
  const restored = '09-restored-role-pages'
  const coordinator = role === 'associate_dean'
  if(process.env.SNAPSHOT_SCENES==='^02-course-records$'){
    await page.goto('/#/records')
    const table=page.getByRole('region',{name:'Course catalog and instructor loads'})
    await expect(table).toBeVisible()
    await expect(table.getByRole('columnheader',{name:'Schedule',exact:true})).toHaveCount(0)
    await shot('02-course-records', [`${staff}/08-course-records`, `${staff}/02-course-loading-loaded-courses`, `${restored}/17-course-loading`, `${restored}/20-record-courses`])
    return
  }
  await page.goto('/#/dashboard')
  await expect(page.getByRole('region', { name: 'Course catalog and instructor loads' })
    .getByRole('row').filter({ hasText: 'IT 102' }).filter({ hasText: 'Alex Sample Instructor' }))
    .toContainText('Programming foundations')
  await shot(coordinator ? 'coordinator-dashboard' : '01-dashboard', coordinator ? [`${staff}/12-associate-dean-dashboard`, `${restored}/04-associate_dean-dashboard`] : [`${staff}/01-dashboard`, `${restored}/03-dean-dashboard`])
  await page.goto('/#/dashboard?tab=loads&instructor=teacher-a')
  const alex = page.getByRole('article', { name: 'Alex Sample Instructor', exact: true })
  await expect(alex).toContainText('1 opened · 1 scheduled block weeks')
  if (coordinator) {
    await expect(alex.getByRole('button', { name: 'View IT 102 syllabus and delivery', exact: true })).toBeVisible()
    await shot('coordinator-course-delivery', [`${staff}/13-associate-dean-course-delivery`])
    await page.goto('/#/course-loading')
    await expect(page.getByRole('heading', { name: 'Records', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'File Import', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Student directory', exact: true })).toBeVisible()
    await shot('coordinator-records-tools', [`${staff}/14-associate-dean-records-tools`])
    expect(fixture.commands).toHaveLength(0)
    return
  }
  await alex.getByRole('button', { name: 'View IT 102 syllabus and delivery', exact: true }).click()
  const delivery = page.getByRole('heading', { name: 'Delivery by block', exact: true })
  await expect(delivery).toBeVisible()
  if (mobile) await delivery.evaluate(element => element.scrollIntoView({ block: 'start' }))
  await shot('course-delivery', [], true)
  await page.keyboard.press('Escape')
  await page.goto('/#/dashboard?tab=loads')
  await page.getByRole('button', { name: 'Assign course to Morgan Sample Instructor' }).click()
  await page.getByLabel('Course to assign').selectOption('IT 401')
  await expect(page.getByRole('dialog', { name: 'Load IT 401', exact: true }).getByLabel('Instructor', { exact: true })).toHaveValue('teacher-b')
  await shot('assign-course', [], true)
  await page.keyboard.press('Escape')
  await page.goto('/#/records')
  await expect(page.getByRole('region', { name: 'Course catalog and instructor loads' })).toBeVisible()
  await shot('02-course-records', [`${staff}/08-course-records`, `${staff}/02-course-loading-loaded-courses`, `${restored}/17-course-loading`, `${restored}/20-record-courses`])
  await page.goto('/#/instructors')
  await expect(page.getByRole('link', { name: 'View instructor Alex Sample Instructor', exact: true })).toBeVisible()
  await shot('05-instructors', [`${staff}/03-course-loading-instructors`, `${restored}/18-instructor-delivery`])
  await page.goto('/#/students')
  await expect(page.getByRole('heading', { name: 'Student list', exact: true })).toBeVisible()
  await shot('10-all-students', [`${staff}/09-students-by-year`, `${restored}/19-record-blocks`])
  await page.getByRole('combobox', { name: 'Department', exact: true }).selectOption({ label: 'Department not recorded' })
  await expect(page.getByRole('heading', { name: 'Year 1', exact: true })).toBeVisible()
  await shot('07-students-by-year')
  expect(fixture.commands).toHaveLength(0)
}
