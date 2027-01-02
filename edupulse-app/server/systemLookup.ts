import { studentClassPath } from '../src/utils/studentClassPath.js'
import { randomUUID } from 'node:crypto'
import { ApiError, type ChatInput, type Identity } from './contracts.js'
import type { Connection, ProviderName } from './connections.js'
import { publicKnowledge } from './knowledge.js'
import { ACCOUNT_COUNT_CONTEXT_ID, STUDENT_COURSE_CONTEXT_ID, authorizedAccountContext, accountQuestion, asksForRecordDetails, profileQuery } from './domains/accountContext.js'
import { readAcademic } from './domains/academic.js'
import { readWorkspace } from './workspace.js'
import { keywordSearch } from './rag/keyword.js'
import { searchWeb } from './external/web.js'
import { findReferences } from './external/references.js'
import { keywordMatch, words, informationalQuestion } from '../src/lib/rag/lookup.js'
import { clarifiedPublicQuestion, conversationSubject, correctedPublicTopic, priorPublicResearchTopic, publicWebCorrection, resolvePublicReference, respondsToClarification, selfAccountQuestion } from '../src/lib/rag/conversation.js'
import { planRequest, allowsPublicResearch, casualConversation } from '../src/lib/rag/plan.js'
import { checkAppropriateUse } from '../src/lib/rag/policy.js'
import { courseLoadHelp, explicitWebRequest, webTopic } from '../src/lib/systemChatPolicy.js'
import { quickReply } from '../src/agents/quickReplies.js'
import { extractiveAnswer, runAgents, type AgentAnswer } from '../src/lib/rag/agents.js'
import { verifyAnswer } from '../src/lib/rag/verify.js'
import { agentReport } from '../src/lib/rag/registry.js'
import type { Evidence, AgentStep } from '../src/lib/rag/types.js'
import { coursePassages, evidence, materialPassages, syllabusPassages } from './systemIndex.js'
import { conversationWindow } from '../src/agents/skills.js'

export function simpleLookup(input: ChatInput) {
  if(['auto','answer'].includes(input.task)&&selfAccountQuestion(input.message))return true
  const plan=planRequest(input)
  return ['auto','answer'].includes(input.task) && (['answer','general'].includes(plan.task)||informationalQuestion(input.message)) && !casualConversation(input.message) && !plan.revision && !/\b(?:analy[sz]e|evaluate|reason|brainstorm|explain in detail|step.by.step)\b/i.test(input.message)
}

const roleWork:Record<Identity['role'],string>={
  admin:'You manage accounts, review system health and audit records, and open authorized academic support views.',
  dean:'You review syllabus delivery, course loads and authorized performance records, and request corrections for the offline review process.',
  associate_dean:'You manage confirmed course loads and blocks, monitor syllabus delivery and student oversight. Individual student scores are outside this role.',
  instructor:'You upload approved syllabi, generate and review courseware, publish materials, manage course rosters and monitor enrolled students’ work.',
  student:'You open released materials in your enrolled courses, answer available assessments and view your own progress and results.',
  guest:'Sign in to access your assigned academic workspace.',
}
const roleName=(role:Identity['role'])=>role==='admin'?'System Admin':role==='associate_dean'?'Program Coordinator':role.charAt(0).toUpperCase()+role.slice(1)
export type ProviderStatusRecord = Pick<Connection,'provider'|'model'|'testedAt'> & { active:boolean; label?:string; unreadable?:boolean }
export type ProviderStatusSnapshot = { records:ProviderStatusRecord[]; selected?:Pick<Connection,'provider'|'model'|'testedAt'> }
const providerStatusAliases: [ProviderName,RegExp][] = [
  ['gemini',/\b(?:google\s+)?gemini\b/i],['openai',/\bopenai\b/i],['anthropic',/\b(?:anthropic|claude)\b/i],
  ['openrouter',/\bopen\s*router\b/i],['huggingface',/\b(?:hugging\s*face|hf\s+inference)\b/i],['deepseek',/\bdeep\s*seek\b/i],
  ['hermes',/\bhermes\b/i],['groq',/\bgroq\b/i],['cohere',/\bcohere\b/i],
  ['cerebras',/\bcerebras\b/i],['publicai',/\bpublic\s*ai\b/i],['nvidia',/\b(?:nvidia|nim)\b/i],['sambanova',/\bsamba\s*nova\b/i],['cloudflare',/\bcloudflare\b/i],
]
const providerStatusVerb=/\b(?:connect(?:ed|ion)?|active|work(?:ing|s)?|test(?:ed|ing)?|verif(?:ied|ication)|ready|available|selected|using)\b/i
const providerStatusQuestionShape=/(?:\?\s*$|^(?:are|is|am|do|does|did|has|have|can|could|would|which|what)\b)/i
const providerLabels:Record<ProviderName,string>={gemini:'Google Gemini',openai:'OpenAI',groq:'Groq',anthropic:'Anthropic',openrouter:'OpenRouter',huggingface:'Hugging Face Inference',deepseek:'DeepSeek',hermes:'Hermes',sambanova:'SambaNova',cloudflare:'Cloudflare Workers AI',cohere:'Cohere',cerebras:'Cerebras',publicai:'Public AI',nvidia:'NVIDIA NIM'}
export function providerStatusQuestion(message:string):ProviderName|null {
  const text=message.trim()
  if(!text||/^(?:how|where|why)\b/i.test(text)||!providerStatusVerb.test(text)||!providerStatusQuestionShape.test(text))return null
  const matched=providerStatusAliases.filter(([,alias])=>alias.test(text))
  return matched.length===1?matched[0]![0]:null
}
export async function providerStatusAnswer(input:ChatInput,provider:ProviderName,snapshot:ProviderStatusSnapshot,signal:AbortSignal):Promise<AgentAnswer> {
  const saved=snapshot.records.find(record=>record.provider===provider)
  const selected=snapshot.selected?.provider===provider?snapshot.selected:undefined
  const inUse=snapshot.records.find(record=>record.active)
  const active=snapshot.selected||inUse
  // An account can hold several keys of one provider, so the answer names the one in use.
  const key=(saved?.active&&saved.label)?` with the key “${saved.label}”`:''
  const activeKey=inUse?.label?` with the key “${inUse.label}”`:''
  const current=saved|| (selected?{...selected,active:true}:undefined)
  const label=providerLabels[provider]
  let answer:string,fact:string
  if(!current) {
    fact=`No saved ${label} connection is present for the signed-in account.`
    answer=`I don't see a saved ${label} connection for your signed-in account. Open Settings → AI & Knowledge to connect it. This status reply used System Search and did not call a generation model.`
  } else if(saved?.unreadable) {
    fact=`The saved ${label} key${saved.label?` “${saved.label}”`:''} of the signed-in account can no longer be read.`
    answer=`Your saved ${label} key${saved.label?` “${saved.label}”`:''} can no longer be read, so it can't be used. Replace it or use another saved key in Settings → AI & Knowledge. This status reply used System Search and did not call a generation model.`
  } else if(!(current.active||selected)) {
    fact=`${label} is saved for the signed-in account but is not the active provider. ${active?`${providerLabels[active.provider]} is active${activeKey}.`:'No provider is active.'}`
    answer=`${label} is saved for your signed-in account, but it isn't active. ${active?`${providerLabels[active.provider]} is the active provider${activeKey}.`:'No provider is currently active.'} Select ${label} in Settings → AI & Knowledge to use it. This status reply used System Search and did not call a generation model.`
  } else if(current.testedAt) {
    fact=`${label} is saved and active for the signed-in account${key}. Selected model: ${current.model}. A generation test has succeeded.`
    answer=`Yes. ${label} is saved and active for your signed-in account${key}. The selected model is ${current.model}, and its generation test succeeded. Provider access and quota can change, so a previous test does not guarantee every later request. This status reply used System Search and did not call ${label}.`
  } else {
    fact=`${label} is saved and active for the signed-in account${key}. Selected model: ${current.model}. No successful generation test is recorded.`
    answer=`Yes. ${label} is saved and active for your signed-in account${key}. The selected model is ${current.model}, but a generation request has not been tested yet. In Settings → AI & Knowledge, use “Check now” in the key’s menu; it sends one short request and uses provider quota. This status reply used System Search and did not call ${label}.`
  }
  const result=await lookupAnswer(input,[evidence('provider-status','Current account AI connection',fact)],signal,'system')
  result.answer=`${answer} [1]`
  result.verification=null
  result.agentReport=agentReport(result.trace,{mode:result.mode,verification:null,sources:result.sources.length})
  return result
}
export async function selfAccountAnswer(input:ChatInput,owner:Identity,subject:Identity,signal:AbortSignal){
  const signedIn=owner.role!=='guest'&&!owner.local
  const viewed=subject.supportActor?subject:owner
  const details=signedIn?[`Name: ${viewed.name||'Not recorded'}.`,viewed.email?`Username: ${viewed.email}.`:'Username is not available in this verified session.',`Role: ${roleName(viewed.role)}.`,roleWork[viewed.role]]:[]
  const text=!signedIn?'I can help with EduPulse, but you are not signed in to a verified account. Sign in so I can identify your username and role.':subject.supportActor?`You are signed in as ${owner.name||roleName(owner.role)}${owner.email?` (${owner.email})`:''}, and you are viewing this account:\n\n${details.join('\n')}\n\nThis is an Admin support view. Learner changes use the separate Admin actor and remain distinct from independent student work.`:`Yes. ${details.join('\n')}`
  const result=await lookupAnswer(input,signedIn?[evidence('verified-session','Current verified account',text)]:[],signal,'system',undefined,signedIn?undefined:text)
  result.answer=text;result.verification=null;result.agentReport=agentReport(result.trace,{mode:result.mode,verification:null,sources:result.sources.length});return result
}
/**
 * Deterministic quoted answers, with real provenance and no generative model.
 * `requested` marks an Internet search the person asked for: the answer is the findings
 * themselves, without a "not found in the system" preamble for a search that never ran.
 */
export async function lookupAnswer(input: ChatInput, sources: Evidence[], signal: AbortSignal, scope:'system'|'web', correction?:string, warning?:string, requested=false):Promise<AgentAnswer> {
  const structuredAccount = sources[0]?.origin === 'account' && (profileQuery(input.message) || [STUDENT_COURSE_CONTEXT_ID, ACCOUNT_COUNT_CONTEXT_ID].includes(sources[0].id))
  const core = structuredAccount ? `${sources[0].text} [1]` : extractiveAnswer(input.message,sources).replace(/^Source excerpts \(no model-generated answer\):\s*/,'')
  const verification=sources.length?await verifyAnswer(core,sources,signal):null
  const prefix=correction?`Did you mean ${correction.replace(/[?.!\s]+$/,'')}?\n\n`:''
  const label=scope==='web'&&!requested&&sources.length?'These are Internet suggestions, not EduPulse records:\n\n':''
  const empty=warning||(scope==='web'?'The Internet search returned no results.':'No matching accessible system content was found. Try a course code, student number, a shorter name or a different keyword.')
  const answer=prefix+label+(sources.length?core:empty)
  const action=requested?'search the public web':scope==='system'?'search authorized system content':'system search, then public suggestions'
  const detail=scope==='web'?'Keyless public search; only the search topic was sent, never records, files or account details.':'Keyword and typo matching; no AI model is invoked.'
  const trace:AgentStep[]=[{agent:'Guardian',node:'guardian',action:'check appropriate use',detail:'Applied the current role restrictions before retrieval.',ms:0,status:'done'},{agent:'Researcher',node:scope==='web'&&requested?'web-search':'system-search',action,detail,ms:0,status:sources.length?'done':'fallback',metrics:{passages:sources.length}}]
  return {requestId:randomUUID(),answer,mode:sources.length?'retrieval':'insufficient-evidence',task:'answer',plan:planRequest(input),sources:sources.map((e,i)=>({...e,citation:i+1,score:e.rrf})),verification,comparison:null,references:[],trace,agents:['Guardian','Researcher'],warning:sources.length?warning||null:null,provider:'system-search',model:null,grounding:sources.length?'references':'general',policy:{allowed:true,rule:null,note:'Role restrictions were checked before System Search.'},agentReport:agentReport(trace,{mode:sources.length?'retrieval':'insufficient-evidence',verification,sources:sources.length}),lookup:{scope,...(requested?{requested:true}:{}),...(correction?{correction}:{})}}
}
const PRONOUN_TOPIC=/^(?:him|her|them|it|this|that|those|these)(?:\s+(?:one|person|people|topic))?$/i
/** An Internet search the person asked for goes straight to public search: no system search first. */
async function requestedWebSearch(input:ChatInput,signal:AbortSignal):Promise<AgentAnswer|null> {
  const topic=webTopic(input.message)
  if(!topic||PRONOUN_TOPIC.test(topic))return lookupAnswer(input,[],signal,'web',undefined,'What should I search the Internet for? Name the person or topic, for example “Search the Internet for Jose Rizal”.',true)
  // Account, class and student details never leave EduPulse; those questions use System Search.
  if(accountQuestion(topic)||/\b(?:my|our|mine)\b|@|\b\d{4}-\d-\d{4}\b/i.test(topic))return null
  const web=await searchWeb(topic,signal)
  const result=await lookupAnswer({...input,message:topic},web.evidence.slice(0,4),signal,'web',undefined,web.evidence.length?web.warning:`No Internet results were found for “${topic}”.${web.warning?` ${web.warning}`:''}`,true)
  result.plan=planRequest(input)
  return result
}

/** Continue an explicit public-search thread when a later question uses a pronoun or ellipsis. */
async function continuedPublicSearch(input:ChatInput,topic:string,signal:AbortSignal):Promise<AgentAnswer|null> {
  const question=respondsToClarification(input.message,input.history)?clarifiedPublicQuestion(input,topic):input.message
  if (!question) return null
  const message=resolvePublicReference(question,topic)
  if(accountQuestion(message)||/@|\b\d{4}-\d-\d{4}\b|\b(?:my|our|registered|enrolled|student|learner|user|class|course|account|profile|grade|score|roster)\b/i.test(message))return null
  // "No, not in EduPulse, in the internet" only moves the same topic; it adds no new search words.
  const query=publicWebCorrection(question)?topic:`${topic} ${message.replace(/^(?:can|could|would) you\s+/i,'')}`.slice(0,300)
  const web=await searchWeb(query,signal)
  const result=await lookupAnswer({...input,message},web.evidence.slice(0,4),signal,'web',undefined,web.warning||(!web.evidence.length?'No trusted scholarly or institutional web sources were found for this follow-up.':''),true)
  result.plan=planRequest(input)
  return result
}

/** No public identity is inferred from a registered name or an unverified history hint. */
export async function socialProfileAnswer(input:ChatInput,sources:Evidence[],signal:AbortSignal) {
  const names=[...new Set(sources.flatMap(source=>[...source.text.matchAll(/(?:Registered student|Recorded instructor|Recorded faculty):\s*([^;\n]{3,100})/gi)].map(match=>match[1]!.trim())))]
  const result=await lookupAnswer(input,sources,signal,'system')
  result.answer=names.length===1?`You mean ${names[0]}. [1]\n\nThe accessible EduPulse profile does not provide a verified Facebook link. A matching public name alone does not confirm that it is the same person.\n\n[Search Facebook for ${names[0]}](https://www.facebook.com/search/top?q=${encodeURIComponent(names[0]!)})`:'Which person do you mean? Please give the full name or student number; I will check the accessible system record first.'
  result.verification=null
  result.agentReport=agentReport(result.trace,{mode:result.mode,verification:null,sources:sources.length})
  return result
}

/** Read-only System Search agent. Existing RLS helpers are the sole source of private data. */
export async function systemLookup(input:ChatInput,owner:Identity,subject:Identity,signal:AbortSignal,options:{force?:boolean;allowWeb?:boolean;providerStatus?:ProviderStatusSnapshot}={}):Promise<AgentAnswer|null> {
  // Resolve the public thread before the bounded window drops earlier turns that
  // introduced its topic; the window keeps the prompt budget, not the thread state.
  const threadResearchTopic=priorPublicResearchTopic(input), threadCorrectionTopic=correctedPublicTopic(input)
  input={...input,history:conversationWindow(input.history,14000,input.message).history}
  if (!options.force && !simpleLookup(input)) return null
  if (subject.role === 'guest' && (input.attachments.length || input.documentIds.length)) throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Sign in to search private files. Public product guidance remains available.')
  if (!checkAppropriateUse(input.message,input.viewRole==='student'||input.viewRole==='guest'?input.viewRole:subject.role).allowed) return runAgents(input,subject,signal,{provider:'system-search',search:async()=>({evidence:[]})})
  const statusProvider=!input.attachments.length&&!input.documentIds.length?providerStatusQuestion(input.message):null
  if(statusProvider&&options.providerStatus)return providerStatusAnswer(input,statusProvider,options.providerStatus,signal)
  if(selfAccountQuestion(input.message))return selfAccountAnswer(input,owner,subject,signal)
  const plan=planRequest(input), conversation=conversationSubject(input), candidates:Evidence[]=[], warnings:string[]=[]
  const scoped=plan.sourceOnly && !/\bsystem\s+(?:sources?|records?|content)\b/i.test(input.message), selectedFiles=Boolean(input.documentIds.length||input.attachments.length&&scoped)
  if (plan.task === 'references' && !plan.sourceOnly && !input.attachments.length && allowsPublicResearch(input.message) && !accountQuestion(input.message) && !/@|\b\d{4}-\d-\d{4}\b/.test(input.message)) {
    const catalogInput = { ...input, task: 'references' as const, context: '', history: [] }
    return runAgents(catalogInput, subject, signal, { provider: 'system-search', search: async () => ({ evidence: [] }), references: (topic, abort) => findReferences(topic, abort) })
  }
  const friendly = options.force && !input.attachments.length && !input.documentIds.length ? quickReply(input.message) : null
  if (friendly) return lookupAnswer(input, [], signal, 'system', undefined, friendly)
  if (['dean','associate_dean'].includes(subject.role) && courseLoadHelp(input.message,input.history)) {
    const result=await lookupAnswer(input,[],signal,'system',undefined,'Upload course load (Excel) from Course. Choose the loaded course, review its block sections, and confirm the import.')
    result.lookup={scope:'system',...result.lookup,destination:{path:'/records',label:'Open Course'}}
    return result
  }
  const priorTopic=!plan.sourceOnly&&!input.attachments.length&&allowsPublicResearch(input.message)?threadResearchTopic||priorPublicResearchTopic(input):''
  if(priorTopic){const continued=await continuedPublicSearch(input,priorTopic,signal);if(continued)return continued}
  if (options.allowWeb && explicitWebRequest(input.message) && !plan.sourceOnly && !input.attachments.length && allowsPublicResearch(input.message)) {
    const web=await requestedWebSearch(input,signal)
    if (web) return web
  }
  if(!selectedFiles&&conversation.personFollowUp&&!conversation.person) return lookupAnswer(input,[],signal,'system',undefined,conversation.ambiguous?'Which of the people in the previous answer do you mean? Please give the full name or student number.':'Who do you mean? Please give a name so I can check the accessible EduPulse records first.')
  const contextualPerson=conversation.person&&(conversation.followUp||conversation.social)
  const lookupInput=contextualPerson?{...input,message:`Who is ${conversation.person}?`}:input
  const live=selectedFiles?{evidence:[]}:await authorizedAccountContext(subject,lookupInput.message,signal)
  signal.throwIfAborted()
  for (const source of live.evidence) source.destination ??= { path: /course|syllab|material|week/i.test(input.message) ? '/courseware' : subject.role === 'instructor' ? '/student-monitoring' : subject.role === 'dean' ? '/students' : '/dashboard', label: 'Open related records' }
  if (live.warning) return lookupAnswer(input,[],signal,'system',undefined,live.warning)
  if(!selectedFiles&&contextualPerson) {
    if(!live.evidence.length)return lookupAnswer(input,[],signal,'system',undefined,'I could not find that person in the currently accessible EduPulse records. Please give their full name or student number; the earlier conversation is not current access evidence.')
    if(conversation.social)return socialProfileAnswer(input,live.evidence,signal)
    const result=await lookupAnswer(lookupInput,live.evidence,signal,'system',live.correction)
    result.plan=plan
    return result
  }
  if (live.evidence.length && (profileQuery(input.message) || !asksForRecordDetails(input.message))) return lookupAnswer(input,live.evidence,signal,'system',live.correction)
  candidates.push(...live.evidence)
  if (!input.documentIds.length) for (const [i,file] of input.attachments.entries()) candidates.push(evidence(`attachment-${i}`,file.title,file.text,'attachment'))
  if (!scoped&&!selectedFiles) candidates.push(...publicKnowledge.map(row=>evidence(row.id,row.title,row.text,'public-guide')))
  const records=!selectedFiles && subject.role!=='guest' && !profileQuery(input.message)
  const question=conversation.followUp?plan.queries[0]||input.message:input.message
  type Found={passages:Evidence[];warning?:string}
  // The three stores are independent, so they are read together; results keep this fixed order.
  const academic=async():Promise<Found>=>{
    if(!records)return {passages:[]}
    try {
      const rows=await readAcademic(subject,signal,['courses','publications']), passages:Evidence[]=[]
      for (const row of rows.courses) {
        const path = subject.role === 'student'
          ? studentClassPath(String(row.id),{studentTab:'materials'})
          : `/courseware?course=${encodeURIComponent(String(row.syllabus_id || row.id))}`
        passages.push(...coursePassages(`course:${row.id}`,String(row.course_code)+' '+row.course_title,`${row.course_code}: ${row.course_title}. Instructor: ${row.instructor_name||'not recorded'}.`,row.outline,{path,label:'Open course'}))
      }
      for (const row of rows.publications) if (row.type === 'material' && row.active) {
        const course = rows.courses.find((candidate: {id:string;syllabus_id?:string}) => candidate.id === row.course_id)
        const path = subject.role === 'student'
          ? studentClassPath(String(row.course_id),{studentTab:'materials',publication:String(row.id),week:row.week})
          : `/courseware?course=${encodeURIComponent(String(course?.syllabus_id || row.course_id))}&publication=${encodeURIComponent(String(row.id))}&week=${row.week}`
        passages.push(...materialPassages(`release:${row.id}`,String(row.title),row.content,{path,label:'Open teaching material'}))
      }
      return {passages}
    } catch { return {passages:[],warning:'Academic content could not be searched completely.'} }
  }
  const saved=async():Promise<Found>=>{
    if(!records||!['admin','instructor','dean','associate_dean'].includes(subject.role))return {passages:[]}
    try {
      const workspace=await readWorkspace(subject), passages:Evidence[]=[]
      for (const row of workspace.data?.syllabi||[]) passages.push(...syllabusPassages(`syllabus:${row.id}`,`${row.courseCode} ${row.courseTitle} syllabus (${row.status})`,row, { path: `/courseware?view=syllabus&course=${encodeURIComponent(row.id)}&tab=mine&read=${encodeURIComponent(row.id)}`, label: 'Open syllabus' }))
      for (const [id,row] of Object.entries(workspace.data?.content||{})) if (row.type==='material') passages.push(...materialPassages(`authored:${id}`,row.content.title,row.content, { path: `/courseware?course=${encodeURIComponent(row.syllabusId)}&item=${encodeURIComponent(id)}&week=${row.week}`, label: 'Open teaching draft' }))
      return {passages}
    } catch { return {passages:[],warning:'Saved workspace content could not be searched completely.'} }
  }
  const indexed=async():Promise<Found>=>{
    if(selectedFiles&&!input.documentIds.length)return {passages:[]}
    try { return {passages:await keywordSearch(owner,question,input.documentIds,signal)} }
    catch { signal.throwIfAborted();return {passages:[],warning:'The indexed knowledge library could not be searched completely.'} }
  }
  for (const part of await Promise.all([academic(),saved(),indexed()])) { candidates.push(...part.passages); if (part.warning) warnings.push(part.warning) }
  const ranked=candidates.map(source=>({source,score:keywordMatch(question,`${source.title}\n${source.text}`)})).filter(hit=>hit.score>=0.68).sort((a,b)=>b.score-a.score||(['account','attachment','private'].includes(b.source.origin)?1:0)-(['account','attachment','private'].includes(a.source.origin)?1:0))
  // A course and its syllabus can index the same week; each text is quoted once.
  const seen=new Set<string>(),found=ranked.filter(hit=>{const key=hit.source.text.replace(/\s+/g,' ').trim().toLowerCase();return !seen.has(key)&&Boolean(seen.add(key))}).slice(0,4).map(hit=>({...hit.source,query:input.message}))
  if (found.length) {
    const exact=words(input.message).every(q=>words(found[0]!.title+' '+found[0]!.text).includes(q)||q.length<4)
    return lookupAnswer(input,found,signal,'system',!exact&&ranked[0]!.score<1?found[0]!.title:undefined,warnings.join(' '))
  }
  const privateQuestion=accountQuestion(input.message)||/@|\b\d{4}-\d-\d{4}\b/.test(input.message)
  // A short misspelled name in a public-research thread continues that topic, but only
  // after authorized records were read and produced no match above.
  const correctionTopic=!scoped&&!selectedFiles&&!privateQuestion&&allowsPublicResearch(input.message)?threadCorrectionTopic||correctedPublicTopic(input):''
  if (correctionTopic) {
    const web=await searchWeb(correctionTopic,signal)
    if (web.evidence.length) {
      const corrected={...input,message:correctionTopic}
      return lookupAnswer(corrected,web.evidence.slice(0,4),signal,'web',correctionTopic.toLowerCase()!==input.message.trim().toLowerCase()?correctionTopic:undefined,web.warning,true)
    }
    if(web.warning)warnings.push(web.warning)
  }
  if (!scoped && !selectedFiles && !privateQuestion && allowsPublicResearch(input.message) && (!options.force || options.allowWeb && explicitWebRequest(input.message))) {
    // Preserve the existing provider's broader/current web research on explicit requests.
    if (!options.force && /\b(?:latest|recent|today|news|breaking|up.to.date)\b|\b(?:search|browse)\s+(?:the\s+)?(?:broader?\s+)?(?:web|internet)\b/i.test(input.message)) return null
    const web=await searchWeb(plan.topic,signal)
    if (web.evidence.length) return lookupAnswer(input,web.evidence.slice(0,4),signal,'web',undefined,[...warnings,web.warning].filter(Boolean).join(' '))
    if(web.warning) warnings.push(web.warning)
  }
  const missing=await lookupAnswer(input,[],signal,'system',undefined,warnings.length?`${warnings.join(' ')} No match is claimed; retry when connected or refine the keywords.`:undefined)
  if(!options.force&&!scoped&&!privateQuestion&&!profileQuery(input.message)) missing.lookup={...missing.lookup!,canGenerate:true}
  return missing
}
