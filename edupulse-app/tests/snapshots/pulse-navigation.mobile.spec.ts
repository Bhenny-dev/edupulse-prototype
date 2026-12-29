import { test, expect } from './fixtures'
import { mkdir } from 'node:fs/promises'
import { navigationUI } from '../pulse-navigation-fixture'

test('synthetic owner opens named role dashboards and corrects a role in the same conversation on a phone', async ({ page }) => {
  const folder = '../feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery'
  await mkdir(folder, { recursive: true })
  const fixture = await navigationUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
  for (const [request, title, image] of [
    ['open me the instructors dashboard', 'Instructor', 'mobile-01-instructor-view.png'],
    ["no, not mine, the dean's", 'Dean', 'mobile-02-role-correction.png'],
  ]) {
    const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
    if (!await pulse.isVisible()) await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
    await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(request)
    await pulse.getByRole('button', { name: 'Send', exact: true }).click()
    const account = title === 'Instructor' ? 'Rowan Instructor Demo' : 'Dana Dean Demo'
    await page.getByRole('button', { name: 'View ' + account, exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', account)
    await expect(page.locator('.academic-sync-status')).toHaveAttribute('data-records-state', 'ready')
    await page.screenshot({ path: folder + '/' + image, animations: 'disabled' })
  }
  expect(fixture.modelCalls()).toBe(0)
})
