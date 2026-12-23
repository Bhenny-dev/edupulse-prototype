import type { Page } from '@playwright/test'

export async function setAppearanceTheme(page: Page, dark: boolean) {
  const returnHash = new URL(page.url()).hash || '#/dashboard'
  await page.goto('/#/settings?tab=appearance')
  const toggle = page.getByRole('switch', { name: 'Dark mode', exact: true })
  const currentlyDark = (await toggle.getAttribute('aria-checked')) === 'true'
  if (currentlyDark !== dark) await toggle.click()
  await page.goto('/' + returnHash)
}
