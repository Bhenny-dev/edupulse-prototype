import { expect, type Locator, type Page } from './fixtures'
import { holdTopicRequest, instructorCourseUI, openTopicAssessmentGeneration, routeContentChanges, routeTopicAssessmentBatches, routeTopicDrafts, SPEND_LIMIT, twoClaudeKeys } from '../instructor-course-fixture'
import { passageKey } from '../../src/lib/rag/draftPassages'

async function capture(target: Page | Locator, name: string) {
  if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
  await target.screenshot({ path: `../feature-documentation/system-manual/44-instructor-course-workspace/${name}.png`, animations: 'disabled' })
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

/** Scrolls to a part of the class without leaving it behind the section bar that stays on top. */
export const belowClassSections = (target: Locator) => target.evaluate(element => {
  const bar = document.querySelector<HTMLElement>('[aria-label="Class sections"]')!
  element.scrollIntoView({ block: 'start' })
  element.closest('.page-modal-body')!.scrollTop -= bar.offsetHeight + 24
})

export async function generateDraftsScene(page: Page, mobile: boolean) {
  const { fixture } = await twoClaudeKeys(page)
  await routeTopicDrafts(page)
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.getByRole('button', { name: 'Generate drafts for Week 2', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Generate drafts', exact: true })
  await dialog.getByLabel('Assessment type', { exact: true }).selectOption({ label: 'True or false' })
  await dialog.getByLabel('Questions per assessment').fill('10')
  await expect(dialog.getByRole('list', { name: 'Topics to draft' })).toContainText('Needs teaching material and assessment')
  await capture(dialog, mobile ? '55-generate-drafts-phone' : '54-generate-drafts')
  if (mobile) return
  await dialog.getByRole('button', { name: 'Generate drafts', exact: true }).click()
  await expect(dialog.getByRole('status').filter({ hasText: '2 drafts saved.' })).toBeVisible({ timeout: 60_000 })
  await capture(dialog, '56-generate-drafts-saved')
}

/** The key in use reaches its spend limit after the teaching material, so the dialog offers the other saved key. */
export async function switchKeyScene(page: Page) {
  const { fixture, first } = await twoClaudeKeys(page)
  await routeTopicDrafts(page, async request => {
    if (!request.questionCount) return
    first.lastError = { code: 'PROVIDER_CREDITS', message: SPEND_LIMIT, at: '2026-12-29T02:40:00.000Z' }
    return { status: 402, code: 'PROVIDER_CREDITS', message: `Claude key 1: ${SPEND_LIMIT}` }
  })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.getByRole('button', { name: 'Generate drafts for Week 2', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Generate drafts', exact: true })
  await dialog.getByLabel('Questions per assessment').fill('10')
  await dialog.getByRole('button', { name: 'Generate drafts', exact: true }).click()
  await dialog.getByRole('button', { name: 'Switch key', exact: true }).click({ timeout: 60_000 })
  await expect(dialog.getByRole('list', { name: 'Saved keys', exact: true })).toContainText('Claude key 2')
  await capture(dialog, '59-generate-drafts-switch-key')
}

/** Why drafting is not offered: nothing is missing, no key is in use, or the syllabus of the class is not active. */
export async function draftingReasonScene(page: Page, mobile: boolean) {
  const { fixture, first } = await twoClaudeKeys(page), [week, , , exam] = fixture.syllabus.courseOutline
  const show = (syllabus: Record<string, unknown>, content = {}) => fixture.setWorkspace({ ...fixture.getWorkspace(), syllabi: [{ ...fixture.syllabus, ...syllabus }], content: { ...(fixture.getWorkspace() as any).content, ...content } })
  const drafting = `/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`
  show({ courseOutline: [week, exam] })
  await page.goto(drafting)
  await expect(page.locator('.instructor-drafting-plan > header')).toContainText('Every open week already has its material and assessment.')
  await belowClassSections(page.locator('.instructor-drafting-plan > header'))
  await capture(page, mobile ? '62-nothing-left-to-draft-phone' : '61-nothing-left-to-draft')
  if (mobile) return
  first.active = false
  show({ courseOutline: fixture.syllabus.courseOutline })
  await page.reload()
  await page.getByRole('button', { name: 'Generate drafts for Week 2', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Generate drafts', exact: true })
  await expect(dialog.getByText('Connect an AI key to draft.', { exact: true })).toBeVisible()
  await capture(dialog, '63-connect-an-ai-key')
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  show({ courseOutline: fixture.syllabus.courseOutline, status: 'approved_uploaded' }, { quiz: { ...(fixture.getWorkspace() as any).content.quiz, status: 'checked' } })
  await page.reload()
  await page.locator('[data-topic="variables"] > summary').click()
  await page.locator('.instructor-sequence-item').filter({ has: page.getByText('Variable check', { exact: true }) }).getByRole('button', { name: 'Deliver to students', exact: true }).click()
  const deliver = page.getByRole('dialog', { name: 'Deliver course content', exact: true })
  await expect(deliver.getByRole('button', { name: 'Open Syllabus', exact: true })).toBeVisible()
  await capture(deliver, '64-syllabus-not-active')
}

export async function finishedWeeksScene(page: Page, mobile: boolean) {
  const fixture = await instructorCourseUI(page)
  await fixture.useTermDates('2026-11-18T11:00:00+08:00')
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await expect(page.locator('[data-week="1"]').getByText('Finished', { exact: true })).toBeVisible({ timeout: 20_000 })
  await belowClassSections(page.locator('.instructor-finished-note'))
  await capture(page, mobile ? '58-finished-weeks-phone' : '57-finished-weeks')
}

/** The texts an item had before the AI changed it, as a list and with one of them open. */
export async function earlierVersionsScene(page: Page, mobile: boolean) {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any, quiz = workspace.content.quiz
  const version = (id: string, savedAt: string, note: string, questions: any[]) => ({ id, savedAt, note, title: 'Variable check', content: { ...quiz.content, questions, totalPoints: questions.length } })
  quiz.versions = [
    version('second', '2026-11-10T02:40:00.000Z', 'Before “Harder” on question 2', quiz.content.questions),
    version('first', '2026-11-10T01:15:00.000Z', 'Before adding 2 questions', quiz.content.questions.slice(0, 3)),
  ]
  fixture.setWorkspace(workspace)
  await fixture.useTermDates('2026-11-10T11:00:00+08:00')
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.locator('[data-topic="variables"] > summary').click()
  await page.locator('[data-topic="variables"]').getByRole('button', { name: 'Earlier versions', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Earlier versions', exact: true })
  await expect(dialog.getByRole('listitem')).toHaveCount(2)
  await capture(dialog, mobile ? '66-earlier-versions-phone' : '65-earlier-versions')
  if (mobile) return
  await dialog.getByRole('button', { name: /^View the version of/ }).first().click()
  await expect(dialog.getByRole('button', { name: 'Back to earlier versions', exact: true })).toBeVisible()
  await capture(dialog, '67-earlier-version-open')
}

/** The quiz of week 1 with real sentences and the lesson passage behind the first two questions. */
async function sourcedQuiz(page: Page) {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any, quiz = workspace.content.quiz.content
  const texts = [['A variable stores a value.', 'The lesson defines a variable as a name that stores a value.'], ['Assignment updates the stored value.', 'Assignment replaces the value a variable holds.'], ['A descriptive name says what the value means.', 'Descriptive names make a program easier to read.'], ['A variable can only be read once.', 'A stored value can be read as often as needed.']]
  quiz.questions = texts.map(([text, explanation], index) => ({ ...quiz.questions[0], id: `q${index + 1}`, text, explanation, correctIndex: index === 3 ? 1 : 0 })); quiz.totalPoints = 4
  quiz.ai = { ...quiz.ai, passages: ['A variable stores a value.', 'Assignment updates the stored value.'].map((quote, index) => ({ key: passageKey(quiz.questions[index]), title: 'Variables lesson', location: 'Named values', quote, before: '', after: '' })) }
  fixture.setWorkspace(workspace)
  await fixture.useTermDates('2026-11-10T11:00:00+08:00')
  return fixture
}

/** One question made harder: the choices of the dialog, then before and after with their sources. */
export async function changeWithAIScene(page: Page, mobile: boolean) {
  const fixture = await sourcedQuiz(page)
  await routeContentChanges(page, async () => [{ sourceQuote: 'Assignment updates the stored value.', text: 'A program runs total = 5 and then total = 8. The variable total now holds both values.', correctIndex: 1, explanation: 'The second assignment replaces 5 with 8, so total holds only 8.' }])
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting&change=quiz`)
  const dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  await dialog.getByRole('checkbox', { name: /^Question 2/ }).check({ timeout: 20_000 })
  await dialog.getByRole('radio', { name: 'Harder' }).check()
  await capture(dialog, mobile ? '69-change-with-ai-phone' : '68-change-with-ai')
  await dialog.getByRole('button', { name: 'Prepare preview', exact: true }).click()
  await expect(dialog.getByRole('group', { name: 'Question 2 after the change' })).toContainText('total now holds both values')
  await capture(dialog, mobile ? '71-change-before-and-after-phone' : '70-change-before-and-after')
}

/** Questions added to a quiz, then the lesson of week 2 written again and compared as a whole. */
export async function addAndRewriteScene(page: Page, mobile: boolean) {
  const fixture = await sourcedQuiz(page), dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  if (!mobile) {
    await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting&change=quiz`)
    await dialog.getByRole('radio', { name: 'Add' }).check({ timeout: 20_000 })
    await dialog.getByRole('textbox', { name: 'Instructions (optional)' }).fill('Use an example from a small store.')
    await capture(dialog, '72-add-questions')
  }
  const workspace = fixture.getWorkspace() as any
  workspace.content.functions = { syllabusId: fixture.syllabus.id, week: 2, type: 'material', status: 'draft', position: 1024, content: { title: 'Functions lesson', courseItemId: 'functions', sections: [{ heading: 'Functions', body: 'A function is a named block of code. A parameter receives a value.' }] } }
  fixture.setWorkspace(workspace)
  await routeTopicDrafts(page)
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting&change=functions`)
  await page.reload()
  await dialog.getByRole('radio', { name: 'Write it all again' }).check({ timeout: 20_000 })
  await dialog.getByRole('button', { name: 'Prepare preview', exact: true }).click()
  await expect(dialog.getByRole('group', { name: 'Version shown' })).toBeVisible({ timeout: 30_000 })
  await capture(dialog, mobile ? '74-write-it-all-again-phone' : '73-write-it-all-again')
}
