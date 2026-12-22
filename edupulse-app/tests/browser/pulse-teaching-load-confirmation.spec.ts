import { test, expect } from '@playwright/test'
import { teachingLoadUI } from '../teaching-load-fixture'

test('a yes with no pending course-load review gets a question and does not run AI', async ({ page }) => {
  const fixture = await teachingLoadUI(page)
  await page.goto('/#/records')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('yes')
  await pulse.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(pulse).toContainText('Nothing is waiting for a yes right now.')
  expect(fixture.inference).toEqual([])
})
