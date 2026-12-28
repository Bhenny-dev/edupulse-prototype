import { managementSupportScene } from '../management-support-ui'
import { test, expect } from './fixtures'
import { accountSupportUI } from '../account-support-fixture'
import { adminReloadUI } from '../admin-reload-fixture'
import { chatInput } from '../../server/contracts'
import { STUDENT_COURSE_CONTEXT_ID } from '../../server/domains/accountContext'
import { evidence } from '../../server/systemIndex'
import { lookupAnswer } from '../../server/systemLookup'
const folder = '../feature-documentation/system-manual/23-account-support-and-pulse-context'

test('synthetic account search, filtered selection, student support view and solid dark modal', async ({ page }) => {
  await accountSupportUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  let picker = page.getByRole('dialog', { name: 'Choose student account' })
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toBeVisible()
  await picker.screenshot({ path: `${folder}/01-select-account.png`, animations: 'disabled' })
  await picker.getByLabel('Year level', { exact: true }).selectOption('2')
  await picker.getByRole('searchbox', { name: 'Search accounts' }).fill('SYN-002')
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toHaveCount(0)
  await expect(picker.getByRole('button', { name: 'View Sam Example' })).toBeVisible()
  await picker.screenshot({ path: `${folder}/02-filtered-account.png`, animations: 'disabled' })
  await picker.getByRole('button', { name: 'View Sam Example' }).click()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title','Sam Example',{timeout:30000})
  await expect(page.getByRole('region', {name: 'No classes in this term'})).toBeVisible()
  await page.screenshot({ path: `${folder}/03-selected-student-view.png`, animations: 'disabled' })
  await page.getByRole('button', {name:'Join Class', exact:true}).click()
  const join = page.getByRole('dialog', {name:'Join Class', exact:true})
  await expect(join).toContainText('Confirming adds Sam Example')
  await expect(join.getByRole('textbox',{name:'Class code'})).toBeVisible()
  await page.screenshot({path:`${folder}/20-student-join.png`, animations:'disabled'})
  await join.getByRole('button', {name:'Close Join Class', exact:true}).click()
  await expect(join).toHaveCount(0)
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByRole('button',{name:'Switch view',exact:true}).click();await page.locator('.popover-content').getByRole('button',{name:/^System Admin\b/}).click()
  await page.evaluate(() => localStorage.setItem('edupulse-dark-mode','true'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveClass(/dark-mode/)
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  picker = page.getByRole('dialog', { name: 'Choose student account' })
  await expect(picker.getByRole('button', { name: 'View Alex Sample' })).toBeVisible()
  await picker.screenshot({ path: `${folder}/04-dark-account-picker.png`, animations: 'disabled' })
})

test('Admin student Schedule shows the meeting times recorded on its loaded classes', async ({ page }) => {
  const fixture = await accountSupportUI(page)
  fixture.setSchedule(
    [{ load_key: 'IT 102|BSIT-1A|1st Semester|2026-2027', course_code: 'IT 102', course_title: 'Computer Programming 1', block: 'BSIT-1A', academic_year: '2026-2027', semester: '1st Semester', instructor_name: 'Rowan Instructor Demo', slots: [{ days: 'TTH', time: '10:00 - 11:30', room: 'B204' }] }],
    [{ id: 'synthetic-course', course_code: 'IT 102', course_title: 'Computer Programming 1', active: true, block_section: 'BSIT-1A', suspended: false, academic_year: '2026-2027', semester: '1st Semester', instructor_name: 'Rowan Instructor Demo' }],
  )
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open view', exact: true }).last().click()
  await page.getByRole('dialog', { name: 'Choose student account' }).getByRole('button', { name: 'View Alex Sample' }).click()
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', 'Alex Sample', { timeout: 30000 })
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Schedule', exact: true }).click()
  const calendar = page.getByRole('group', { name: /^Class meetings, week of/ })
  await expect(calendar.getByRole('button', { name: /^IT 102 block BSIT-1A, Tuesday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  await expect(calendar.getByRole('button', { name: /^IT 102 block BSIT-1A, Thursday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  const scroll = page.getByRole('region', { name: 'Scrollable weekly calendar' })
  expect(await scroll.evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await expect(page.getByRole('region', { name: 'Classes without a meeting time' })).toHaveCount(0)
  await page.screenshot({ path: '../feature-documentation/system-manual/41-student-learning/32-admin-student-schedule.png', animations: 'disabled', fullPage: true, style: '.app-topbar{position:static!important}' })
  const supportEntries = fixture.calls.filter(call => call.action === 'support' && call.method === 'POST').length
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Account menu', exact: true })).toHaveAttribute('title', 'Alex Sample', { timeout: 30000 })
  const restoredCalendar = page.getByRole('group', { name: /^Class meetings, week of/ })
  await expect(restoredCalendar.getByRole('button', { name: /^IT 102 block BSIT-1A, Tuesday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  await expect(restoredCalendar.getByRole('button', { name: /^IT 102 block BSIT-1A, Thursday 10:00 AM - 11:30 AM, room B204$/ })).toBeVisible()
  expect(fixture.calls.filter(call => call.action === 'support' && call.method === 'POST')).toHaveLength(supportEntries)
})

test('synthetic Pulse account answer, public reference and mixed-language exchange', async ({ page }) => {
  await accountSupportUI(page, 'instructor')
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  for (const [message, expected, file] of [
    ['What can you tell me about my current account?', 'You have 1 accessible course', '05-authorized-context'],
    ['Search the internet for photosynthesis.', 'Photosynthesis converts light energy', '06-public-reference'],
    ['Kumusta, can we talk in mixed Tagalog and English?', 'Maaari tayong mag-usap', '07-mixed-language'],
  ]) {
    await page.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(message)
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(panel).toContainText(expected)
    if (file === '05-authorized-context') { await panel.getByText('Sources (1)', { exact: true }).last().click(); await expect(panel).toContainText('Authorized account records') }
    if (file === '06-public-reference') await panel.getByText('Sources (1)', { exact: true }).last().click()
    await panel.screenshot({ path: `${folder}/${file}.png`, animations: 'disabled' })
  }
})

test('Pulse shows the selected instructor workspace summary', async ({ page }) => {
  const { account } = await adminReloadUI(page, 'instructor')
  const summary = 'The saved workspace contains 1 syllabus and 1 authored item. Saved syllabus: IT 102 Computer Programming 1. Status: drafted. Outline: 2 weeks.'
  await page.route('**/api/ai?*', async route => {
    const request = route.request()
    if (request.method() !== 'POST' || !['chat', 'system-chat'].includes(new URL(request.url()).searchParams.get('action') || '')) return route.fallback()
    expect(request.headers()['x-edupulse-subject']).toBe(account.id)
    return route.fulfill({ json: {
      answer: summary, requestId: 'synthetic-workspace-summary', mode: 'retrieval', task: 'answer',
      sources: [{ id: 'synthetic-workspace', title: 'Live authorized instructor records', text: summary, citation: 1, origin: 'account' }],
      trace: [], agents: [], references: [],
    } })
  })
  await page.goto('/#/dashboard')
  await expect(page.getByLabel('Switch admin view', { exact: true })).toHaveText('Admin · Instructor')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Show my syllabi')
  await panel.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(panel).toContainText(summary)
  await panel.screenshot({ path: `${folder}/33-pulse-workspace-summary.png`, animations: 'disabled' })
})

test('workspace navigation handoff keeps Tab and Escape within the office', async ({ page }) => {
  await accountSupportUI(page, 'instructor')
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  await page.getByRole('button', { name: 'Pulse options', exact: true }).click()
  await page.getByRole('button', { name: 'Open workspace buddies' }).click()
  const office = page.getByRole('dialog', { name: 'Meet your crew.' })
  const viewport = office.getByRole('img', { name: 'Animated three-dimensional workspace' })
  await expect(viewport).toBeVisible()
  await expect(office.getByRole('button', { name: 'Talk to Pip, Workspace guide' })).toBeVisible()
  await office.getByRole('button', { name: 'Pause office animation' }).click()
  await office.getByLabel('Message Pip', { exact: true }).fill('Open my syllabus builder')
  await office.getByRole('button', { name: 'Send to buddy' }).click()
  await expect(page).toHaveURL(/syllabus\?tab=builder/)
  await expect(office.getByRole('log')).toContainText('tool card in Pulse')
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
  await page.keyboard.press('Tab')
  await expect.poll(() => office.evaluate(element => element.contains(document.activeElement))).toBe(true)
  await office.screenshot({ path: `${folder}/09-office-keyboard-handoff.png`, animations: 'disabled' })
  await page.keyboard.press('Escape')
  await expect(office).toHaveCount(0)
})

for (const role of ['dean', 'associate_dean'] as const) test('Admin management records load and reload for ' + role, async ({ page }) => {
  await managementSupportScene(page, role, async name => {
    await page.mouse.move(0, 0)
    await page.screenshot({path: '../feature-documentation/system-manual/36-dean-activity-records/' + name + '.png', animations: 'disabled'})
  })
})

test('Pulse lists courses for the verified selected student', async ({ page }) => {
  const { account } = await adminReloadUI(page, 'student')
  const source = evidence(STUDENT_COURSE_CONTEXT_ID, 'My assigned courses',
    'Your account has 1 assigned course across 1 course and block entry.\nIT 102, Computer Programming 1, BSIT-1A, 1st Semester 2026-2027.',
    'account', { path: '/dashboard', label: 'Open my classes' })
  await page.route('**/api/ai?*', async route => {
    const request = route.request()
    const action = new URL(request.url()).searchParams.get('action')
    if (request.method() !== 'POST' || !['chat', 'system-chat'].includes(action || '')) return route.fallback()
    expect(request.headers()['x-edupulse-subject']).toBe(account.id)
    return route.fulfill({ json: await lookupAnswer(chatInput.parse(request.postDataJSON()), [source], AbortSignal.timeout(5000), 'system') })
  })
  await page.goto('/#/dashboard')
  await expect(page.getByLabel('Switch admin view', { exact: true })).toHaveText(/Admin.*Student/)
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('What courses am I enrolled in?')
  await panel.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(panel).toContainText('Computer Programming 1')
  await panel.screenshot({ path: folder + '/34-pulse-student-assigned-courses.png', animations: 'disabled' })
})
