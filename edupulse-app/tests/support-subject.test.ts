import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { handleRequest } from '../server/http.js'
import { resolveSupportSubject } from '../server/domains/support.js'

const actorId='11111111-1111-4111-8111-111111111111'
const subjectId='22222222-1111-4111-8111-111111111111'
const otherSubject='33333333-1111-4111-8111-111111111111'
const subject={id:subjectId,role:'student',name:'Synthetic Student',email:'student@example.invalid',department:'College of IT',yearLevel:1,program:'BSIT'}

/** Synthetic transport only. The SQL assertions in support-delivery exercise the real authorization and no-write contract. */
function transport(t:TestContext) {
  const names=['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','LOCAL_WORKSPACE_MODE','VERCEL'] as const
  const previous=Object.fromEntries(names.map(name=>[name,process.env[name]]))
  t.after(()=>{for(const name of names){if(previous[name]===undefined)delete process.env[name];else process.env[name]=previous[name]}})
  Object.assign(process.env,{SUPABASE_URL:'https://support-subject.example.invalid',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic_only',LOCAL_WORKSPACE_MODE:'false'})
  delete process.env.VERCEL
  const state={role:'admin',email:'riverabenlor461@gmail.com',providers:['google'],rpcCode:'',authDenied:false,targetRole:'student',middlePageFailure:false}
  const calls:{path:string;body?:unknown}[]=[]
  t.mock.method(globalThis,'fetch',async(value:RequestInfo|URL,init?:RequestInit)=>{
    const url=new URL(String(value))
    assert.equal(url.origin,'https://support-subject.example.invalid','the test never contacts hosted resources')
    const headers=new Headers(init?.headers)
    assert.equal(headers.get('authorization'),'Bearer synthetic-owner-token','the verified actor token is preserved; the selected subject supplies no credentials')
    if(url.pathname==='/auth/v1/user'){
      calls.push({path:url.pathname})
      if(state.authDenied)return Response.json({code:'bad_jwt',message:'Synthetic expired session'},{status:401})
      return Response.json({id:actorId,email:state.email,app_metadata:{role:state.role,providers:state.providers},user_metadata:{full_name:'Synthetic Owner',role:'admin'}})
    }
    assert.equal(url.pathname,'/rest/v1/rpc/edupulse_support_action','no business, audit, provider, or conversation writes are requested')
    assert.equal(init?.method,'POST','PostgREST RPC transport uses POST even for the read-only subject operation')
    const body=JSON.parse(String(init?.body));calls.push({path:url.pathname,body})
    if(body.operation==='academic.management.home'){
      assert.equal(body.subject,subjectId)
      assert.deepEqual(body.input,{term:'2026-2027|1st Semester',compact:true})
      return Response.json({institutional:[],courses:[],enrollments:[],publications:[],deliverySchedules:[],termChoices:[]})
    }
    if(body.operation==='academic.management.records'){
      assert.equal(body.subject,subjectId)
      return Response.json({institutional:[],courses:[],enrollments:[],publications:[],deliverySchedules:[],faculty:[],events:[]})
    }
    if(body.operation==='academic.management.participation')return Response.json({students:[],attempts:{},accesses:{},questions:{}})
    if(body.operation==='academic.management.student-records')return Response.json({attempts:[],accesses:[]})
    if(body.operation==='academic.instructor.records')return Response.json({institutional:[],courses:[{id:'one'}],enrollments:[],deliverySchedules:[],notices:[],events:[],
      publications:[{id:'one-quiz',course_id:'one'},{id:'two-quiz',course_id:'two'}],attempts:[{id:'waiting-one',publication_id:'one-quiz'},{id:'waiting-two',publication_id:'two-quiz'}]})
    if(body.operation==='academic.instructor.class')return Response.json({attempts:[{id:'waiting-one',publication_id:'one-quiz'},{id:'marked-one',publication_id:'one-quiz'}],accesses:[],reading:[],sessions:[]})
    if(body.operation==='academic.management.schedule'){
      assert.equal(body.subject,subjectId)
      assert.deepEqual(body.input,{term:'2026-2027|1st Semester'})
      return Response.json({institutional:[],termChoices:[],managementAlerts:[]})
    }
    if(body.operation==='academic.management.delivery'){
      assert.equal(body.subject,subjectId)
      assert.deepEqual(body.input,{term:'2026-2027|1st Semester'})
      return Response.json({institutional:[],courses:[],publications:[],deliverySchedules:[],deliveryParticipation:[],termChoices:[],managementAlerts:[]})
    }
    if(body.operation==='academic.read.page'){
      assert.equal(body.subject,subjectId)
      assert.equal(body.input.role,state.targetRole)
      const {resource,offset}=body.input
      if(resource==='directory')return Response.json({instructors:[{id:'synthetic-instructor'}],students:[]})
      if(resource==='faculty')return Response.json([{id:'synthetic-instructor'}])
      if(resource==='attempts'){
        if(state.middlePageFailure&&offset===500)return Response.json({code:'57014',message:'canceling statement due to statement timeout'},{status:500})
        return Response.json(Array.from({length:Math.min(500,1205-offset)},(_,id)=>({id:offset+id})))
      }
      return Response.json([])
    }
    assert.deepEqual(body,{subject:subjectId,operation:'subject',input:{}})
    if(state.rpcCode)return Response.json({code:state.rpcCode,message:'Synthetic private database detail'},{status:state.rpcCode==='42501'?403:503})
    return Response.json({...subject,role:state.targetRole})
  })
  const get=(id=subjectId,headers:Record<string,string>={})=>handleRequest(new Request(`http://localhost/api/ai?action=support&subject=${encodeURIComponent(id)}&operation=enter&role=admin`,{headers:{authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':otherSubject,...headers}}))
  return {state,calls,get}
}

for (const view of ['schedule','delivery']) test(`delegated ${view} sends only the selected term projection and notices`, async t=>{
  const {state,calls}=transport(t)
  state.targetRole='dean'
  const response=await handleRequest(new Request('http://localhost/api/ai?action=academic',{headers:{
    authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':subjectId,
    'X-EduPulse-Management-Term':'2026-2027|1st Semester','X-EduPulse-Academic-View':view
  }}))
  assert.equal(response.status,200)
  const operations=calls.map(call=>call.body as {operation?:string;input?:{resource?:string}}|undefined).filter(Boolean)
  assert.deepEqual(operations.map(call=>call?.operation),['subject',`academic.management.${view}`,'academic.read.page'])
  assert.equal(operations.at(-1)?.input?.resource,'notices')
  assert.equal((await response.json()).directory,undefined)
})

test('delegated management Home uses its selected term projection and rejects a non-management subject', async t=>{
  const {state,calls}=transport(t)
  const read=()=>handleRequest(new Request('http://localhost/api/ai?action=academic',{
    headers:{authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':subjectId,'X-EduPulse-Management-Term':'2026-2027|1st Semester'},
  }))
  for(const role of ['dean','associate_dean']){
    state.targetRole=role
    calls.length=0
    const response=await read()
    assert.equal(response.status,200)
    assert.equal(response.headers.get('cache-control'),'no-store')
    const reads=calls.flatMap(call=>call.body?[call.body]:[]) as {operation:string;input:{resource?:string}}[]
    assert.deepEqual(new Set(reads.map(call=>call.operation)), new Set(['subject','academic.management.home','academic.read.page']))
    assert.deepEqual(new Set(reads.filter(call=>call.operation==='academic.read.page').map(call=>call.input.resource)), new Set(['directory','notices']))
  }
  state.targetRole='student'
  assert.equal((await read()).status,403)
})

test('GET support subject is repeatable, read-only and reauthenticates the actor on every request',async t=>{
  const {state,calls,get}=transport(t)
  for(let attempt=0;attempt<2;attempt++){
    const response=await get()
    assert.equal(response.status,200)
    assert.equal(response.headers.get('Cache-Control'),'no-store')
    assert.deepEqual(await response.json(),subject)
  }
  assert.deepEqual(calls.map(call=>call.path),['/auth/v1/user','/rest/v1/rpc/edupulse_support_action','/auth/v1/user','/rest/v1/rpc/edupulse_support_action'])
  state.role='student'
  const denied=await get()
  assert.equal(denied.status,403)
  assert.equal((await denied.json()).error.code,'SUPPORT_FORBIDDEN')
  assert.equal(calls.length,5,'a changed actor role is denied before another subject RPC')
})

test('GET support subject rejects malformed IDs and unverified or non-admin actors before database access',async t=>{
  const {state,calls,get}=transport(t)
  for(const id of ['', 'not-a-uuid', `${subjectId}/workspace`, '11111111-1111-1111-1111-111111111111'])assert.equal((await get(id)).status,403)
  for(const role of ['student','instructor','dean','associate_dean']){
    state.role=role
    assert.equal((await get()).status,403)
  }
  state.role='admin';state.email='another-admin@example.invalid'
  assert.equal((await get()).status,403)
  state.email='riverabenlor461@gmail.com';state.providers=['email']
  assert.equal((await get()).status,403)
  state.providers=['google'];state.authDenied=true
  assert.equal((await get()).status,401)
  assert(calls.every(call=>call.path==='/auth/v1/user'),'denials never invoke a support RPC')
  const beforeAnonymous=calls.length
  assert.equal((await handleRequest(new Request(`http://localhost/api/ai?action=support&subject=${subjectId}&role=admin`,{headers:{'X-EduPulse-Subject':subjectId}}))).status,403)
  process.env.LOCAL_WORKSPACE_MODE='true'
  assert.equal((await handleRequest(new Request(`http://localhost/api/ai?action=support&subject=${subjectId}`))).status,403)
  await assert.rejects(resolveSupportSubject({id:actorId,role:'admin',local:true},subjectId),{status:403,code:'SUPPORT_FORBIDDEN'})
  assert.equal(calls.length,beforeAnonymous,'guest and local identities cannot reach the hosted directory')
})

test('GET support subject does not reuse a prior result after database authorization or availability fails',async t=>{
  const {state,calls,get}=transport(t)
  assert.equal((await get()).status,200)
  for(const [code,status] of [['42501',403],['XX000',503]] as const){
    state.rpcCode=code
    const response=await get(),result=await response.json()
    assert.equal(response.status,status)
    assert.equal(result.error.code,'SUPPORT_UNAVAILABLE')
    assert.equal(result.id,undefined)
    assert.doesNotMatch(JSON.stringify(result),/Synthetic private database detail/)
  }
  assert.equal(calls.filter(call=>call.path==='/auth/v1/user').length,3)
  assert.equal(calls.filter(call=>call.path.endsWith('edupulse_support_action')).length,3)
})

test('the second assigned Google admin can resolve a subject, but a role or provider change revokes access',async t=>{
  const {state,calls,get}=transport(t)
  state.email='2024-1-0262.botay@kcp.edu.ph'
  assert.equal((await get()).status,200)
  state.role='student';assert.equal((await get()).status,403)
  state.role='admin';state.providers=['email'];assert.equal((await get()).status,403)
  assert.equal(calls.filter(call=>call.path!=='/auth/v1/user').length,1)
})


test('verified Admin loads all Dean pages and can retry the same selected view after a page timeout',async t=>{
  const {state,calls}=transport(t)
  state.targetRole='dean'
  const records=()=>handleRequest(new Request('http://localhost/api/ai?action=academic',{headers:{authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':subjectId}}))
  state.middlePageFailure=true
  let response=await records()
  assert.equal(response.status,503)
  const failed=await response.json()
  assert.equal(failed.error.code,'ACADEMIC_UNAVAILABLE')
  assert.match(failed.error.message,/selected Admin view/)
  assert.equal(failed.attempts,undefined)
  assert.doesNotMatch(JSON.stringify(failed),/statement timeout/)

  state.middlePageFailure=false
  calls.length=0
  response=await records()
  assert.equal(response.status,200)
  const dean=await response.json()
  assert.equal(dean.attempts.length,1205)
  assert.equal(dean.attempts.at(-1).id,1204)
  assert.equal(dean.directory.instructors.length,1)
  assert.equal(dean.faculty.length,1)
  const rpc=calls.flatMap(call=>call.body?[call.body as {operation:string;input:{resource?:string;offset?:number}}]:[])
  assert.equal(rpc[0].operation,'subject','the selected account is verified before records load')
  assert.deepEqual(rpc.filter(call=>call.input.resource==='attempts').map(call=>call.input.offset),[0,500,1000])
  assert(rpc.slice(1).every(call=>call.operation==='academic.read.page'))

  state.targetRole='associate_dean'
  calls.length=0
  response=await records()
  assert.equal(response.status,200)
  assert.deepEqual((await response.json()).attempts,[])
  assert(!calls.some(call=>['attempts','material_access','material_progress','assessment_sessions'].includes((call.body as {input?:{resource?:string}})?.input?.resource||'')))
})

for (const view of ['people','rosters','performance']) test(`delegated ${view} uses one compact read, never table pages of participation`, async t=>{
  const {state,calls}=transport(t)
  const read=()=>handleRequest(new Request('http://localhost/api/ai?action=academic',{headers:{
    authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':subjectId,'X-EduPulse-Management-Term':'all','X-EduPulse-Academic-View':view}}))
  state.targetRole='dean'
  const response=await read(),body=await response.json()
  assert.equal(response.status,200)
  const operations=calls.flatMap(call=>call.body?[call.body]:[]) as {operation:string;input:{resource?:string;scope?:string}}[]
  assert.equal(operations.find(call=>call.operation==='academic.management.records')?.input.scope,view)
  assert.ok(operations.length<=8,`${operations.length} gateway calls`)
  assert.ok(operations.every(call=>call.operation!=='academic.read.page'||['notices','directory'].includes(String(call.input.resource))))
  assert.equal(operations.some(call=>call.operation==='academic.management.participation'),view==='performance')
  assert.equal(body.studentRecords,view==='people'?'on-request':undefined)
  state.targetRole='associate_dean'
  const coordinator=await read()
  assert.equal(coordinator.status,view==='performance'?403:200)
  if(coordinator.ok)assert.equal((await coordinator.json()).studentRecords,undefined)
  state.targetRole='instructor'
  assert.equal((await read()).status,403)
})

test('student results on request stay with the Dean and take a bounded list of addresses', async t=>{
  const {state,calls}=transport(t)
  const post=(emails:string[])=>handleRequest(new Request('http://localhost/api/ai?action=academic',{method:'POST',body:JSON.stringify({operation:'student-records',emails}),
    headers:{'content-type':'application/json',origin:'http://localhost',authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':subjectId}}))
  state.targetRole='dean'
  const many=Array.from({length:200},(_,index)=>`student.number.${index}@example.invalid`)
  const response=await post(many)
  assert.equal(response.status,200)
  assert.deepEqual(await response.json(),{attempts:[],accesses:[]})
  assert.ok(calls.some(call=>(call.body as {operation?:string}|undefined)?.operation==='academic.management.student-records'))
  assert.equal((await post([...many,'one.more@example.invalid'])).status,400)
  assert.equal((await post([])).status,400)
  for(const role of ['associate_dean','instructor','student']){state.targetRole=role;assert.equal((await post(['a@example.invalid'])).status,403)}
})

test('delegated instructor pages read Home and only the open class, and refuse other roles', async t=>{
  const {state,calls}=transport(t)
  const read=(view:string,classes?:string)=>handleRequest(new Request('http://localhost/api/ai?action=academic',{headers:{authorization:'Bearer synthetic-owner-token','X-EduPulse-Subject':subjectId,
    'X-EduPulse-Academic-View':view,...(classes===undefined?{}:{'X-EduPulse-Academic-Classes':classes})}}))
  const operations=()=>calls.splice(0).flatMap(call=>call.body?[call.body as {operation:string;input:object}]:[])
  state.targetRole='instructor'
  const home=await (await read('instructor')).json()
  assert.deepEqual(home.classActivity,[])
  assert.deepEqual(home.attempts.map((row:{id:string})=>row.id),['waiting-one','waiting-two'])
  const homeCalls=operations()
  assert.ok(!homeCalls.some(call=>['academic.read','academic.instructor.class'].includes(call.operation)))
  const opened=await (await read('instructor','one,one')).json()
  assert.deepEqual(opened.classActivity,['one'])
  assert.deepEqual(opened.attempts.map((row:{id:string})=>row.id).sort(),['marked-one','waiting-one','waiting-two'],'the open class is complete and nothing is listed twice')
  assert.deepEqual(operations().find(call=>call.operation==='academic.instructor.class')?.input,{courses:['one']})
  const only=await (await read('class','one')).json()
  assert.deepEqual(Object.keys(only).sort(),['accesses','attempts','classActivity','mode','reading','sessions'])
  assert.ok(!operations().some(call=>call.operation==='academic.instructor.records'))
  assert.equal((await read('class','one;drop')).status,400)
  for(const role of ['dean','associate_dean','student']){state.targetRole=role;for(const view of ['instructor','class'])assert.equal((await read(view,'one')).status,403)}
})
