import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { makeRuledSyllabusPdf } from './fixtures'
import { instructorCourseUI } from './instructor-course-fixture'

export async function localSyllabusUI(page: Page) {
  const fixture = await instructorCourseUI(page)
  const bytes = makeRuledSyllabusPdf({ code: 'IT 102', title: 'Computer Programming 1', wordRange: true })
  const original = { name: 'IT-102-2.pdf', sha256: createHash('sha256').update(bytes).digest('hex'), base64: bytes.toString('base64') }
  const { base64: _bytes, ...file } = original
  const reference = { ...file, academicYear: '2025-2026' }
  const setReference = (available: boolean) => {
    const saved = fixture.getWorkspace() as any
    fixture.setWorkspace({ ...saved, syllabi: [{ ...fixture.syllabus,
      provenance: { populationVersion: 'academic-population-2026-11-25-scoped' },
      approvedFile: { name: 'IT-102-course-syllabus.pdf', approvalAttested: true },
      localSyllabusReference: available ? reference : undefined,
    }] })
  }
  setReference(true)
  let fail = false
  const requests: string[] = []
  await page.route(/\/api\/ai\?.*originalSyllabus=/, async route => {
    const query = new URL(route.request().url()).searchParams
    if (query.get('action') !== 'workspace' || query.get('originalSyllabus') !== fixture.syllabus.id || query.get('checksum') !== reference.sha256) {
      await route.fulfill({ status: 404, json: { error: { message: 'Unavailable file' } } })
      return
    }
    requests.push(route.request().method())
    if (fail) {
      await route.fulfill({ status: 503, json: { error: { message: 'The original syllabus could not be loaded. Try again.' } } })
      return
    }
    await route.fulfill({ json: original })
  })
  return { ...fixture, bytes, requests, setReference, setFail: (value: boolean) => { fail = value } }
}
