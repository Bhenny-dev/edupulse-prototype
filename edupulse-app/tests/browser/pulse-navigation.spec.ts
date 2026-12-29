import { test,expect } from '@playwright/test'
import { navigationUI,CREDIT_ERROR } from '../pulse-navigation-fixture'
import { keyAction,savedKey } from './provider-fixture'

test('owner requests preserve the dashboard role, including a conversational correction, without model calls',async({page})=>{
 const fixture=await navigationUI(page)
 await page.goto('/#/dashboard')
 await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
 const pulse=page.getByRole('dialog',{name:'Pulse',exact:true})
 // Correct the target while still in the same Admin-owned conversation.
 await pulse.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('open me the instructors dashboard')
 await pulse.getByRole('button',{name:'Send',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Choose instructor account',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Close account selection',exact:true}).click()
 for(const [request,title] of [["no, not mine, the dean's",'Dean'],['open me the instructors dashboard','Instructor'],["open the student's dashboard",'Student']]) {
  await pulse.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill(request)
  await pulse.getByRole('button',{name:'Send',exact:true}).click()
  await page.getByRole('button',{name:`View ${title==='Instructor'?'Rowan Instructor Demo':title==='Dean'?'Dana Dean Demo':'Alex Sample'}`,exact:true}).click()
  await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
  await expect(page.getByRole('banner').getByText(`Admin · ${title}`,{exact:true})).toHaveCount(1)
  // The verified Admin keeps the same private thread open across support views.
  await expect(pulse).toBeVisible()
  await expect(pulse.getByRole('textbox',{name:'Ask Pulse',exact:true})).toBeVisible()
 }
 expect(fixture.modelCalls()).toBe(0)
})

test('a student cannot switch accounts by requesting another role dashboard',async({page})=>{
 const fixture=await navigationUI(page,'student')
 await page.goto('/#/dashboard')
 await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
 await page.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('Open the instructor dashboard')
 await page.getByRole('button',{name:'Send',exact:true}).click()
 await expect(page.getByRole('dialog',{name:'Pulse',exact:true})).toContainText('Instructor Home is not available for your role.')
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible()
 expect(fixture.modelCalls()).toBe(0)
})

test('an Anthropic credit failure keeps the saved key and explains the API balance',async({page})=>{
 await navigationUI(page,'instructor')
 await page.goto('/#/settings?tab=ai-provider')
 const key=savedKey(page,'Claude key 1')
 await expect(key).toContainText('Claude · Synthetic Claude model')
 await keyAction(page,'Claude key 1','Check now')
 await expect(key.getByRole('alert').filter({hasText:`Claude key 1: ${CREDIT_ERROR}`})).toBeVisible()
 await expect(key).toContainText('Claude · Synthetic Claude model')
 await expect(key).toContainText('In use')
 await expect(page.getByRole('button',{name:'Actions for Claude key 1',exact:true})).toBeEnabled()
 await expect(key.getByText(CREDIT_ERROR)).toHaveCount(1)
 await page.reload()
 await expect(key).toContainText('Last problem')
})


test('a Claude workspace can be chosen by name and tested while keeping the saved key and model',async({page})=>{
 await navigationUI(page,'instructor',true)
 await page.goto('/#/settings?tab=ai-provider')
 const key=savedKey(page,'Claude key 1')
 await keyAction(page,'Claude key 1','Check now')
 await expect(key.getByRole('alert').filter({hasText:'Choose your Claude workspace'})).toBeVisible()
 await keyAction(page,'Claude key 1','Change workspace')
 await key.getByRole('button',{name:'Load Claude workspaces',exact:true}).click()
 await expect(key.getByLabel('Available Claude workspaces')).toHaveValue('')
 await key.getByLabel('Available Claude workspaces').selectOption({label:'Teaching'})
 await expect(key.getByLabel('Claude workspace (optional)',{exact:true})).toHaveValue('wrkspc_teaching')
 await key.getByRole('button',{name:'Save workspace',exact:true}).click()
 await expect(key.getByRole('status').filter({hasText:'“Claude key 1” saved.'})).toBeVisible()
 await expect(key).toContainText('Claude · Synthetic Claude model')
 await keyAction(page,'Claude key 1','Check now')
 await expect(key.getByRole('status').filter({hasText:'Generation verified.'})).toBeVisible()
 await expect(key).not.toContainText('Last problem')
})
