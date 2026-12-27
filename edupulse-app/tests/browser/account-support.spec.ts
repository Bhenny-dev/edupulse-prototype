import { managementSupportScene } from '../management-support-ui'
import { test, expect } from '@playwright/test'
import { accountSupportUI, supportAccounts } from '../account-support-fixture'
import { adminReloadUI } from '../admin-reload-fixture'

test('admin searches and selects an actual account, keeps the admin token and exits cleanly', async ({ page }) => {
  const fixture = await accountSupportUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  const picker = page.getByRole('dialog', { name: 'Choose student account' })
  await expect(picker).toBeVisible()
  await expect(picker.getByRole('button',{name:/Use my own/})).toHaveCount(0)
  await expect(picker.getByLabel('Department',{exact:true})).toHaveValue('')
  await expect(picker.getByLabel('Department',{exact:true}).locator('option')).toHaveCount(7)
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toBeVisible()
  await picker.getByLabel('Year level', { exact: true }).selectOption('2')
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toHaveCount(0)
  await picker.getByRole('searchbox', { name: 'Search accounts' }).fill('SYN-002')
  await picker.getByRole('button', { name: 'View Sam Example' }).click()
  await expect(picker).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title','Sam Example')
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Return to System Admin',exact:true})).toHaveCount(0)
  await expect.poll(() => fixture.calls.some(call => call.action === 'academic' && call.subject === supportAccounts[1].id)).toBe(true)
  const token = fixture.calls.find(call => call.subject)?.authorization?.slice(7).split('.')[1]
  expect(JSON.parse(Buffer.from(token!, 'base64url').toString()).sub).toBe('fe67b9d2-719b-4b10-91cd-76031ab115fe')
  expect(fixture.calls.some(call => ['respond','submit','start'].includes(call.operation || ''))).toBe(false)
  await page.mouse.move(0,0)
  await page.screenshot({path:`.data/admin-support-no-footer-${test.info().project.name}.png`,animations:'disabled'})
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByRole('button',{name:'Switch view',exact:true}).click();await page.locator('.popover-content').getByRole('button',{name:/^System Admin\b/}).click()
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'System Admin', exact: true })).toBeVisible()
})

test('mobile header keeps the selected-account menu inside 390 px and 320 px viewports', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'Phone-width regression')
  await accountSupportUI(page)
  await page.goto('/#/dashboard')
  const account = page.getByRole('button', { name: 'Account menu', exact: true })
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(account).toBeVisible()
    const bounds = await page.evaluate(() => {
      const header = document.querySelector('.app-topbar')!
      const menu = document.querySelector<HTMLButtonElement>('button[aria-label="Account menu"]')!
      return {
        viewport: document.documentElement.clientWidth,
        headerRight: header.getBoundingClientRect().right,
        headerScrollWidth: header.scrollWidth,
        accountRight: menu.getBoundingClientRect().right,
      }
    })
    expect(bounds.accountRight).toBeLessThanOrEqual(bounds.viewport)
    expect(bounds.accountRight).toBeLessThanOrEqual(bounds.headerRight)
    expect(bounds.headerScrollWidth).toBeLessThanOrEqual(bounds.viewport)
    await account.click()
    await expect(page.locator('.app-tools').getByRole('link', { name: 'Settings', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
  }
})

test('account lookup failure offers retry and an unavailable selection never changes the view', async ({ page }) => {
  const fixture = await accountSupportUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  const picker = page.getByRole('dialog', { name: 'Choose student account' })
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toBeVisible()
  fixture.failEnter(true)
  await picker.getByRole('button', { name: 'View Alex Sample' }).click()
  await expect(picker.getByRole('alert')).toContainText('no longer available')
  await expect(page.locator('.support-view-banner')).toHaveCount(0)
  await picker.getByRole('button', { name: 'Close account selection' }).click()
  await expect(page.getByRole('heading', { name: 'System Admin', exact: true })).toBeVisible()
})

for (const role of ['dean', 'associate_dean'] as const) test('Admin management records load and reload for ' + role, async ({ page }) => {
  await managementSupportScene(page, role)
})

test('provider health waits for Pulse in a verified Admin management view', async ({ page }) => {
  const fixture = await adminReloadUI(page, 'dean')
  await page.goto('/#/dashboard')
  await expect(page.getByLabel('Switch admin view', { exact: true })).toHaveText('Admin · Dean')
  await expect(page.locator('.academic-sync-status')).toHaveAttribute('data-records-state', 'ready')
  expect(fixture.calls.some(call => call.action === 'support' && call.lookupSubject === fixture.account.id)).toBe(true)
  expect(fixture.calls.filter(call => call.action === 'health')).toHaveLength(0)
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  await expect(page.getByRole('dialog', { name: 'Pulse', exact: true })).toBeVisible()
  await expect.poll(() => fixture.calls.filter(call => call.action === 'health').length).toBe(1)
  expect(fixture.calls.some(call => call.method === 'POST' && call.action === 'chat')).toBe(false)
})
