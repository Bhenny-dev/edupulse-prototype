import { test, expect } from './fixtures'
import { mkdir } from 'node:fs/promises'
import { restorationUI } from '../role-restoration-fixture'
import { baselineUI } from '../baseline-fixture'
import { setAppearanceTheme } from '../appearance-ui'
test('synthetic restored mobile charts, matrix and dark role navigation', async ({ page }) => {
  const root = '../feature-documentation/system-walkthrough/09-restored-role-pages'; await mkdir(root, { recursive: true })
  await restorationUI(page); await page.goto('/#/student-monitoring?course='+ 'a'.repeat(32)+'&block=BSIT-1A&tab=assessments'); await expect(page.getByRole('img', { name: /^Assessment score radar:/ })).toBeVisible(); await page.screenshot({ path: `${root}/33-mobile-performance.png`, scale:'css',animations: 'disabled', fullPage: true })
  await page.getByRole('button',{name:'Learning Material Access',exact:true}).click(); await expect(page.getByRole('heading', { name: 'Class access per material', exact: true })).toBeVisible(); await page.screenshot({ path: `${root}/34-mobile-materials.png`, scale:'css',animations: 'disabled', fullPage: true })
  await page.getByRole('button',{name:'Back to handled classes',exact:true}).click(); await setAppearanceTheme(page, true); await page.goto('/#/dashboard'); await expect(page.getByRole('region',{name:'Your classes'})).toContainText('IT 102')
  // Summary numbers count up and the chart draws with JavaScript animation that `scale:'css',animations: 'disabled'` cannot stop.
  await page.waitForTimeout(1800); await page.screenshot({ path: `${root}/35-mobile-dark-dashboard.png`, scale:'css',animations: 'disabled', fullPage: true })
})


test('student assigned units and pending release on a phone',async({page})=>{
 const {records} = await restorationUI(page, 'student')
 records.assignedCourses = [{id:'d'.repeat(32),course_code:'IT 104',course_title:'Research Methods',active:false,block_section:'BSIT-1A',suspended:false,units:'3',year_level:'1',semester:'1',academic_year:'2026-2027'}]
 await page.setViewportSize({width:390,height:1200})
 await page.goto('/#/dashboard')
 await expect(page.getByRole('button',{name:'Join Class',exact:true})).toBeVisible()
 await expect(page.getByText('Awaiting instructor release',{exact:true})).toBeVisible()
 await expect(page.getByRole('heading', {name:/^(Pending Assessments|Recent Announcements)$/})).toHaveCount(0)
 await page.screenshot({path:'../feature-documentation/system-walkthrough/09-restored-role-pages/39-mobile-student-assignments.png',animations:'disabled',scale:'css',fullPage:true,style:'.app-topbar{position:static !important}'})
})

test('Student Home alert shortcuts stay in the phone page flow', async ({ page }) => {
  const fixture = await baselineUI(page, 'student')
  fixture.records.attempts = []
  fixture.records.reading = []
  await page.goto('/#/dashboard')
  const alerts = page.getByRole('navigation', { name: 'Student alerts', exact: true })
  await expect(alerts.getByRole('button', { name: /^Assessments/ })).toBeVisible()
  await expect(alerts.getByRole('button', { name: /^Learning materials/ })).toBeVisible()
  await page.mouse.move(2, 400)
  await page.screenshot({ path: '../feature-documentation/system-walkthrough/06-mobile/10-student-home-alerts.png', animations: 'disabled', scale: 'css', fullPage: true, style: '.app-topbar{position:static !important}' })
})
