import { test, expect } from '../snapshots/fixtures'
import { workspaceRecoveryUI, causeWorkspaceSaveFailure, pendingExplanation } from '../workspace-recovery-fixture'
import { instructorCourseUI } from '../instructor-course-fixture'

test('save failures leave pages clear and can be backed up and retried from Settings', async ({ page }) => {
  const fixture = await workspaceRecoveryUI(page)
  await causeWorkspaceSaveFailure(page)
  await expect(page.getByTestId('workspace-save-state')).toContainText('Cloud save failed')
  await expect(page.locator('.workspace-status')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Retry save', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Export backup', exact: true })).toHaveCount(0)
  await expect(page.getByRole('alert').filter({ hasText: 'Cloud save failed' })).toHaveCount(0)
  await page.goto('/#/settings?tab=privacy')
  const recovery = page.getByRole('region', { name: 'Workspace save recovery', exact: true })
  await expect(recovery.getByRole('alert')).toContainText('Cloud save failed')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export workspace backup', exact: true }).click()
  const file = await (await download).path()
  const saved = JSON.parse(await (await import('node:fs/promises')).readFile(file!, 'utf8'))
  expect(saved.content['baseline-quiz'].content.questions[0].explanation).toBe(pendingExplanation)
  fixture.allowSave()
  await recovery.getByRole('button', { name: 'Retry save', exact: true }).click()
  await expect(page.getByTestId('workspace-save-state')).toHaveText('Saved')
  await expect(recovery).toHaveCount(0)
  expect(fixture.getSavedWorkspace().content['baseline-quiz'].content.questions[0].explanation).toBe(pendingExplanation)
})

test('Settings requires a backup before resolving a workspace conflict', async ({ page }) => {
  await workspaceRecoveryUI(page, true)
  await causeWorkspaceSaveFailure(page)
  await expect(page.getByTestId('workspace-save-state')).toContainText('newer workspace')
  await expect(page.locator('.workspace-status')).toHaveCount(0)
  await page.goto('/#/settings?tab=privacy')
  const latest = page.getByRole('button', { name: 'Load latest after export', exact: true })
  await expect(latest).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Retry save', exact: true })).toHaveCount(0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export workspace backup', exact: true }).click()
  await download
  await expect(latest).toBeEnabled()
  await latest.click()
  await expect(page.getByTestId('workspace-save-state')).toHaveText('Saved')
  await expect(page.getByRole('region', { name: 'Workspace save recovery', exact: true })).toHaveCount(0)
  await page.goto('/#/courseware?course=baseline-syllabus&week=1')
  await page.locator('[data-content-id="baseline-quiz"]').getByRole('button', { name: 'View', exact: true }).click()
  await expect(page.getByLabel('Question 1 explanation', { exact: true })).toHaveValue('A newer saved explanation from another instructor session.')
})

test('autosave sends only the edited item and does not read the class records again', async ({ page }) => {
  const fixture = await workspaceRecoveryUI(page, false, true)
  fixture.allowSave()
  const order: string[] = []
  page.on('request', request => { if (request.method() === 'GET' && request.url().includes('action=academic')) order.push('records'); if (request.method() === 'PUT' && request.url().includes('action=workspace')) order.push('save') })
  await causeWorkspaceSaveFailure(page)
  await expect.poll(() => fixture.saves.length).toBe(1)
  await expect(page.getByTestId('workspace-save-state')).toHaveText('Saved')
  const [sent] = fixture.saves
  expect(sent.data).toBeUndefined()
  expect(Object.keys(sent.patch.items)).toEqual(['baseline-quiz'])
  expect(sent.patch.set).toEqual({}); expect(sent.patch.remove).toEqual([])
  // The page reads the records when it opens. The confirmed draft save must not read them again.
  await page.waitForTimeout(1000)
  expect(order).toContain('records'); expect(order.at(-1)).toBe('save')
  await page.reload()
  await expect(page.getByTestId('workspace-save-state')).toHaveText('Saved')
  expect(fixture.getSavedWorkspace().content['baseline-quiz'].content.questions[0].explanation).toBe(pendingExplanation)
})

test('a save by button sends only the changed item, also when its answer is lost', async ({ page }) => {
  const fixture = await instructorCourseUI(page), sent: any[] = []
  let revision = 3, loseAnswer = false
  const first = fixture.getWorkspace() as any, questions = first.content.quiz.content.questions
  questions.push({ ...questions[2], id: 'q4', text: 'Variable statement 4' }); fixture.setWorkspace(first)
  await page.route(/\/api\/ai\?(?:known=\d+&)?action=workspace$/, async route => {
    const workspace = fixture.getWorkspace() as any
    if (route.request().method() === 'GET') {
      const unchanged = new URL(route.request().url()).searchParams.get('known') === String(revision)
      return route.fulfill({ json: { revision, data: unchanged ? null : workspace, mode: 'cloud', partialSave: true, ...(unchanged ? { unchanged } : {}) } })
    }
    const body = route.request().postDataJSON()
    sent.push(body); revision++
    fixture.setWorkspace(body.patch ? { ...workspace, ...body.patch.set, content: { ...workspace.content, ...body.patch.items } } : body.data)
    if (loseAnswer) { loseAnswer = false; return route.fulfill({ status: 504, json: { error: { code: 'TIMEOUT', message: 'The server did not confirm this request.' } } }) }
    return route.fulfill({ json: { revision, updated_at: '2027-01-01T00:00:00Z', mode: 'cloud', recordsChanged: false } })
  })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  const topic = page.locator('[data-topic="variables"]')
  await expect(topic).toBeVisible({ timeout: 20_000 })
  if (await topic.getAttribute('open') === null) await topic.locator('summary').click()
  const quiz = topic.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' })
  await quiz.getByRole('button', { name: 'Mark checked', exact: true }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0].data).toBeUndefined()
  expect(Object.keys(sent[0].patch.items)).toEqual(['quiz'])
  expect(sent[0].patch).toMatchObject({ set: {}, remove: [], items: { quiz: { status: 'checked' } } })
  await expect(quiz.getByRole('button', { name: 'Deliver to students', exact: true })).toBeVisible()
  // A save that arrived although its answer was lost is found by reading the workspace, not sent twice.
  await quiz.getByRole('button', { name: 'Change with AI', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Change with AI', exact: true })
  await dialog.getByRole('radio', { name: 'Remove', exact: true }).check()
  await dialog.getByRole('checkbox', { name: /^Question 1/ }).check()
  await dialog.getByRole('button', { name: 'Prepare preview', exact: true }).click()
  loseAnswer = true
  await dialog.getByRole('button', { name: 'Save change', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(sent).toHaveLength(2)
  expect(Object.keys(sent[1].patch.items)).toEqual(['quiz'])
  await page.reload()
  await expect(topic).toBeVisible({ timeout: 20_000 })
  expect((fixture.getWorkspace() as any).content.quiz.versions).toHaveLength(1)
})
