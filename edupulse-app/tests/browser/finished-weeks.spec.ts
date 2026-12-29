import { expect, test, type Page } from '@playwright/test'
import { instructorCourseUI } from '../instructor-course-fixture'

test.setTimeout(90_000)
const message = 'Week 1 is finished, so its topics, teaching materials and assessments can no longer be changed.'
const weekTwo = (page: Page) => page.locator('[data-week="2"]')

test('a finished week is read-only in Drafting, Stream and its topics, and the running week is not', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await fixture.useTermDates('2026-11-18T11:00:00+08:00')
  const drafting = `/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`
  await page.goto(drafting)
  const finished = page.locator('[data-week="1"]')
  await expect(finished.getByText('Finished', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Finished weeks are read-only', { exact: false })).toBeVisible()
  await expect(weekTwo(page).getByText('Finished', { exact: true })).toHaveCount(0)
  // Nothing that edits, moves, removes or generates is offered for it.
  for (const name of ['Drag week 1', 'Move week 1 down', 'Move week 1 up', 'Edit Week 1', 'Remove Week 1', 'Generate drafts for Week 1']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  // The next week cannot take its place either.
  await expect(page.getByRole('button', { name: 'Move week 2 up', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Move week 2 down', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Edit Week 2', exact: true })).toBeEnabled()

  await page.getByRole('button', { name: 'Expand all', exact: true }).click()
  await expect(finished).toContainText('Week 2 opened for block BSIT-1A')
  const topic = finished.locator('[data-topic="variables"]')
  if (await topic.getAttribute('open') === null) await topic.locator('summary').click()
  await expect(topic.getByText('Variables lesson').first()).toBeVisible()
  for (const name of ['Add teaching material', 'Generate teaching material with AI', 'Add overall assessment', 'Edit', 'Remove draft']) await expect(topic.getByRole('button', { name, exact: true })).toHaveCount(0)
  await topic.locator('.instructor-sequence-item').filter({ hasText: 'Variables lesson' }).getByRole('button', { name: 'Open', exact: true }).click()
  const reader = page.getByRole('dialog', { name: 'Variables lesson', exact: true })
  await expect(reader).toContainText(message)
  await expect(reader.getByRole('button', { name: /Prepare draft revision|Save draft|Mark checked/ })).toHaveCount(0)
  await reader.getByRole('button', { name: 'Close course content' }).click()

  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=stream`)
  const stream = page.getByRole('region', { name: 'Week 1', exact: true })
  await expect(stream.getByText('Finished', { exact: true })).toBeVisible({ timeout: 20_000 })
  await stream.getByRole('button', { name: /Open topic Variables and named values/ }).click()
  const lesson = page.getByRole('dialog', { name: 'Variables and named values', exact: true })
  await expect(lesson).toContainText(message)
  for (const name of ['Add teaching material', 'Generate teaching material with AI', 'Add assessment', 'Generate assessment with AI']) await expect(lesson.getByRole('button', { name, exact: true })).toHaveCount(0)

  // An address kept from before the week finished opens no form.
  await page.goto(`${drafting}&week=1&topic=variables&add=material`)
  await expect(page.getByRole('form', { name: 'Add teaching material' })).toHaveCount(0)
  // "Change with AI" is not offered there, and its address says why nothing can be changed.
  await page.goto(`${drafting}&change=lesson`)
  const change = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  await expect(change).toContainText(message)
  await expect(change.getByRole('button', { name: 'Prepare preview' })).toHaveCount(0)
  await change.getByRole('button', { name: 'Close change with AI' }).click()
  await expect(change).toHaveCount(0)
  await expect(topic.getByRole('button', { name: 'Change with AI', exact: true })).toHaveCount(0)
  expect(fixture.commands.filter(row => row.action === 'workspace')).toEqual([])
  expect(fixture.forbidden).toEqual([])
})

test('a week that finishes while its editor is open refuses the save and keeps the entries', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  await fixture.useTermDates('2026-11-10T11:00:00+08:00')
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await expect(page.getByRole('button', { name: 'Edit Week 1', exact: true })).toBeEnabled({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Edit Week 1', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Edit Week 1' })
  await editor.getByLabel(/Learning outcomes/).first().fill('A different outcome.')
  // The page still shows the week as running; the database answers with the same sentence.
  await page.route('**/api/ai?action=workspace', route => route.request().method() === 'PUT' ? route.fulfill({ status: 400, json: { error: { code: 'WORKSPACE_INVALID', message } } }) : route.fallback())
  await editor.getByRole('button', { name: /Save/ }).click()
  await expect(page.getByRole('alert').filter({ hasText: message }).first()).toBeVisible()
  await expect(editor.getByLabel(/Learning outcomes/).first()).toHaveValue('A different outcome.')
  expect((fixture.getWorkspace() as any).syllabi[0].courseOutline[0].ilos).toBe('Explain named values.')
})

test('when every teaching week is finished, Drafting and Stream say why nothing can be drafted', async ({ page }) => {
  const fixture = await instructorCourseUI(page), reason = 'Every teaching week of this class is finished, so its content is locked.'
  await fixture.useTermDates('2026-12-08T11:00:00+08:00')
  // The examination week follows week 3 at once, so week 3 is finished too.
  fixture.records.deliverySchedules![0].windows.find(window => window.week === 9)!.opens_at = '2026-11-28T07:30:00+08:00'
  for (const tab of ['drafting', 'stream']) {
    await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=${tab}`)
    await expect(page.getByText(reason, { exact: true })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: /^Generate drafts/ })).toHaveCount(0)
  }
  expect(fixture.forbidden).toEqual([])
})

test('an earlier version of a finished week can be read and not restored', async ({ page }) => {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any, lesson = workspace.content.lesson
  lesson.versions = [{ id: 'first', savedAt: '2026-11-10T02:00:00.000Z', note: 'Before a change by AI', title: 'Variables lesson', content: { ...lesson.content, sections: [{ heading: 'Named values', body: 'The first wording of this lesson.' }] } }]
  fixture.setWorkspace(workspace)
  await fixture.useTermDates('2026-11-18T11:00:00+08:00')
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.getByRole('button', { name: 'Expand all', exact: true }).click({ timeout: 20_000 })
  const topic = page.locator('[data-week="1"] [data-topic="variables"]')
  if (await topic.getAttribute('open') === null) await topic.locator('summary').click()
  await topic.getByRole('button', { name: 'Earlier versions', exact: true }).click()
  const versions = page.getByRole('dialog', { name: 'Earlier versions', exact: true })
  await expect(versions).toContainText(message)
  await expect(versions.getByRole('button', { name: /^Restore/ })).toHaveCount(0)
  await versions.getByRole('button', { name: /^View the version of/ }).click()
  await expect(versions).toContainText('The first wording of this lesson.')
  await expect(versions.getByRole('button', { name: /^Restore/ })).toHaveCount(0)
})
