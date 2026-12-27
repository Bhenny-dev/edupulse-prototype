import { test, expect } from './fixtures.js'

test('Pulse greets and reports unavailable system context without a connected model', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const dialog = page.getByRole('dialog', { name: 'Pulse', exact: true })
  for (const [question, name] of [['Hello', '06-general-conversation'], ['What if I feel nervous while presenting to my class?', '07-situational-exchange']]) {
    await page.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(question)
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    if (question === 'Hello') await expect(dialog).toContainText('Hi! What would you like')
    else await expect(dialog).toContainText('No matching accessible system content was found')
    await dialog.screenshot({ path: `../feature-documentation/system-manual/07-pulse-guidance/${name}.png`, animations: 'disabled' })
  }
})

test('Pulse shows a retry when private conversation history cannot be saved', async ({ page }) => {
  const archiveReads: string[] = []
  page.on('request', request => {
    if (request.method() === 'GET' && new URL(request.url()).searchParams.get('action') === 'conversations') archiveReads.push(request.url())
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Open Pulse assistant' })).toBeVisible()
  expect(archiveReads).toHaveLength(0)
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const dialog = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await page.route('**/api/ai?action=conversations', async route => {
    if (route.request().method() !== 'POST') return route.fallback()
    await route.fulfill({ status: 409, json: { error: { code: 'CONVERSATION_CAPACITY', message: 'Private history capacity reached. Delete an old conversation or preference, then retry.' } } })
  })
  await page.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Remember that I prefer concise bullet points for testing.')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Retry history save', exact: true })).toBeVisible({ timeout: 15000 })
  expect(archiveReads).toHaveLength(1)
  await expect(dialog.locator('.connected-pulse-warning')).toContainText('Chat not saved')
  await dialog.screenshot({ path: '../feature-documentation/system-manual/09-pulse-actions/21-private-history-save-retry.png', animations: 'disabled' })
})
