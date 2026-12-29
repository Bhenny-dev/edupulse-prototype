import { expect, test } from '@playwright/test'
import { instructorCourseUI } from '../instructor-course-fixture'
import { passageKey } from '../../src/lib/rag/draftPassages'

test.setTimeout(90_000)

test('Stream shows block participation and manages courseware through its item menus', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const workspace = fixture.getWorkspace() as any
  workspace.content.quiz.status = 'published'
  const material = fixture.records.publications[0]
  fixture.records.publications.push({ ...material, id: 'quiz-stream', type: 'assessment', title: 'Variable check', workspace_item_id: 'quiz', content: workspace.content.quiz.content })
  fixture.records.attempts.push({ publication_id: 'quiz-stream', source_version: material.source_version, student_email: 'ui.fixture@example.invalid', score: 0, max_score: 3, submitted_at: '2026-11-12T00:00:00Z', grading_status: 'pending_review' })
  fixture.records.attempts.push({ publication_id: 'quiz-stream', source_version: material.source_version, student_email: 'second@example.invalid', score: 3, max_score: 3, submitted_at: '2026-11-12T00:00:00Z' })
  fixture.setWorkspace(workspace)
  await page.goto('/#/dashboard?course=IT%20102&tab=stream')
  const tabs = page.getByRole('navigation', { name: 'Class sections' })
  await expect(tabs).toBeVisible({ timeout: 20_000 })
  await expect(tabs.getByRole('button')).toHaveText(['Stream', 'Drafting', 'Scores', 'Teaching Material Access', 'Class List', 'Performance', 'Syllabus'])
  const week = page.getByRole('region', { name: 'Week 1', exact: true })
  const summary = week.getByRole('region', { name: 'Variables and named values' })
  await expect(summary.getByRole('progressbar', { name: 'Teaching materials opened' })).toHaveAttribute('value', '1')
  await expect(summary.getByRole('progressbar', { name: 'Assessments submitted' })).toHaveAttribute('value', '1')
  await summary.getByRole('button', { name: /Open topic Variables and named values/ }).click()
  const topic = page.getByRole('dialog', { name: 'Variables and named values', exact: true })
  await topic.getByRole('button', { name: 'Assessments', exact: true }).click()
  await page.reload()
  await expect(topic.getByRole('button', { name: 'Assessments', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 })
  const submitted = topic.getByRole('progressbar', { name: 'Assessment submissions for Variable check' })
  await expect(submitted).toHaveAttribute('value', '1')
  await expect(submitted).toHaveAttribute('max', '1')
  await topic.getByRole('button', { name: 'Teaching materials', exact: true }).click()
  await topic.getByRole('button', { name: 'Actions for Variables lesson' }).click()
  const actions = page.getByRole('menu', { name: 'Actions for Variables lesson' })
  await expect(actions.getByRole('menuitem', { name: /submission bin/i })).toHaveCount(0)
  await expect(actions.getByRole('menuitem', { name: 'Add teaching material', exact: true })).toBeVisible()
  await actions.getByRole('menuitem', { name: 'Add teaching material', exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Add teaching material', exact: true })
  await expect(add).toBeVisible({ timeout: 20_000 })
  await page.reload()
  await expect(add).toBeVisible({ timeout: 20_000 })
  expect(fixture.commands).toEqual([])
  await add.getByLabel('Title', { exact: true }).fill('Extra worked example')
  await add.getByLabel('Teaching content', { exact: true }).fill('Trace the updated value after each assignment.')
  await add.getByRole('button', { name: 'Save material draft' }).click()
  const draft = page.getByRole('dialog', { name: 'Extra worked example', exact: true })
  await draft.getByRole('button', { name: 'Close course content' }).click()
  const saved = Object.values((fixture.getWorkspace() as any).content).find((entry: any) => entry.content.title === 'Extra worked example')
  expect(saved).toMatchObject({ status: 'draft', type: 'material', week: 1 })
  const writes = fixture.commands.length

  await topic.getByRole('button', { name: 'Actions for Variables lesson' }).click()
  await actions.getByRole('menuitem', { name: 'Edit (prepare draft revision)', exact: true }).click()
  const revision = page.getByRole('dialog', { name: 'Prepare draft revision' })
  await expect(revision).toBeVisible()
  await revision.getByRole('button', { name: 'Cancel' }).click()
  expect(fixture.commands).toHaveLength(writes)

  await topic.getByRole('button', { name: 'Actions for Variables lesson' }).click()
  await actions.getByRole('menuitem', { name: 'Remove from delivery', exact: true }).click()
  const removal = page.getByRole('dialog', { name: 'Remove from delivery' })
  await page.reload()
  await expect(removal).toBeVisible({ timeout: 20_000 })
  expect(fixture.commands).toHaveLength(writes)
  await removal.getByRole('button', { name: 'Remove from delivery' }).click()
  await expect(removal).toHaveCount(0)
  expect((fixture.getWorkspace() as any).content.lesson.status).toBe('hidden')
  await expect(topic.getByRole('progressbar', { name: 'Material access for Variables lesson' })).toHaveCount(0)
  await expect(topic.getByText('Hidden', { exact: true })).toBeVisible()
  await topic.getByRole('button', { name: 'Actions for Extra worked example' }).click()
  await page.getByRole('menuitem', { name: 'Remove draft', exact: true }).click()
  await page.getByRole('dialog', { name: 'Remove course draft' }).getByRole('button', { name: 'Remove draft', exact: true }).click()
  await expect(topic.getByRole('button', { name: 'Open Extra worked example' })).toHaveCount(0)
})

test('every AI-made section and question opens its recorded source in a dialog', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const workspace = fixture.getWorkspace() as any, quote = 'A variable stores a value.'
  const lesson = workspace.content.lesson.content, quiz = workspace.content.quiz.content
  lesson.ai = { passages: [{ key: passageKey(lesson.sections[0]), title: 'Programming source', location: 'Page 2', quote, before: 'Section 2. ', after: ' Assignment updates the stored value.', page: 2 }] }
  quiz.ai = { passages: [{ key: passageKey(quiz.questions[0]), title: 'Variables lesson', location: 'Named values', quote, before: '', after: ' Choose a descriptive name for each value.' }] }
  fixture.setWorkspace(workspace)
  const reader = (name: string) => page.getByRole('dialog', { name, exact: true })
  const sectionSource = reader('Source of section 1'), questionSource = reader('Source of question 1')
  const openByKeyboard = async (name: string) => { const button = page.getByRole('button', { name, exact: true }); await button.focus(); await page.keyboard.press('Enter'); return button }
  const open = async (title: string) => {
    await page.goto('/#/courseware?course=' + fixture.syllabus.id + '&tab=materials')
    const topic = page.locator('[data-topic="variables"]')
    await expect(topic).toBeVisible({ timeout: 20_000 })
    if (await topic.getAttribute('open') === null) await topic.locator('summary').click()
    await topic.locator('.instructor-sequence-item').filter({ has: page.getByText(title, { exact: true }) }).getByRole('button', { name: 'Open', exact: true }).click()
  }

  // The delivered lesson, as a document and as slides.
  await open('Variables lesson')
  await expect(reader('Variables lesson').getByText('1 of 1 section has a source passage')).toBeVisible()
  const button = await openByKeyboard('Source passage of section 1')
  await expect(sectionSource.locator('mark')).toHaveText(quote)
  await expect(sectionSource.getByText('Programming source', { exact: true })).toBeVisible()
  await page.reload()
  await expect(sectionSource.locator('mark')).toHaveText(quote, { timeout: 20_000 })
  await page.keyboard.press('Escape')
  await expect(sectionSource).toHaveCount(0)
  await expect(reader('Variables lesson')).toBeVisible()
  await expect(button).toBeFocused()
  await page.getByRole('button', { name: 'Presentation', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Source passage of/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Next slide' }).click()
  await openByKeyboard('Source passage of section 1')
  await expect(sectionSource.locator('mark')).toHaveText(quote)
  await page.keyboard.press('Escape')
  await expect(sectionSource).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Previous slide' })).toBeEnabled()
  await page.keyboard.press('Space')
  await expect(sectionSource).toBeVisible()
  await sectionSource.getByRole('button', { name: 'Close source passage' }).click()

  // The assessment draft: the passage, the reference behind it, and a question without one.
  await page.getByRole('button', { name: 'Close course content' }).click()
  await open('Variable check')
  await expect(reader('Variable check').getByText('1 of 3 questions has a source passage')).toBeVisible()
  await openByKeyboard('Source passage of question 1')
  await expect(questionSource.locator('mark').first()).toHaveText(quote)
  const behind = questionSource.getByRole('region', { name: 'Reference behind the lesson' })
  await expect(behind.getByText('Programming source', { exact: true })).toBeVisible()
  await expect(behind.getByText('Lesson section: Variables lesson · Named values')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Source passage of question 2', exact: true }).click()
  await expect(reader('Source of question 2').getByText('No source recorded', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('textbox', { name: 'Question 1 text' }).fill('A changed statement')
  await openByKeyboard('Source passage of question 1')
  await expect(questionSource.getByText('No source recorded', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('textbox', { name: 'Question 1 text' })).toHaveValue('A changed statement')

  // A hidden assessment is read-only. Its lesson was rewritten since.
  workspace.content.quiz.status = 'hidden'
  lesson.sections[0].body = 'This section was written again.'
  fixture.setWorkspace(workspace)
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Question 1 text' })).toHaveCount(0)
  await openByKeyboard('Source passage of question 1')
  await expect(questionSource.locator('mark')).toHaveText(quote)
  await expect(questionSource.getByRole('note')).toHaveText('The teaching material has changed since this question was written. This passage is no longer in it.')
  expect(fixture.commands).toEqual([])
})

test('a delivered material shows the sources of its saved draft in Stream', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const workspace = fixture.getWorkspace() as any, lesson = workspace.content.lesson.content, quote = 'A variable stores a value.'
  fixture.records.publications[0].content = structuredClone(lesson)
  lesson.ai = { passages: [{ key: passageKey(lesson.sections[0]), title: 'Programming source', location: 'Page 2', quote, before: '', after: '' }] }
  fixture.setWorkspace(workspace)
  await page.goto('/#/dashboard?course=IT%20102&tab=stream')
  await page.getByRole('region', { name: 'Week 1', exact: true }).getByRole('button', { name: /Open topic Variables and named values/ }).click({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Open Variables lesson', exact: true }).click()
  const reader = page.getByRole('dialog', { name: 'Variables lesson', exact: true }), source = page.getByRole('dialog', { name: 'Source of section 1', exact: true })
  await expect(reader.getByText('1 of 1 section has a source passage')).toBeVisible()
  await reader.getByRole('button', { name: 'Source passage of section 1' }).click()
  await expect(source.locator('mark')).toHaveText(quote)
  await page.keyboard.press('Escape')
  await expect(source).toHaveCount(0)
  await reader.getByRole('button', { name: 'Presentation', exact: true }).click()
  await reader.getByRole('button', { name: 'Next slide' }).click()
  await reader.getByRole('button', { name: 'Source passage of section 1' }).click()
  await expect(source.locator('mark')).toHaveText(quote)
})
