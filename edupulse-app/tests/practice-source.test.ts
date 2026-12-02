import test from 'node:test'
import assert from 'node:assert/strict'
import {finishedQuizSource,finishedQuizPrompt,repeatsOfficial,selectedPracticeMaterials,practiceInput,practiceRequest} from '../server/domains/practice.js'

const hex=(n:number)=>String(n).repeat(32).slice(0,32)
const reading={id:hex(1),source_version:hex(2),course_id:'c1',week:3,type:'material',active:true,title:'Loops',content:{title:'Loops',sections:[{heading:'Loops',body:'A loop repeats while its condition holds.'}]}}
const other={id:hex(3),source_version:hex(4),course_id:'c1',week:3,type:'material',active:true,title:'Arrays',content:{title:'Arrays',sections:[{heading:'Arrays',body:'An array stores values by index.'}]}}
const closed={...other,id:hex(5),content:null}
const quiz={id:hex(6),source_version:hex(7),course_id:'c1',week:3,type:'assessment',active:true,title:'Week 3 quiz',
 content:{coverage:{materialIds:[reading.id,closed.id]},questions:[
  {text:'Which loop runs at least once before its test?',options:['for','while','do-while','none'],correctIndex:2,topic:'Loop control'},
  {text:'What stops a while loop that counts to ten?',options:['break only','its condition','a return','nothing'],correctIndex:1,topic:'Loop control'},
  {text:'How many passes does a loop from 0 below 3 make?',options:['2','3','4','unbounded'],correctIndex:1,topic:'Counting'}]}}
const publications=[reading,other,closed,quiz]
const attempts=[{publication_id:quiz.id,score:2,max_score:3}]

test('practice from a finished quiz reads only the covered, still readable teaching and never the official items or keys',()=>{
 assert.equal(finishedQuizSource(publications,[],quiz.id,quiz.source_version),null,'an unsubmitted quiz is not finished')
 assert.equal(finishedQuizSource(publications,attempts,reading.id,reading.source_version),null,'a reading is not a quiz')
 assert.equal(finishedQuizSource(publications,attempts,quiz.id,hex(9)),null,'a revised quiz version is refused')
 const source=finishedQuizSource(publications,attempts,quiz.id,quiz.source_version)!
 assert.deepEqual(source.materials.map(m=>m.id),[reading.id],'uncovered material and closed teaching are left out')
 assert.deepEqual(source.topics,['Loop control','Counting'])
 const prompt=JSON.stringify(finishedQuizPrompt(source))
 for(const q of quiz.content.questions){
  assert.equal(prompt.includes(q.text),false,'no official question text reaches the prompt')
  for(const option of q.options.filter(o=>o.length>3))assert.equal(prompt.includes(`"${option}"`),false,'no official option reaches the prompt')
 }
 assert.equal(/correctIndex/.test(finishedQuizPrompt(source).user),false,'no answer key reaches the supplied data')
 assert.match(prompt,/A loop repeats while its condition holds/)
})

test('an unlinked quiz falls back to its week, and a generated quiz that repeats an official item is rejected',()=>{
 const unlinked={...quiz,content:{questions:quiz.content.questions}}
 assert.deepEqual(finishedQuizSource([reading,other,unlinked],attempts,quiz.id,quiz.source_version)!.materials.map(m=>m.id),[reading.id,other.id])
 const fresh={questions:[{text:'Trace a loop that starts at five and stops below seven.'},{text:'Why does a missing update cause repetition?'},{text:'Pick the loop for an unknown count of inputs.'}]}
 assert.equal(repeatsOfficial(quiz,fresh),false)
 assert.equal(repeatsOfficial(quiz,{questions:[...fresh.questions.slice(0,2),{text:'which loop runs at least once before its test'}]}),true)
 assert.equal(repeatsOfficial(quiz,{questions:[{text:'Q1. What stops a while loop that counts to ten? Explain.'}]}),true)
})

test('practice context accepts only current readable materials in the same course and week',()=>{
 const ref=(publication:typeof reading)=>({publication:publication.id,version:publication.source_version})
 const context={format:'identification' as const,materials:[ref(reading),ref(other)]}
 assert.deepEqual(selectedPracticeMaterials(publications,context),[reading,other])
 for(const item of [closed,{...other,week:4},{...other,course_id:'elsewhere'},{...other,type:'assessment'},
   {...other,content:{...other.content,submissionOnly:true}},{...other,delivery_mode:'block_schedule',delivery_open_at:'2099-01-01'}]){
  assert.equal(selectedPracticeMaterials([reading,item],context),null)
 }
 assert.equal(selectedPracticeMaterials(publications,{...context,materials:[ref(reading),ref(reading)]}),null)
 assert.ok(practiceInput.safeParse({operation:'customize',context}).success)
})

test('the practice generator sends only selected teaching to the provider and persists validated format questions',async t=>{
 const env=['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'] as const
 const old=env.map(key=>process.env[key])
 t.after(()=>env.forEach((key,index)=>{if(old[index]===undefined)delete process.env[key];else process.env[key]=old[index]}))
 process.env.SUPABASE_URL='https://practice.example.invalid'
 process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_synthetic'
 const selected={format:'true_false' as const,itemCount:6,materials:[reading,other].map(item=>({publication:item.id,version:item.source_version}))}
 const owner={id:'student',role:'student' as const,local:false,supportActor:'admin',token:'synthetic-admin'}
 let providerCalls=0
 let invalidQuote=false
 const uploaded={...other,content:{readableTeaching:false,attachments:[{path:'teacher/arrays.txt',name:'arrays.txt'}]}}
 t.mock.method(globalThis,'fetch',async (url:RequestInfo|URL,init?:RequestInit)=>{
  const target=String(url)
  const input=init?.body?JSON.parse(String(init.body)):null
  if(target.includes('/rpc/edupulse_support_action')){
   if(input.operation==='academic.read')return Response.json({publications:publications.map(item=>item===other?uploaded:item),attempts})
   if(input.operation==='submission_receipts')return Response.json([])
   assert.equal(input.operation,'practice.command')
   assert.equal(input.input.operation,'create')
   assert.deepEqual(input.input.context, selected)
   assert.equal(input.input.adminTest,true)
   assert.deepEqual(input.input.questions[0].options,['True','False'])
   assert.equal(input.input.questions[0].correctIndex,1)
   assert.equal(input.input.questions.length,6)
   assert.deepEqual(input.input.questions[0].citation,{publication:reading.id,version:reading.source_version,title:'Loops',section:'Section 1 · Loops',quote:'A loop repeats while its condition holds.',before:'',after:''})
   return Response.json({id:'saved',title:'Loops and arrays'})
  }
  if(target.includes('/storage/v1/object/') && target.endsWith('/arrays.txt'))return new Response('An array stores values by index.')
  assert.equal(target,'https://api.openai.com/v1/chat/completions')
  providerCalls++
  const prompt=JSON.parse(input.messages.find((message:{role:string})=>message.role==='user').content)
  assert.deepEqual(prompt.teaching.map((entry:{title:string})=>entry.title),['Loops','Arrays'])
  assert.equal(prompt.teaching[1].passages[0].text,'An array stores values by index.')
  assert.ok(!JSON.stringify(prompt).includes(quiz.content.questions[0].text))
  return Response.json({choices:[{message:{content:JSON.stringify({title:'Loops and arrays',questions:Array.from({length:6},(_,i)=>({text:'A distinct practice statement '+i,topic:'Loops',explanation:'Use the loop condition.',correct:i>0,
   evidence:{passage:'1.1',quote:invalidQuote?'This quotation was invented.':'A loop repeats while its condition holds.'}}))})}}]})
 })
 const result=await practiceRequest(owner,{operation:'customize',context:selected,adminTest:true},
  {provider:'openai',model:'gpt-4o-mini',apiKey:'synthetic',id:'demo',owner:'admin',expires:Date.now()+60_000})
 assert.deepEqual(result,{id:'saved',title:'Loops and arrays'})
 assert.equal(providerCalls,1)
 invalidQuote=true
 await assert.rejects(practiceRequest(owner,{operation:'customize',context:selected,adminTest:true},
  {provider:'openai',model:'gpt-4o-mini',apiKey:'synthetic',id:'demo',owner:'admin',expires:Date.now()+60_000}),/could not be found/)
})
