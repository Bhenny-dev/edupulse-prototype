import type { Page } from '@playwright/test'
import { expect } from './fixtures'
import { approvedIntakeUI } from '../approved-syllabus-fixture'
import { deanManagementUI } from '../dean-management-fixture'
import { instructorCourseUI } from '../instructor-course-fixture'
import { instructorRegistrarCard, registrarCard, registrarLoad, syllabusCard, syllabusExtraction } from '../pulse-official-documents-ui'
import { operatorInput, planValidatedTool } from '../../src/agents/toolPlanner'

const root = '../feature-documentation/system-manual/09-pulse-actions'

export async function registrarScene(page: Page, prefix = '') {
  const fixture = await deanManagementUI(page)
  fixture.records.institutional!.push(structuredClone(registrarLoad))
  await page.goto('/#/records')
  const { card } = await registrarCard(page)
  const review = card.getByRole('button', { name: 'Review block matches' })
  await expect(review).toBeVisible()
  await card.screenshot({ path: `${root}/${prefix}registrar-list-card.png`, animations: 'disabled' })
  await review.click()
  const dialog = page.getByRole('dialog', { name: 'Class lists', exact: true })
  await expect(dialog.getByRole('button', { name: 'Add 2 students' })).toBeEnabled()
  if (prefix) await dialog.getByRole('combobox', { name: 'Add to block section' }).evaluate(element => element.scrollIntoView({ block: 'center' }))
  await dialog.screenshot({ path: `${root}/${prefix}registrar-block-review.png`, animations: 'disabled' })
  await page.reload()
  await expect(dialog).toContainText('Choose the registrar class list files again')
  await dialog.screenshot({ path: `${root}/${prefix}registrar-reload.png`, animations: 'disabled' })
  expect(fixture.commands).toEqual([])
}

export async function instructorRegistrarScene(page: Page, prefix = '') {
  await instructorCourseUI(page)
  await page.goto('/#/courseware')
  const card = await instructorRegistrarCard(page)
  await expect(card.getByRole('button', { name: 'Register 2 students' })).toBeEnabled()
  await card.screenshot({ path: `${root}/${prefix}instructor-registrar-card.png`, animations: 'disabled' })
}

export async function approvedSyllabusScene(page: Page, prefix = '') {
  const fixture = await approvedIntakeUI(page)
  await syllabusExtraction(page)
  await page.goto('/#/courseware')
  const { pulse, card } = await syllabusCard(page)
  await card.screenshot({ path: `${root}/${prefix}approved-syllabus-card.png`, animations: 'disabled' })
  await card.getByRole('button', { name: 'Review in the approved syllabus intake' }).click()
  await expect(page.getByRole('heading', { name: 'IT 202 - Fundamentals of Networking', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save syllabus', exact: true })).toBeDisabled()
  if (await pulse.isVisible()) await pulse.getByRole('button', { name: 'Close Pulse' }).click()
  await page.mouse.move(2, 2)
  await page.locator('.approved-intake').screenshot({ path: `${root}/${prefix}approved-syllabus-review.png`, animations: 'disabled', style: '.app-topbar{position:static!important}' })
  expect(fixture.getWorkspace().syllabi).toEqual([])
}

export async function explanationScene(page: Page, prefix = '') {
  const fixture = await instructorCourseUI(page)
  const expanded = 'A named variable stores a value so the program can refer to that value in later instructions.'
  await page.route('**/api/ai?action=operator', async route => {
    const input = operatorInput.parse(route.request().postDataJSON())
    const questions = input.editor?.data.questions
    const result = await planValidatedTool(input, { id: 'synthetic-instructor', role: 'instructor', local: false }, AbortSignal.timeout(5000), async () =>
      JSON.stringify({ edits: [{ target: 1, value: { ...(Array.isArray(questions) ? questions[0] : {}), text: 'Unexpected replacement stem', explanation: expanded } }] }))
    await route.fulfill({ json: result })
  })
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=materials`)
  await page.locator('[data-topic="variables"] > summary').click()
  const quiz = page.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' })
  await quiz.getByRole('button', { name: 'Open', exact: true }).click()
  const stem = page.getByLabel('Question 1 text', { exact: true })
  const original = await stem.inputValue()
  const initialExplanation = await page.getByLabel('Question 1 explanation', { exact: true }).inputValue()
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Elaborate the explanation of question 1')
  await pulse.getByRole('button', { name: 'Send', exact: true }).click()
  const card = pulse.getByRole('region', { name: 'Review content edit', exact: true })
  await expect(card).toContainText(expanded)
  await expect(page.getByLabel('Question 1 explanation', { exact: true })).toHaveValue(initialExplanation)
  await card.screenshot({ path: `${root}/${prefix}assessment-explanation-proposal.png`, animations: 'disabled', style: '.connected-pulse{position:absolute!important;inset:16px 8px auto auto!important;height:auto!important;max-height:none!important;overflow:visible!important}.connected-pulse-feed{overflow:visible!important;flex:none!important;max-height:none!important}' })
  await card.getByRole('button', { name: 'Apply to open form', exact: true }).click()
  await expect(page.getByLabel('Question 1 explanation', { exact: true })).toHaveValue(expanded)
  await expect(stem).toHaveValue(original)
}
