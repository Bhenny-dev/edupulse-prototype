import type { Page } from '@playwright/test'
import { accountSupportUI } from './account-support-fixture'
import { lookupAnswer, socialProfileAnswer, selfAccountAnswer } from '../server/systemLookup'
import { conversationSubject, priorPublicResearchTopic, profileName, resolvePublicReference, selfAccountQuestion } from '../src/lib/rag/conversation'
import { chatInput } from '../server/contracts'
import type { Evidence } from '../src/lib/rag/types'
import { courseLoadHelp } from '../src/lib/systemChatPolicy'
import { makePdf } from './fixtures'
import { createHash } from 'node:crypto'

/** Synthetic records and transport, with the deterministic answer builder. */
export async function systemSearchUI(page:Page,role:'instructor'|'associate_dean'|'admin'='instructor') {
  const base=await accountSupportUI(page,role==='instructor'?'instructor':role)
  let fileStatus=200
  const original=Buffer.from(makePdf([['Orbital tracker calibration', 'The antenna aligns on the tracked target.'], ['Calibration log', 'Calibrate the antenna against the reference beacon.'], ['Orbital tracker', 'Highlighted matched passage: calibrate the antenna every 30 minutes.']]))
  const sha256=createHash('sha256').update(original).digest('hex')
  const originalSource={id:'orbital-tracker-source',name:'orbital-tracker.pdf',mime:'application/pdf',sha256,size:original.length}
  const retained={id:'orbital-tracker-retained',sourceId:originalSource.id}
  const searchCalls:string[]=[]
  await page.route('**/api/ai?*',async route=>{
    const action=new URL(route.request().url()).searchParams.get('action')||''
    const supportSubject=route.request().headers()['x-edupulse-subject']
    if(action==='health')return route.fulfill({json:{ready:false,provider:'none',model:null,connection:null,database:{ready:true,kind:'synthetic'},identity:{mode:'account',role:role==='associate_dean'?role:role==='admin'?'admin':'instructor'},message:'System Search available; no generation provider connected'}})
    if(action==='syllabus-sources'){
      const {operation,id}=route.request().postDataJSON()
      if(operation==='indexed-citation'&&id===originalSource.id)return route.fulfill(fileStatus===200?{json:{source:originalSource}}:{status:fileStatus,json:{error:{code:'SOURCE_NOT_FOUND',message:'The original file is unavailable for this account.'}}})
      if(operation==='open'&&id===retained.id)return route.fulfill({json:{sha256,name:'ground-station-handbook.pdf',mime:'application/pdf',base64:original.toString('base64')}})
      return route.fallback()
    }
    if(action!=='chat'&&action!=='chat-context'&&action!=='system-chat')return route.fallback()
    if(action==='system-chat'||action==='chat-context')searchCalls.push(action)
    const input=chatInput.parse(route.request().postDataJSON()),web=/photosynthesis/i.test(input.message),help=/publsih|How do I create/i.test(input.message)
    const topic=priorPublicResearchTopic(input)
    if (/Einstein/i.test(input.message) || /Einstein/i.test(topic)) {
      const message = topic ? resolvePublicReference(input.message, topic) : input.message
      const source: Evidence = {
        id: 'einstein-source', documentId: null, title: 'Albert Einstein and the photoelectric effect',
        text: 'Albert Einstein explained the photoelectric effect by treating light energy as discrete quanta.',
        page: null, section: 'Controlled example excerpt', flagged: false, origin: 'web', method: 'web-search',
        similarity: null, relevance: null, rrf: 1, query: message, url: 'https://www.nobelprize.org/prizes/physics/1921/einstein/facts/',
      }
      const answer = await lookupAnswer({ ...input, message }, [source], AbortSignal.timeout(5000), 'web', undefined, undefined, true)
      return route.fulfill({ json: answer })
    }
    if(/orbital tracker/i.test(input.message)){
      const source:Evidence={
        id:originalSource.id,documentId:originalSource.id,title:'Orbital tracker calibration reference',
        text:'Calibrate the antenna against the reference beacon every 30 minutes.',
        page:3,section:'Orbital tracker',flagged:false,origin:'account',method:'provided',
        similarity:null,relevance:null,rrf:1,query:input.message,retainedId:retained.id,
        passageId:'orbital-passage-3',
      } as Evidence
      const answer=await lookupAnswer(input,[source],AbortSignal.timeout(5000),'system')
      return route.fulfill({json:action==='chat'||action==='system-chat'?answer:{input,evidence:[source],warnings:[],privateContext:true,answer,identity:{id:'synthetic-staff',role:'instructor',local:false}}})
    }
    if(selfAccountQuestion(input.message)){
      const identity={id:'11111111-1111-4111-8111-111111111111',name:'Synthetic Instructor',email:'teacher@example.invalid',role:'instructor' as const,local:false}
      const answer=await selfAccountAnswer(input,identity,identity,AbortSignal.timeout(5000))
      return route.fulfill({json:action==='chat'||action==='system-chat'?answer:{input,evidence:answer.sources,warnings:[],privateContext:true,answer,identity}})
    }
    const subject=conversationSubject(input)
    const requestedName=subject.person||profileName(input.message),bhenny=/\bbhenn?ny\b/i.test(requestedName)
    const personName=bhenny?'BHENNNY RIVERA SAMPLE':'ALEXANDRA BENLOR DAYSA SAMPLE',studentNumber=bhenny?'SYN-002':'SYN-001'
    const source:Evidence={id:web?'public-plant':help?'guide-publish':'student-profile',documentId:null,title:web?'Photosynthesis':help?'Courseware review and publishing':'Live authorized student profile',text:web?'Photosynthesis converts light energy into chemical energy in plants.':help?'Mark an item checked before publishing it. Students see published items only.':`Registered student: ${personName}; student number ${studentNumber}; year 4; department College of IT; program BSIT.`,page:null,section:null,flagged:false,origin:web?'web':help?'public-guide':'account',method:web?'web-search':'provided',similarity:null,relevance:null,rrf:1,query:input.message,...(web?{url:'https://openalex.org/W123'}:{})}
    if(subject.social&&subject.person!==personName)throw new Error('The actual conversation resolver did not retain the sample person')
    const correction=web||help||!profileName(input.message)?undefined:personName
    const answer=subject.social?await socialProfileAnswer(input,[source],AbortSignal.timeout(5000)):await lookupAnswer(input,[source],AbortSignal.timeout(5000),web?'web':'system',correction)
    return route.fulfill({json:action==='chat'||action==='system-chat'?answer:{input,evidence:[source],warnings:[],privateContext:!web,answer,identity:{id:'synthetic-staff',role:'instructor',local:false}}})
  })
  return {...base,searchCalls,fileStatus:(status:number)=>{fileStatus=status}}
}
