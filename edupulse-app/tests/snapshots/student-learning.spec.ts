import {test,expect} from './fixtures'
import {studentLearningScene,courseContentDialogScene,adminAssessmentDemoScene,practiceSessionScene,seededPracticeScene} from '../student-learning-ui'
test('seeded practice sample stays outside personal progress', async ({page})=>seededPracticeScene(page,async name=>{
 await page.screenshot({path:`../feature-documentation/system-manual/41-student-learning/${name}.png`,animations:'disabled'})
}))
test('student learning cards and repeatable practice',async({page})=>{test.setTimeout(90000);await studentLearningScene(page,async name=>{if(process.env.SNAPSHOT_SCENES&&!new RegExp(process.env.SNAPSHOT_SCENES).test(name))return;await page.screenshot({path:`../feature-documentation/system-manual/41-student-learning/${name}.png`,animations:'disabled',fullPage:!['03-material-reader','04-practice-questions'].includes(name),style:'.app-topbar{position:static !important}'})})})

test('practice course cards, builder, cited feedback and progress charts', async ({page}) => {
 test.setTimeout(150000)
 await practiceSessionScene(page, async name => {
  await page.screenshot({path:`../feature-documentation/system-manual/41-student-learning/${name}.png`,animations:'disabled',
   fullPage:false,style:'.app-topbar{position:static !important}'})
 })
})

import {studentLearningUI} from '../student-learning-ui'

test('student Home course cards', async ({page}) => {
 await studentLearningUI(page)
 await page.goto('/#/dashboard')
 await expect(page.getByRole('region', {name:'Your classes'})).toContainText('Rowan Sample Instructor')
 await expect(page.getByRole('heading', {name:/^(Pending Assessments|Recent Announcements)$/})).toHaveCount(0)
 await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/01-course-cards.png',animations:'disabled',fullPage:true})
})
test('Admin student view keeps learner actions without the removed panel',async({page})=>{
 test.setTimeout(60000)
 await studentLearningUI(page,true)
 await page.goto('/#/courseware')
 await page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /}).click()
 await expect(page.getByRole('region',{name:'Weekly teaching materials and assessments'}).getByRole('button',{name:/^Open topic/}).first()).toBeVisible()
 await expect(page.getByRole('button',{name:'Return to System Admin',exact:true})).toHaveCount(0)
 await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/09-admin-controls.png',animations:'disabled',fullPage:true,style:'.app-topbar{position:static !important}'})
})

test('student course sections and all assessment questions in a separate dialog',async({page})=>{await courseContentDialogScene(page,async name=>{if(process.env.SNAPSHOT_SCENES&&!new RegExp(process.env.SNAPSHOT_SCENES).test(name))return;await page.screenshot({path:`../feature-documentation/system-manual/41-student-learning/${name}.png`,animations:'disabled',fullPage:name!=='12-all-assessment-questions'})})})

test('student topic summaries use dashboard cards',async({page})=>{
 await studentLearningUI(page);await page.goto('/#/performance?tab=bytopic')
 await expect(page.getByRole('heading',{name:'Topics and assessment coverage',exact:true})).toBeVisible()
 await expect(page.locator('.kpi-card .glass-icon')).toHaveCount(7)
 await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/14-topic-summary-cards.png',animations:'disabled',fullPage:true})
})
test('Admin student assessment demonstration shows its saved answer review',async({page})=>{
 await adminAssessmentDemoScene(page,async()=>{await page.setViewportSize({width:1440,height:1200});await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/15-admin-assessment-review.png',animations:'disabled',fullPage:false,style:'.app-topbar{position:static !important}'})})
})
