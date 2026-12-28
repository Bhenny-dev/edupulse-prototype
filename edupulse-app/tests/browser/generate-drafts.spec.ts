import { expect, test } from '@playwright/test'
import { draftQuote, holdTopicRequest, instructorCourseUI, routeTopicDrafts } from '../instructor-course-fixture'

test.setTimeout(120_000)
const made = (fixture: { getWorkspace: () => unknown }) => Object.entries((fixture.getWorkspace() as any).content).filter(([, item]: [string, any]) => item.week === 2).map(([id, item]: [string, any]) => ({ id, ...item }))

test('Generate drafts writes the material from the references, then the assessment from that material', async ({ page }) => {
  const fixture = await instructorCourseUI(page), requests = await routeTopicDrafts(page)
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.getByRole('button', { name: 'Generate drafts for Week 2', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Generate drafts', exact: true })
  await expect(dialog.getByLabel('Week', { exact: true })).toHaveValue('2')
  await expect(dialog.getByRole('list', { name: 'Topics to draft' })).toContainText('Needs teaching material and assessment')
  await dialog.getByLabel('Assessment type', { exact: true }).selectOption({ label: 'True or false' })
  await dialog.getByLabel('Questions per assessment').fill('12')
  await dialog.getByRole('button', { name: 'Generate drafts', exact: true }).click()
  await expect(dialog.getByRole('status').filter({ hasText: '2 drafts saved.' })).toBeVisible({ timeout: 60_000 })
  const [material, assessment] = ['material', 'assessment'].map(type => made(fixture).find(item => item.type === type)!)
  expect(material).toMatchObject({ status: 'draft', week: 2 })
  expect(assessment).toMatchObject({ status: 'draft', week: 2, content: { coverage: { materialIds: [material.id] } } })
  expect(assessment.content.questions).toHaveLength(12)
  expect(material.content.courseTopicId).toBe(assessment.content.courseTopicId)
  // The material request carries the syllabus topic; the question requests carry the saved material.
  expect(requests[0].courseContent ?? JSON.stringify(requests[0])).toContain('Functions and parameters')
  expect(requests.filter(request => request.questionCount).every(request => request.generatedTeaching.includes(draftQuote))).toBe(true)
  expect(requests.every(request => request.research !== 'web')).toBe(true)
  await dialog.getByRole('button', { name: 'Open teaching material', exact: true }).click()
  await expect(page.getByRole('dialog', { name: material.title, exact: true })).toBeVisible()
  await page.reload()
  await expect.poll(() => made(fixture).length).toBe(2)
  await expect(page.getByRole('button', { name: 'Generate drafts for Week 2', exact: true })).toHaveCount(0, { timeout: 20_000 })
  expect(fixture.forbidden).toEqual([])
})

test('Stream opens the same Generate drafts, and a topic without a usable reference asks before going on', async ({ page }) => {
  const fixture = await instructorCourseUI(page)
  const requests = await routeTopicDrafts(page, async request => request.questionCount || request.allowLimitedSources ? undefined : { status: 422, code: 'SOURCE_NOT_READY', message: 'No matching retained reference passage was available for this section.' })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=stream`)
  await page.getByRole('button', { name: 'Generate drafts', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Generate drafts', exact: true })
  await dialog.getByLabel('Week', { exact: true }).selectOption('2')
  await dialog.getByLabel('Assessments', { exact: true }).uncheck()
  await dialog.getByRole('button', { name: 'Generate drafts', exact: true }).click()
  const notice = dialog.getByRole('alert', { name: 'Not enough source context' })
  await expect(notice).toBeVisible({ timeout: 30_000 })
  expect(made(fixture)).toEqual([])
  await notice.getByRole('button', { name: 'Generate from what is available', exact: true }).click()
  await expect(dialog.getByRole('status').filter({ hasText: '1 draft saved.' })).toBeVisible({ timeout: 60_000 })
  expect(requests.at(-1).allowLimitedSources).toBe(true)
  expect(made(fixture).map(item => item.type)).toEqual(['material'])
})

test('stopping or a provider error keeps the saved draft and Try again writes only what is missing', async ({ page }) => {
  const fixture = await instructorCourseUI(page), held = holdTopicRequest()
  let fail = true
  const requests = await routeTopicDrafts(page, async request => {
    if (!request.questionCount || !fail) return
    await held.pending
    return { status: 502, code: 'MODEL_UNAVAILABLE', message: 'The model did not answer.' }
  })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.getByRole('button', { name: 'Generate drafts for Week 2', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Generate drafts', exact: true })
  await dialog.getByLabel('Assessment type', { exact: true }).selectOption({ label: 'True or false' })
  await dialog.getByLabel('Questions per assessment').fill('10')
  await dialog.getByRole('button', { name: 'Generate drafts', exact: true }).click()
  await expect.poll(() => made(fixture).map(item => item.type), { timeout: 60_000 }).toEqual(['material'])
  await expect(dialog.getByRole('button', { name: 'Stop generation', exact: true })).toBeVisible()
  held.release()
  await expect(dialog.getByRole('listitem').filter({ hasText: 'The model did not answer.' })).toBeVisible({ timeout: 30_000 })
  fail = false
  const written = requests.filter(request => !request.questionCount).length
  await dialog.getByRole('button', { name: 'Try again', exact: true }).click()
  await expect.poll(() => made(fixture).map(item => item.type).sort(), { timeout: 60_000 }).toEqual(['assessment', 'material'])
  expect(requests.filter(request => !request.questionCount)).toHaveLength(written)
})

test('Pulse drafts a week the same way and leaves finished weeks alone', async ({ page }) => {
  const fixture = await instructorCourseUI(page), requests = await routeTopicDrafts(page)
  await fixture.useTermDates('2026-11-18T11:00:00+08:00')
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Generate week 1 materials for IT 102')
  await pulse.getByRole('button', { name: 'Send', exact: true }).click()
  const card = pulse.getByRole('region', { name: 'Generate courseware', exact: true })
  await expect(card).toContainText('Week 1 is finished, so its topics, teaching materials and assessments can no longer be changed.')
  await expect(card.getByLabel('Week to generate').locator('option')).toHaveText(['Week 2', 'Week 3'])
  await expect(card).toContainText('This week still lacks 1 teaching material and 1 assessment.')
  await card.getByLabel('Assessments', { exact: true }).uncheck()
  await card.getByRole('button', { name: 'Generate Week 2 drafts', exact: true }).click()
  await expect(pulse.getByText('1 draft saved for your review')).toBeVisible({ timeout: 60_000 })
  const [material] = made(fixture)
  expect(material).toMatchObject({ type: 'material', status: 'draft', week: 2 })
  expect(material.content.courseTopicId).toBeTruthy()
  expect(requests).toHaveLength(1)
  expect((fixture.getWorkspace() as any).content.lesson.status).toBe('published')
})
