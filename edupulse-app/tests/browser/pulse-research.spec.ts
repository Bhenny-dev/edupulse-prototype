import { test, expect } from '@playwright/test'
import { baselineUI, baselineWorkspace } from '../baseline-fixture'

for (const restriction of ['without web research', 'only from the syllabus']) test(`Pulse week generation sends ${restriction} through the confirmation card to the API`, async ({ page }) => {
  const fixture = await baselineUI(page)
  fixture.setWorkspace(structuredClone(baselineWorkspace))
  let received: { research?: string; request?: string } | undefined
  await page.route('**/api/ai?action=courseware', async route => {
    received = route.request().postDataJSON()
    // The transport assertion needs no generated fixture or saved courseware.
    await route.fulfill({ status: 503, json: { error: { code: 'TEST_COMPLETE', message: 'Synthetic transport assertion complete.' } } })
  })
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
  const instruction = `Generate week 1 materials for IT 102 in Filipino with two worked examples, ${restriction}`
  await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(instruction)
  await pulse.getByRole('button', { name: 'Send', exact: true }).click()
  const card = pulse.getByRole('region', { name: 'Generate courseware', exact: true })
  await card.getByRole('button', { name: 'Generate Week 1 drafts', exact: true }).click()
  // This syllabus lists no reference. A request for the outline alone goes ahead; any other asks first.
  if (restriction === 'without web research') {
    await expect(card.getByRole('alert')).toContainText('Add and retain a readable reference')
    expect(received).toBeUndefined()
    await card.getByRole('button', { name: 'Generate from what is available', exact: true }).click()
  }
  await expect(card.getByRole('alert')).toContainText('Synthetic transport assertion complete.')
  expect(received?.research).toBe('sources')
  expect(received?.request).toContain(instruction)
})
