import { expect, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { managedClassUI } from '../managed-classes-ui'
import { approvedIntakeUI } from '../approved-syllabus-fixture'
import { uploadApprovedCourse } from '../approved-course-ui'
import { makeRuledSyllabusPdf, makePdf } from '../fixtures'

const root = '../feature-documentation/system-manual/30-approved-syllabus-intake'
async function shot(page: Page, name: string) {
  await mkdir(root, { recursive: true })
  await page.mouse.move(2, 400)
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.screenshot({ path: `${root}/${name}.png`, animations: 'disabled', fullPage: true })
}

async function currentIntake(page: Page, setup = true) {
  if (setup) await managedClassUI(page)
  await page.goto('/#/dashboard')
  const card = page.locator('.instructor-course-card').filter({ hasText: 'IT 201' })
  await expect(card).toBeVisible()
  await card.click()
  await page.getByRole('button', { name: 'Upload approved syllabus', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Upload syllabi', exact: true })).toBeVisible()
  return page.getByLabel('Upload approved syllabus PDF or DOCX', { exact: true })
}

export async function intakeScene(page: Page, mobile = false, dark = false) {
  if (dark) await page.addInitScript(() => localStorage.setItem('edupulse-dark-mode', 'true'))
  await managedClassUI(page)
  await page.goto('/#/dashboard')
  await expect(page.locator('.instructor-course-card').filter({ hasText: 'IT 201' })).toBeVisible()
  if (!dark) await shot(page, `${mobile ? 'mobile-' : ''}01-empty-course`)
  const input = await currentIntake(page, false)
  if (!mobile) await shot(page, '02-my-syllabus-upload')
  await input.setInputFiles({ name: 'approved-algorithms.pdf', mimeType: 'application/pdf', buffer: makeRuledSyllabusPdf({ transformed: true, wordRange: true, segmentedRules: true, code: 'IT 201', title: 'Algorithms' }) })
  const outline = page.getByRole('region', { name: 'Extracted approved course outline', exact: true })
  await expect(outline.locator('tbody tr')).toHaveCount(3)
  await expect(outline).toContainText('Nested conditions')
  await page.getByRole('checkbox').check()
  const prefix = mobile ? (dark ? 'mobile-dark-' : 'mobile-') : ''
  await shot(page, `${prefix}03-review-extracted-syllabus`)
  if (!mobile) {
    await page.getByRole('button', { name: 'View syllabus', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Approved syllabus preview', exact: true })
    await expect(dialog).toBeVisible()
    await shot(page, '04-view-syllabus')
    await dialog.getByRole('button', { name: 'Close syllabus preview', exact: true }).click()
  }
  await page.getByRole('button', { name: 'Use syllabus for course', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Upload syllabi', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Syllabus', exact: true })).toBeVisible()
  if (!mobile) await shot(page, '05-course-added')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
}

/** T28.13: what the class says about the references of the syllabus it just saved. */
export async function referenceReportScene(page: Page, mobile = false) {
  const { notice, release } = await uploadApprovedCourse(page)
  await expect(notice.getByText('Reading 3 references (1 of 3)')).toBeVisible()
  if (!mobile) await shot(page, '09-reading-references')
  release()
  await expect(notice.getByRole('status')).toHaveText('1 of 3 references can be read. 1 is a book listing without text. 1 could not be opened.')
  await notice.getByText('Show the references', { exact: true }).click()
  await expect(notice.getByText('Loops explained', { exact: true })).toBeVisible()
  await shot(page, `${mobile ? 'mobile-' : ''}10-reference-report`)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
}

export async function layoutReviewScene(page: Page, mobile = false) {
  const input = await currentIntake(page)
  const buffer = Buffer.alloc(650000, 32)
  makeRuledSyllabusPdf({ transformed: true, wordRange: true, segmentedRules: true, code: 'IT 201', title: 'Algorithms' }).copy(buffer)
  await input.setInputFiles({ name: 'sample-scaled-syllabus.pdf', mimeType: 'application/pdf', buffer })
  const outline = page.getByRole('region', { name: 'Extracted approved course outline', exact: true })
  await expect(outline.locator('tbody tr')).toHaveCount(3)
  await expect(outline).toContainText('Nested conditions')
  await expect(page.getByText('PDF or DOCX, up to 750 KB. Image-only PDFs need a searchable copy.', { exact: true })).toBeVisible()
  await shot(page, `${mobile ? 'mobile-' : ''}06-scaled-layout-and-size`)
  await input.setInputFiles({ name: 'sample-missing-week.pdf', mimeType: 'application/pdf', buffer: makeRuledSyllabusPdf({ transformed: true, segmentedRules: true, missingWeek: true, code: 'IT 201', title: 'Algorithms' }) })
  await expect(outline.locator('tbody tr')).toHaveCount(2)
  await expect(page.getByText(/Unnumbered outline content.*II\. Decisions.*no week was inferred/)).toBeVisible()
  await shot(page, `${mobile ? 'mobile-' : ''}07-missing-week-review`)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
}

export async function builderSourceScene(page: Page, mobile = false) {
  await approvedIntakeUI(page)
  await page.goto('/#/syllabus?tab=builder')
  const lines = ['Section 1: Course Information', 'Course Code: SPEC 901', 'Course Title: Special Topics from the Approved Source', 'Period Offered: First Semester', 'Academic Year: 2025-2026', 'Section 5: Course Outline', 'Week 1', 'ILOs: Explain variables.', 'Topics: Variables and assignment']
  await page.getByLabel('Upload syllabus DOCX or PDF').setInputFiles({ name: 'sample-source-course.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf([lines])) })
  await expect(page.getByText('Extracted Sections Preview', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Use This Syllabus', exact: true }).click()
  const section = page.locator('[data-section="1"]'), course = page.getByRole('combobox', { name: 'Course', exact: true })
  await expect(course).toHaveValue('SPEC 901')
  await expect(course.locator('option:checked')).toContainText('Special Topics from the Approved Source')
  await expect(page.getByRole('textbox', { name: 'Academic Year', exact: true })).toHaveValue('2025-2026')
  const box = (await section.boundingBox())!, field = (await course.boundingBox())!
  expect(field.x + field.width).toBeLessThanOrEqual(box.x + box.width)
  await section.screenshot({ path: `${root}/${mobile ? 'mobile-' : ''}08-imported-builder-identity.png`, animations: 'disabled', style: '.app-topbar{position:static !important}' })
}
