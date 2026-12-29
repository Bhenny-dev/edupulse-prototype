import test from 'node:test'
import assert from 'node:assert/strict'
import {finishedQuizSource,repeatsOfficial,selectedPracticeMaterials,practiceInput,practiceRequest} from '../server/domains/practice.js'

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
})

test('a finished quiz uses one week of covered teaching: its own, else the earliest that is open',()=>{
 const week=(number:number,index:number)=>({...reading,id:hex(index),week:number})
 const covers=(materials:{id:string}[])=>({...quiz,content:{...quiz.content,coverage:{materialIds:materials.map(m=>m.id)}}})
 const pick=(materials:ReturnType<typeof week>[])=>finishedQuizSource([...materials,covers(materials)],attempts,quiz.id,quiz.source_version)!.materials.map(m=>m.id)
 assert.deepEqual(pick([week(1,11),week(3,12),week(2,13)]),[hex(12)])
 assert.deepEqual(pick([week(2,13),week(1,11),week(1,14)]),[hex(11),hex(14)])
 assert.equal(pick(Array.from({length:8},(_,i)=>week(3,20+i))).length,6)
 const later={...week(3,12),delivery_mode:'block_schedule',delivery_open_at:'2099-01-01'}
 assert.deepEqual(finishedQuizSource([later,week(1,11),covers([later,week(1,11)])],attempts,quiz.id,quiz.source_version)!.materials.map(m=>m.id),[hex(11)],'teaching whose window is not open is left out')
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
  {provider:'openai',model:'gpt-4o-mini',apiKey:'synthetic',id:'demo',owner:'admin',expires:Date.now()+60_000}),/could not write a complete practice set this time\. Nothing was saved/)
 assert.equal(providerCalls,3,'one bad reply is asked for once more')
})

const connection={provider:'openai' as const,model:'gpt-4o-mini',apiKey:'synthetic',id:'demo',owner:'admin',expires:Date.now()+60_000}
const learner={id:'student',role:'student' as const,local:false,supportActor:'admin',token:'synthetic-admin'}
const quote='A loop repeats while its condition holds.'
const goodSet=(change:(item:any,index:number)=>any=item=>item,count=5)=>({title:'Loop practice',questions:Array.from({length:count},(_,index)=>change({text:`Trace number ${index+1}: which value ends this loop?`,topic:'Loop control',
 explanation:'The loop ends when its condition is false.',options:['a','b','c','d'].map(name=>`${name}${index}`),correctIndex:index%4,evidence:{passage:'1.1',quote}},index))})
/** Runs one practice request; the provider answers with `replies` in order and `saved` receives what is stored. */
function practice(t:any,replies:unknown[],items=publications as any[]){
 const names=['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY'] as const,old=names.map(name=>process.env[name])
 t.after(()=>names.forEach((name,index)=>{if(old[index]===undefined)delete process.env[name];else process.env[name]=old[index]}))
 process.env.SUPABASE_URL='https://practice.example.invalid';process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_synthetic'
 const prompts:string[]=[],saved:any[]=[]
 t.mock.method(globalThis,'fetch',async (url:RequestInfo|URL,init?:RequestInit)=>{
  const input=JSON.parse(String(init?.body))
  if(String(url).includes('/rpc/edupulse_support_action')){
   if(input.operation==='academic.read')return Response.json({publications:items,attempts})
   if(input.operation==='submission_receipts')return Response.json([])
   saved.push(input.input);return Response.json({id:'saved',title:input.input.title})
  }
  prompts.push(input.messages.map((message:{content:string})=>message.content).join('\n'))
  const reply=replies[Math.min(prompts.length,replies.length)-1]
  return Response.json({choices:[{message:{content:typeof reply==='string'?reply:JSON.stringify(reply)}}]})
 })
 return {prompts,saved,generate:(source:'reading'|'advanced'|'assessment',item=source==='assessment'?quiz:reading)=>practiceRequest(learner,{operation:'generate',source,publication:item.id,version:item.source_version,adminTest:true},connection)}
}
const marked={...reading,content:{...reading.content,advancedReading:true}}

test('practice from a reading, an advanced reading and a finished quiz explains every answer and cites the teaching',async t=>{
 for(const source of ['reading','advanced','assessment'] as const)await t.test(source,async t=>{
  const run=practice(t,[goodSet()],[marked,other,closed,quiz])
  await run.generate(source)
  const [command]=run.saved
  assert.equal(run.prompts.length,1);assert.equal(command.questions.length,5)
  assert.deepEqual([command.publication,command.version],[reading.id,reading.source_version])
  assert.deepEqual(command.context,{format:'multiple_choice',materials:[{publication:reading.id,version:reading.source_version}],itemCount:5})
  assert.equal(command.sourceKind,source==='advanced'?'advanced':undefined,'a finished quiz is saved like a reading practice')
  assert.equal(command.title,source==='assessment'?'Practice for Week 3 quiz':'Loop practice')
  for(const question of command.questions){assert.ok(question.explanation);assert.deepEqual([question.citation.title,question.citation.quote],['Loops',quote])}
  for(const item of quiz.content.questions){
   assert.equal(run.prompts[0]!.includes(item.text),false,'no official question reaches the prompt')
   for(const option of item.options.filter(value=>value.length>3))assert.equal(run.prompts[0]!.includes(`"${option}"`),false,'no official option reaches the prompt')
  }
  assert.equal(run.prompts[0]!.includes('"Counting"'),source==='assessment','only a finished quiz sends its topic labels')
 })
})

test('one bad reply is asked for again with the reason, and two save nothing',async t=>{
 const official=goodSet((item,index)=>index===1?{...item,text:quiz.content.questions[1]!.text}:item)
 const invented=goodSet((item,index)=>index===2?{...item,evidence:{passage:'1.1',quote:'This quotation was invented.'}}:item)
 for(const [name,bad,reason] of [['repeated',official,/Question 2 repeats an existing item/],['not in the passage',invented,/quotation of question 3 is not in the passage/],['too few',goodSet(undefined,4),/exactly 5|with 5 different questions/],['not JSON','Here are your questions.',/one complete JSON object/]] as const)await t.test(name,async t=>{
  const run=practice(t,[bad,goodSet()])
  await run.generate('assessment')
  assert.equal(run.prompts.length,2);assert.match(run.prompts[1]!,reason);assert.equal(run.saved.length,1)
  assert.equal(run.prompts[1]!.includes(quiz.content.questions[1]!.text),false,'the reason never shows an official question')
 })
 await t.test('twice',async t=>{
  const run=practice(t,[official])
  await assert.rejects(run.generate('assessment'),{code:'PRACTICE_INVALID',message:'The AI could not write a complete practice set this time. Nothing was saved. Try again.'})
  assert.equal(run.prompts.length,2);assert.equal(run.saved.length,0)
 })
})

test('covered teaching without readable text is left out of finished-quiz practice, and a reading without it says so',async t=>{
 const silent={...other,content:{title:'Arrays',sections:[{heading:'Arrays',body:'Open the attached files.'}]}}
 const covering={...quiz,content:{...quiz.content,coverage:{materialIds:[silent.id,reading.id]}}}
 const run=practice(t,[goodSet()],[silent,reading,covering])
 await run.generate('assessment')
 assert.deepEqual(run.saved[0].context.materials,[{publication:reading.id,version:reading.source_version}])
 await assert.rejects(run.generate('reading',silent as any),{code:'PRACTICE_SOURCE_UNREADABLE'})
})
