import { test, expect } from '@playwright/test'
import { makePdf } from '../fixtures'

const syllabus = ['Section 1: Course Information', 'Course Code: IT 102', 'Course Title: Computer Programming 1', 'Section 5: Course Outline', 'Week 1', 'ILOs: Explain variable declarations.', 'Topics: Variables and assignment']

async function openBuilder(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await page.goto('/#/syllabus?tab=builder')
}

test('PDF syllabus text is extracted, previewed and accepted into the course form', async ({ page }) => {
  await openBuilder(page)
  await page.getByLabel('Upload syllabus DOCX or PDF').setInputFiles({ name: 'syllabus.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf([syllabus])) })
  await expect(page.getByText('Extracted Sections Preview', { exact: true })).toBeVisible({ timeout: 30000 })
  await page.getByRole('button', { name: 'Use This Syllabus', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Course', exact: true })).toHaveValue('IT 102')
  await expect(page.getByPlaceholder('Contents...', { exact: true }).first()).toHaveValue('Variables and assignment')
})

test('an imported draft retains an unfamiliar course identity and its offered year',async({page})=>{
 await openBuilder(page)
 const lines=syllabus.map(line=>line.replace('IT 102','SPEC 901').replace('Computer Programming 1','Special Topics from the Approved Source'))
 lines.splice(3,0,'Period Offered: First Semester','Academic Year: 2025-2026')
 await page.getByLabel('Upload syllabus DOCX or PDF').setInputFiles({name:'source-course.pdf',mimeType:'application/pdf',buffer:Buffer.from(makePdf([lines]))})
 await expect(page.getByText('Extracted Sections Preview',{exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Use This Syllabus',exact:true}).click()
 const course=page.getByRole('combobox',{name:'Course',exact:true}),section=page.locator('[data-section="1"]')
 await expect(course).toHaveValue('SPEC 901');await expect(course.locator('option:checked')).toContainText('Special Topics from the Approved Source')
 await expect(page.getByRole('textbox',{name:'Academic Year',exact:true})).toHaveValue('2025-2026')
 await expect(page.getByRole('textbox',{name:'Course Title',exact:true})).toHaveValue('Special Topics from the Approved Source')
 const box=(await section.boundingBox())!,field=(await course.boundingBox())!
 expect(field.x+field.width).toBeLessThanOrEqual(box.x+box.width)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true)
})

test('an image-only syllabus PDF is rejected with a searchable-copy explanation and is not imported', async ({ page }) => {
  await openBuilder(page)
  await page.getByLabel('Upload syllabus DOCX or PDF').setInputFiles({ name: 'image-only-syllabus.pdf', mimeType: 'application/pdf', buffer: Buffer.from(makePdf([[]])) })
  await expect(page.getByRole('alert')).toContainText('searchable PDF with selectable text', { timeout: 30000 })
  await expect(page.getByText('Extracted Sections Preview', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Use This Syllabus', exact: true })).toHaveCount(0)
})
