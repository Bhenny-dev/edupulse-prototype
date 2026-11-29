import { expect, type Page } from '@playwright/test'
import { approvedLines, approvedPdf } from './approved-syllabus-fixture'
import { buildXls, classListRows } from './xls-fixture'

export const registrarLoad = {
  kind: 'loads', record_key: 'course:IT 202:teacher-b', data: { CourseCode: 'IT 202', CourseTitle: 'Network foundations', InstructorID: 'teacher-b', InstructorName: 'Morgan Sample Instructor', Block: '', LoadType: 'course', AcademicYear: '2026-2027', Semester: '1st Semester',
    SourceRows: [{ subject_code: 'IT 202 A', days: 'TTH', time: '7:30 - 10:00', room: 'A310', units: 3 }] as unknown as string },
}

export const registrarFileFor = (code = 'IT 202') => ({
  name: `${code} - 7 Class List Report.xls`, mimeType: 'application/vnd.ms-excel',
  buffer: Buffer.from(buildXls([{ name: `Class List for ${code} - 7`, rows: classListRows({ code, title: 'Network foundations', section: '7',
    meetings: [['Tue', '07:30 am', 'A310'], ['Thu', '07:30 am', 'A310']], faculty: 'INSTRUCTOR, Morgan Sample',
    students: [['EXAMPLE, CASEY', 'F', 'SYN-002'], ['EXAMPLE, RILEY', 'M', 'SYN-001'], ['LEAVER, DREW', 'F', 'SYN-009', 'Dropped']] }) }])),
})
export const registrarFile = registrarFileFor()

async function sendFile(page: Page, file: typeof registrarFile, message: string) {
  const pulse = page.getByRole('dialog', { name: 'Pulse', exact: true })
  if (!await pulse.isVisible()) await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  await pulse.locator('input[type="file"]').setInputFiles(file)
  await expect(pulse.locator('.connected-pulse-attachments')).toContainText(file.name)
  await pulse.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(message)
  await pulse.getByRole('button', { name: 'Send', exact: true }).click()
  return pulse
}

export async function registrarCard(page: Page) {
  const pulse = await sendFile(page, registrarFile, 'ad this clas lsit to its blok')
  const card = pulse.getByRole('region', { name: 'Registrar class lists' })
  await expect(card).toContainText('IT 202 - 7 (2 enrolled)')
  return { pulse, card }
}

export async function instructorRegistrarCard(page: Page) {
  const pulse = await sendFile(page, registrarFileFor('IT 201'), 'Registr this class lsit')
  const card = pulse.getByRole('region', { name: 'Register registrar class list' })
  await expect(card.getByLabel('Assigned block')).toContainText('IT 201 · BSIT-2A')
  await card.getByLabel('Assigned block').selectOption({ index: 1 })
  return card
}

export async function syllabusCard(page: Page, file = approvedPdf()) {
  const pulse = await sendFile(page, file, 'Uplaod my aproved sylabus')
  const card = pulse.getByRole('region', { name: 'Approved syllabus', exact: true }).last()
  await expect(card).toContainText('for IT 202')
  return { pulse, card }
}

export async function syllabusExtraction(page: Page) {
  await page.route('**/api/ai?action=extract', route => route.fulfill({ json: { kind: 'pdf', text: approvedLines.join('\n') } }))
}
