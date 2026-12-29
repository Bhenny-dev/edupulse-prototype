import { expect, type Page } from '@playwright/test'
import { approvedDocx, approvedLines } from './approved-syllabus-fixture'
import { instructorCourseUI } from './instructor-course-fixture'

export async function approvedCourseUI(page: Page, status = 'approved_uploaded') {
  const fixture = await instructorCourseUI(page)
  const syllabus = { ...fixture.syllabus, status }
  const draft = { ...syllabus, id: 'newer-repository-draft', status: 'drafted', lastUpdated: '2026-11-25T00:00:00Z', courseOutline: [{ week: 1, contents: ['Unapproved repository topic'], ilos: 'Draft only.' }] }
  fixture.setWorkspace({ ...fixture.getWorkspace(), syllabi: [draft, syllabus] })
  await page.goto('/#/dashboard?course=IT%20102&tab=materials')
  await expect(page.getByRole('heading', { name: /^Week 1/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Upload syllabi', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Continue editing draft', exact: true })).toHaveCount(0)
  await expect(page.getByText(/Open a topic to add its teaching materials/)).toHaveCount(0)
  await expect(page.getByText(/Copies are private to your account/)).toHaveCount(0)
  await expect(page.getByText('Unapproved repository topic', { exact: true })).toHaveCount(0)
  return { ...fixture, syllabus }
}

const uploaded = { open: 'Variables in practice', book: 'Structured programming handbook', closed: 'Loops explained' }
/** Uploads the approved syllabus of IT 201 in its class. It lists a page that can be read, a book and a page that cannot be opened;
 * the reading waits at the second reference until `release` is called. */
export async function uploadApprovedCourse(page: Page) {
  const fixture = await instructorCourseUI(page)
  let release = () => {}
  const waiting = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/ai?action=syllabus-sources', async route => {
    const command = route.request().postDataJSON()
    if (command.operation === 'index') return route.fulfill({ json: { indexed: true, documentId: 'reference', duplicate: false, chunks: 1, searchMode: 'keyword' } })
    const title = command.references[0].title
    if (command.operation === 'read' && title.startsWith(uploaded.open)) await waiting
    if (command.operation === 'read' && title.startsWith(uploaded.closed)) return route.fulfill({ status: 400, json: { error: { code: 'SOURCE_HTTP', message: 'The page could not be opened.' } } }).catch(() => {})
    return route.fulfill({ json: { sources: command.references.map((reference: any) => ({ key: reference.title, reference, ...(command.operation === 'list' ? { status: reference.url ? 'unread' : 'attachment-needed' }
      : { status: 'retained', metadataOnly: reference.title.startsWith(uploaded.book), snapshot: { id: '99999999-0000-4000-8000-000000000001', reference, versions: 1, status: 'retained', name: 'source.txt', mime: 'text/plain', sha256: 'a'.repeat(64), truncated: false, created_at: '2026-12-29T00:00:00Z' } }) })) } }).catch(() => {})
  })
  const lines = approvedLines.slice(0, -1).map(line => line.replace('IT 202', 'IT 201').replace('Fundamentals of Networking', 'Algorithms').replace('2nd Semester', '1st Semester'))
  await page.goto('/#/dashboard')
  await page.locator('.instructor-course-card').filter({ hasText: 'IT 201' }).click()
  await page.getByRole('button', { name: 'Upload approved syllabus', exact: true }).click()
  await page.getByLabel('Upload approved syllabus PDF or DOCX', { exact: true }).setInputFiles(await approvedDocx([...lines,
    `${uploaded.open} https://example.org/variables`, `${uploaded.book}; Synthetic author; 2026; Test publisher`, `${uploaded.closed} https://example.org/loops`]))
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Use syllabus for course', exact: true }).click()
  return { fixture, release, notice: page.getByRole('region', { name: 'Syllabus references', exact: true }) }
}
