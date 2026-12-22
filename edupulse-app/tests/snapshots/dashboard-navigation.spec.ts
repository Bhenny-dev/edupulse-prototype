import { test, expect } from './fixtures'
import { dashboardNavigationUI } from '../dashboard-navigation-fixture'

const folder = '../feature-documentation/system-manual/22-dashboard-summary-navigation'

test('assigned class dashboard opens the weekly learning workspace and survives reload', async ({ page }) => {
  await dashboardNavigationUI(page)
  await page.goto('/#/dashboard')
  const classes = page.getByRole('region', { name: 'Your classes', exact: true })
  const course = classes.getByRole('article').filter({ hasText: 'IT 102 - BSIT-1A' })
  await expect(course).toContainText('Computer Programming 1')
  await expect(course.getByRole('button', { name: /^Open course IT 102 - BSIT-1A/ })).toBeVisible()
  await course.screenshot({ path: `${folder}/01-assigned-class-card.png`, animations: 'disabled' })

  await course.getByRole('button', { name: /^Open course IT 102 - BSIT-1A/ }).click()
  const classDialog = page.getByRole('dialog', { name: 'Class IT 102 block BSIT-1A', exact: true })
  await expect(classDialog).toBeVisible()
  await expect(classDialog.getByRole('button', { name: 'Manage teaching plan', exact: true })).toBeVisible()
  await expect(classDialog.getByRole('region', { name: 'Week 1', exact: true }).getByRole('button', { name: 'Open topic Variables, Week 1', exact: true })).toBeVisible()
  await classDialog.screenshot({ path: `${folder}/02-opened-class-weekly-view.png`, animations: 'disabled' })

  await page.getByRole('button', { name: 'Close class and return to Home', exact: true }).click()
  await page.evaluate(() => localStorage.setItem('edupulse-dark-mode', 'true'))
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/dark-mode/)
  await expect(page.getByRole('region', { name: 'Your classes', exact: true })).toBeVisible()
  await page.getByRole('article').filter({ hasText: 'IT 102 - BSIT-1A' }).screenshot({ path: `${folder}/03-dark-assigned-class-card.png`, animations: 'disabled' })
})
