import {draftPassagesScene} from './draft-passages-scenes'
import { test, expect, type Locator, type Page } from './fixtures'
import { instructorCourseUI } from '../instructor-course-fixture'
import { topicGenerationScene } from './instructor-course-generation-scenes'
const folder = '../feature-documentation/system-manual/44-instructor-course-workspace'

async function shot(target: Page | Locator, name: string) {
  if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
  await target.screenshot({ path: `${folder}/${name}.png`, animations: 'disabled' })
}

test('assigned instructor dashboard and course topics with explicit content authoring and source navigation', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await page.goto('/#/syllabus?tab=mine')
  await expect(page.getByRole('navigation', { name: 'Syllabus sections' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Refresh shared syllabi', exact: true })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Syllabus', exact: true })).toBeVisible()
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  await expect(page.getByRole('dialog',{name:'Manage teaching plan'})).toBeVisible()
  await page.locator('[data-topic="variables"] > summary').click()
  await expect(page.getByRole('button', { name: 'Add overall assessment', exact: true })).toBeVisible()
  await shot(page, '03-weeks-topics')
  await page.getByRole('button', { name: 'Add overall assessment', exact: true }).click()
  const assessmentForm = page.getByRole('form', { name: 'Add overall assessment' })
  await assessmentForm.getByRole('combobox', { name: 'Add as' }).selectOption('generate')
  await expect(assessmentForm).toContainText('Variables lesson')
  await expect(assessmentForm).toContainText('AI uses readable text and uploaded files')
  await shot(page.getByRole('dialog', { name: 'Add assessment' }), '20-ai-assessment-sources')
  await assessmentForm.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Add teaching week', exact: true }).click()
  const weekEditor = page.getByRole('dialog', { name: 'Add teaching week' })
  await expect(weekEditor).toBeVisible()
  await shot(weekEditor, '19-add-teaching-week')
  await weekEditor.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Add teaching material', exact: true }).click()
  const form = page.getByRole('form', { name: 'Add teaching material' })
  await form.getByLabel('Title', { exact: true }).fill('Assignment worked example')
  await form.getByLabel('Teaching content', { exact: true }).fill('Start with count = 1. Assign count = count + 1, then trace the stored value. Explain why count is now 2.')
  await shot(page.getByRole('dialog', { name: 'Add teaching material' }), '04-material-form')
  await form.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('dialog', { name: 'Discard unsaved work?' }).getByRole('button', { name: 'Discard changes' }).click()
  const sources = page.locator('.syllabus-sources')
  await sources.scrollIntoViewIfNeeded(); await expect(sources).toContainText('Programming source')
  await shot(sources, '05-sources')
  await page.locator('.instructor-sequence-item').filter({has:page.getByText('Variables lesson',{exact:true})}).getByRole('button',{name:'Open',exact:true}).click()
  const reader=page.getByRole('dialog',{name:'Variables lesson',exact:true})
  await expect(reader).toHaveClass(/page-modal/)
  await expect(reader.getByRole('button',{name:'Close course content',exact:true})).toBeVisible()
  await shot(reader, '11-page-reader')
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'Close teaching plan',exact:true}).click()
  await page.getByRole('button',{name:'Close class and return to Home',exact:true}).click()
  await page.getByRole('button',{name:/^More for IT 102/}).click()
  await page.getByRole('menuitem',{name:'Block section',exact:true}).click()
  await expect(page.getByRole('button',{name:'Schedule BSIT-1A'})).toBeVisible()
  await shot(page, '08-block-sections')
  await page.getByRole('button',{name:'Schedule BSIT-1A'}).click()
  await expect(page.getByRole('dialog',{name:'Delivery schedule for BSIT-1A'})).toBeVisible()
  await shot(page, '09-block-schedule')
  expect(fixture.forbidden).toEqual([])
})

test('source passages and direct reference URL',async({page})=>draftPassagesScene(page,false))

test('topic assessment generation shows validated progress and the saved partial draft', async ({ page }) => topicGenerationScene(page, false))
