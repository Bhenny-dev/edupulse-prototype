import { test, expect } from './fixtures'
import { unifiedCoursewareUI } from '../courseware-unified-fixture'

const dir = '../feature-documentation/system-manual/03-courseware-generation-and-review'

test('synthetic assigned class and teaching item actions fit mobile', async ({ page }) => {
  await unifiedCoursewareUI(page)
  await page.goto('/#/dashboard')
  const home = page.getByRole('region', { name: 'Your classes', exact: true })
  await expect(home).toContainText('IT 102')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.mouse.move(2, 400)
  await page.screenshot({ path: `${dir}/15-mobile-assigned-class-home.png`, fullPage: true, animations: 'disabled' })

  await page.getByRole('button', { name: 'Open course IT 102 - BSIT-1A', exact: true }).click()
  await page.getByRole('button', { name: 'Open topic Variables, Week 1', exact: true }).click()
  const topic = page.getByRole('dialog', { name: 'Variables', exact: true })
  await expect(topic).toContainText('Variables lesson')
  await topic.getByRole('button', { name: 'Actions for Variables lesson', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Edit draft', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.mouse.move(2, 400)
  await page.screenshot({ path: `${dir}/16-mobile-item-actions.png`, animations: 'disabled' })
})
