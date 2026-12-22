import { test, expect } from './fixtures'
import { mkdir } from 'node:fs/promises'
import { studentLearningUI } from '../student-learning-ui'

const path = '11111111-1111-4111-8111-111111111111/22222222-1111-4111-8111-111111111111/guide.zip'
const attachment = { name: 'guide.zip', path, size: 16, mime: 'application/zip' }

test('a pending original-file download leaves sibling attachment actions available', async ({ page }, info) => {
  const folder = '../feature-documentation/system-manual/44-instructor-course-workspace'
  await mkdir(folder, { recursive: true })
  const { store } = await studentLearningUI(page)
  store.records.publications[0]!.content!.attachments = [attachment, { ...attachment, name: 'other.zip', path: path.replace('guide.zip', 'other.zip') }]
  let requested = false
  let releaseDownload: (() => Promise<void>) | undefined
  await page.route('**/api/ai?action=teaching-files', route => new Promise<void>(resolve => {
    requested = true
    releaseDownload = async () => { await route.fulfill({ status: 403, json: { error: { message: 'The file is unavailable. Retry when connected.' } } }); resolve() }
  }))
  await page.goto('/#/courseware')
  await page.getByRole('region', { name: 'Your classes' }).getByRole('button', { name: /^Open IT 102 / }).click()
  await page.getByRole('region', { name: 'Week 1', exact: true }).getByRole('button', { name: /^Open topic/ }).first().click()
  await page.getByRole('button', { name: 'Open material', exact: true }).first().click()
  const dialog = page.getByRole('dialog', { name: 'Advanced variables reading', exact: true })
  await dialog.getByRole('button', { name: 'guide.zip', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Preparing download...', exact: true })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'other.zip', exact: true })).toBeEnabled()
  await expect.poll(() => requested).toBe(true)
  const image = info.project.name === 'mobile' ? 'mobile-46-independent-file-downloads.png' : '46-independent-file-downloads.png'
  await dialog.screenshot({ path: `${folder}/${image}`, animations: 'disabled' })
  await releaseDownload?.()
  await expect(dialog.getByRole('alert')).toContainText('The file is unavailable.')
  await expect(dialog.getByRole('button', { name: 'guide.zip', exact: true })).toBeEnabled()
})
