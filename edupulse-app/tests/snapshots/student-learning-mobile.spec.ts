import {test,expect} from './fixtures'
import {studentLearningUI,courseContentDialogScene,practiceSessionScene} from '../student-learning-ui'
test('student learning on a phone',async({page})=>{test.setTimeout(90000);await studentLearningUI(page);await page.goto('/#/courseware');await expect(page.getByRole('region',{name:'Your classes'}).getByRole('button',{name:/^Open IT 102 /})).toBeVisible();await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/06-phone-courses.png',animations:'disabled',fullPage:true})})

test('phone course tabs and full assessment dialog',async({page})=>{await courseContentDialogScene(page,async name=>{if(name==='12-all-assessment-questions')await page.screenshot({path:'../feature-documentation/system-manual/41-student-learning/13-phone-assessment-dialog.png',animations:'disabled',fullPage:false})})})

test('phone practice session result',async({page})=>{
 test.setTimeout(150000)
 await practiceSessionScene(page,async name=>{
  const file=name==='23-practice-feedback'?'24-phone-practice-feedback':name==='26-practice-reference'?'28-phone-practice-reference':null
  if(file)await page.screenshot({path:`../feature-documentation/system-manual/41-student-learning/${file}.png`,animations:'disabled'})
 })
})
