import {test,expect} from './fixtures'
import {systemSearchUI} from '../system-search-fixture'
import {originalCitedPdfScene} from './system-search-scenes'
test.use({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})

test('verified account self recognition on a phone',async({page})=>{
 await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
 const panel=page.getByRole('dialog',{name:'Pulse',exact:true});await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('kilala mo ba ako?');await panel.getByRole('button',{name:'Send',exact:true}).click()
 await expect(panel).toContainText('Username: teacher@example.invalid');await expect(panel).toContainText('Role: Instructor');await expect(panel).not.toContainText('Internet suggestions')
 await panel.screenshot({path:'../feature-documentation/system-manual/24-system-first-search/10-mobile-self-account.png',animations:'disabled'})
})

test('Filipino person follow-up retains the subject on a phone',async({page})=>{
  await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  for(const message of ['Do you know alexandra benlro d. sample?','kilala mo ba siya sa fb?']) {
    await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(message);await panel.getByRole('button',{name:'Send',exact:true}).click()
    await expect(panel).toContainText(message.includes('alexandra')?'Did you mean ALEXANDRA BENLOR DAYSA SAMPLE?':'You mean ALEXANDRA BENLOR DAYSA SAMPLE.')
    await expect(panel.getByRole('button',{name:'Send',exact:true})).toBeDisabled()
  }
  await expect(panel).toContainText('You mean ALEXANDRA BENLOR DAYSA SAMPLE.')
  await expect(panel.getByRole('link',{name:'Search Facebook for ALEXANDRA BENLOR DAYSA SAMPLE'})).toBeVisible()
  await panel.screenshot({path:'../feature-documentation/system-manual/24-system-first-search/08-mobile-person-follow-up.png',animations:'disabled'})
})
test('a name correction retains the registered student on a phone',async({page})=>{
  await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  for(const message of ['Is there a user named Bhenny?','No, I mean Bhenny.']){
    await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(message);await panel.getByRole('button',{name:'Send',exact:true}).click()
    await expect(panel).toContainText('Did you mean BHENNNY RIVERA SAMPLE?');await expect(panel).toContainText('SYN-002')
    await expect(panel.getByRole('button',{name:'Send',exact:true})).toBeDisabled()
  }
  await panel.screenshot({path:'../feature-documentation/system-manual/24-system-first-search/12-mobile-name-question-correction.png',animations:'disabled'})
})
test('trusted public research citations fit the phone chat panel',async({page})=>{
  await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('Search online for photosynthesis.');await panel.getByRole('button',{name:'Send',exact:true}).click()
  await expect(panel).toContainText('These are Internet suggestions');await expect(panel.getByRole('img')).toHaveCount(0)
  await expect(panel.locator('a[href*="wikipedia.org"],a[href*="wikimedia.org"]')).toHaveCount(0)
  await panel.screenshot({path:'../feature-documentation/system-manual/24-system-first-search/05-mobile-trusted-public-research.png',animations:'disabled'})
})

test('retained PDF citations open full-screen at the matched passage on a phone',async({page})=>{
 await originalCitedPdfScene(page,true)
})
