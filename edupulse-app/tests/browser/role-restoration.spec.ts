import { test, expect } from '@playwright/test'
import { restorationUI } from '../role-restoration-fixture'
import { studentClassPath } from '../../src/utils/studentClassPath'

const DASHBOARD_SECTION: Record<string, string> = { instructor: 'Home', student: 'Home', dean: 'Home', associate_dean: 'Home' }
for (const role of ['instructor', 'student', 'dean', 'associate_dean']) {
  test(`restored ${role} pages use account records and keep each authorized section reachable`, async ({ page, isMobile }) => {
    test.setTimeout(90000)
    const problems: string[] = []; page.on('pageerror', error => problems.push(error.message))
    const fixture = await restorationUI(page, role)
    await page.goto('/#/dashboard'); await expect(page.getByRole('heading', { name: DASHBOARD_SECTION[role], exact: true })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Quick actions' })).toHaveCount(0)
    // No preview sample (names, scores, feed) leaks into an account dashboard.
    await expect(page.getByRole('main')).not.toContainText(/Rogelio|Guisdan|Fianza|Guaki|Pangcog/)
    if (role === 'instructor') await expect(page.getByRole('heading', { name: 'Score Snapshot', exact: true })).toHaveCount(0)
    if (role === 'student') {
      await expect(page.getByRole('region', { name: 'Your classes' })).toContainText('IT 102')
      await expect(page.getByRole('heading', { name: /^(Pending Assessments|Recent Announcements)$/ })).toHaveCount(0)
    }
    if (role === 'dean' || role === 'associate_dean') {
      const loadedCourses = page.getByRole('region', { name: 'Loaded courses and instructor loads', exact: true })
      await expect(loadedCourses).toContainText('No course loads have been confirmed')
      await expect(loadedCourses).not.toContainText('IT 102')
      if (isMobile) await page.getByRole('button', { name: 'Open menu', exact: true }).click()
      for (const label of ['Schedule','Syllabi & Delivery','Instructors']) await expect(page.getByRole('link', { name: label, exact: true }).first()).toBeVisible()
      await expect(page.getByRole('navigation',{name:isMobile?'Mobile navigation':'Main navigation'}).getByRole('link',{name:'Students',exact:true})).toHaveCount(0)
      if (isMobile) await page.getByRole('button', { name: 'Close menu', exact: true }).click()
      if(role==='dean'){await page.goto('/#/records');await expect(page.getByRole('link',{name:'Student directory',exact:true})).toBeVisible()}
      else{
        await page.goto('/#/course-loading')
        await expect(page.getByRole('heading',{name:'Records',exact:true})).toBeVisible()
        await page.getByRole('link',{name:'Student directory',exact:true}).click()
        await expect(page.getByRole('heading',{name:'Students',exact:true})).toBeVisible()
        await page.goto('/#/course-loading')
        await page.getByRole('link',{name:'File Import',exact:true}).click()
        await expect(page.getByRole('heading',{name:'Records',exact:true})).toBeVisible()
        await expect(page.getByRole('navigation',{name:'File import views'})).toBeVisible()
      }
    }
    if (role === 'student' || role === 'dean') {
      await page.goto('/#/performance'); await expect(page.getByRole('img', { name: /^Assessment score radar:/ })).toBeVisible()
      await expect(page.locator('.recharts-radar-polygon')).toBeVisible()
      for (const [tab, heading] of [['By Topic', 'Topics and assessment coverage'], ['Learning Materials', 'Learning Material Access'], ['Assessment Scores', 'Recorded assessment attempts'], ...(role !== 'student' ? [['Alerts', 'Score review threshold']] : [])]) {
        await page.getByRole('navigation', { name: 'Performance views' }).getByRole('button', { name: tab, exact: true }).click(); await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      }
      if (role !== 'student') { await page.goto('/#/performance?tab=scores'); await page.getByRole('button', { name: 'Synthetic learner', exact: true }).click(); await expect(page.getByRole('dialog', { name: 'Student performance detail' })).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog', { name: 'Student performance detail' })).toHaveCount(0) }
    }
    if (['dean', 'associate_dean'].includes(role)) {
      await page.goto('/#/syllabi-delivery')
      await expect(page.getByRole('heading', { name: 'Syllabi & Delivery', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Course delivery progress', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Recorded assessment attempts' })).toHaveCount(0)
      for (const path of ['records?tab=sections', 'records?tab=courses', 'course-loading', 'course-loading?tab=instructors']) { await page.goto('/#/' + path); await expect(page.locator('.academic-portal')).toBeVisible() }
      if (role === 'associate_dean') { await page.goto('/#/performance'); await expect(page).toHaveURL(/dashboard/); await expect(page.getByRole('link', { name: 'College Performance', exact: true })).toHaveCount(0) }
    }
    if (role === 'instructor') {
      await page.goto('/#/scoring-sheet');await page.getByRole('button',{name:'Open IT 102 · BSIT-1A',exact:true}).click();await page.getByRole('button',{name:'Assessment Scores',exact:true}).click();await expect(page.getByRole('heading',{name:'Assessment scores by student',exact:true})).toBeVisible(); await page.getByRole('button', { name: 'Learning Material Access', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Class access per material' })).toBeVisible()
    }
    if (role === 'student') {
      await page.goto('/#/courseware');await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click();await page.getByRole('region',{name:'Week 1',exact:true}).getByRole('button',{name:/^Open topic/}).first().click(); await page.getByRole('button', { name: 'Open material', exact: true }).click(); await expect(page.getByRole('region', { name: 'Opened courseware' })).toContainText('A variable stores a value.'); await page.getByRole('button', { name: 'Presentation', exact: true }).click(); await expect(page.getByRole('button', { name: /Next/i }).first()).toBeVisible()
      const quiz=fixture.records.publications.find(item=>item.id===fixture.records.attempts[0].publication_id)!
      const resultPath = studentClassPath(quiz.course_id, { item: quiz.id, studentTab: 'scores' })
      await page.goto('/#' + resultPath)
      const resultDialog = page.getByRole('dialog', { name: quiz.title, exact: true })
      await expect(resultDialog).toBeVisible()
      await expect(resultDialog.getByRole('status').filter({ hasText: 'Saved score:' })).toBeVisible()
      await expect(resultDialog.getByRole('group', { name: 'Answer review for attempt 1' })).toBeVisible()
      await expect(resultDialog.locator('.academic-question')).toHaveCount(0)
      const savedAttempts = fixture.records.attempts.length
      await page.reload()
      await expect(resultDialog.getByRole('group', { name: 'Answer review for attempt 1' })).toBeVisible()
      expect(fixture.records.attempts).toHaveLength(savedAttempts)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    expect(problems).toEqual([])
  })
}
test('dark mode keeps account sections and charts on solid readable surfaces', async ({ page }) => {
  await restorationUI(page); await page.addInitScript(() => localStorage.setItem('edupulse-dark-mode', 'true')); await page.goto('/#/student-monitoring?course='+ 'a'.repeat(32)+'&block=BSIT-1A&tab=assessments')
  await expect(page.getByRole('img', { name: /^Assessment score radar:/ })).toBeVisible()
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toBe('none')
  expect(await page.locator('.app-topbar').evaluate(element => getComputedStyle(element).backgroundImage)).toBe('none')
  expect(await page.locator('.card').first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe('rgb(15, 23, 42)')
  const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, overflow: [...document.querySelectorAll('*')].filter(element => element.getBoundingClientRect().right > innerWidth + 1).slice(0, 10).map(element => ({ class: element.className?.toString(), width: element.getBoundingClientRect().width })) }))
  expect(dimensions.scroll, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.width + 1)
})
test('account notices come from unanswered records and read state survives reload', async ({ page }) => {
  const fixture = await restorationUI(page, 'student'); fixture.records.attempts.pop()
  await page.goto('/#/notifications'); await expect(page.getByText('Unanswered assessment: Arrays quiz', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mark All Read', exact: true }).click(); await page.reload(); await expect(page.getByRole('button', { name: 'Mark All Read', exact: true })).toBeDisabled()
})


test('student sees assigned units and pending releases without draft content or an inferred result',async({page})=>{
 const {records}=await restorationUI(page,'student')
 records.assignedCourses=[{id:'d'.repeat(32),course_code:'IT 104',course_title:'Research Methods',active:false,block_section:'BSIT-1A',suspended:false,units:'3',year_level:'1',semester:'2',academic_year:'2026-2027'}]
 await page.goto('/#/dashboard?term=2026-2027%7C2nd%20Semester')
 const card=page.getByRole('button',{name:'Open IT 104 - BSIT-1A Research Methods',exact:true})
 await expect(card).toContainText('Awaiting instructor release')
 await card.click()
 await expect(page.getByRole('heading',{name:'IT 104 — Research Methods',exact:true})).toBeVisible()
 const classDialog=page.getByRole('dialog')
 await expect(classDialog).toContainText('3 units')
 await expect(classDialog).toContainText('2nd Semester')
 await expect(page.getByRole('status').filter({hasText:'Course assigned.'})).toBeVisible()
 await expect(page.getByRole('button',{name:/^Open topic/})).toHaveCount(0)
 await page.reload()
 await expect(page.getByRole('status').filter({hasText:'Course assigned.'})).toBeVisible()
})
