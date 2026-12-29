import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { handleRequest } from '../server/http.js'
import { closeLocalDb } from '../server/database.js'
import { loadProviders, saveProvider, updateProviderKey } from '../server/providerStore.js'
import { sealProviderState, type Connection } from '../server/connections.js'
import { providerStatusAnswer, providerStatusQuestion } from '../server/systemLookup.js'
import { chatInput } from '../server/contracts.js'

test('Pulse reports saved provider status without calling the provider or exposing its key', async t => {
  const env = ['VERCEL','LOCAL_WORKSPACE_MODE','AI_VECTOR_STORE','AI_DATA_DIR','AI_CONNECTION_SECRET'] as const
  const previous = Object.fromEntries(env.map(name=>[name,process.env[name]])), oldFetch=globalThis.fetch
  const directory=await mkdtemp(join(tmpdir(),'edupulse-provider-status-'))
  delete process.env.VERCEL
  process.env.LOCAL_WORKSPACE_MODE='true';process.env.AI_VECTOR_STORE='local';process.env.AI_DATA_DIR=join(directory,'db');process.env.AI_CONNECTION_SECRET='71'.repeat(32)
  const destinations:string[]=[]
  globalThis.fetch=async input=>{destinations.push(String(input));throw new Error('Provider status must not call an external service')}
  const owner={id:'local-workspace',role:'instructor' as const,local:true}
  const secret='synthetic-private-gemini-key'
  const connection:Connection={provider:'gemini',model:'gemini-flash-latest',apiKey:secret,owner:owner.id,expires:Date.now()+60_000,id:'synthetic-gemini'}
  t.after(async()=>{
    globalThis.fetch=oldFetch;await closeLocalDb();await rm(directory,{recursive:true,force:true})
    for(const name of env){if(previous[name]===undefined)delete process.env[name];else process.env[name]=previous[name]}
  })
  await saveProvider(owner,connection)
  assert.equal(providerStatusQuestion('Are you connected with Gemini?'),'gemini')
  assert.equal(providerStatusQuestion('Is Cohere connected and tested?'),'cohere')
  assert.equal(providerStatusQuestion('Is Public AI connected and tested?'),'publicai')
  assert.equal(providerStatusQuestion('Is NVIDIA NIM connected and tested?'),'nvidia')
  assert.equal(providerStatusQuestion('Have you tested Cerebras?'),'cerebras')
  assert.equal(providerStatusQuestion('Are you connected with SambaNova?'),'sambanova')
  assert.equal(providerStatusQuestion('Is Cloudflare Workers AI ready?'),'cloudflare')
  assert.equal(providerStatusQuestion('How do I connect Gemini?'),null,'connection instructions should keep their normal help route')

  for(const action of ['system-chat','chat']) {
    const response=await handleRequest(new Request(`http://localhost/api/ai?action=${action}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Are you connected with Gemini?'})}))
    assert.equal(response.status,200)
    const answer=await response.json()
    assert.equal(answer.provider,'system-search')
    assert.equal(answer.model,null)
    assert.match(answer.answer,/Google Gemini is saved and active/)
    assert.match(answer.answer,/gemini-flash-latest/)
    assert.match(answer.answer,/generation request has not been tested yet/)
    assert.match(answer.answer,/Advanced settings and diagnostics and use Optional generation check/)
    assert.match(answer.answer,/did not call Google Gemini/)
    assert.doesNotMatch(JSON.stringify(answer),new RegExp(secret))
  }
  assert.deepEqual(destinations,[])

  await updateProviderKey(owner,connection.id,{label:'Gemini key 2'})
  const named=await (await handleRequest(new Request('http://localhost/api/ai?action=system-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Are you connected with Gemini?'})}))).json()
  assert.match(named.answer,/Google Gemini is saved and active for your signed-in account with the key “Gemini key 2”\. The selected model is gemini-flash-latest/)
  const damaged=await providerStatusAnswer(chatInput.parse({message:'Is Gemini connected?'}),'gemini',{records:[{provider:'gemini',model:'',active:true,label:'Gemini key 2',unreadable:true}]},AbortSignal.timeout(5000))
  assert.match(damaged.answer,/Your saved Google Gemini key “Gemini key 2” can no longer be read/)

  const tested:Connection={...connection,testedAt:Date.now()}
  await saveProvider(owner,tested)
  const reply=await providerStatusAnswer(chatInput.parse({message:'Is Gemini connected and tested?'}),'gemini',{
    records:[{provider:'gemini',model:tested.model,active:true,testedAt:tested.testedAt}],
    selected:{provider:'gemini',model:tested.model,testedAt:tested.testedAt},
  },AbortSignal.timeout(5000))
  assert.match(reply.answer,/generation test succeeded/)
  assert.equal(reply.provider,'system-search')
  assert.deepEqual(destinations,[])
})

test('verified Admin status checks keep the provider lookup scoped to the signed-in Admin',async t=>{
  const env=['VERCEL','LOCAL_WORKSPACE_MODE','AI_VECTOR_STORE','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','AI_CONNECTION_SECRET'] as const
  const previous=Object.fromEntries(env.map(name=>[name,process.env[name]])),oldFetch=globalThis.fetch
  const adminId='11111111-1111-4111-8111-111111111111',subjectId='22222222-2222-4111-8111-111111111111',secret='synthetic-private-gemini-key'
  delete process.env.VERCEL
  Object.assign(process.env,{LOCAL_WORKSPACE_MODE:'false',AI_VECTOR_STORE:'supabase',SUPABASE_URL:'https://provider-status.example.invalid',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic_only',AI_CONNECTION_SECRET:'83'.repeat(32)})
  const accountConnection:Connection={provider:'gemini',model:'gemini-flash-latest',apiKey:secret,owner:adminId,expires:Number.MAX_SAFE_INTEGER,id:'synthetic-admin-gemini'}
  const protectedRow={provider:'gemini',ciphertext:sealProviderState({purpose:'account-provider-v1',connection:accountConnection}),active:true}
  const lookups:string[]=[],external:string[]=[]
  globalThis.fetch=async(input,init)=>{
    const url=new URL(String(input));external.push(url.origin+url.pathname)
    assert.equal(url.origin,'https://provider-status.example.invalid','only controlled Supabase API calls are permitted')
    if(url.pathname==='/auth/v1/user') return Response.json({id:adminId,email:'riverabenlor461@gmail.com',app_metadata:{role:'admin',providers:['google']},user_metadata:{full_name:'Synthetic Owner'}})
    if(url.pathname==='/rest/v1/rpc/edupulse_support_action') {
      const body=JSON.parse(String(init?.body));assert.deepEqual(body,{subject:subjectId,operation:'subject',input:{}})
      return Response.json({id:subjectId,role:'instructor',name:'Synthetic Instructor',email:'instructor@example.invalid'})
    }
    assert.equal(url.pathname,'/rest/v1/edupulse_provider_connections')
    const owner=url.searchParams.get('owner_id')||'';lookups.push(owner)
    assert.ok(['eq.'+adminId,'eq.'+subjectId].includes(owner))
    return Response.json(owner==='eq.'+adminId?[protectedRow]:[])
  }
  t.after(()=>{globalThis.fetch=oldFetch;for(const name of env){if(previous[name]===undefined)delete process.env[name];else process.env[name]=previous[name]}})
  const response=await handleRequest(new Request('http://localhost/api/ai?action=system-chat',{method:'POST',headers:{authorization:'Bearer synthetic-admin-token','X-EduPulse-Subject':subjectId,'Content-Type':'application/json'},body:JSON.stringify({message:'Are you connected with Gemini?'})}))
  assert.equal(response.status,200)
  const answer=await response.json()
  assert.match(answer.answer,/Google Gemini is saved and active/)
  assert.equal(answer.provider,'system-search')
  assert.deepEqual(lookups,['eq.'+adminId],'status reads only the signed-in Admin connection once; support-subject credentials are never consulted')
  assert.ok(external.every(path=>!/(?:googleapis|generativelanguage|openai\.com)/i.test(path)),'status queries never call a provider')
  assert.doesNotMatch(JSON.stringify(answer),new RegExp(secret))
  assert.deepEqual((await loadProviders({id:adminId,role:'admin',token:'synthetic-admin-token',local:false})).map(row=>row.connection.provider),['gemini'])
  assert.deepEqual(lookups,['eq.'+adminId,'eq.'+adminId],'a later explicit read remains actor-scoped')
})
