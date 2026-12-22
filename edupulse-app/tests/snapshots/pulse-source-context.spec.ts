import { test, expect } from './fixtures'
import { makeRuledSyllabusPdf } from '../fixtures'
import { mkdir } from 'node:fs/promises'

test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }) })

test('a short Pulse follow-up keeps the open syllabus source in context', async ({ page }, info) => {
  const folder = '../feature-documentation/system-manual/05-ask-pulse'
  await mkdir(folder, { recursive: true })
  const calls: any[] = []
  await page.route('**/api/ai?action=health', route => route.fulfill({ json: { ready: true, provider: 'test-provider', model: 'synthetic-chat' } }))
  await page.route('**/api/ai?action=chat', async route => {
    const body = route.request().postDataJSON(); calls.push(body)
    await route.fulfill({ json: { requestId: crypto.randomUUID(), mode: 'generated', answer: body.message === 'generate me this' ? 'Follow-up draft: use the syllabus outline.' : 'Draft: explain variables with a worked example.', sources: [] } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  await page.goto('/#/syllabus?tab=builder')
  await page.getByLabel('Upload syllabus DOCX or PDF').setInputFiles({ name: 'sample-syllabus.pdf', mimeType: 'application/pdf', buffer: makeRuledSyllabusPdf() })
  await expect(page.getByText('Extracted Sections Preview', { exact: true })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Use This Syllabus', exact: true }).click()
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
  for (const [question, response] of [
    ['Create learning materials based on the course outline in my uploaded syllabus', 'Draft: explain variables with a worked example.'],
    ['generate me this', 'Follow-up draft: use the syllabus outline.'],
  ]) {
    await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(question)
    await pulse.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(pulse.getByText(response, { exact: true })).toBeVisible()
  }
  expect(calls).toHaveLength(2)
  expect(calls[1].attachments[0].text).toContain('Variable declaration and assignment')
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 10000 })
  const image = info.project.name === 'mobile' ? 'mobile-08-contextual-source-follow-up.png' : '08-contextual-source-follow-up.png'
  await pulse.screenshot({ path: `${folder}/${image}`, animations: 'disabled' })
})
