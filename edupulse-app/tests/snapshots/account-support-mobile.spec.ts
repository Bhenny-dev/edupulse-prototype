import { managementSupportScene } from '../management-support-ui'
import { test, expect } from './fixtures'
import { accountSupportUI } from '../account-support-fixture'

test('synthetic mobile account picker fits the screen and keeps filters usable', async ({ page }) => {
  await accountSupportUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  const picker = page.getByRole('dialog', { name: 'Choose student account' })
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toBeVisible()
  await expect(picker.getByLabel('Program', { exact: true })).toBeVisible()
  await page.screenshot({ path: '../feature-documentation/system-manual/23-account-support-and-pulse-context/08-mobile-account-picker.png', animations: 'disabled' })
})

test('Admin student Schedule keeps recorded meetings readable on a phone and restores without replay', async ({ page }) => {
  const fixture = await accountSupportUI(page)
  fixture.setSchedule(
    [{ load_key: 'IT 102|BSIT-1A|1st Semester|2026-2027', course_code: 'IT 102', course_title: 'Computer Programming 1', block: 'BSIT-1A', academic_year: '2026-2027', semester: '1st Semester', instructor_name: 'Rowan Instructor Demo', slots: [{ days: 'TTH', time: '10:00 - 11:30', room: 'B204' }] }],
    [{ id: 'synthetic-course', course_code: 'IT 102', course_title: 'Computer Programming 1', active: true, block_section: 'BSIT-1A', suspended: false, academic_year: '2026-2027', semester: '1st Semester', instructor_name: 'Rowan Instructor Demo' }],
  )
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  await page.getByRole('dialog', { name: 'Choose student account' }).getByRole('button', { name: 'View Alex Sample' }).click()
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', 'Alex Sample', { timeout: 30000 })
  await page.getByRole('button', { name: 'Open menu', exact: true }).click()
  await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Schedule', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Agenda', exact: false })).toHaveAttribute('aria-pressed', 'true')
  const agenda = page.locator('.schedule-agenda')
  await expect(agenda.getByRole('button', { name: /^IT 102 block BSIT-1A, Tuesday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  await expect(agenda.getByRole('button', { name: /^IT 102 block BSIT-1A, Thursday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.screenshot({ path: '../feature-documentation/system-manual/41-student-learning/33-admin-student-schedule-phone.png', animations: 'disabled', fullPage: true, style: '.app-topbar{position:static!important}' })

  const supportEntries = fixture.calls.filter(call => call.action === 'support' && call.method === 'POST').length
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', 'Alex Sample', { timeout: 30000 })
  const restoredAgenda = page.locator('.schedule-agenda')
  await expect(restoredAgenda.getByRole('button', { name: /^IT 102 block BSIT-1A, Tuesday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  await expect(restoredAgenda.getByRole('button', { name: /^IT 102 block BSIT-1A, Thursday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  expect(fixture.calls.filter(call => call.action === 'support' && call.method === 'POST')).toHaveLength(supportEntries)
})

for (const role of ['dean', 'associate_dean'] as const) test('Admin management records load and reload for ' + role, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 1150 })
  await managementSupportScene(page, role, async name => {
    await page.mouse.move(0, 0)
    await page.screenshot({path: '../feature-documentation/system-manual/36-dean-activity-records/mobile-' + name + '.png', animations: 'disabled'})
  })
})
