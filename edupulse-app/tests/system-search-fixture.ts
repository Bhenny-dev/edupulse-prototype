import type { Page } from '@playwright/test'
import { accountSupportUI } from './account-support-fixture'
import { continuedPublicSearch, lookupAnswer, socialProfileAnswer, selfAccountAnswer, systemLookup } from '../server/systemLookup'
import { conversationSubject, priorPublicResearchTopic, profileName, publicResearchSubject, selfAccountQuestion } from '../src/lib/rag/conversation'
import { searchWeb } from '../server/external/web'
import { chatInput } from '../server/contracts'
import type { Evidence } from '../src/lib/rag/types'
import { courseLoadHelp } from '../src/lib/systemChatPolicy'
import { makePdf } from './fixtures'
import { createHash } from 'node:crypto'

const passage = 'A tiny orbital tracker calibrates its antenna by recording a reference signal before each pass.'
const original = Buffer.from(makePdf([
  ['Fictional ground station handbook','Section 1. Setup and shared equipment'],
  ['Section 2. Receiver settings','Review the receiver display and record its voltage.'],
  ['Section 3. Orbital tracker calibration', ...Array.from({length:19},(_,index)=>`Preparation check ${index+1}: verify the ground station configuration.`), passage,'Compare the reading with the calibration log.'],
]))
const sha256 = createHash('sha256').update(original).digest('hex')
const retained = {id:'88888888-8888-4888-8888-888888888888',sha256,readAt:'2026-11-30T00:00:00.000Z',reference:{title:'Ground station handbook',authors:'Sample Operations Team',year:'2026',publisher:'Fictional Observatories',kind:'book' as const,url:''},truncated:false}
const originalSource:Evidence={id:'99999999-9999-4999-8999-999999999999',documentId:'88888888-8888-4888-8888-888888888888',title:retained.reference.title,text:passage,page:null,section:'Orbital tracker calibration',flagged:false,origin:'private',method:'keyword',similarity:null,relevance:null,rrf:1,query:'',retained}

/** Synthetic records and transport, with the deterministic answer builder. */
export async function systemSearchUI(page:Page, role:'admin'|'instructor'|'associate_dean'='instructor') {
  const base=await accountSupportUI(page,role)
  const calls:string[]=[]
  let fileStatus=200
  await page.route('**/api/ai?*',async route=>{
    const action=new URL(route.request().url()).searchParams.get('action')||''
    const supportSubject=route.request().headers()['x-edupulse-subject']
    if(action==='health')return route.fulfill({json:{ready:false,provider:'none',model:null,connection:null,database:{ready:true,kind:'synthetic'},identity:{mode:'account',role},message:'System Search available; no generation provider connected'}})
    if(action==='syllabus-sources'){
      const {operation,id}=route.request().postDataJSON()
      calls.push(operation)
      if(operation==='indexed-citation'&&id===originalSource.id)return route.fulfill(fileStatus===200?{json:{source:originalSource}}:{status:fileStatus,json:{error:{code:'SOURCE_NOT_FOUND',message:'The original file is unavailable for this account.'}}})
      if(operation==='open'&&id===retained.id)return route.fulfill({json:{sha256,name:'ground-station-handbook.pdf',mime:'application/pdf',base64:original.toString('base64')}})
      return route.fallback()
    }
    if(action!=='chat'&&action!=='chat-context'&&action!=='system-chat')return route.fallback()
    calls.push(action)
    const input=chatInput.parse(route.request().postDataJSON()),web=/photosynthesis/i.test(input.message),help=/publsih|How do I create/i.test(input.message)
    if(courseLoadHelp(input.message,input.history)){
      const owner={id:'11111111-1111-4111-8111-111111111111',role,local:false}
      const effective=supportSubject?{...owner,id:supportSubject,role:'associate_dean' as const,supportActor:owner.id}:owner
      return route.fulfill({json:await systemLookup(input,owner,effective,AbortSignal.timeout(5000),{force:true})})
    }
    if(/orbital tracker/i.test(input.message))return route.fulfill({json:await lookupAnswer(input,[originalSource],AbortSignal.timeout(5000),'system')})
    const topic=priorPublicResearchTopic(input)
    if (/Einstein/i.test(input.message) || /Einstein/i.test(topic)) {
      const signal = AbortSignal.timeout(5000)
      const research: typeof searchWeb = (query, signal, connection, _transport, subject) => searchWeb(query, signal, connection, async url => new URL(String(url)).hostname === 'api.openalex.org'
        ? new Response(null, { status: 503 })
        : Response.json({ message: { items: [{ DOI: '10.1234/synthetic-einstein', title: ['Albert Einstein and the photoelectric effect (sample)'],
          abstract: '<jats:p>Albert Einstein explained the photoelectric effect by treating light energy as discrete quanta. That contribution helped establish quantum theory.</jats:p>' }] } }), subject)
      const answer = topic ? await continuedPublicSearch(input, topic, signal, research) : await lookupAnswer(input, (await research(publicResearchSubject(input.message), signal)).evidence, signal, 'web', undefined, undefined, true)
      return route.fulfill({ json: answer })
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
  return {...base,searchCalls:calls,fileStatus(status:number){fileStatus=status}}
}
