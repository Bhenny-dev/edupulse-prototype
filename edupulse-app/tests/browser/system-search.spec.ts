import {test,expect} from '@playwright/test'
import {systemSearchUI} from '../system-search-fixture'
import {supportAccounts} from '../account-support-fixture'

test('self questions show the account username, role and work without Internet suggestions',async({page})=>{
 const fixture=await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
 const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
 await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('do you know me?');await panel.getByRole('button',{name:'Send',exact:true}).click()
 await expect(panel).toContainText('Username: teacher@example.invalid');await expect(panel).toContainText('Role: Instructor');await expect(panel).toContainText('upload approved syllabi')
 await expect(panel).not.toContainText('Internet suggestions');await expect(panel.getByRole('img')).toHaveCount(0)
 await expect(panel.locator('.pulse-voice-toggle, .pulse-read-aloud')).toHaveCount(0)
 await expect(panel.getByRole('textbox',{name:'Ask Pulse',exact:true})).toBeVisible()
 await expect(panel.getByRole('button',{name:'Send',exact:true})).toBeVisible()
 expect(fixture.calls.filter(call=>['operator','provider-test'].includes(call.action))).toHaveLength(0)
})

test('System Search answers typo/name queries and cites trusted public research without Wikipedia images',async({page})=>{
  const fixture=await systemSearchUI(page)
  await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  const ask=async(text:string)=>{await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(text);await panel.getByRole('button',{name:'Send',exact:true}).click()}
  await ask('Do you know alexandra benlro d. sample?');await expect(panel).toContainText('Did you mean ALEXANDRA BENLOR DAYSA SAMPLE?');await expect(panel).toContainText('SYN-001');await expect(panel).toContainText('System search · No AI credits used')
  await ask('How do I publsih a sylabus?');await expect(panel).toContainText('Mark an item checked before publishing')
  await ask('How do I create a syllabus?');await expect(panel.locator('.aa-lookup')).toHaveCount(3)
  await ask('What is photosynthesis?');await expect(panel).toContainText('These are Internet suggestions')
  await expect(panel.getByRole('img')).toHaveCount(0)
  await expect(panel.locator('a[href*="wikipedia.org"],a[href*="wikimedia.org"]')).toHaveCount(0)
  expect(fixture.calls.filter(call=>['operator','provider-test'].includes(call.action))).toHaveLength(0)
  expect(fixture.searchCalls).toHaveLength(4)
})

test('a built-in product guide citation is clearly marked as general help, not a course reference',async({page})=>{
 await systemSearchUI(page)
 await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
 const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
 await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('How do I publsih a syllabus?')
 await panel.getByRole('button',{name:'Send',exact:true}).click()
 await panel.getByRole('button',{name:'Open source 1',exact:true}).first().click()
 const reference=page.getByRole('dialog',{name:'System source reference',exact:true})
 await expect(reference).toContainText('Built-in EduPulse product guide')
 await expect(reference).toContainText('general product help, not an attached course reference')
 await expect(reference).not.toContainText('Current accessible source')
 await expect(reference.getByRole('link')).toHaveCount(0)
})

test('person follow-ups keep their system subject in English and Filipino before an explicit new topic',async({page})=>{
  const fixture=await systemSearchUI(page)
  await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  const ask=async(text:string)=>{await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(text);await panel.getByRole('button',{name:'Send',exact:true}).click()}
  await ask('Do you know alexandra benlro d. sample?');await expect(panel).toContainText('Did you mean ALEXANDRA BENLOR DAYSA SAMPLE?')
  await ask('Do you know him on fb?');await expect(panel).toContainText('You mean ALEXANDRA BENLOR DAYSA SAMPLE.')
  await expect(panel).toContainText('does not provide a verified Facebook link')
  await expect(panel.getByRole('link',{name:'Search Facebook for ALEXANDRA BENLOR DAYSA SAMPLE'})).toHaveAttribute('href','https://www.facebook.com/search/top?q=ALEXANDRA%20BENLOR%20DAYSA%20SAMPLE')
  await expect(panel.getByRole('img')).toHaveCount(0)
  await ask('kilala mo ba siya sa fb?');await expect(panel.getByRole('link',{name:'Search Facebook for ALEXANDRA BENLOR DAYSA SAMPLE'})).toHaveCount(2)
  await ask('What is photosynthesis?');await expect(panel).toContainText('These are Internet suggestions');await expect(panel.getByRole('img')).toHaveCount(0)
  expect(fixture.calls.filter(call=>['operator','provider-test'].includes(call.action))).toHaveLength(0)
})

for (const support of [false,true]) test(`Pulse routes course-loading help to Course (${support?'Admin support':'Program Coordinator'})`,async({page})=>{
  const fixture=await systemSearchUI(page,support?'admin':'associate_dean')
  await page.goto('/#/dashboard')
  await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  const ask=async(text:string)=>{await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(text);await panel.getByRole('button',{name:'Send',exact:true}).click()}
  if (support) {
    await ask('Open the Program Coordinator dashboard')
    await page.getByRole('button',{name:'View Casey Associate Demo',exact:true}).click()
    await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title','Casey Associate Demo')
    if (!await panel.isVisible()) await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  }
  for (const question of ['can you help me load the course load','Where do I upload it?']) {
    await ask(question)
    await expect(panel.locator('.connected-pulse-message').last()).toContainText('Upload course load (Excel)')
  }
  await expect(panel.getByRole('button',{name:'Open source 1'})).toHaveCount(0)
  await panel.getByRole('button',{name:'Open Course',exact:true}).last().click()
  await expect(page).toHaveURL(/#\/records$/)
  await page.reload()
  await expect(page).toHaveURL(/#\/records$/)
  if (support) {
    await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title','Casey Associate Demo')
    expect(fixture.calls.filter(call=>call.action==='support'&&call.operation==='enter')).toHaveLength(1)
    expect(fixture.calls.some(call=>call.subject===supportAccounts.at(-1)?.id)).toBe(true)
  }
  expect(fixture.calls.some(call=>['academic','workspace'].includes(call.action)&&call.method!=='GET')).toBe(false)
})

test('a saved citation restores the original PDF at its matched passage with fresh access',async({page})=>{
  const fixture=await systemSearchUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('How does the orbital tracker calibrate its antenna?')
  await panel.getByRole('button',{name:'Send',exact:true}).click()
  await panel.getByRole('button',{name:'Open source 1',exact:true}).first().click()
  const reader=page.getByRole('dialog',{name:'System source reference',exact:true})
  const mark=reader.locator('[data-page="3"] .cited-pdf-mark').first()
  await expect(reader.getByText('Highlighted on page 3')).toBeVisible()
  await expect(mark).toBeInViewport()
  await expect(reader.locator('[data-page="3"]')).toHaveAttribute('data-drawn','true')
  await page.reload()
  await expect(mark).toBeInViewport()
  expect(fixture.searchCalls.filter(call=>call==='system-chat')).toHaveLength(1)
  fixture.fileStatus(503)
  await page.reload()
  await expect(reader.getByRole('alert')).toContainText('unavailable')
  fixture.fileStatus(200)
  await reader.getByRole('button',{name:'Retry source'}).click()
  await expect(mark).toBeInViewport()
  fixture.fileStatus(404)
  await page.reload()
  await expect(reader.getByRole('alert')).toContainText('unavailable')
  await expect(reader.getByRole('region',{name:'Original cited file'})).toHaveCount(0)
})
