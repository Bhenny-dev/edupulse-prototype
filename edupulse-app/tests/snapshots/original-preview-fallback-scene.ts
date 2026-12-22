import { expect, type Page } from './fixtures'
import { instructorCourseUI } from '../instructor-course-fixture'
import { makePptx } from '../pptx-fixture'

export async function originalPreviewFallbackScene(page: Page, phone = false) {
  const fixture = await instructorCourseUI(page)
  const workspace = fixture.getWorkspace() as any
  const name = 'variables-lesson.pptx'
  const bytes = await makePptx()
  const attachment = { name, path: `11111111-1111-4111-8111-111111111111/22222222-1111-4222-8333-444455556666/${name}`, size: bytes.length, mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }
  const sections = [{ heading: 'Variables and named values', body: 'A variable stores a value. Choose a descriptive name for each value.' }]
  workspace.content.lesson.status = 'draft'
  workspace.content.lesson.content = {
    ...workspace.content.lesson.content,
    subtitle: 'Instructor teaching material',
    originalAttachments: true,
    readableTeaching: true,
    sections,
    attachments: [attachment],
  }
  fixture.records.publications[0]!.content = { title: 'Variables lesson', originalAttachments: true, readableTeaching: true, sections, attachments: [attachment] }
  fixture.setWorkspace(workspace)
  await page.route('**/api/ai?action=teaching-files', route => route.fulfill({
    json: { url: `https://files.example.invalid/${encodeURIComponent(name)}?token=synthetic&download=${encodeURIComponent(name)}` },
  }))
  await page.route('https://files.example.invalid/**', route => route.fulfill({
    status: 403,
    body: 'denied',
    headers: { 'access-control-allow-origin': '*' },
  }))
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}`)
  await page.locator('[data-topic="variables"] > summary').click()
  await page.locator('.instructor-sequence-item')
    .filter({ has: page.getByText('Variables lesson', { exact: true }) })
    .getByRole('button', { name: 'Open', exact: true }).click()
  const reader = page.getByRole('dialog', { name: 'Variables lesson', exact: true })
  await expect(reader.locator('.retained-viewer-error')).toContainText('A preview is unavailable for this file.')
  await expect(reader.locator('.doc-original-instructions')).toContainText('A variable stores a value.')
  await expect(reader.getByRole('button', { name: 'Download original', exact: true })).toBeVisible()
  if (phone) expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await reader.locator('.retained-viewer-error').scrollIntoViewIfNeeded()
  await reader.screenshot({ path: '../feature-documentation/system-manual/44-instructor-course-workspace/52-original-file-fallback-phone.png', animations: 'disabled' })
  expect(fixture.forbidden).toEqual([])
}
