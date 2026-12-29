import { expect, type Page } from '@playwright/test'
import { instructorCourseUI } from '../instructor-course-fixture'
import { baselineUI } from '../baseline-fixture'
import { deliveredAssessmentUI } from '../delivered-assessment-fixture'
import { belowClassSections } from './instructor-course-generation-scenes'
import { passageKey } from '../../src/lib/rag/draftPassages'

const folder = '../feature-documentation/system-manual/44-instructor-course-workspace'
async function instructorStreamShot(target: Page | ReturnType<Page['locator']>, name: string) {
  if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
  await target.screenshot({ path: `${folder}/${name}.png`, animations: 'disabled' })
}

export async function classStreamScene(page: Page, mobile = false) {
  if (!mobile) await page.setViewportSize({ width: 1440, height: 1100 })
  const fixture = await instructorCourseUI(page)
  await fixture.useTermDates('2026-11-18T11:00:00+08:00')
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
  await expect(latest.getByRole('heading', { name: 'Functions and parameters' })).toBeVisible()
  if (mobile) await belowClassSections(latest)
  await instructorStreamShot(page, mobile ? '17-stream-phone' : '16-stream')
  const week = page.getByRole('region', { name: 'Week 1', exact: true })
  const summary = week.getByRole('region', { name: 'Variables and named values' })
  await expect(summary.getByRole('progressbar', { name: 'Teaching materials opened' })).toHaveAttribute('value', '1')
  await expect(summary.getByRole('progressbar', { name: 'Assessments submitted' })).toHaveAttribute('value', '2')
  await expect(week.getByRole('article', { name: 'Worked example reminder' })).toBeVisible()
  if (mobile) {
    await belowClassSections(summary)
    await instructorStreamShot(page, '34-stream-progress-phone')
  }
  // Adding to Week 1 needs the days before Week 2 opened.
  await page.clock.setFixedTime(new Date('2026-11-10T11:00:00+08:00'))
  await page.reload()
  if (!mobile) {
    await week.getByRole('button', { name: /Announce for Variables and named values/ }).click()
    const composer = page.getByRole('region', { name: 'New announcement', exact: true })
    await composer.getByLabel('Placement').selectOption('before')
    await instructorStreamShot(composer, '18-announcement-placement')
    await composer.getByRole('button', { name: 'Cancel' }).click()
  }
  await summary.getByRole('button', { name: /Open topic Variables and named values/ }).click()
  const topic = page.getByRole('dialog', { name: 'Variables and named values', exact: true })
  await expect(topic.getByRole('button', { name: 'Open Variables lesson' })).toBeVisible()
  if (!mobile) {
    await topic.getByRole('button', { name: 'Actions for Variables lesson', exact: true }).click()
    await expect(page.getByRole('menuitem', { name: 'Remove from delivery', exact: true })).toBeVisible()
    await instructorStreamShot(page, '33-stream-item-actions')
    await page.keyboard.press('Escape')
  }
  await topic.getByRole('button', { name: 'Assessments', exact: true }).click()
  await expect(topic.locator('.class-stream-item-title')).toHaveText(['Assignment concept check', 'Assignment reflection', 'Variable check'])
  if (!mobile) {
    await instructorStreamShot(page, '21-shared-teaching-plan')
    await topic.getByLabel('Per teaching material').selectOption('lesson')
    const upload = page.getByRole('dialog', { name: 'Add assessment', exact: true })
    await upload.getByLabel('Add as', { exact: true }).selectOption('file')
    await expect(upload.getByLabel('Include a submission bin')).toBeChecked()
    await instructorStreamShot(upload, '35-upload-assessment')
    await upload.getByRole('button', { name: 'Close content form' }).click()
    await page.route('**/api/ai?action=teaching-files', route => {
      if (route.request().postDataJSON().operation === 'download') return route.fulfill({ json: { url: 'https://files.example.invalid/example.html' } })
      return route.fulfill({ json: { bucket: 'edupulse-teaching-files', path: 'teacher/material/example.html', token: 'fixture' } })
    })
    await page.route('**/storage/v1/object/upload/sign/**', route => route.fulfill({ json: { Key: 'fixture' } }))
    const originalSource = '<main>\n  <h1>Variable assignment</h1>\n  <p>Trace the value after every assignment.</p>\n</main>'
    await page.route('https://files.example.invalid/example.html', route => route.fulfill({ body: originalSource, contentType: 'text/plain' }))
    await topic.getByRole('button', { name: 'Teaching materials', exact: true }).click()
    await topic.getByRole('button', { name: 'Add teaching material', exact: true }).click()
    const teachingForm = page.getByRole('dialog', { name: 'Add teaching material', exact: true })
    await teachingForm.getByLabel('Title').fill('Variable assignment example')
    await teachingForm.getByLabel('Add as').selectOption('file')
    await teachingForm.getByLabel('Teaching files').setInputFiles({ name: 'example.html', mimeType: 'text/html', buffer: Buffer.from(originalSource) })
    await teachingForm.getByRole('button', { name: 'Save material draft' }).click()
    const original = page.getByRole('dialog', { name: 'Variable assignment example', exact: true })
    await expect(original.getByRole('region', { name: 'Original file example.html' })).toContainText('Trace the value after every assignment.')
    await instructorStreamShot(original, '36-original-teaching-file')
    await original.getByRole('button', { name: 'Close course content' }).click()
    await topic.getByRole('button', { name: 'Close topic', exact: true }).click()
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
      await instructorStreamShot(page, file)
    }
  }
}

export async function studentAnnouncementScene(page: Page, mobile = false) {
  await page.clock.setFixedTime(new Date('2026-11-27T08:00:00+08:00'))
  const { records } = await baselineUI(page, 'student')
  const course = records.courses[0], material = records.publications[0], quiz = records.publications[1]
  course.outline = [{ week: 1, contents: ['Variables and named values'], ilos: 'Describe how a variable stores a value.' }]
  material.content = { ...material.content, courseTopicId: 'week-1', courseItemId: 'variables-reading' }
  quiz.content = { ...quiz.content, courseTopicId: 'week-1', coverage: { materialIds: ['variables-reading'] } }
  records.publications.push({ ...material, id: 'next-week-reading', week: 2, content: null, delivery_mode: 'block_schedule', delivery_open_at: '2026-11-30T02:00:00Z' })
  const index = records.publications.indexOf(quiz)
  records.publications.splice(index, 1)
  records.publications.unshift(quiz)
  const post = { id: 'orientation', course_id: course.id, course_code: course.course_code, academic_year: '2026-2027', semester: '1st Semester', block: 'BSIT-1A', week: 1, placement: 'before' as const, title: 'Before the first class', body: 'Bring your notes for the worked example and concept check.', attachments: [], created_at: '2026-11-25T01:00:00Z', updated_at: '2026-11-25T01:00:00Z' }
  records.announcements = [post, { ...post, id: 'variable-reminder', title: 'Worked example reminder', body: 'Trace the value after each assignment.', topic_id: 'week-1', placement: 'within' }]
  await page.goto(`/#/courseware?course=${course.id}&studentTab=materials`)
  if (!mobile) await page.setViewportSize({ width: 1440, height: 1180 })
  await expect(page.locator('#announcement-orientation + .class-stream-week')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Class assessments', exact: true })).toHaveCount(0)
  const guide = '../feature-documentation/system-manual/41-student-learning'
  const shot = async (name: string, fullPage = false) => {
    if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
    await page.screenshot({ path: `${guide}/${name}.png`, animations: 'disabled', fullPage, ...(name === '20-student-stream-phone' ? { scale: 'css' } : {}) })
  }
  const summary = page.getByRole('region', { name: 'Variables and named values', exact: true })
  await expect(summary.getByText('Worked example reminder', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Upcoming', exact: true })).toContainText('Week 2 opens')
  if (mobile) await page.setViewportSize({ width: 390, height: 1340 })
  await shot(mobile ? '20-student-stream-phone' : '10-teaching-materials-tab')
  if (mobile) await page.setViewportSize({ width: 390, height: 664 })
  else await shot('12-placed-announcements')
  await summary.getByRole('button', { name: /^Open topic/ }).click()
  const topic = page.getByRole('dialog', { name: 'Variables and named values', exact: true })
  await expect(topic.getByRole('heading', { level: 3 })).toHaveText(['Variables lesson'])
  if (!mobile) await shot('18-topic-teaching-materials')
  await topic.getByRole('button', { name: 'Assessments', exact: true }).click()
  await expect(topic.locator('.student-resource-subtitle')).toHaveText('Variables quiz')
  await shot(mobile ? '21-topic-assessments-phone' : '19-topic-assessments')
  await topic.getByRole('button', { name: 'Close topic', exact: true }).click()
  const tabs = page.getByRole('navigation', { name: 'Student course sections' })
  if (mobile) {
    await tabs.getByRole('button', { name: 'Performance', exact: true }).click()
    const performance = page.getByRole('region', { name: 'Course performance', exact: true })
    await expect(performance.getByRole('region', { name: 'Overall course progress' })).toBeVisible()
    await expect(performance.getByRole('progressbar', { name: 'Overall course progress' })).toBeVisible()
    await expect(performance).toContainText('Your material access')
    await expect(performance).toContainText('Your average score')
    expect(await performance.locator('h3, .class-result-summary dt').allTextContents()).toEqual(['Overall course progress', 'Your material access', 'Your average score'])
    await page.setViewportSize({ width: 390, height: 1050 })
    await shot('22-course-performance-phone', true)
    return
  }
  for (const [tab, file] of [['Scores', '11-assessments-tab'], ['Teaching Material Access', '16-course-material-access'], ['Performance', '17-course-performance']]) {
    await tabs.getByRole('button', { name: tab, exact: true }).click()
    const section = page.getByRole('region', { name: tab === 'Performance' ? 'Course performance' : tab, exact: true }).first()
    await expect(section).toBeVisible()
    if (tab === 'Performance') {
      await expect(section.getByRole('region', { name: 'Overall course progress' })).toBeVisible()
      await expect(section.getByRole('progressbar', { name: 'Overall course progress' })).toBeVisible()
      await expect(section).toContainText('Your material access')
      await expect(section).toContainText('Your average score')
      expect(await section.locator('h3, .class-result-summary dt').allTextContents()).toEqual(['Overall course progress', 'Your material access', 'Your average score'])
    }
    await shot(file)
  }
}

export async function deliveredAssessmentScene(page: Page) {
  await page.setViewportSize({ width: 1440, height: 1050 })
  const fixture = await deliveredAssessmentUI(page, 'instructor')
  const workspace = fixture.getWorkspace() as any, draft = workspace.content[fixture.check.id].content
  draft.ai = { passages: draft.questions.slice(0, 4).map((question: any) => ({ key: passageKey(question), title: 'Variables lesson', location: 'Named values', quote: 'A variable stores a value.', before: '', after: '' })) }
  fixture.setWorkspace(workspace)
  await page.goto('/#/courseware?course=baseline-syllabus&tab=stream')
  await page.getByRole('button', { name: /Open topic Variables and named values/ }).click()
  await page.getByRole('dialog', { name: 'Variables and named values', exact: true }).getByRole('button', { name: 'Assessments', exact: true }).click()
  await page.getByRole('button', { name: 'Open ' + fixture.check.title, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: fixture.check.title })
  await dialog.getByLabel('Question 1: total', { exact: true }).check()
  await dialog.getByLabel('Question 2: False', { exact: true }).check()
  await expect(dialog.getByRole('button', { name: 'Check my answers' })).toBeEnabled()
  await page.screenshot({ path: folder + '/22-delivered-assessment-form.png', animations: 'disabled' })
  await dialog.getByRole('button', { name: 'Answer key', exact: true }).click()
  await expect(dialog.getByText('Correct answer: False', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Source passage of question 1', exact: true })).toBeVisible()
  await page.screenshot({ path: folder + '/23-delivered-answer-key.png', animations: 'disabled' })
  await dialog.getByRole('button', { name: 'Student scores', exact: true }).click()
  await expect(dialog.getByRole('row', { name: /Ada Reyes/ })).toContainText('0/5')
  await expect(dialog.getByRole('row', { name: /Bea Santos/ })).toContainText('Awaiting marking')
  await page.screenshot({ path: folder + '/24-delivered-assessment-scores.png', animations: 'disabled' })
}

export async function matchingResponseScene(page: Page) {
  const fixture = await deliveredAssessmentUI(page, 'student')
  await page.goto('/#/courseware?course='+fixture.course.id+'&item='+fixture.application.id)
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
  await page.getByRole('button', { name: /Open topic Variables and named values/ }).click()
  await page.getByRole('dialog', { name: 'Variables and named values', exact: true }).getByRole('button', { name: 'Assessments', exact: true }).click()
  await page.getByRole('button', { name: 'Open ' + fixture.application.title, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: fixture.application.title, exact: true })
  await connectMatchingPairs(dialog)
  await page.mouse.move(30, 30)
  await page.screenshot({ path: folder + '/28-delivered-matching-form.png', animations: 'disabled' })
}
