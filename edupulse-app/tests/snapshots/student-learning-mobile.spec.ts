import {test,expect} from './fixtures'
import {studentLearningUI,courseContentDialogScene,practiceSessionScene,practiceTopicScopeScene,studentMaterialReaderBackScene} from '../student-learning-ui'
test('student learning on a phone',async({page})=>{test.setTimeout(90000);await studentLearningUI(page);await page.goto('/#/courseware');await expect(page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /})).toBeVisible();await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/06-phone-courses.png',animations:'disabled',fullPage:true})})
test('phone Browser Back returns focus to the material in its topic',async({page})=>{await studentMaterialReaderBackScene(page,async()=>{await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/03-material-reader-focus-return-phone.png',animations:'disabled',fullPage:false})})})

test('phone course tabs and full assessment dialog',async({page})=>{await courseContentDialogScene(page,async name=>{if(name==='12-all-assessment-questions')await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/13-phone-assessment-dialog.png',animations:'disabled',fullPage:false})})})

test('phone practice session result',async({page})=>{
 test.setTimeout(150000)
 await practiceSessionScene(page,async name=>{
  const file=name==='23-practice-feedback'?'24-phone-practice-feedback':name==='26-practice-reference'?'28-phone-practice-reference':null
  if(file)await page.screenshot({path:`../feature-documentation/system-manual/41-student-learning/${file}.png`,animations:'disabled'})
 })
})

test('practice topic selection on a phone', async ({ page }) => {
 await page.setViewportSize({ width: 390, height: 844 })
 await practiceTopicScopeScene(page, async () => {
  await page.locator('.page-modal-body').evaluate(body => { body.scrollTop = 0 })
  await expect(page.getByRole('combobox', { name: 'Topic', exact: true })).toBeInViewport()
  await page.screenshot({ path: '../feature-documentation/system-manual/41-student-learning/35-practice-topic-scope-phone.png', animations: 'disabled' })
 })
})
