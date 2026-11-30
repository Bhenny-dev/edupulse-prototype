import type { Page } from '@playwright/test'
import { accountSupportUI } from './account-support-fixture'
import { continuedPublicSearch, lookupAnswer, socialProfileAnswer, selfAccountAnswer } from '../server/systemLookup'
import { conversationSubject, priorPublicResearchTopic, profileName, publicResearchSubject, selfAccountQuestion } from '../src/lib/rag/conversation'
import { searchWeb } from '../server/external/web'
import { chatInput } from '../server/contracts'
import type { Evidence } from '../src/lib/rag/types'

/** Synthetic records and transport, with the deterministic answer builder. */
export async function systemSearchUI(page:Page) {
  const base=await accountSupportUI(page,'instructor')
  const calls:string[]=[]
  await page.route('**/api/ai?*',async route=>{
    const action=new URL(route.request().url()).searchParams.get('action')||''
    if(action==='health')return route.fulfill({json:{ready:false,provider:'none',model:null,connection:null,database:{ready:true,kind:'synthetic'},identity:{mode:'account',role:'instructor'},message:'System Search available; no generation provider connected'}})
    if(action!=='chat'&&action!=='chat-context'&&action!=='system-chat')return route.fallback()
    calls.push(action)
    const input=chatInput.parse(route.request().postDataJSON()),web=/photosynthesis/i.test(input.message),help=/publsih|How do I create/i.test(input.message)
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
  return {...base,searchCalls:calls}
}
