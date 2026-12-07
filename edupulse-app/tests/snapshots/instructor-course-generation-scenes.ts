import { expect, type Locator, type Page } from './fixtures'
import { holdTopicRequest, instructorCourseUI, openTopicAssessmentGeneration, routeTopicAssessmentBatches } from '../instructor-course-fixture'

async function capture(dialog: Locator, name: string) {
  if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
  await dialog.screenshot({ path: `../feature-documentation/system-manual/44-instructor-course-workspace/${name}.png`, animations: 'disabled' })
}

export async function topicGenerationScene(page: Page, mobile: boolean) {
  const fixture = await instructorCourseUI(page)
  const gate = holdTopicRequest()
  await routeTopicAssessmentBatches(page, async batch => { if (batch === 2) await gate.pending }, 2)
  const form = await openTopicAssessmentGeneration(page, fixture.syllabus.id, '20')
  const modal = page.getByRole('dialog', { name: 'Add assessment', exact: true })
  await form.getByRole('button', { name: 'Generate draft' }).click()
  try {
    const progress = form.getByRole('progressbar', { name: '10 of 20 questions validated' })
    await expect(progress).toHaveAttribute('value', '10', { timeout: 30_000 })
    await form.getByRole('button', { name: 'Generating questions…', exact: true }).scrollIntoViewIfNeeded()
    await capture(modal, mobile ? '38-ai-assessment-progress-phone' : '37-ai-assessment-progress')
    await page.keyboard.press('Escape')
    const confirm = page.getByRole('dialog', { name: 'Stop generation and close?' })
    await expect(confirm).toBeVisible()
    await capture(confirm, mobile ? '40-ai-assessment-stop-phone' : '39-ai-assessment-stop')
    await confirm.getByRole('button', { name: 'Keep working' }).click()
    expect(fixture.commands).toEqual([])
  } finally { gate.release() }
  const reader = page.getByRole('dialog', { name: /overall assessment/i })
  await expect(reader.getByText('Partial assessment draft', { exact: true })).toBeVisible()
  await expect(reader).toContainText('10 of 20 requested questions')
  await capture(reader, mobile ? '42-partial-assessment-phone' : '41-partial-assessment')
  expect(fixture.commands.filter(command => command.action === 'workspace')).toHaveLength(1)
  expect(fixture.forbidden).toEqual([])
}
