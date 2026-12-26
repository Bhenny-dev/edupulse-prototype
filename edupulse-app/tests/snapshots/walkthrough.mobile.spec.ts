import { test, expect, type Page } from './fixtures.js'
import { mkdir } from 'node:fs/promises'

// Mobile walkthrough (iPhone 13 viewport, Chromium). Output: system-walkthrough/06-mobile.
const DIR = '../feature-documentation/system-walkthrough/06-mobile'
async function shot(page: Page, name: string) { if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(`06-mobile/${name}`)) return; await mkdir(DIR, { recursive: true }); await page.waitForTimeout(400); await page.screenshot({ path: `${DIR}/${name}.png`, animations: 'disabled' }) }

test('mobile landing page', async ({ page }) => {
  // As on desktop, the landing page is captured complete and still (reduced motion).
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await shot(page, '01-landing')
  await page.getByRole('button', { name: 'Open menu', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Pages menu' })).toBeVisible()
  await shot(page, '07-landing-menu')
  await page.getByRole('button', { name: 'Close menu', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Pages menu' })).toHaveCount(0)
})

test('mobile public page', async ({ page }) => {
  // A page of the public site on a phone: the room, then a thing picked, its card rising from the bottom.
  await page.context().addInitScript(() => localStorage.setItem('edupulse-walk', 'on'))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#/roles')
  await expect(page.locator('.room-stage')).toHaveClass(/is-scene/, { timeout: 120_000 })
  await page.waitForTimeout(4000)
  await shot(page, '08-page-roles')
  await page.getByRole('group', { name: 'Things in the room' }).getByRole('button').filter({ hasText: 'The board' }).first().evaluate(element => (element as HTMLElement).click())
  await page.waitForTimeout(4500)
  await shot(page, '09-page-roles-board')
})

test('mobile walkthrough', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page).toHaveURL(/dashboard/)
  await expect(page.getByText(/Opening the page/)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await shot(page, '02-instructor-dashboard')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await shot(page, '03-navigation-menu')
  await page.getByRole('button', { name: 'Close menu' }).click()
  await page.goto('/#/syllabus?tab=builder')
  await expect(page.getByRole('heading', {name:'Syllabus Builder',exact:true})).toBeVisible()
  await expect(page.getByRole('button', {name:'Load curriculum outline',exact:true})).toHaveCount(0)
  await shot(page, '04-syllabus-builder')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  await expect(page.getByRole('dialog', { name: 'Pulse', exact: true })).toBeVisible()
  await shot(page, '05-pulse-panel')
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  await page.goto('/#/settings?tab=ai-provider')
  const diagnostics = page.locator('.ai-status-diagnostics')
  await expect(diagnostics.locator('summary')).toHaveText('Pipeline diagnostics')
  await expect(diagnostics.getByText('Last checked:')).toBeHidden({ timeout: 60_000 })
  await shot(page, '06-settings-ai-and-knowledge')
})
