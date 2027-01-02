import { test, expect, type Page } from '@playwright/test'
import { draftQuote, holdTopicRequest, instructorCourseUI, routeContentChanges, routeTopicAssessmentBatches, routeTopicDrafts } from '../instructor-course-fixture'
import { ADMIN_ACTOR_ID, adminReloadUI } from '../admin-reload-fixture'
import { navigationUI } from '../pulse-navigation-fixture'

// UI transport only: announcements are answered here as the database function answers them (tests/class-codes.test.ts exercises the SQL).
async function answerAnnouncements(page: Page, records: any) {
  const posts: any[] = []
  records.announcements = []
  await page.route('**/api/ai?action=academic', async route => {
    const body = route.request().method() === 'POST' ? route.request().postDataJSON() : null
    if (body?.operation !== 'announcement') return route.fallback()
    posts.push(body.command)
    const now = new Date().toISOString(), saved = { id: crypto.randomUUID(), week: null, topic_id: null, placement: 'within', block: null, ...body.command, created_at: now, updated_at: now }
    records.announcements = [saved, ...records.announcements]
    return route.fulfill({ json: saved })
  })
  return posts
}
async function classUI(page: Page) {
  const fixture = await instructorCourseUI(page), posts = await answerAnnouncements(page, fixture.records)
  const saved = () => fixture.getWorkspace() as any
  return { ...fixture, posts, saved, item: (id: string) => saved().content[id], saves: () => fixture.commands.filter(command => command.action === 'workspace').length }
}
async function openPulse(page: Page) {
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  return page.getByRole('dialog', { name: 'Pulse', exact: true })
}
async function say(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(text)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
}

test.setTimeout(90_000)

test('checking and delivering from the chat show what will change, and only the card’s button saves', async ({ page }) => {
  const fixture = await classUI(page)
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Publish the IT 102 week 1 quiz')
  const card = pulse.getByRole('form', { name: 'Deliver to students' })
  await expect(card).toContainText('Variable check')
  await expect(card).toContainText('IT 102 · Week 1 · Assessment')
  await expect(card).toContainText('Mark it checked first.')
  // Typing yes points at the card; it never confirms.
  await say(page, 'yes')
  await expect(pulse).toContainText('Review the card above and press its confirm button to apply it.')
  expect(fixture.item('quiz').status).toBe('draft')
  await card.getByRole('button', { name: 'Mark checked' }).click()
  await expect(card).toContainText('Marked checked.')
  await expect(card).toContainText('This week opens for each block at its scheduled class start.')
  await expect(card).toContainText('BSIT-1A open since')
  await expect(card.getByRole('button', { name: 'Confirm' })).toBeFocused()
  expect(fixture.item('quiz').status).toBe('checked')
  await card.getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Variable check Checked course content delivered using the block-section schedules.')
  expect(fixture.item('quiz').status).toBe('published')
  expect(fixture.forbidden).toEqual([])
  await page.reload()
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.locator('[data-topic="variables"] summary').click()
  await expect(page.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' })).toContainText('Delivered')
})

test('hiding, a revision and new dates follow the rules of the class page', async ({ page }) => {
  const fixture = await classUI(page)
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  const pulse = await openPulse(page)
  await say(page, 'Hide the week 1 material')
  const hide = pulse.getByRole('form', { name: 'Remove from delivery' })
  await expect(hide).toContainText('Variables lesson will be hidden from students. Recorded scores and reading history stay saved.')
  await hide.getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Item removed from delivery.')
  expect(fixture.item('lesson').status).toBe('hidden')
  await say(page, 'Set the deadline of the week 1 material to January 20 at 5 PM')
  const settings = pulse.getByRole('form', { name: 'Delivery settings' })
  await expect(settings).toContainText('Prepare a draft revision first.')
  await expect(settings).toContainText('Variables lesson will be unavailable to students while you revise and check it.')
  await settings.getByRole('button', { name: 'Prepare draft revision' }).click()
  await expect(settings).toContainText('Due at')
  await expect(settings).toContainText('not set')
  await expect(settings).toContainText('5:00 PM')
  // The home page styles the list items in Pulse's cards; old and new dates are still one plain line each.
  await expect(settings.getByRole('listitem').first()).toHaveCSS('display', 'block')
  await expect(settings.getByRole('listitem').first()).toHaveCSS('font-weight', '400')
  await expect(settings).toContainText('A block’s class window can close it earlier.')
  expect(fixture.item('lesson').status).toBe('draft')
  expect(fixture.item('lesson').dueAt).toBeUndefined()
  await settings.getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Delivery settings saved.')
  const due = new Date(fixture.item('lesson').dueAt)
  expect([due.getMonth(), due.getDate(), due.getHours()]).toEqual([0, 20, 17])
  await say(page, 'Remove the week 1 lesson')
  await pulse.getByRole('form', { name: 'Remove draft' }).getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Draft removed.')
  expect(fixture.item('lesson')).toBeUndefined()
})

test('a deadline before the week opens is named in the card and in the dialog', async ({ page }) => {
  const fixture = await classUI(page), opens = new Date(Date.now() + 400 * 86_400_000).toISOString()
  fixture.records.deliverySchedules![0].windows.find(window => window.week === 1)!.opens_at = opens
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=announcements`)
  const pulse = await openPulse(page), warning = /This deadline comes before the week opens: BSIT-1A opens .+\. Students there could not open it in time\./
  await say(page, 'Set the deadline of the week 1 quiz to tomorrow at 5 PM')
  const settings = pulse.getByRole('form', { name: 'Delivery settings' })
  await expect(settings).toContainText(warning)
  // It is a warning: the instructor may still save, or set the opening first.
  await expect(settings.getByRole('button', { name: 'Confirm' })).toBeEnabled()
  await settings.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  await page.getByRole('button', { name: 'Open topic Variables and named values, Week 1', exact: true }).click()
  await page.getByRole('dialog', { name: 'Variables and named values' }).getByRole('button', { name: 'Assessments', exact: true }).click()
  await page.getByRole('button', { name: 'Actions for Variable check', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Delivery settings', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Set delivery' })
  await expect(dialog).not.toContainText('This deadline comes before the week opens')
  const local = (iso: number) => new Date(iso - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
  await dialog.getByLabel('Due at').fill(local(Date.now() + 86_400_000))
  await expect(dialog).toContainText(warning)
  await dialog.getByLabel('Due at').fill(local(Date.now() + 420 * 86_400_000))
  await expect(dialog).not.toContainText('This deadline comes before the week opens')
  // An own release time opens it earlier, so the block's week no longer counts.
  await dialog.getByLabel('Due at').fill(local(Date.now() + 2 * 86_400_000))
  await dialog.getByLabel('Release at').fill(local(Date.now() + 86_400_000))
  await expect(dialog).not.toContainText('This deadline comes before the week opens')
})

test('an announcement and a new teaching week are completed in their cards', async ({ page }) => {
  const fixture = await classUI(page)
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Announce to IT 102 block A that our next meeting is online')
  const post = pulse.getByRole('form', { name: 'Post announcement' })
  await expect(post.getByLabel('Title')).toHaveValue('Our next meeting is online')
  await expect(post.getByLabel('For')).toHaveValue('BSIT-1A')
  await post.getByLabel('Message').fill('Our next meeting is online. Join at 8 AM.')
  await post.getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Announcement posted.')
  expect(fixture.posts).toMatchObject([{ action: 'save', course_code: 'IT 102', block: 'BSIT-1A', title: 'Our next meeting is online', body: 'Our next meeting is online. Join at 8 AM.' }])
  // The posted card stays posted when the panel is closed and opened again.
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  await openPulse(page)
  await expect(pulse).toContainText('Announcement posted.')
  await expect(post).toHaveCount(0)
  await say(page, 'Add a week to IT 102 about file handling')
  const week = pulse.getByRole('form', { name: 'Add teaching week' })
  await expect(week.getByLabel('Topic title')).toHaveValue('File handling')
  await expect(week.getByRole('combobox', { name: 'Week' })).toHaveValue('4')
  await week.getByRole('button', { name: 'Confirm' }).click()
  expect(fixture.saves(), 'learning outcomes are asked for first').toBe(0)
  await week.getByLabel('Learning outcomes').fill('Read and write text files.')
  await week.getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Week 4 of IT 102 saved.')
  expect(fixture.saved().syllabi[0].courseOutline.find((row: any) => row.week === 4)).toMatchObject({ contents: ['File handling'], ilos: 'Read and write text files.' })
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=stream`)
  await page.reload()
  await expect(page.getByRole('article').filter({ hasText: 'Join at 8 AM.' })).toBeVisible()
})

test('cards stay readable in dark mode, and a long choice wraps inside its card', async ({ page }) => {
  const fixture = await classUI(page), workspace = fixture.getWorkspace() as any, { quiz } = workspace.content
  const title = 'Designing a useful solution for a small store: reading and worked example with questions'
  workspace.content.second = { ...quiz, content: { ...quiz.content, title, courseItemId: 'second' } }
  fixture.setWorkspace(workspace)
  await page.addInitScript(() => localStorage.setItem('edupulse-dark-mode', 'true'))
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Mark the IT 102 week 1 quiz checked')
  const ask = pulse.getByRole('region', { name: 'Class command' }), choice = ask.getByRole('button', { name: new RegExp(title) })
  const [card, button] = [(await ask.boundingBox())!, (await choice.boundingBox())!]
  expect(button.x + button.width).toBeLessThanOrEqual(card.x + card.width)
  await ask.getByRole('button', { name: /^Variable check/ }).click()
  const light = await pulse.getByRole('form', { name: 'Mark checked' }).locator('header').evaluate(element => getComputedStyle(element).color.match(/\d+/g)!.map(Number).slice(0, 3))
  expect(Math.min(...light)).toBeGreaterThan(140)
})

test('Cancel saves nothing, a missing class is asked for, and a failed save says so', async ({ page }) => {
  const fixture = await classUI(page)
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Mark the week 1 quiz checked')
  const choice = pulse.getByRole('region', { name: 'Class command' })
  await expect(choice).toContainText('Which class?')
  await choice.getByRole('button', { name: /^IT 102/ }).click()
  const card = pulse.getByRole('form', { name: 'Mark checked' })
  await expect(card).toContainText('3 questions')
  await expect(card).toContainText('No source was recorded for its questions.')
  await card.getByRole('button', { name: 'Cancel' }).click()
  await expect(pulse).toContainText('Cancelled. Nothing was changed.')
  expect(fixture.saves()).toBe(0)
  await say(page, 'Mark the IT 102 week 2 quiz checked')
  await expect(pulse).toContainText('IT 102 week 2 has no assessment yet.')
  await pulse.getByRole('button', { name: 'Generate drafts' }).click()
  await expect(pulse.getByRole('region', { name: 'Generate courseware' }).getByLabel('Week to generate')).toHaveValue('2')
  fixture.failSave(true)
  await say(page, 'Mark the IT 102 week 1 quiz checked')
  await card.getByRole('button', { name: 'Confirm' }).click()
  await expect(card.getByRole('alert')).toBeVisible()
  expect(fixture.item('quiz').status).toBe('draft')
})

const harder = { sourceQuote: 'Assignment updates the stored value.', text: 'Assignment updates the value a variable stores.', explanation: 'Assignment replaces the stored value with a new one.' }
/** The week 1 quiz with a fourth question, so one can be removed. */
function longerQuiz(fixture: Awaited<ReturnType<typeof classUI>>) {
  const workspace = fixture.saved(), quiz = workspace.content.quiz.content
  quiz.questions = [1, 2, 3, 4].map(n => ({ ...quiz.questions[0], id: `q${n}`, text: `Variable statement ${n}`, explanation: `Statement ${n} is true.` })); quiz.totalPoints = 4
  fixture.setWorkspace(workspace)
}

test('questions are changed, added and removed from the chat, and each change is compared before it is saved', async ({ page }) => {
  const fixture = await classUI(page), requests = await routeContentChanges(page, async () => [harder]), counts = await routeTopicAssessmentBatches(page)
  longerQuiz(fixture)
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Make question 2 of the IT 102 week 1 quiz harder')
  const change = pulse.getByRole('region', { name: 'Change with AI' })
  await expect(change).toContainText('IT 102 · Week 1 · Assessment · question 2')
  await expect(change.getByRole('group', { name: 'Question 2 before the change' })).toContainText('Variable statement 2')
  const after = change.getByRole('group', { name: 'Question 2 after the change' })
  await expect(after).toContainText(harder.text)
  await expect(after.getByRole('listitem').first()).toHaveCSS('display', 'list-item')
  await after.getByRole('button', { name: 'Source passage of question 2 after the change' }).click()
  const source = page.getByRole('dialog', { name: 'Source of question 2 after the change' })
  await expect(source.locator('mark')).toHaveText(harder.sourceQuote)
  await source.getByRole('button', { name: 'Close source passage' }).click()
  await say(page, 'yes')
  await expect(pulse).toContainText('Review the card above and press its confirm button to apply it.')
  expect(fixture.saves()).toBe(0)
  await change.getByRole('button', { name: 'Save change' }).click()
  await expect(pulse).toContainText('Variable check Change saved as a draft. Check it before you deliver it.')
  expect(fixture.item('quiz')).toMatchObject({ status: 'draft', content: { questions: [{}, { id: 'q2', text: harder.text }, {}, {}] }, versions: [{ note: 'Before your change to question 2' }] })
  expect(requests).toHaveLength(1)
  expect(requests[0]).toMatchObject({ message: 'Make question 2 of the IT 102 week 1 quiz harder', change: { command: 'rewrite', list: 'questions', targets: [1] }, grounding: { kind: 'teaching' } })

  await say(page, 'Add 2 questions to the IT 102 week 1 quiz')
  const add = pulse.getByRole('region', { name: 'Add with AI' })
  await expect(add).toContainText('2 new questions')
  await expect(add.getByRole('group', { name: 'Question 6 after the change' })).toContainText('Batch 1 item 2')
  await add.getByRole('button', { name: 'Save change' }).click()
  await expect.poll(() => fixture.item('quiz').content.questions.length).toBe(6)
  expect(counts).toEqual([3])

  await say(page, 'Remove question 5 of the IT 102 week 1 quiz')
  const remove = pulse.getByRole('region', { name: 'Remove from this item' })
  await expect(remove.getByRole('region', { name: 'Question 5' })).toContainText('will be removed')
  await expect(remove.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await remove.getByRole('button', { name: 'Save change' }).click()
  await expect.poll(() => fixture.item('quiz').content.questions.map((question: any) => question.id)).toEqual(['q1', 'q2', 'q3', 'q4', 'q6'])
  expect(requests).toHaveLength(1)
})

test('a delivered material is written again from the chat, also while the panel is closed, and replaced only on request', async ({ page }) => {
  const fixture = await classUI(page), held = holdTopicRequest(), requests = await routeTopicDrafts(page, async () => { await held.pending }), title = fixture.item('lesson').content.title
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Regenerate the IT 102 week 1 material')
  const card = pulse.getByRole('region', { name: 'Write it all again' })
  await expect(card).toContainText(/About \d+ AI requests?\. You compare before and after, and nothing is saved until you save it\./)
  expect(requests).toHaveLength(0)
  await card.getByRole('button', { name: 'Start' }).click()
  await expect(card.getByRole('button', { name: 'Stop' })).toBeFocused()
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  held.release()
  await openPulse(page)
  await expect(card).toContainText(/The new version has \d+ sections?\./, { timeout: 20_000 })
  await expect(card).toContainText(`${title} will be unavailable to students while you revise and check it.`)
  await expect(card).toContainText('Written from this material: Variable check.')
  await card.getByRole('button', { name: 'Compare before and after' }).click()
  const compare = page.getByRole('dialog', { name: 'Before and after' })
  await expect(compare.getByRole('heading', { name: 'Variables and named values' }).first()).toBeVisible()
  await compare.getByRole('button', { name: 'Close before and after' }).click()
  expect(fixture.saves()).toBe(0)
  await card.getByRole('button', { name: 'Replace with this version' }).click()
  await expect(pulse).toContainText(`${title} Change saved as a draft.`)
  expect(fixture.item('lesson')).toMatchObject({ status: 'draft', content: { title }, versions: [{ note: 'Before writing it all again' }] })
  expect(fixture.item('lesson').content.sections[0].heading).toBe('Variables and named values')
})

test('a refused, a stopped and a discarded change save nothing', async ({ page }) => {
  const fixture = await classUI(page), held = holdTopicRequest()
  const requests = await routeContentChanges(page, async (_request, count) => {
    if (count === 1) return { status: 422, code: 'SOURCE_MISMATCH', message: 'The change could not be matched to the teaching material. Nothing changed. Reword your request, or change the teaching material first.' }
    if (count === 2) await held.pending
    return [harder]
  })
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Correct question 3 of the IT 102 week 1 quiz')
  const card = pulse.getByRole('region', { name: 'Change with AI' })
  await expect(card.getByRole('alert')).toContainText('The change could not be matched to the teaching material.')
  await card.getByRole('button', { name: 'Try again' }).click()
  await expect(card).toContainText('Preparing the change…')
  await card.getByRole('button', { name: 'Stop' }).click()
  await expect(card.getByRole('alert')).toHaveText('Stopped. Nothing changed.')
  held.release()
  await card.getByRole('button', { name: 'Try again' }).click()
  await expect(card.getByRole('group', { name: 'Question 3 after the change' })).toContainText(harder.text)
  await expect(card.getByRole('heading', { name: 'Before and after' })).toBeFocused()
  await card.getByRole('button', { name: 'Discard' }).click()
  await expect(pulse).toContainText('Cancelled. Nothing was changed.')
  expect(requests).toHaveLength(3)
  expect(fixture.saves()).toBe(0)
  expect(fixture.item('quiz').versions).toBeUndefined()
  // Two questions fewer than the three that must stay: nothing is prepared.
  await say(page, 'Remove questions 1 and 2 of the IT 102 week 1 quiz')
  await expect(pulse.getByRole('region', { name: 'Remove from this item' }).getByRole('alert')).toHaveText('An assessment needs at least 3 questions. Nothing changed.')
})

test('“where is this from” is answered from the record of the item, without an AI request', async ({ page }) => {
  const fixture = await classUI(page), { passageKey } = await import('../../src/lib/rag/draftPassages')
  const workspace = fixture.saved(), quiz = workspace.content.quiz.content, lesson = workspace.content.lesson.content
  lesson.sections = [{ heading: 'Naming values', body: 'A variable is a name for a stored value. Assignment updates the stored value.' }]
  lesson.ai = { requestId: 'r1', passages: [{ key: passageKey(lesson.sections[0]), title: 'Programming source', location: 'Page 4', quote: 'A variable names a stored value.', before: '', after: '' }] }
  quiz.coverage = { materialIds: ['lesson'] }
  quiz.ai = { requestId: 'r2', passages: [{ key: passageKey(quiz.questions[2]), title: 'Variables lesson', location: 'Naming values', quote: 'Assignment updates the stored value.', before: 'A variable is a name for a stored value. ', after: '' }] }
  fixture.setWorkspace(workspace)
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page)
  await say(page, 'Where is question 3 of the IT 102 week 1 quiz from?')
  const card = pulse.getByRole('region', { name: 'Source', exact: true }).last()
  await expect(card).toContainText('Source of question 3: Variable check')
  await expect(card).toContainText('Variable statement 3')
  await expect(card.locator('mark')).toHaveText('Assignment updates the stored value.')
  await expect(card).toContainText('Lesson section: Variables lesson · Naming values')
  await card.getByRole('button', { name: 'Open source passage of question 3' }).click()
  const dialog = page.getByRole('dialog', { name: 'Source of question 3' })
  await expect(dialog.getByRole('region', { name: 'Reference behind the lesson' })).toContainText('Programming source')
  await dialog.getByRole('button', { name: 'Close source passage' }).click()
  await say(page, 'Where is question 1 of the IT 102 week 1 quiz from?')
  await expect(card).toContainText('No source recorded')
  await expect(card.getByRole('button', { name: /Open source passage/ })).toHaveCount(0)
  await say(page, 'Where is the IT 102 week 1 quiz from?')
  await expect(card).toContainText('1 of 3 questions has a source passage.')
  // The lesson is written differently now, so the passage is no longer in it.
  const changed = fixture.saved(); changed.content.lesson.content.sections[0].body = 'Another text.'; fixture.setWorkspace(changed)
  await page.reload()
  await openPulse(page)
  await say(page, 'Where is question 3 of the IT 102 week 1 quiz from?')
  await expect(card.getByRole('note')).toContainText('This passage is no longer in it.')
  expect(fixture.forbidden).toEqual([])
  expect(fixture.saves()).toBe(0)
})

/** The sentences of Manual 09, in the order an instructor would use them for one new week. */
const SENTENCES = [
  'Generate week 2 for IT 204', 'Mark the IT 204 week 2 quiz checked', 'Deliver the IT 204 week 2 material', 'Publish the IT 204 week 2 quiz', 'Hide the IT 204 week 2 quiz',
  'Set the deadline of the IT 204 week 2 quiz to January 20 at 5 PM', 'Regenerate the IT 204 week 2 material', 'Add 5 questions to the IT 204 week 2 quiz', 'Announce to IT 204 block A that our next meeting is online',
  'Add a week to IT 204 about file handling', 'Make question 3 of the IT 204 week 2 quiz harder', 'Rewrite section 2 of the IT 204 week 2 material in simpler words', 'Correct question 5 of the IT 204 week 2 quiz', 'Where is question 3 of the IT 204 week 2 quiz from?',
] as const
/** The sample class under the course code of the sentences. */
function asIT204(fixture: Awaited<ReturnType<typeof classUI>>) {
  const rename = <T,>(value: T): T => JSON.parse(JSON.stringify(value).replaceAll('IT 102', 'IT 204').replaceAll('Computer Programming 1', 'Information Management'))
  const data = rename(fixture.saved())
  data.syllabi[0].courseOutline.find((row: any) => row.week === 2).assessmentTypes = ['True or false']
  fixture.setWorkspace(data)
  fixture.records.institutional = rename(fixture.records.institutional); fixture.records.courses = rename(fixture.records.courses)
}
/** Answers one written change per target, each quoting the lesson that the drafting fixture writes. */
const routeChanges = (page: Page) => routeContentChanges(page, async request => request.change.targets.map((target: number) => request.change.list === 'questions'
  ? { sourceQuote: draftQuote, text: `Changed question ${target + 1}: functions and parameters keep a task in one place.`, explanation: 'Functions and parameters keep a task in one place for their callers.' }
  : { sourceQuote: draftQuote, heading: 'Practice in simple words', body: 'Functions and parameters keep a task in one place. Call the function and pass a value.' }))

async function sayAll(page: Page, saved: () => any, posts: any[]) {
  const pulse = await openPulse(page), made = (type: string) => Object.values(saved().content).find((item: any) => item.week === 2 && item.type === type) as any
  const card = (name: string, role: 'form' | 'region' = 'form') => pulse.getByRole(role, { name, exact: true }).last(), press = (name: string, button: string, role?: 'form' | 'region') => card(name, role).getByRole('button', { name: button, exact: true }).click()
  await say(page, SENTENCES[0])
  await press('Generate courseware', 'Generate Week 2 drafts', 'region')
  await expect(pulse.getByText('2 drafts saved for your review')).toBeVisible({ timeout: 60_000 })
  expect([made('material').status, made('assessment').status]).toEqual(['draft', 'draft'])
  await say(page, SENTENCES[1])
  await expect(card('Mark checked')).toContainText('50 of 50 questions have a source passage')
  await press('Mark checked', 'Confirm')
  await expect.poll(() => made('assessment').status).toBe('checked')
  // The material is still a draft, so its card first offers that step.
  await say(page, SENTENCES[2])
  await press('Deliver to students', 'Mark checked')
  await press('Deliver to students', 'Confirm')
  await expect.poll(() => made('material').status).toBe('published')
  await say(page, SENTENCES[3])
  await press('Deliver to students', 'Confirm')
  await expect.poll(() => made('assessment').status).toBe('published')
  await say(page, SENTENCES[4])
  await press('Remove from delivery', 'Confirm')
  await expect.poll(() => made('assessment').status).toBe('hidden')
  await say(page, SENTENCES[5])
  await press('Delivery settings', 'Prepare draft revision')
  await press('Delivery settings', 'Confirm')
  await expect.poll(() => { const due = new Date(made('assessment').dueAt); return [due.getMonth(), due.getDate(), due.getHours()] }).toEqual([0, 20, 17])
  await say(page, SENTENCES[6])
  await press('Write it all again', 'Start', 'region')
  await expect(card('Write it all again', 'region')).toContainText('will be unavailable to students while you revise and check it.', { timeout: 30_000 })
  await press('Write it all again', 'Replace with this version', 'region')
  await expect.poll(() => made('material').status).toBe('draft')
  await say(page, SENTENCES[7])
  await expect(card('Add with AI', 'region').getByRole('group', { name: 'Question 55 after the change' })).toBeVisible({ timeout: 30_000 })
  await press('Add with AI', 'Save change', 'region')
  await expect.poll(() => made('assessment').content.questions.length).toBe(55)
  await say(page, SENTENCES[8])
  await press('Post announcement', 'Confirm')
  await expect.poll(() => posts.map(post => [post.course_code, post.block, post.body])).toEqual([['IT 204', 'BSIT-1A', 'Our next meeting is online']])
  await say(page, SENTENCES[9])
  await card('Add teaching week').getByLabel('Learning outcomes').fill('Read and write text files.')
  await press('Add teaching week', 'Confirm')
  await expect.poll(() => saved().syllabi[0].courseOutline.some((row: any) => row.contents.includes('File handling'))).toBe(true)
  for (const [sentence, group] of [[SENTENCES[10], 'Question 3'], [SENTENCES[11], 'Section 2'], [SENTENCES[12], 'Question 5']] as const) {
    await say(page, sentence)
    await expect(card('Change with AI', 'region').getByRole('group', { name: `${group} after the change` })).toBeVisible()
    await press('Change with AI', 'Save change', 'region')
    await expect(card('Change with AI', 'region')).toHaveCount(0)
  }
  expect([made('assessment').content.questions[2].text, made('material').content.sections[1].heading, made('assessment').content.questions[4].text]).toEqual(['Changed question 3: functions and parameters keep a task in one place.', 'Practice in simple words', 'Changed question 5: functions and parameters keep a task in one place.'])
  await say(page, SENTENCES[13])
  await expect(card('Source', 'region').locator('mark')).toHaveText(draftQuote)
}

test('the fourteen sentences work in order for one new week of a class', async ({ page }) => {
  test.setTimeout(240_000)
  const fixture = await classUI(page)
  await routeTopicDrafts(page); await routeChanges(page)
  asIT204(fixture)
  await page.goto('/#/dashboard')
  await expect(page.getByText('Information Management').first()).toBeVisible({ timeout: 20_000 })
  await sayAll(page, fixture.saved, fixture.posts)
  expect(fixture.forbidden).toEqual([])
})

test('the System Admin in an instructor’s view can say the same sentences', async ({ page }) => {
  test.setTimeout(240_000)
  const fixture = await classUI(page)
  asIT204(fixture)
  const admin = await adminReloadUI(page, 'instructor', { subjectId: ADMIN_ACTOR_ID }), posts = await answerAnnouncements(page, fixture.records)
  admin.setAcademic(ADMIN_ACTOR_ID, fixture.records)
  let revision = 1
  await page.route(/\/api\/ai\?.*action=workspace/, route => {
    if (route.request().method() === 'PUT') { fixture.setWorkspace(route.request().postDataJSON().data); revision++ }
    return route.fulfill({ json: { revision, data: fixture.getWorkspace(), mode: 'cloud' } })
  })
  await routeTopicDrafts(page); await routeChanges(page)
  await page.goto('/#/dashboard')
  await expect(page.getByText('Information Management').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByLabel('Switch admin view', { exact: true })).toBeAttached()
  await sayAll(page, fixture.saved, posts)
})

for (const [role, name] of [['dean', 'Dean'], ['associate_dean', 'Program Coordinator'], ['student', 'Student']] as const) test(`the same sentences change nothing for the ${name}`, async ({ page }) => {
  await navigationUI(page, role)
  const writes: string[] = []
  page.on('request', request => { const action = new URL(request.url()).searchParams.get('action'); if (request.method() === 'PUT' || request.method() === 'POST' && (action === 'courseware' || action === 'academic' && request.postDataJSON()?.operation !== 'sync')) writes.push(`${action} ${request.postDataJSON()?.operation || ''}`) })
  await page.goto('/#/dashboard')
  const pulse = await openPulse(page), send = page.getByRole('button', { name: 'Send', exact: true }), box = page.getByRole('textbox', { name: 'Ask Pulse', exact: true })
  for (const sentence of SENTENCES) { await say(page, sentence); await expect(send).toBeVisible({ timeout: 20_000 }); await expect(box).toHaveValue('') }
  for (const card of ['Generate courseware', 'Mark checked', 'Deliver to students', 'Remove from delivery', 'Delivery settings', 'Write it all again', 'Add with AI', 'Post announcement', 'Add teaching week', 'Change with AI', 'Source']) for (const kind of ['form', 'region'] as const) await expect(pulse.getByRole(kind, { name: card, exact: true }), card).toHaveCount(0)
  await expect(pulse.getByText('Only the assigned instructor can change class content.')).toHaveCount(11)
  await expect(pulse.locator('mark')).toHaveCount(0)
  expect(writes).toEqual([])
})

test('“this quiz” is the open one, and its unsaved edits come first', async ({ page }) => {
  const fixture = await classUI(page)
  await page.goto(`/#/dashboard?course=${fixture.syllabus.id}&tab=drafting`)
  await page.locator('[data-topic="variables"] summary').click()
  await page.locator('.instructor-sequence-item').filter({ hasText: 'Variable check' }).getByRole('button', { name: 'Open', exact: true }).click()
  const reader = page.getByRole('dialog', { name: 'Variable check' })
  await reader.getByLabel('Question 1 text').fill('An edited statement')
  const pulse = await openPulse(page)
  await say(page, 'Mark this quiz checked')
  await expect(pulse).toContainText('Save or cancel your open edits first.')
  await page.getByRole('button', { name: 'Close Pulse', exact: true }).click()
  await reader.getByRole('button', { name: 'Cancel edits' }).click()
  await openPulse(page)
  await say(page, 'Mark this quiz checked')
  const card = pulse.getByRole('form', { name: 'Mark checked' })
  await card.getByRole('button', { name: 'Confirm' }).click()
  await expect(pulse).toContainText('Marked checked.')
  expect(fixture.item('quiz').status).toBe('checked')
})
