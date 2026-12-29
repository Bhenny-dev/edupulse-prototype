import assert from 'node:assert/strict'
import test from 'node:test'
import {extractDocument} from '../server/ingest/formats.mjs'
import {draftPassage,itemPassage,passageChain,passageKey,sourceCount} from '../src/lib/rag/draftPassages'

test('reference HTML preserves the article text while excluding site navigation, nested banners and hidden content',async()=>{
  const html='<html><body><header>Login</header><main><article><h1>Named values</h1><nav>Courses</nav><p>A variable stores a value.</p><div class="cookie-banner"><div>Manage cookies</div></div><p hidden>Promo</p><footer>Subscribe</footer></article></main></body></html>'
  const result=await extractDocument(new TextEncoder().encode(html),'lesson.html')
  assert.match(result.text,/Named values/);assert.match(result.text,/A variable stores a value/)
  assert.doesNotMatch(result.text,/Login|Courses|cookies|Promo|Subscribe/)
})

test('assessment quotations resolve within a single covered material and keep its heading and page',()=>{
  const text='Topic lesson\n\nAssigned reading\n[[Page 2]]\nA variable stores a value. Assignment updates it.'
  const attachment={path:'11111111-1111-4111-8111-111111111111/88888888-8888-4888-8888-888888888888/assigned.pdf',name:'assigned.pdf'}
  const locations=[{start:text.indexOf('[['),end:text.length,title:'Topic lesson',section:'Assigned reading',attachment}]
  const item={text:'What does assignment do?',explanation:'Assignment updates the stored value.',sourceQuote:'A variable stores a value.'}
  const hit=draftPassage(item,[],text,locations)
  assert.equal(hit?.location,'Assigned reading · Page 2')
  assert.equal(hit?.title,'Topic lesson')
  assert.equal(hit?.page,2)
  assert.deepEqual(hit?.attachment,attachment)
  assert.equal(hit?.key,passageKey(item))
  assert.notEqual(hit?.key,passageKey({...item,explanation:'Changed answer'}))
  assert.equal(draftPassage({...item,sourceQuote:'This wording was invented.'},[],text,locations),undefined)
})

const reference={title:'Programming source',location:'Page 2',quote:'Assignment updates the stored value.',before:'A variable stores a value. ',after:''}
const section={heading:'Named values',body:'A variable stores a value [1]. Assignment updates the stored value.'}
const material=(body=section.body)=>({title:'Variables lesson',sections:[{heading:'Welcome',body:'Read this first.'},{...section,body}],ai:{passages:[{key:passageKey(section),...reference}]}})
const question={text:'What does assignment do?',explanation:'It updates the stored value.',options:['Updates it','Deletes it'],correctIndex:0}
const assessment={questions:[question,{text:'Name one example.',options:[]}],coverage:{materialIds:['missing','lesson']},ai:{passages:[{key:passageKey(question),title:'Variables lesson',location:'Named values',quote:'A variable stores a value [2]. Assignment updates the stored value.',before:'',after:''}]}}

test('a question leads to its lesson section and to the reference behind that section',()=>{
  const passage=itemPassage(question,assessment)
  assert.equal(passage?.title,'Variables lesson')
  const chain=passageChain(passage!,assessment,{lesson:{content:material()}})
  assert.equal(chain?.section,'Variables lesson · Named values')
  assert.equal(chain?.passage?.title,'Programming source')
  assert.deepEqual(passageChain(passage!,assessment,{lesson:{content:material('This section was written again.')}}),{changed:true})
  const edited=passageChain(passage!,assessment,{lesson:{content:material(section.body+' One more sentence.')}})
  assert.equal(edited?.section,'Variables lesson · Named values')
  assert.equal(edited?.passage,undefined,'an edited section no longer has a recorded source')
  assert.equal(passageChain(passage!,assessment,{}),null,'without the covered material there is nothing to say')
  assert.equal(passageChain({...passage!,attachment:{path:'x',name:'lesson.pdf'}},assessment,{lesson:{content:material()}}),null,'a passage from a file is its own source')
})

test('the reader counts the items with a source and leaves out what the AI did not write',()=>{
  assert.equal(sourceCount(assessment),'1 of 2 questions has a source passage')
  assert.equal(sourceCount({...assessment,questions:[question,question]}),'2 of 2 questions have a source passage')
  assert.equal(sourceCount(material()),'1 of 2 sections has a source passage')
  assert.equal(sourceCount({sections:[section],ai:{requestId:'older-draft'}}),'0 of 1 section has a source passage')
  assert.equal(sourceCount({sections:[section]}),'')
  assert.equal(sourceCount({sections:[section],ai:{manualAttachment:true,requestId:'upload'}}),'')
  assert.equal(sourceCount({sections:[],ai:{passages:[]}}),'')
})
