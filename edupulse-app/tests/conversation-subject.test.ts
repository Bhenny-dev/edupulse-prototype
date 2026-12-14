import { test } from 'node:test'
import assert from 'node:assert/strict'
import { conversationSubject, correctedPublicTopic, priorPublicResearchTopic, profileName } from '../src/lib/rag/conversation.js'
import { planRequest } from '../src/lib/rag/plan.js'

const history=[{role:'user',content:'do you know alexandra?'},{role:'assistant',content:'Did you mean ALEXANDRA SAMPLE?\nRegistered student: ALEXANDRA SAMPLE; student number SYN-001; year 4.'}]
test('person follow-ups keep a bounded English or Filipino subject without generic FB research',()=>{
  for(const message of ['do you know him on fb?','on fb?','sa facebook?','kilala mo ba siya sa fb?','anong year niya?','What program is she in?']) {
    const result=conversationSubject({message,history})
    assert.equal(result.person,'ALEXANDRA SAMPLE');assert.equal(result.personFollowUp,true)
    const plan=planRequest({message,history});assert.match(plan.queries[0]!,/ALEXANDRA SAMPLE/);assert.equal(plan.needsWeb,false)
  }
  const multi=[...history,{role:'user',content:'on fb?'},{role:'assistant',content:'A matching public name does not establish the same person.'}]
  assert.equal(conversationSubject({message:'What year is she?',history:multi}).person,'ALEXANDRA SAMPLE')
})
test('a new topic, missing antecedent, ambiguity and expired history do not guess a person',()=>{
  for(const message of ['What is photosynthesis?','Who is Another Person?','New topic: what is Facebook?','Iba naman, ano ang Facebook?']) {
    const plan=planRequest({message,history});assert.doesNotMatch(plan.queries[0]!,/ALEXANDRA/)
    assert.equal(conversationSubject({message,history}).followUp,false)
  }
  assert.equal(conversationSubject({message:'Who is Another Person?',history}).person,'Another Person')
  assert.equal(conversationSubject({message:'Do you know him on fb?'}).person,'')
  const multiple=[{role:'assistant',content:'Registered student: ALEX SAMPLE; year 1.\nRegistered student: ALEX OTHER; year 2.'}]
  assert.equal(conversationSubject({message:'What year is he?',history:multiple}).ambiguous,true)
  const shift=[...history,{role:'user',content:'What is photosynthesis?'},{role:'assistant',content:'Plants use light.'}]
  assert.equal(conversationSubject({message:'What year is he?',history:shift}).person,'')
  assert.equal(conversationSubject({message:'What year is he?',history:[...history,...Array.from({length:12},()=>({role:'assistant',content:'Other content'}))]}).person,'')
})
test('explicit user and student name questions and corrections resolve the named person',()=>{
  const cases=[
    ['Is there a user named Bhenny?','Bhenny'],
    ['is there a student called bhenny?','bhenny'],
    ['No, there is a student named Bhenny.','Bhenny'],
    ['No, I mean Bhenny.','Bhenny'],
    ['The student’s name is Bhenny.','Bhenny'],
    ['Bhenny is a student.','Bhenny'],
  ] as const
  for(const [message,name] of cases){
    assert.equal(profileName(message),name,message)
    const result=conversationSubject({message,history})
    assert.equal(result.person,name,message)
    assert.equal(result.followUp,false,message)
  }
})
test('a public research thread keeps its topic through pronouns, name corrections and a web correction',()=>{
  const history=[
    {role:'user',content:'can you research about albert einstein'},
    {role:'assistant',content:'Albert Einstein developed special and general relativity.'},
    {role:'user',content:'find him on the internet give me the top 5 of his greatest works'},
    {role:'assistant',content:'Albert Einstein developed special and general relativity.'},
  ]
  assert.equal(priorPublicResearchTopic({message:'find him on the internet give me the top 5 of his greatest works',history:history.slice(0,2)}),'albert einstein')
  assert.equal(priorPublicResearchTopic({message:'no not in edupulse, in the internet',history}),'albert einstein')
  assert.equal(priorPublicResearchTopic({message:'no not in edupulse, in the internet',history:[...history,{role:'user',content:'albert eisntein'},{role:'assistant',content:'Did you mean albert einstein?'}]}),'albert einstein')
  assert.equal(correctedPublicTopic({message:'albert eisntein',history}),'albert einstein')
  assert.equal(correctedPublicTopic({message:'photosynthesis',history}),'', 'an unrelated name remains a System Search query')
  assert.equal(priorPublicResearchTopic({message:'no not in edupulse, in the internet',history:[{role:'user',content:'search the internet for the French Revolution'}]}),'the French Revolution')
  assert.equal(priorPublicResearchTopic({message:'no search my syllabus instead',history}),'', 'a private request never inherits a public topic')
  assert.equal(priorPublicResearchTopic({message:'summarize this',history:[{role:'user',content:'search the internet for the French Revolution'}]}),'the French Revolution', 'a “this” follow-up continues the explicit public request')
  assert.equal(priorPublicResearchTopic({message:'summarize this in my syllabus',history:[{role:'user',content:'search the internet for the French Revolution'}]}),'', 'a private request never inherits a public topic')
  assert.equal(correctedPublicTopic({message:'albert eisntein',history:[...history,{role:'assistant',content:'Albert Einstein developed special and general relativity.'},{role:'user',content:'what is photosynthesis?'},{role:'assistant',content:'Photosynthesis converts light into chemical energy.'}]}),'', 'a changed topic is not revived by a later short name')
  assert.equal(priorPublicResearchTopic({message:'no not in edupulse, in the internet',history:[...history,{role:'assistant',content:'Albert Einstein developed special and general relativity.'},{role:'user',content:'what is photosynthesis?'},{role:'assistant',content:'Photosynthesis converts light into chemical energy.'}]}),'', 'a web correction after a topic change does not reuse the old topic')
})
