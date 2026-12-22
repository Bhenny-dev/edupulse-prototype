import type { Plan, Task } from './types.js'
import { terms } from './text.js'
import { conversationSubject, conversationalFollowUp, selfAccountQuestion } from './conversation.js'

type PlanInput = { message: string; context?: string; task?: Task | 'auto'; grounding?: 'auto' | 'sources'; documentIds?: string[]; history?: { role: string; content: string }[]; attachments?: unknown[] }

const COMPARE = /\b(compare|comparison|contrast|difference|differences|differ|versus|vs\.?|align(?:s|ed|ment)?|consistent|consistency|coverage|overlap)\b/i
const REFERENCES = /\b(references?|books?|textbooks?|readings?|articles?|papers?|bibliograph\w*|journals?|scholarly)\b/i
const REFERENCE_REQUEST = /\b(find|suggest|recommend|look\s+for|search\s+for|give\s+me|need|list|any)\b/i
const OWN_DOCUMENTS = /\b(my|our|these|this|the|attached|uploaded)\s+(?:\w+\s+)?(documents?|files?|pdfs?|uploads?|library|attachments?)\b/i
const SUMMARIZE =/\b(summari[sz]e|summary|overview|key points|main points|tl;?dr)\b/i
const DRAFT = /\b(draft|write|create|generate|compose|rephrase|rewrite|phrase|design|prepare|propose|formulate|make|fill|populate|complete)\b/i
const isDraftInfoQuestion = (message: string) => {
  if (!DRAFT.test(message)) return false
  const infoCue = /\b(?:status|workflow|meaning|means|mean|define|definition|defined|difference|publish|published|publishing|review|reviewed|approved|approval|become|visible to students)\b/i.test(message)
  const questionAboutDraft = /\b(?:what|when|where|why|how)\b/i.test(message) && /\b(?:draft|drafts|publishing|publish|review|approval)\b/i.test(message)
  const contentTarget = /\b(?:lesson|quiz|assessment|syllabus|outline|courseware|material|activity|assignment|questions?|objectives?|outcomes?|rubric|plan|module|sections?|topics?|instructions?|prompt|items?|reading|readings)\b/i.test(message)
  const creationVerb = /\b(?:write|create|generate|compose|rephrase|rewrite|design|prepare|propose|formulate|fill|populate|complete|make)\b/i.test(message) || (/^draft\b/i.test(message) && contentTarget)
  if (creationVerb && contentTarget) return false
  return infoCue || (questionAboutDraft && !creationVerb)
}
const WEB = /\b(web|internet|online|search|look\s*up|research|latest|current|recent|up.to.date|today)\b/i
const NO_WEB = /\b(?:do not|don't|dont|never)\s+(?:search|browse|use|consult|access)\b.{0,35}\b(?:web|internet|online|external)|\b(?:without|no)\s+(?:web|internet|online|external)\s*(?:search|research|sources?|access|browsing)?\b/i
export const allowsPublicResearch = (message: string) => !NO_WEB.test(message)
const GREETING = /^(hi|hello|hey|thanks|thank you|good (morning|afternoon|evening)|kumusta|salamat)\b/i
const SOURCE_REQUEST = /\b(uploaded|attached|document|pdf|file|library|source|reference|policy|syllabus|courseware|EduPulse|publish|publishing|approval|signator|grading|examination|calendar|features?|functionalit\w*|rosters?|enrollments?|statistics|dashboard)\b/i
const CONVERSATION = /\b(how are you|how do you feel|let'?s (?:talk|chat)|what if|suppose|imagine|scenario|situation|advice|i feel|i am (?:feeling|worried|stressed)|i'?m (?:feeling|worried|stressed)|help me (?:think|decide)|what should i do)\b/i
const PERSONAL_SITUATION = /\b(?:i (?:am|feel)|i'?m) (?:feeling|worried|stressed|anxious|nervous|tired|overwhelmed|happy|sad)\b/i
export const casualConversation=(message:string)=>(GREETING.test(message)&&message.split(/\s+/).length<6)||CONVERSATION.test(message)||PERSONAL_SITUATION.test(message)

/**
 * Planner agent. Rule-based so planning adds no model latency on free local
 * models: classifies the task and decomposes the request into search queries.
 */
export function planRequest(input: PlanInput): Plan {
  const message = input.message.trim()
  const conversation = conversationSubject(input)
  const revision = /^revise (your|the) previous answer/i.test(message)
  const previous = input.history?.filter(m => m.role === 'user').at(-1)?.content || ''
  const greeting = GREETING.test(message) && message.split(/\s+/).length < 6
  const scoped = input.grounding === 'sources' || Boolean(input.documentIds?.length)
  const sourceOnly = scoped || OWN_DOCUMENTS.test(message) || /\b(?:only|solely|exclusively)\b.{0,40}\b(?:source|file|document|attachment|library|syllabus|outline)|\b(?:based on|from|according to)\s+(?:this|the|my|attached|uploaded)\s+(?:syllabus|outline|file|document|source)/i.test(message)
  const conversational = greeting || CONVERSATION.test(message) || PERSONAL_SITUATION.test(message) || (message.length < 60 && (CONVERSATION.test(previous) || PERSONAL_SITUATION.test(previous)))
  let task: Task = 'answer', rationale = 'Question about workflow or document content; answer from retrieved evidence.'
  if (input.task && input.task !== 'auto') { task = input.task; rationale = `Task selected by the user interface: ${task}.` }
  // "Find readings for my course" is an external search; "summarize my uploaded documents" is not.
  else if (conversational && !scoped && (!SOURCE_REQUEST.test(message) || (PERSONAL_SITUATION.test(message) && !OWN_DOCUMENTS.test(message) && !/\b(according to|based on)\b/i.test(message)))) { task = 'general'; rationale = 'Conversation or situational advice; use the exchange, without requiring uploaded sources.' }
  else if (DRAFT.test(message) && !/\b(?:list|suggest|recommend)\b/i.test(message) && !isDraftInfoQuestion(message)) { task = 'draft'; rationale = 'Create the requested educational content; sources inform the draft but an empty library does not block it.' }
  else if (REFERENCES.test(message) && REFERENCE_REQUEST.test(message) && !sourceOnly) { task = 'references'; rationale = 'Request for external reading material; consult open bibliographic APIs.' }
  else if (COMPARE.test(message)) { task = 'compare'; rationale = 'Comparison or alignment request; retrieve each side and align their statements.' }
  else if (SUMMARIZE.test(message)) { task = 'summarize'; rationale = 'Summary request; retrieve the most relevant passages and condense them.' }
  else if (DRAFT.test(message) && !isDraftInfoQuestion(message)) { task = 'draft'; rationale = 'Drafting request; use retrieved evidence as optional grounding and label assumptions.' }
  else if (!sourceOnly && !SOURCE_REQUEST.test(message) && !input.attachments?.length) { task = 'general'; rationale = 'General assistance; answer the request without requiring library documents.' }
  if (task === 'references' && sourceOnly) { task = 'answer'; rationale = 'Source-only reference request; list references from the selected documents without querying external catalogs.' }

  const base = (revision ? previous || message : conversation.person ? conversation.message : conversationalFollowUp(message)&&previous ? `${previous.slice(0, 400)} ${message}` : message).slice(0, 1000)
  const queries = [base]
  if (task === 'compare') {
    const sides = message.replace(COMPARE, ' ').split(/\b(?:and|with|against|to|from|vs\.?|versus)\b|[,;]/i).map(s => s.replace(/\b(the|my|this|these|documents?|files?|between)\b/gi, ' ').replace(/\s+/g, ' ').trim()).filter(s => terms(s).length >= 1)
    for (const side of sides.slice(0, 2)) if (!queries.includes(side)) queries.push(side)
  } else if (terms(base).length > 8) {
    // Long questions also get a focused keyword query so specific terms are not diluted.
    const focused = [...new Set(terms(base))].slice(0, 8).join(' ')
    if (focused) queries.push(focused)
  }
  // Catalog topic: the subject only, without the request ("find books and readings … for my course").
  const topic = conversation.message
    .replace(/\b(?:search|browse)\s+(?:the\s+)?(?:web|internet|online)(?:\s+for)?\b|\blook\s*up\b/gi, ' ')
    .replace(/\b(for|in|to)\s+(my|our|the|a|this)\s+(course|class|subject|students?|syllabus|lessons?|module)\b.*$/i, ' ')
    .replace(new RegExp(REFERENCE_REQUEST.source, 'gi'), ' ').replace(new RegExp(REFERENCES.source, 'gi'), ' ')
    .replace(/\b(for|on|about|regarding|some|good|me|a|an|the|please|that|cover|covering|and|or|my|our|i|can|you|could|would|what|which|are|is|useful|relevant|recommended)\b/gi, ' ')
    .replace(/[?!.,;:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200)
  const course = input.context?.match(/Selected course:\s*([^\n]{1,200})/i)?.[1]?.trim()
  // Selected-course context resolves "this course"; it must not replace a topic
  // explicitly requested in an otherwise unrelated public search.
  const courseScoped = /\b(?:this|my|our|selected|current|the)\s+(?:course|syllabus|subject|outline)\b|\b(?:all|every)\s+(?:fields?|sections?)\b/i.test(message)
  const explicitTopic = /\b(?:about|on|regarding|look\s*up|research)\s+(.+?)(?=\s+for\s+(?:my|our|this|the|selected|current)\s+course\b|$)/i.exec(message)?.[1]?.replace(/[.!?]+$/, '').trim().slice(0, 200)
  const privateQuestion = selfAccountQuestion(message)||(conversation.followUp||conversation.social)&&Boolean(conversation.person)||/\b(?:my|our|registered|enrolled|selected)\b.{0,45}\b(?:students?|instructors?|teachers?|faculty|users?|courses?|scores?|grades?|statistics|stats|account|profile)|\bwho am i\b|\b(?:courses?|classes|students?|instructors?|teachers?|scores?|grades?|kurso|klase|estudyante|guro|marka)\s+(?:ko|namin|natin)\b|@|\b\d{4}-\d-\d{4}\b/i.test(message)
  const publicQuestion = !conversational && !privateQuestion && !SOURCE_REQUEST.test(message) && /^(?:who|what|when|where|why|how|tell me about|do you know|sino|ano|kailan|saan|bakit|paano)\b/i.test(message)
  const educationalDraft = task === 'draft' && /\b(?:syllabus|course|lesson|outline|research|topics?|assessments?|materials?|references?)\b/i.test(message)
  if (task === 'references' && !allowsPublicResearch(message)) { task = 'answer'; rationale = 'External research was disabled by the user; use supplied or library sources.' }
  return { task, queries: queries.slice(0, 3), needsEvidence: task !== 'references' && (sourceOnly || task !== 'general'), needsWeb: !sourceOnly && allowsPublicResearch(message) && (educationalDraft || !privateQuestion && (WEB.test(message) || publicQuestion)) && task !== 'references', sourceOnly, rationale, topic: conversation.person&&(conversation.followUp||conversation.social) ? `${conversation.person}${conversation.social ? ' Facebook' : ''}` : explicitTopic || (course && courseScoped ? course : topic || message.slice(0, 200)), revision }
}
