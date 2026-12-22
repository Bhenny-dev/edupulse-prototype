import { test,expect } from './fixtures'
import { baselineUI } from '../baseline-fixture'
import { deanRecordsUI } from '../dean-records-fixture'

test('synthetic baseline mobile Dean topic mastery',async({page})=>{
 await baselineUI(page,'dean');await page.goto('/#/performance?tab=bytopic');await expect(page.getByRole('img',{name:/^Syllabus topic mastery radar:/})).toBeVisible();await page.screenshot({path:'../feature-documentation/system-walkthrough/09-restored-role-pages/48-mobile-topic-mastery.png',animations:'disabled',fullPage:true})
})
test('synthetic baseline mobile Program Coordinator shared loading',async({page})=>{
 await deanRecordsUI(page,'associate_dean')
 await page.goto('/#/dashboard')
 await expect(page.getByRole('heading',{name:'Course loading',exact:true})).toBeVisible()
 await expect(page.getByRole('region',{name:'Course catalog and instructor loads',exact:true})).toContainText('IT 102')
 await page.screenshot({path:'../feature-documentation/system-walkthrough/09-restored-role-pages/49-mobile-loading-proposal.png',animations:'disabled',fullPage:true,style:'.app-topbar{position:static !important}'})
})
