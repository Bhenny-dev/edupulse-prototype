import { test, expect } from './fixtures'
import { mkdir } from 'node:fs/promises'
import { systemSearchUI } from '../system-search-fixture'

const DIR = '../feature-documentation/system-manual/05-ask-pulse'

async function typedPulseChat(page: import('@playwright/test').Page, screenshot: string) {
  await systemSearchUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('do you know me?')
  await panel.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(panel.locator('.connected-pulse-message')).toHaveCount(2)
  await expect(panel.locator('.pulse-voice-toggle, .pulse-read-aloud')).toHaveCount(0)
  await expect(panel.getByRole('textbox', { name: 'Ask Pulse', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Send', exact: true })).toBeVisible()
  await mkdir(DIR, { recursive: true })
  await panel.screenshot({ path: `${DIR}/${screenshot}.png`, animations: 'disabled' })
}

test('mobile Pulse uses typed chat without audio controls', async ({ page }) => {
  await typedPulseChat(page, 'mobile-07-typed-chat-no-audio')
})
