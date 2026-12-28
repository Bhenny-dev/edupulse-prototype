import { expect, test } from '@playwright/test'
import { collegeStore } from '../college-performance-fixture'
import { monitoringUI } from '../monitoring-fixture'

// The recorder copies the page after every step, which slows this size far more than the page itself.
test.use({ trace: 'off' })

test('the Dean opens every Performance view with a whole college of results', async ({ page }) => {
  test.setTimeout(90_000)
  await monitoringUI(page, 'dean', collegeStore())

  await page.goto('/#/performance')
  const matrix = page.getByRole('navigation', { name: 'students pages', exact: true })
  await expect(matrix).toContainText('Page 1 of 26 · 1300 students', { timeout: 15_000 })
  await expect(page.getByText('8,800 attempts match. Choose a course, a block or shorter dates to see their history.', { exact: true })).toBeVisible()
  await expect(page.getByText('180 scored assessments match. Choose a course to compare them on the radar.', { exact: true })).toBeVisible()
  await matrix.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Learner 50', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'attempts pages', exact: true })).toContainText('8800 attempts')

  await expect(page.getByText('Choose a course to see each assessment.')).toBeVisible()

  const views = page.getByRole('navigation', { name: 'Performance views', exact: true })
  for (const [name, heading] of [['By Topic', 'Per-topic status'], ['Learning Materials', 'Learning Material Access'], ['Assessment Scores', 'Assessment scoring matrix'], ['Alerts', 'Score review threshold']]) {
    await views.getByRole('button', { name, exact: true }).click()
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible({ timeout: 15_000 })
  }

  await views.getByRole('button', { name: 'Overview', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Assessment history', exact: true })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('combobox', { name: 'Course', exact: true }).selectOption('c-3')
  await expect(page.getByRole('img', { name: 'Recorded assessment scores over time', exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('columnheader', { name: 'W1 · Item 3', exact: true })).toHaveCount(1)
  await expect(matrix).toHaveCount(0)
})
