import { expect, type Page } from '@playwright/test'
import { instructorCourseUI } from '../instructor-course-fixture'
import { baselineUI } from '../baseline-fixture'
import { deliveredAssessmentUI } from '../delivered-assessment-fixture'

const folder = '../feature-documentation/system-manual/44-instructor-course-workspace'
export async function classStreamScene(page: Page, mobile = false) {
  await page.clock.setFixedTime(new Date('2026-11-18T11:00:00+08:00'))
  if (!mobile) await page.setViewportSize({ width: 1440, height: 1100 })
  const fixture = await instructorCourseUI(page)
  const course = fixture.records.courses[0]
  course.outline = [{ week: 1, contents: ['Earlier projected topic'] }]
  const material = fixture.records.publications[0]
  fixture.records.publications.push({ ...material, id: 'functions-delivered', week: 2, title: 'Tracing a function call', content: { ...material.content, courseItemId: 'functions-reading', courseTopicId: undefined, title: 'Tracing a function call' } })
  const coverage = { materialIds: ['lesson'] }
  const workspace = fixture.getWorkspace() as any
  const quiz = workspace.content.quiz
  const concept = { ...quiz.content, courseItemId: 'check', title: 'Assignment concept check', coverage }
  const reflection = { ...concept, courseItemId: 'reflection', title: 'Assignment reflection', assessmentRole: 'reflection' }
  workspace.content.check = { ...quiz, position: 1536, status: 'published', content: concept }
  workspace.content.reflection = { ...quiz, position: 1792, status: 'published', content: reflection }
  fixture.setWorkspace(workspace)
  fixture.records.publications.push({ ...material, id: '1-check', workspace_item_id: 'check', type: 'assessment', title: concept.title, content: { ...concept, courseTopicId: 'old-topic', teachingOrder: 2 } })
  fixture.records.publications.push({ ...material, id: '0-reflection', workspace_item_id: 'reflection', type: 'assessment', title: reflection.title, content: { ...reflection, courseTopicId: 'old-topic', teachingOrder: 1 } })
  const student = fixture.records.enrollments[0]
  fixture.records.attempts.push(
    { publication_id: '1-check', source_version: material.source_version, student_email: student.student_email, score: 2, max_score: 3, submitted_at: '2026-11-16T01:00:00Z' },
    { publication_id: '0-reflection', source_version: material.source_version, student_email: student.student_email, score: 0, max_score: 3, grading_status: 'pending_review', submitted_at: '2026-11-16T01:00:00Z' },
  )
  const post = { id: 'weekly-orientation', course_code: course.course_code, academic_year: '2026-2027', semester: '1st Semester', block: 'BSIT-1A', week: 1, placement: 'before' as const, title: 'Before the first class', body: 'Bring your notes for the worked example and concept check.', attachments: [], created_at: '2026-11-06T01:00:00Z', updated_at: '2026-11-06T01:00:00Z' }
  fixture.records.announcements = [post, { ...post, id: 'variable-reminder', title: 'Worked example reminder', body: 'Trace the value after each assignment.', topic_id: 'variables', placement: 'within' }]
  await page.goto(`/#/courseware?course=${fixture.syllabus.id}&tab=stream`)
  const latest = page.getByRole('region', { name: 'Week 2', exact: true })
  await expect(page.locator('.class-stream-week > header > h2').first()).toHaveText('Week 2')
  if (mobile) await latest.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${folder}/${mobile ? '17-stream-phone' : '16-stream'}.png`, animations: 'disabled' })
  await latest.getByRole('button', { expanded: false }).first().click()
  await expect(latest.getByRole('button', { name: 'Open Tracing a function call' })).toBeVisible()
  const week = page.getByRole('region', { name: 'Week 1', exact: true })
  await week.getByRole('button', { name: 'Variables and named values', exact: true }).click()
  const assessment = week.getByRole('button', { name: 'Open Assignment concept check' })
  await expect(assessment).toBeVisible()
  await expect(week.getByRole('article', { name: 'Worked example reminder' })).toBeVisible()
  const delivered = ['Variables lesson', 'Assignment concept check', 'Assignment reflection']
  const streamItems = week.getByRole('region', { name: 'Variables and named values' }).locator('.class-stream-item')
  await expect(streamItems.locator('h4')).toHaveText(['Variables lesson', 'True or false', 'True or false', 'True or false'])
  await expect(streamItems.nth(1)).toContainText(delivered[1])
  await expect(streamItems.nth(2)).toContainText(delivered[2])
  if (mobile) {
    await expect(week.getByRole('progressbar', { name: 'Material access for Variables lesson' })).toBeVisible()
    await streamItems.first().evaluate(item => {
      const body = item.closest('.page-modal-body')
      if (body) body.scrollTop += item.getBoundingClientRect().top - body.getBoundingClientRect().top - 72
    })
    await page.screenshot({ path: `${folder}/34-stream-progress-phone.png`, animations: 'disabled' })
  }
  if (!mobile) {
    await week.getByRole('button', { name: /Announce for Variables and named values/ }).click()
    const composer = page.getByRole('dialog', { name: 'New announcement' })
    await composer.getByLabel('Placement').selectOption('before')
    await composer.screenshot({ path: `${folder}/18-announcement-placement.png`, animations: 'disabled' })
    await composer.getByRole('button', { name: 'Cancel' }).click()
    await week.getByRole('button', { name: 'Actions for Variables lesson', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: 'Remove from delivery', exact: true })).toBeVisible()
    await page.screenshot({ path: `${folder}/33-stream-item-actions.png`, animations: 'disabled' })
    await page.keyboard.press('Escape')
    await week.getByRole('button', { name: 'Manage topic', exact: true }).click()
    const topic = page.locator('[data-topic="variables"]')
    await expect(topic.locator('.instructor-sequence-heading > strong')).toHaveText([...delivered, 'Variable check'])
    await page.screenshot({ path: `${folder}/21-shared-teaching-plan.png`, animations: 'disabled' })
    await page.getByRole('button', { name: 'Close teaching plan', exact: true }).click()
    const tabs = page.getByRole('navigation', { name: 'Class sections' })
    for (const [tab, file] of [['Scores', '30-class-score-matrix'], ['Teaching Material Access', '31-class-access-matrix'], ['Performance', '32-class-performance']]) {
      await tabs.getByRole('button', { name: tab, exact: true }).click()
      await expect(page.getByRole('region', { name: tab === 'Performance' ? 'Course performance' : tab, exact: true }).first()).toBeVisible()
      if (tab === 'Scores') {
        const scores = page.getByRole('region', { name: 'Scores table', exact: true }).getByRole('row', { name: /Synthetic learner/ })
        await expect(scores).toContainText('2 / 3')
        await expect(scores).toContainText('Pending review')
        await expect(scores).toContainText('67%')
      }
      await page.screenshot({ path: `${folder}/${file}.png`, animations: 'disabled' })
    }
  }
}

export async function studentAnnouncementScene(page: Page) {
  const { records } = await baselineUI(page, 'student')
  const course = records.courses[0], material = records.publications[0], quiz = records.publications[1]
  course.outline = [{ week: 1, contents: ['Variables and named values'], ilos: 'Describe how a variable stores a value.' }]
  material.content = { ...material.content, courseTopicId: 'week-1', courseItemId: 'variables-reading' }
  quiz.content = { ...quiz.content, courseTopicId: 'week-1', coverage: { materialIds: ['variables-reading'] } }
  const index = records.publications.indexOf(quiz)
  records.publications.splice(index, 1)
  records.publications.unshift(quiz)
  const post = { id: 'orientation', course_id: course.id, course_code: course.course_code, academic_year: '2026-2027', semester: '1st Semester', block: 'BSIT-1A', week: 1, placement: 'before' as const, title: 'Before the first class', body: 'Bring your notes for the worked example and concept check.', attachments: [], created_at: '2026-11-25T01:00:00Z', updated_at: '2026-11-25T01:00:00Z' }
  records.announcements = [post, { ...post, id: 'variable-reminder', title: 'Worked example reminder', body: 'Trace the value after each assignment.', topic_id: 'week-1', placement: 'within' }]
  await page.goto(`/#/courseware?course=${course.id}&studentTab=materials`)
  await expect(page.locator('#announcement-orientation + details.student-topic')).toBeVisible()
  await page.setViewportSize({ width: 1440, height: 1180 })
  const guide = '../feature-documentation/system-manual/41-student-learning'
  await page.screenshot({ path: `${guide}/10-teaching-materials-tab.png`, animations: 'disabled' })
  await page.locator('.student-subtopic summary').first().click()
  await expect(page.locator('.student-subtopic #announcement-variable-reminder')).toBeVisible()
  const topic = page.locator('.student-subtopic').filter({ has: page.locator('#announcement-variable-reminder') })
  await expect(topic.locator('.student-resource:not(.student-announcement) h3')).toHaveText(['Variables lesson', 'Multiple choice'])
  await expect(topic.locator('.student-resource-subtitle')).toHaveText('Variables quiz')
  await page.setViewportSize({ width: 1440, height: 1180 })
  await page.screenshot({ path: '../feature-documentation/system-manual/41-student-learning/12-placed-announcements.png', animations: 'disabled' })
  const tabs = page.getByRole('navigation', { name: 'Student course sections' })
  for (const [tab, file] of [['Scores', '11-assessments-tab'], ['Teaching Material Access', '16-course-material-access'], ['Performance', '17-course-performance']]) {
    await tabs.getByRole('button', { name: tab, exact: true }).click()
    await expect(page.getByRole('region', { name: tab === 'Performance' ? 'Course performance' : tab, exact: true }).first()).toBeVisible()
    await page.screenshot({ path: `${guide}/${file}.png`, animations: 'disabled' })
  }
}

export async function deliveredAssessmentScene(page: Page) {
  await page.setViewportSize({ width: 1440, height: 1050 })
  const fixture = await deliveredAssessmentUI(page, 'instructor')
  await page.goto('/#/courseware?course=baseline-syllabus&tab=stream')
  await page.getByRole('button', { name: 'Variables and named values', exact: true }).click()
  await page.getByRole('button', { name: 'Open ' + fixture.check.title, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: fixture.check.title })
  await dialog.getByLabel('Question 1: total', { exact: true }).check()
  await dialog.getByLabel('Question 2: False', { exact: true }).check()
  await expect(dialog.getByRole('button', { name: 'Check my answers' })).toBeEnabled()
  await page.screenshot({ path: folder + '/22-delivered-assessment-form.png', animations: 'disabled' })
  await dialog.getByRole('button', { name: 'Answer key', exact: true }).click()
  await expect(dialog.getByText('Correct answer: False', { exact: true })).toBeVisible()
  await page.screenshot({ path: folder + '/23-delivered-answer-key.png', animations: 'disabled' })
  await dialog.getByRole('button', { name: 'Student scores', exact: true }).click()
  await expect(dialog.getByRole('row', { name: /Ada Reyes/ })).toContainText('0/5')
  await expect(dialog.getByRole('row', { name: /Bea Santos/ })).toContainText('Awaiting marking')
  await page.screenshot({ path: folder + '/24-delivered-assessment-scores.png', animations: 'disabled' })
}

export async function matchingResponseScene(page: Page) {
  const fixture = await deliveredAssessmentUI(page, 'student')
  await page.goto('/#/assessment')
  await page.getByRole('button', { name: 'Open assessment', exact: true }).nth(1).click()
  const dialog = page.getByRole('dialog', { name: fixture.application.title })
  await dialog.getByRole('button', { name: 'Start assessment' }).click()
  await connectMatchingPairs(dialog, true)
  await page.screenshot({ path: '../feature-documentation/system-manual/41-student-learning/14-matching-response-phone.png', animations: 'disabled' })
}

async function connectMatchingPairs(dialog: ReturnType<Page['getByRole']>, mobile = false) {
  const pairs = dialog.getByRole('group', { name: 'Matching pairs' })
  await pairs.getByRole('button', { name: 'Question 1: Parameter', exact: true }).click()
  await pairs.getByRole('button', { name: 'Answer B: Names an input', exact: true }).click()
  await pairs.getByRole('button', { name: 'Question 2: Variable', exact: true }).click()
  await pairs.getByRole('button', { name: 'Answer A: Stores a value', exact: true }).click()
  await expect(pairs.locator('svg path')).toHaveCount(2)
  if (mobile) await pairs.evaluate(group => group.scrollIntoView({ block: 'center' }))
}

export async function instructorMatchingScene(page: Page) {
  await page.setViewportSize({ width: 1440, height: 980 })
  const fixture = await deliveredAssessmentUI(page, 'instructor')
  await page.goto('/#/courseware?course=baseline-syllabus&tab=stream')
  await page.getByRole('button', { name: 'Variables and named values', exact: true }).click()
  await page.getByRole('button', { name: 'Open ' + fixture.application.title, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: fixture.application.title, exact: true })
  await connectMatchingPairs(dialog)
  await page.mouse.move(30, 30)
  await page.screenshot({ path: folder + '/28-delivered-matching-form.png', animations: 'disabled' })
}
