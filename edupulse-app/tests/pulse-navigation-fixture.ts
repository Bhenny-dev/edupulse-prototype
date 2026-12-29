import type { Page } from '@playwright/test'
import { accountSupportUI } from './account-support-fixture'

export const CREDIT_ERROR = 'Your Anthropic API account has no available credits. Check Plans & Billing in Claude Console. Claude and Claude Code subscriptions use a separate balance.'

export async function navigationUI(page: Page, role = 'admin', workspaceRecovery = false) {
 await accountSupportUI(page,role)
 await page.route('https://*.supabase.co/rest/v1/rpc/edupulse_admin_overview',route=>route.fulfill({json:{accounts:[],appEvents:[],authEvents:[]}}))
 await page.route('https://*.supabase.co/rest/v1/rpc/edupulse_admin_agent_activity',route=>route.fulfill({json:{totals:{runs:0,declined:0,failed:0,avgMs:0},byAgent:[],byRule:[],recent:[]}}))
 let modelCalls=0
 const now='2026-12-29T02:40:00.000Z'
 let connection:{[field:string]:unknown;workspaceId?:string}={id:'0123456789abcdef01234567',provider:'anthropic',model:'synthetic-claude-model',modelName:'Synthetic Claude model',active:true,label:'Claude key 1',accountName:null,method:'key',keyHint:'1a2b',connectedAt:'2026-12-28T01:30:00.000Z',lastSuccessAt:null,lastError:null,unreadable:false,source:'personal',expiresAt:null}
 // The server keeps a failure with its key, and names the key in the reply.
 const refuse=(status:number,code:string,message:string)=>{connection={...connection,testedAt:undefined,lastError:{code,message,at:now}};return {status,json:{error:{code,message:`${connection.label}: ${message}`}}}}
 await page.route('**/api/ai?*',async route=>{
  const action=new URL(route.request().url()).searchParams.get('action')
  if(action==='support')return route.fallback()
  if(action==='providers'){
   if(route.request().method()==='POST'){const input=route.request().postDataJSON();if(input.apiKey)throw new Error('Workspace recovery must reuse the saved credential');connection={...connection,workspaceId:input.workspaceId||undefined,testedAt:undefined}}
   return route.fulfill({json:{connection,connections:[connection],models:[{id:connection.model,name:'Synthetic Claude model'}]}})
  }
  if(action==='provider-workspaces')return route.fulfill({json:{workspaces:[{id:'wrkspc_default',name:'Default'},{id:'wrkspc_teaching',name:'Teaching'}]}})
  if(action==='provider-test'&&workspaceRecovery){
   if(!connection.workspaceId)return route.fulfill(refuse(400,'PROVIDER_WORKSPACE_REQUIRED','Choose your Claude workspace in Settings → AI & Knowledge: under “Claude workspace” when you add a key, or with “Change workspace” in a saved key’s menu, then “Check now”. You can load workspace names or paste the ID from Claude Console. A key scoped to one workspace can leave this blank.'))
   connection={...connection,testedAt:now,lastSuccessAt:now,lastError:null};return route.fulfill({json:{tested:true,connection,checkedAt:now}})
  }
  if(action==='provider-test')return route.fulfill(refuse(402,'PROVIDER_CREDITS',CREDIT_ERROR))
  if(action==='operator'||action==='chat'){modelCalls++;return route.fulfill({status:503,json:{error:{code:'MODEL_UNAVAILABLE',message:'Synthetic model must not run for navigation.'}}})}
  if(action==='conversations')return route.fulfill({json:{conversations:[],messages:[],memories:[]}})
  if(action==='health')return route.fulfill({json:{version:'synthetic-ui',provider:'anthropic',model:connection.model,connection,ready:true,message:'Credential saved and model listed. Generation has not been tested.',database:{ready:true,kind:'synthetic',message:'Synthetic UI records'},identity:{mode:'account',role},checkedAt:'2026-11-03T00:00:00.000Z'}})
  return route.fallback()
 })
 return {modelCalls:()=>modelCalls}
}
