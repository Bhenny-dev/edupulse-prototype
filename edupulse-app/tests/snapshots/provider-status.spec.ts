import { test, expect } from './fixtures.js'
import { providerStatusAnswer } from '../../server/systemLookup.js'
import { chatInput } from '../../server/contracts.js'
import { mkdir } from 'node:fs/promises'

test('Pulse answers the saved Gemini status and explains the generation test', async ({ page }) => {
  const connection={id:'000000000000000000000001',provider:'gemini',model:'gemini-flash-latest',modelName:'Gemini Flash Latest',label:'Gemini key 1',keyHint:'1a2b',source:'personal',expiresAt:null}
  await page.route('**/api/ai?action=health',route=>route.fulfill({json:{ready:true,provider:'gemini',model:'gemini-flash-latest',connection,message:'Credential saved and model listed. Generation has not been tested.'}}))
  await page.route('**/api/ai?action=providers*',route=>route.fulfill({json:{connection,connections:[{...connection,active:true}],models:[{id:'gemini-flash-latest',name:'Gemini Flash Latest'}]}}))
  await page.route('**/api/ai?action=system-chat',async route=>{
    const input=chatInput.parse(route.request().postDataJSON())
    const answer=await providerStatusAnswer(input,'gemini',{
      records:[{provider:'gemini',model:'gemini-flash-latest',label:'Gemini key 1',active:true}],
      selected:{provider:'gemini',model:'gemini-flash-latest'},
    },AbortSignal.timeout(5000))
    return route.fulfill({json:answer})
  })
  await page.goto('/')
  await page.getByRole('button',{name:'Instructor',exact:true}).click()
  await page.getByRole('button',{name:'Open Pulse assistant',exact:true}).click()
  const panel=page.getByRole('dialog',{name:'Pulse',exact:true})
  await panel.getByRole('textbox',{name:'Ask Pulse',exact:true}).fill('Are you connected with Gemini?')
  const response=page.waitForResponse(r=>r.url().includes('action=system-chat')&&r.request().method()==='POST')
  await panel.getByRole('button',{name:'Send',exact:true}).click()
  const data=await (await response).json()
  expect(data.provider).toBe('system-search')
  await expect(panel.locator('.aa-text').last()).toContainText('with the key “Gemini key 1”. The selected model is gemini-flash-latest')
  await expect(panel.locator('.aa-text').last()).toContainText('generation request has not been tested yet')
  await expect(panel.locator('.aa-text').last()).toContainText('use “Check now” in the key’s menu')
  await expect(panel.locator('.aa-text').last()).toContainText('did not call Google Gemini')
  await mkdir('../feature-documentation/system-manual/08-ai-connections',{recursive:true})
  await panel.screenshot({path:'../feature-documentation/system-manual/08-ai-connections/14-pulse-connection-status.png',animations:'disabled'})
})
