import {test,expect} from './fixtures'
import {systemSearchUI} from '../system-search-fixture'
const folder='../feature-documentation/system-manual/24-system-first-search'

test('verified account self recognition uses username and role',async({page})=>{
 await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
 const panel=page.getByRole('dialog',{name:'Pulse',exact:true});await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('do you know me?');await panel.getByRole('button',{name:'Send',exact:true}).click()
 await expect(panel).toContainText('Username: teacher@example.invalid');await expect(panel).toContainText('Role: Instructor');await expect(panel).not.toContainText('Internet suggestions')
 await panel.screenshot({path:`${folder}/09-verified-self-account.png`,animations:'disabled'})
})

test('person follow-up retains the registered subject without claiming a public identity',async({page})=>{
  await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  for(const message of ['Do you know alexandra benlro d. sample?','Do you know him on fb?']) {
    await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(message);await panel.getByRole('button',{name:'Send',exact:true}).click()
    await expect(panel).toContainText(message.includes('alexandra')?'Did you mean ALEXANDRA BENLOR DAYSA SAMPLE?':'You mean ALEXANDRA BENLOR DAYSA SAMPLE.')
    await expect(panel.getByRole('textbox',{name:'Ask Pulse',exact:true})).toHaveValue('')
    await expect(panel.getByRole('button',{name:'Send',exact:true})).toBeDisabled()
  }
  await expect(panel).toContainText('You mean ALEXANDRA BENLOR DAYSA SAMPLE.')
  await expect(panel).toContainText('does not provide a verified Facebook link')
  await expect(panel.getByRole('link',{name:'Search Facebook for ALEXANDRA BENLOR DAYSA SAMPLE'})).toBeVisible()
  await panel.screenshot({path:`${folder}/07-person-follow-up.png`,animations:'disabled'})
})

test('named student questions and corrections reach the registered profile lookup',async({page})=>{
  const fixture=await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true}),messages=['Is there a user named Bhenny?','No, there is a student named Bhenny.']
  for(const message of messages){
    await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(message);await panel.getByRole('button',{name:'Send',exact:true}).click()
    await expect(panel).toContainText('Did you mean BHENNNY RIVERA SAMPLE?');await expect(panel).toContainText('SYN-002')
    await expect(panel.getByRole('button',{name:'Send',exact:true})).toBeDisabled()
  }
  expect(fixture.searchCalls).toEqual(['system-chat','system-chat'])
  await panel.screenshot({path:`${folder}/11-name-question-correction.png`,animations:'disabled'})
})

test('keyless system answers, spelling suggestions and trusted public research citations',async({page})=>{
  await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  for(const [message,expected,file] of [
    ['Do you know alexandra benlro d. sample?','Did you mean ALEXANDRA BENLOR DAYSA SAMPLE?','01-profile-suggestion'],
    ['How do I publsih a sylabus?','Mark an item checked before publishing','02-keyless-help'],
    ['Search online for photosynthesis.','These are Internet suggestions','03-trusted-public-research'],
  ]) {
    await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(message);await panel.getByRole('button',{name:'Send',exact:true}).click();await expect(panel).toContainText(expected)
    if(file==='03-trusted-public-research'){await expect(panel.getByRole('img')).toHaveCount(0);await expect(panel.locator('a[href*="wikipedia.org"],a[href*="wikimedia.org"]')).toHaveCount(0)}
    await panel.screenshot({path:`${folder}/${file}.png`,animations:'disabled'})
  }
  await page.getByTitle('Dark mode',{exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark-mode/);await panel.screenshot({path:`${folder}/04-dark-trusted-public-research.png`,animations:'disabled'})
})

test('built-in product guide citation is labelled as general help, not course evidence',async({page})=>{
 await systemSearchUI(page);await page.goto('/#/dashboard');await page.getByRole('button',{name:'Open Pulse assistant'}).click()
 const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
 await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('How do I publsih a syllabus?')
 await panel.getByRole('button',{name:'Send',exact:true}).click()
 await panel.getByRole('button',{name:'Open source 1',exact:true}).first().click()
 const reference=page.getByRole('dialog',{name:'System source reference',exact:true})
 await expect(reference).toContainText('Built-in EduPulse product guide')
 await expect(reference).toContainText('general product help, not an attached course reference')
 await expect(reference).not.toContainText('Current accessible source')
 await expect(reference.getByRole('link')).toHaveCount(0)
 await reference.screenshot({path:'../feature-documentation/system-manual/05-ask-pulse/06-built-in-product-guide.png',animations:'disabled'})
})

test('public research follow-up carries the session topic', async ({ page }) => {
  await systemSearchUI(page)
  await page.goto('/#/dashboard')
  await page.getByRole('button', { name: 'Open Pulse assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  const ask = async (message: string, answer: RegExp) => {
    await panel.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill(message)
    await panel.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(panel.locator('.connected-pulse-message').last()).toContainText(answer)
  }
  await ask('How do I publsih a syllabus?', /Mark an item checked/)
  await ask('Do you know about Albert Einstein? Search on the internet.', /Albert Einstein explained/)
  const followup = 'Can you cite 10 of his most valuable contributions?'
  const request = page.waitForRequest(req => req.url().includes('action=system-chat') && req.postDataJSON()?.message === followup)
  await ask(followup, /Albert Einstein explained/)
  const history = (await request).postDataJSON().history
  expect(history).toHaveLength(2)
  expect(history[0].content).toMatch(/Albert Einstein/)
  expect(JSON.stringify(history)).not.toMatch(/publsih/)
  await panel.locator('.connected-pulse-message').last().getByRole('button', { name: 'Open source 1', exact: true }).first().click()
  await expect(panel.locator('.connected-pulse-message').last()).toContainText('Publisher abstract deposited with Crossref')
  const coverage = panel.locator('.connected-pulse-message').last().getByText('A ranked list of 10 contributions would need more evidence.', { exact: false })
  await expect(coverage).toBeVisible()
  await coverage.scrollIntoViewIfNeeded()
  await panel.screenshot({ path: `${folder}/13-public-research-follow-up.png`, animations: 'disabled' })
})

test('course-loading guidance and the original cited page',async({page})=>{
  await systemSearchUI(page,'associate_dean')
  await page.goto('/#/dashboard')
  await page.getByRole('button',{name:'Open Pulse assistant'}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  const ask=async(text:string)=>{await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(text);await panel.getByRole('button',{name:'Send',exact:true}).click()}
  await ask('can you help me load the course load')
  await expect(panel.getByRole('button',{name:'Open Course',exact:true})).toBeVisible()
  await panel.screenshot({path:`${folder}/14-course-loading-guidance.png`,animations:'disabled'})
  await ask('How does the orbital tracker calibrate its antenna?')
  await panel.getByRole('button',{name:'Open source 1',exact:true}).first().click()
  const reader=page.getByRole('dialog',{name:'System source reference',exact:true})
  await expect(reader.getByText('Highlighted on page 3')).toBeVisible()
  await expect(reader.locator('[data-page="3"] .cited-pdf-mark').first()).toBeInViewport()
  await expect(reader.locator('[data-page="3"]')).toHaveAttribute('data-drawn','true')
  await reader.screenshot({path:`${folder}/15-original-cited-pdf.png`,animations:'disabled'})
})
