import { expect, type Locator, type Page } from './fixtures'
import { instructorCourseUI, routeContentChanges } from '../instructor-course-fixture'
import { passageKey } from '../../src/lib/rag/draftPassages'

const fullCard = '.connected-pulse{position:relative!important;inset:auto!important;height:auto!important;max-height:none!important;overflow:visible!important}.connected-pulse-feed{overflow:visible!important;flex:none!important;max-height:none!important}'
async function capture(target: Locator, name: string) {
  if (process.env.SNAPSHOT_SCENES && !new RegExp(process.env.SNAPSHOT_SCENES).test(name)) return
  // The fonts come from Google. Without this wait, a slow connection gives a picture in the fallback font.
  await target.page().waitForFunction(() => ['Inter', 'Poppins'].every(name => [...document.fonts].some(font => font.family.replace(/["']/g, '') === name && font.status === 'loaded')), undefined, { timeout: 120_000 })
  await target.screenshot({ path: `../feature-documentation/system-manual/09-pulse-actions/${name}.png`, animations: 'disabled', style: fullCard })
}
/** The class of the instructor course fixture with real sentences in its quiz, and Pulse open on Home. */
async function classChat(page: Page, prepare: (workspace: any) => void = () => {}) {
  const fixture = await instructorCourseUI(page), workspace = fixture.getWorkspace() as any, quiz = workspace.content.quiz.content
  const texts = [['A variable stores a value.', 'The lesson defines a variable as a name that stores a value.'], ['Assignment updates the stored value.', 'Assignment replaces the value a variable holds.'], ['A descriptive name says what the value means.', 'Descriptive names make a program easier to read.']]
  quiz.questions = texts.map(([text, explanation], index) => ({ ...quiz.questions[index], text, explanation }))
  prepare(workspace)
  fixture.setWorkspace(workspace)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  const say = async (text: string) => { await page.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(text); await page.getByRole('button', { name: 'Send', exact: true }).click() }
  return { fixture, panel, say }
}

/** Delivering, dates and an announcement: each card names what it will do and waits for Confirm. */
export async function classCommandScene(page: Page, mobile: boolean) {
  const { fixture, panel, say } = await classChat(page)
  await say('Publish the IT 102 week 1 quiz')
  const deliver = panel.getByRole('form', { name: 'Deliver to students' })
  await deliver.getByRole('button', { name: 'Mark checked' }).click()
  await expect(deliver.getByRole('button', { name: 'Confirm' })).toBeFocused()
  await capture(panel, mobile ? '23-class-command-deliver-phone' : '22-class-command-deliver')
  if (mobile) return
  await deliver.getByRole('button', { name: 'Cancel' }).click()
  await say('Announce to IT 102 block A that our next meeting is online')
  const post = panel.getByRole('form', { name: 'Post announcement' })
  await expect(post.getByLabel('Title')).toHaveValue('Our next meeting is online')
  await capture(post, '24-class-command-announcement')
  expect(fixture.commands.filter(command => command.action === 'workspace')).toHaveLength(1)
}

/** One question made harder from the chat: before and after with their sources, and nothing saved yet. */
export async function classChangeScene(page: Page, mobile: boolean) {
  const { fixture, panel, say } = await classChat(page, workspace => {
    const quiz = workspace.content.quiz.content
    quiz.ai = { passages: [{ key: passageKey(quiz.questions[1]), title: 'Variables lesson', location: 'Named values', quote: 'Assignment updates the stored value.', before: '', after: '' }] }
  })
  await routeContentChanges(page, async () => [{ sourceQuote: 'Assignment updates the stored value.', text: 'A program runs total = 5 and then total = 8. The variable total now holds both values.', correctIndex: 1, explanation: 'The second assignment replaces 5 with 8, so total holds only 8.' }])
  await say('Make question 2 of the IT 102 week 1 quiz harder')
  const change = panel.getByRole('region', { name: 'Change with AI' })
  await expect(change.getByRole('group', { name: 'Question 2 after the change' })).toContainText('total now holds both values')
  await capture(panel, mobile ? '26-class-change-phone' : '25-class-change')
  expect(fixture.commands.filter(command => command.action === 'workspace')).toEqual([])
}

/** The answer to "where is this from": the passage of one question, its place and the lesson section behind it. */
export async function classSourceScene(page: Page) {
  const { fixture, panel, say } = await classChat(page, workspace => {
    const quiz = workspace.content.quiz.content, lesson = workspace.content.lesson.content
    lesson.ai = { passages: [{ key: passageKey(lesson.sections[0]), title: 'Programming source', location: 'Page 4', quote: 'A variable stores a value.', before: '', after: '' }] }
    quiz.ai = { passages: [{ key: passageKey(quiz.questions[1]), title: 'Variables lesson', location: 'Named values', quote: 'Assignment updates the stored value.', before: 'Choose a descriptive name for each value. ', after: '' }] }
  })
  await say('Where is question 2 of the IT 102 week 1 quiz from?')
  await expect(panel.getByRole('region', { name: 'Source', exact: true }).locator('mark')).toHaveText('Assignment updates the stored value.')
  await capture(panel, '27-where-is-this-from')
  expect(fixture.forbidden).toEqual([])
}
