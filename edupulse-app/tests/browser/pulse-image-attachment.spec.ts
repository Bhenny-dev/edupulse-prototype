import { test, expect, type Page } from '@playwright/test'

async function open(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  return page.getByRole('dialog', { name: 'Pulse', exact: true })
}

test('Pulse declines image attachments without running an on-device model or sending file data', async ({ page }) => {
  const pulse = await open(page)
  const input = pulse.locator('input[type="file"]')
  const accepted = (await input.getAttribute('accept'))!.split(',')
  expect(accepted).not.toContain('image/png')
  expect(accepted).not.toContain('.png')
  expect(accepted).not.toContain('.jpg')

  const posts: string[] = []
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().includes('/api/ai')) posts.push(request.url())
  })
  await input.setInputFiles({ name: 'board-photo.png', mimeType: 'image/png', buffer: Buffer.from([1, 2, 3]) })
  await expect(pulse.getByRole('alert')).toContainText('Image files are not supported')
  await expect(pulse.locator('.connected-pulse-attachments li')).toHaveCount(0)
  expect(posts).toEqual([])
})
