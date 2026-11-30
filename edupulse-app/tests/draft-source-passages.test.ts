import assert from 'node:assert/strict'
import test from 'node:test'
import {extractDocument} from '../server/ingest/formats.mjs'
import {draftPassage,passageKey} from '../src/lib/rag/draftPassages'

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
