import { expect, type Page } from '@playwright/test'
import { accountSupportUI, supportAccounts } from './account-support-fixture'
import { deanRecordData } from './dean-records-data'
import type { AcademicData } from '../src/components/academic/academicData'

const retryMessage = 'Academic records could not be loaded completely. Retry with the selected Admin view.'

export async function managementSupportScene(page: Page, role: 'dean' | 'associate_dean', shot = async (_scene: string) => {}) {
  const title = role === 'dean' ? 'Dean' : 'Program Coordinator'
  const subject = supportAccounts.find(account => account.role === role)!
  const fixture = await accountSupportUI(page)
  const records = deanRecordData()
  records.deliveryParticipation = [
    {publication_id:'p1',block:'bsit-1a',expected:2,completed:1},
    {publication_id:'p2',block:'bsit-1a',expected:2,completed:2},
  ]
  const directory = { instructors: [{ id: 'teacher-a', name: 'Alex Sample Instructor', status: 'active', email: 'teacher@example.invalid' }], students: [] as { id: string; student_number: string; name: string; email: string; status: string }[], irregular: [] }
  const institutional: NonNullable<AcademicData['institutional']> = [
    { kind: 'course_terms', record_key: 'IT 102|1st Semester|2026-2027', data: { CourseCode: 'IT 102', CourseTitle: 'Programming foundations', Units: '3', AcademicYear: '2026-2027', Semester: '1st Semester' } },
    { kind: 'loads', record_key: 'course:IT 102:teacher-a', data: { CourseCode: 'IT 102', InstructorID: 'teacher-a', InstructorName: 'Alex Sample Instructor', LoadType: 'course', AcademicYear: '2026-2027', Semester: '1st Semester' } },
  ]
  let unavailable = true
  const requestedTerms: (string | undefined)[] = []
  const requestedViews: (string | undefined)[] = []
  let holdRecovery = false
  let releaseRecovery!: () => void
  const recovery = new Promise<void>(resolve => { releaseRecovery = resolve })
  await page.route('**/api/ai?action=academic', async route => {
    if (route.request().method() !== 'GET' || route.request().headers()['x-edupulse-subject'] !== subject.id) return route.fallback()
    requestedTerms.push(route.request().headers()['x-edupulse-management-term'])
    requestedViews.push(route.request().headers()['x-edupulse-academic-view'])
    if (unavailable) return route.fulfill({ status: 503, json: { error: { code: 'ACADEMIC_UNAVAILABLE', message: retryMessage } } })
    if (holdRecovery) await recovery
    return route.fulfill({ json: { ...records, institutional, directory, ...(role === 'associate_dean' ? { attempts: [], accesses: [] } : {}) } })
  })

  await page.goto('/#/dashboard')
  await page.locator('section.card').filter({ has: page.getByRole('heading', { name: 'Role coverage', exact: true }) })
    .getByText(title, { exact: true }).locator('..').getByRole('button', { name: 'Open view', exact: true }).click()
  await page.getByRole('button', { name: 'View ' + subject.name, exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText(retryMessage)
  await expect(page.getByLabel('Switch admin view', { exact: true })).toHaveText('Admin · ' + title)
  const retry = page.getByRole('button', { name: 'Retry connection', exact: true })
  await expect(retry).toBeVisible()
  holdRecovery = true
  unavailable = false
  try { await retry.click() } finally { holdRecovery = false; releaseRecovery() }

  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  const courseTable = page.getByRole('region', { name: 'Loaded courses and instructor loads', exact: true })
  const courseRow = courseTable.getByRole('row').filter({ hasText: 'IT 102' })
  await expect(courseRow).toContainText('Alex Sample Instructor')
  await expect(courseRow).toContainText('Programming foundations')
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', subject.name)
  const savedPath = page.url()
  const writes = () => fixture.calls.filter(call => call.method === 'POST' && ['support', 'academic', 'workspace'].includes(call.action))
  const previousWrites = writes().length
  await page.reload()
  await expect(courseRow).toBeVisible()
  await expect(page).toHaveURL(savedPath)
  await expect(page.getByLabel('Switch admin view', { exact: true })).toHaveText('Admin · ' + title)
  expect(writes()).toHaveLength(previousWrites)
  expect(new Set(requestedTerms)).toEqual(new Set(['2026-2027|1st Semester']))
  expect(fixture.calls.some(call => call.action === 'support' && call.method === 'GET' && call.lookupSubject === subject.id)).toBe(true)
  await shot(role === 'dean' ? 'admin-dean-dashboard' : 'admin-coordinator-dashboard')
  await page.goto('/#/schedule')
  await expect(page.getByRole('heading', { name: 'Schedule', exact: true })).toBeVisible()
  await expect.poll(() => requestedViews.at(-1)).toBe('schedule')
  expect(requestedTerms.at(-1)).toBe('2026-2027|1st Semester')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Schedule', exact: true })).toBeVisible()
  await page.goto('/#/syllabi-delivery')
  await expect(page.getByRole('heading', { name: 'Syllabi & Delivery', exact: true })).toBeVisible()
  await expect.poll(() => requestedViews.at(-1)).toBe('delivery')
  expect(requestedTerms.at(-1)).toBe('2026-2027|1st Semester')
  const delivery = page.getByRole('region', { name: 'Course delivery progress', exact: true })
  await expect(delivery.getByRole('row').filter({hasText:'IT 102'})).toContainText('3 of 4')
  await expect(delivery.getByRole('columnheader', {name:/Score|Grade/i})).toHaveCount(0)
  await page.reload()
  await expect(delivery.getByRole('row').filter({hasText:'IT 102'})).toContainText('3 of 4')
  expect(writes()).toHaveLength(previousWrites)
  await expect(page.getByLabel('Switch admin view', { exact: true })).toHaveText('Admin · ' + title)
  await page.goto(savedPath)
  return { fixture, subject, directory, institutional }
}
