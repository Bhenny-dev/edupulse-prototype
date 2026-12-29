import { expect } from './fixtures'
import type { Page } from '@playwright/test'
import { baselineUI } from '../baseline-fixture'
import { instructorCourseUI } from '../instructor-course-fixture'

const manual = '../feature-documentation/system-manual', next = { semester: '2nd Semester', academic_year: '2026-2027' }

async function shot(page: Page, path: string) {
  await expect(page.getByRole('status').filter({ hasText: 'You also have' })).toBeVisible()
  await expect(page.locator('.toast')).toHaveCount(0)
  await page.screenshot({ path: `${manual}/${path}`, animations: 'disabled' })
}

/** Instructor Home while the chosen semester is not the only one with classes. */
export async function instructorOtherTermScene(page: Page, name: string) {
  const fixture = await instructorCourseUI(page)
  for (const block of ['BSIT-3A', 'BSIT-3B']) fixture.records.institutional!.push({ kind: 'loads', record_key: `IT 305|${block}|2`, data: { CourseCode: 'IT 305', CourseTitle: 'Data mining', InstructorID: fixture.records.courses[0]!.instructor_id!, Block: block, Semester: next.semester, AcademicYear: next.academic_year } })
  await page.goto('/#/dashboard')
  await expect(page.locator('.academic-sync-status')).toHaveAttribute('data-records-state', 'ready')
  await shot(page, `44-instructor-course-workspace/${name}`)
}

/** Student Home in the same situation. */
export async function studentOtherTermScene(page: Page, name: string) {
  const fixture = await baselineUI(page, 'student')
  fixture.records.courses.push({ ...fixture.records.courses[0]!, id: 'next-term-course', course_code: 'IT 305', course_title: 'Data mining', ...next })
  await page.goto('/#/dashboard')
  await shot(page, `41-student-learning/${name}`)
}
