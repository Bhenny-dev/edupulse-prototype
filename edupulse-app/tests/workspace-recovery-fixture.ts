import type { Page } from '@playwright/test'
import { baselineUI, baselineWorkspace } from './baseline-fixture'

export const pendingExplanation = 'Pending instructor edit retained while the cloud save is unavailable.'
export async function workspaceRecoveryUI(page: Page, conflict = false, partialSave = false) {
  const fixture = await baselineUI(page)
  const preparedWorkspace = structuredClone(baselineWorkspace)
  preparedWorkspace.syllabi[0].status = 'drafted'
  // An account that has saved before; a first save always carries the whole document.
  let remote = preparedWorkspace, revision = partialSave ? 1 : 0, failing = true
  const saves: any[] = []
  await page.route(/\/api\/ai\?(?:known=\d+&)?action=workspace$/, async route => {
    if (route.request().method() === 'PUT') {
      if (failing) {
        if (conflict) {
          revision = 1
          remote = structuredClone(remote)
          remote.content['baseline-quiz'].content.questions[0].explanation = 'A newer saved explanation from another instructor session.'
        }
        return route.fulfill({ status: conflict ? 409 : 503, json: { error: {
          code: conflict ? 'WORKSPACE_CONFLICT' : 'WORKSPACE_UNAVAILABLE',
          message: conflict ? 'A newer workspace exists. Pending edits remain on this device. Export them before loading the latest copy.' : 'Cloud save failed. Your edits remain on this device; retry when connected.',
        } } })
      }
      const body = route.request().postDataJSON()
      if (body.revision !== revision) return route.fulfill({ status: 409, json: { error: { code: 'WORKSPACE_CONFLICT', message: 'A newer workspace exists.' } } })
      saves.push(body); revision++
      if (body.patch) {
        remote = { ...remote, ...body.patch.set, content: { ...remote.content, ...body.patch.items } }
        return route.fulfill({ json: { revision, updated_at: '2026-12-28T00:00:00Z', mode: 'cloud', recordsChanged: false } })
      }
      remote = body.data
    }
    if (route.request().method() === 'GET' && revision > 0
      && new URL(route.request().url()).searchParams.get('known') === String(revision)) {
      return route.fulfill({ json: { revision, data: null, mode: 'cloud', unchanged: true, partialSave } })
    }
    return route.fulfill({ json: { revision, data: remote, mode: 'cloud', partialSave } })
  })
  return { ...fixture, saves, allowSave: () => { failing = false }, getSavedWorkspace: () => remote }
}

export async function causeWorkspaceSaveFailure(page: Page) {
  await page.goto('/#/courseware?course=baseline-syllabus&week=1')
  // This scenario covers the unassigned Courseware editor's autosave journal.
  // Assigned syllabi use the class Drafting tab and its explicit save flow.
  await page.locator('[data-content-id="baseline-quiz"]').getByRole('button', { name: 'View', exact: true }).click()
  await page.getByLabel('Question 1 explanation', { exact: true }).fill(pendingExplanation)
  await page.getByRole('button', { name: 'Save Assessment', exact: true }).click()
}
