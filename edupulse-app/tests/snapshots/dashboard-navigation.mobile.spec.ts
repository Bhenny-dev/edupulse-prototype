import { test, expect } from './fixtures'
import { dashboardNavigationUI } from '../dashboard-navigation-fixture'

test('assigned class dashboard and weekly learning view fit a phone', async ({ page }) => {
  await dashboardNavigationUI(page)
  await page.goto('/#/dashboard')
  const classes = page.getByRole('region', { name: 'Your classes', exact: true })
  const course = classes.getByRole('article').filter({ hasText: 'IT 102 - BSIT-1A' })
  await expect(course).toContainText('Computer Programming 1')
  await expect(course.getByRole('button', { name: /^Open course IT 102 - BSIT-1A/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(await page.evaluate(() => document.documentElement.clientWidth))
  await course.screenshot({ path: '../feature-documentation/system-manual/22-dashboard-summary-navigation/04-mobile-assigned-class-card.png', animations: 'disabled' })

  await course.getByRole('button', { name: /^Open course IT 102 - BSIT-1A/ }).click()
  const classDialog = page.getByRole('dialog', { name: 'Class IT 102 block BSIT-1A', exact: true })
  await expect(classDialog.getByRole('button', { name: 'Manage teaching plan', exact: true })).toBeVisible()
  await expect(classDialog.getByRole('region', { name: 'Week 1', exact: true }).getByRole('button', { name: 'Open topic Variables, Week 1', exact: true })).toBeVisible()
  await classDialog.screenshot({ path: '../feature-documentation/system-manual/22-dashboard-summary-navigation/05-mobile-opened-class.png', animations: 'disabled' })
})
