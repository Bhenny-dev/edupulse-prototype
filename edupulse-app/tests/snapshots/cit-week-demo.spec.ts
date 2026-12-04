import { readFile } from 'node:fs/promises'
import { expect, test } from './fixtures'

test('local CIT week demo with fictional course, block and syllabus', async ({ page }) => {
  const template = await readFile('scripts/cit-week-demo/template.html', 'utf8')
  const course = {
    code: 'DEMO 101', title: 'Sample computing course', blocks: ['Demo A', 'Demo B'],
    file: 'fictional-syllabus.pdf', url: 'https://example.invalid/fictional-syllabus.pdf',
    weeks: [
      { topic: 'Reading a campus data table', page: 2, outcome: 'Identify columns and explain what one row represents.', task: 'Sketch a table with three fictional equipment records.', topics: 'Tabular records: rows, fields and values.' },
      { topic: 'Checking a data summary', page: 3, outcome: 'Compare a count with its source rows.', task: 'Count the matching rows and explain the result.', topics: 'Recording a count and identifying the rows it describes.' },
    ],
  }
  await page.setContent(template.replace('__CIT_DEMO_DATA__', JSON.stringify({ courses: [course], skipped: ['DEMO 102'] })))
  await page.getByLabel('Class block', { exact: true }).selectOption('Demo B')
  await page.getByLabel('Week', { exact: true }).selectOption('1')
  await expect(page.getByRole('heading', { name: 'Checking a data summary' })).toBeVisible()
  await expect(page.getByText('Assessments: 2/2 answered')).toBeVisible()
  await page.getByRole('radio', { name: 'Checking a data summary' }).check()
  await page.getByRole('button', { name: 'Check practice answer' }).click()
  await expect(page.getByRole('status')).toContainText('1/1 · Correct')
  await expect(page.getByRole('link', { name: 'fictional-syllabus.pdf · original page 3' })).toBeVisible()
  await page.screenshot({ path: '../feature-documentation/system-manual/56-academic-population/37-local-cit-week-demo.png', fullPage: true, animations: 'disabled' })
})
