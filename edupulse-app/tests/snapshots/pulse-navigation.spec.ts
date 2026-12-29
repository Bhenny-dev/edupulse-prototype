import { test,expect } from './fixtures'
import { mkdir } from 'node:fs/promises'
import { navigationUI,CREDIT_ERROR } from '../pulse-navigation-fixture'
import { keyAction,savedKey } from '../browser/provider-fixture'
const DIR='../feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery'

test('synthetic owner opens named role dashboards and retains the correction conversation',async({page})=>{
 await mkdir(DIR,{recursive:true});const fixture=await navigationUI(page)
 await page.goto('/#/dashboard')
 await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
 for(const [request,title,file] of [['open me the instructors dashboard','Instructor','01-instructor-view'],["no, not mine, the dean's",'Dean','02-role-correction']]) {
  if(!await page.getByRole('dialog',{name:'Pulse',exact:true}).isVisible())await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
  await page.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(request)
  await page.getByRole('button',{name:'Send',exact:true}).click()
  await page.getByRole('button',{name:`View ${title==='Instructor'?'Rowan Instructor Demo':title==='Dean'?'Dana Dean Demo':'Alex Sample'}`,exact:true}).click()
  await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Account menu',exact:true})).toHaveAttribute('title',title==='Instructor'?'Rowan Instructor Demo':'Dana Dean Demo')
  await expect(page.locator('.academic-sync-status')).toHaveAttribute('data-records-state','ready')
  await page.screenshot({path:`${DIR}/${file}.png`,animations:'disabled'})
 }
 expect(fixture.modelCalls()).toBe(0)
})

test('synthetic Anthropic API credit failure explains recovery without replacing the saved key',async({page})=>{
 await mkdir(DIR,{recursive:true});await navigationUI(page,'instructor')
 await page.goto('/#/settings?tab=ai-provider')
 const key=savedKey(page,'Claude key 1')
 await keyAction(page,'Claude key 1','Check now')
 await expect(key.getByRole('alert').filter({hasText:CREDIT_ERROR})).toBeVisible()
 await page.mouse.move(0,0)
 await page.locator('[data-pulse-target="AI connection"]').screenshot({path:`${DIR}/03-anthropic-api-credits.png`,animations:'disabled',style:'.app-topbar{position:static !important}'})
})


test('synthetic Claude workspace recovery preserves the saved key and selected model',async({page})=>{
 await mkdir(DIR,{recursive:true});await navigationUI(page,'instructor',true)
 await page.goto('/#/settings?tab=ai-provider')
 const key=savedKey(page,'Claude key 1')
 await keyAction(page,'Claude key 1','Change workspace')
 await key.getByRole('button',{name:'Load Claude workspaces',exact:true}).click()
 await key.getByLabel('Available Claude workspaces').selectOption({label:'Teaching'})
 await expect(key.getByLabel('Claude workspace (optional)',{exact:true})).toHaveValue('wrkspc_teaching')
 await page.locator('[data-pulse-target="AI connection"]').screenshot({path:`${DIR}/04-claude-workspace.png`,animations:'disabled',style:'.app-topbar{position:static !important}'})
 await key.getByRole('button',{name:'Save workspace',exact:true}).click()
 await expect(key).toContainText('Claude · Synthetic Claude model')
 await keyAction(page,'Claude key 1','Check now')
 await expect(key.getByRole('status').filter({hasText:'Generation verified.'})).toBeVisible()
})
