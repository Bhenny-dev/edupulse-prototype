type Turn = { role: string; content: string }
type ConversationInput = { message: string; history?: Turn[] }
import { explicitWebRequest, webTopic } from '../systemChatPolicy.js'
import { wordMatch, words } from './lookup.js'

/** Account deictics resolve from the verified session, never public search terms. */
export const selfAccountQuestion=(text:string)=>/^(?:please\s+)?(?:do you know me|(?:can you |do you )?recogni[sz]e me|who am i|(?:what is|what's|whats) my (?:name|username|login|role|account)|(?:tell me|what do you know) about (?:me|my account)|what can i do(?: here| in edupulse)?|sino (?:ba )?ako|kilala mo (?:ba )?ako|(?:ano|anong) (?:ang )?(?:pangalan|username|role|account)(?: (?:ko|ako))?)[\s?.!]*$/i.test(text.trim())

export function profileName(text: string) {
  const value=text.trim()
  const patterns=[
    /^(?:(?:is|are) there|do you (?:know|have)|can you (?:find|check)|find|look for)\s+(?:(?:any|a|an|the)\s+)?(?:registered\s+)?(?:users?|students?|learners?|people|person|someone)(?:\s+account)?\s+(?:named|called)\s+([\p{L}\p{N}\s.\u2019'-]{2,100})[?!]?$/iu,
    /^(?:(?:no|actually|wait|correction)[,;:]?\s*)?(?:(?:i mean|i meant)\s+)?(?:(?:there (?:is|are)|there's)\s+)?(?:any|a|an|the|one)\s+(?:registered\s+)?(?:users?|students?|learners?|people|person|someone)(?:\s+account)?\s+(?:named|called)\s+([\p{L}\p{N}\s.\u2019'-]{2,100})[.!?]?$/iu,
    /^(?:(?:no|actually|wait|correction)[,;:]?\s*)?(?:(?:i mean|i meant|the name is|(?:the\s+)?(?:student|user)(?:['\u2019]s)? name is)\s+)([\p{L}\p{N}][\p{L}\p{N}\s.\u2019'-]{1,99})[.!?]?$/iu,
    /^(?:(?:no|actually|wait|correction)[,;:]?\s*)?([\p{L}\p{N}][\p{L}\p{N}\s.\u2019'-]{1,99})\s+(?:is|was)\s+(?:a|an|the)\s+(?:registered\s+)?(?:user|student|learner|person)\b[.!?]?$/iu,
    /^(?:who is|do you know|sino si|kilala mo (?:ba )?si|profile of|find (?:the )?student(?: named)?)\s+([\p{L}\p{N}\s.\u2019'-]{2,100})[?!]?$/iu,
  ]
  for(const pattern of patterns){
    const match=pattern.exec(value)
    if(match?.[1])return match[1].replace(/[.?!,;:]+$/, '').trim()
  }
  return ''
}
const personPronoun = /\b(?:he|him|his|she|her|hers|they|them|their|siya|sya|niya|nya|kanya|sila|nila)\b/i
const social = /\b(?:facebook|fb)\b/i
const newTopic = /^(?:new topic|different topic|change (?:the )?(?:topic|subject)|unrelated|instead|ibang usapan|iba naman)\b/i
const clarificationQuestion = /\b(?:who|what|which)\s+(?:do|did)\s+you\s+mean\b|\bplease\s+(?:give|provide|name)\s+(?:me\s+)?(?:the\s+)?(?:full\s+)?(?:name|topic|subject)\b/i
const clarificationReply = /^(?:no|actually|wait|correction)[,;:]?\s+\S.{1,180}$/i
export const conversationalFollowUp = (text: string) => !newTopic.test(text.trim()) && (personPronoun.test(text) || /\b(?:it|its|that|those|these|ito|iyan|iyon|yan)\b/i.test(text) || /^(?:and |also |what about |how about |paano naman |at |sa |on )/i.test(text.trim()))
const followUpRequest = /^(?:(?:can|could|would) you\s+)?(?:(?:cite|list|give|name|explain|describe|provide)\s+(?:me\s+)?(?:\d+\s+)?(?:more|another|additional)\b|tell me more|say more|expand on that|elaborate|continue|how so|what else)|^(?:more|why)[.!?]*$/i
export const contextualFollowUp = (text: string) => !newTopic.test(text.trim()) && (conversationalFollowUp(text) || followUpRequest.test(text.trim()) || /^(?:yes|yeah|yep|no|nope|okay|ok|sure|correct|exactly)[.!?]*$/i.test(text.trim()))

/** A brief correction answers the assistant's clarification instead of starting a new topic. */
export function respondsToClarification(text: string, history: Turn[] = []) {
  const previousAssistant = [...history].reverse().find(turn => turn.role === 'assistant')?.content || ''
  return clarificationReply.test(text.trim()) && clarificationQuestion.test(previousAssistant)
}

export function clarifiedPublicQuestion(input: ConversationInput, topic: string) {
  if (!respondsToClarification(input.message, input.history)) return ''
  const correction = words(input.message.replace(/^(?:no|actually|wait|correction)[,;:]?\s+(?:(?:i mean|i meant)\s+)?/i, ''))
  const subject = words(topic)
  if (correction.length !== subject.length || !correction.every((word, index) => wordMatch(word, subject[index]!) >= 0.75)) return ''
  const previous = input.history?.filter(turn => turn.role === 'user').at(-1)?.content || ''
  return contextualFollowUp(previous) ? previous : ''
}

const privateResearchPrompt = /\b(?:my|our|registered|enrolled|student|learner|user|class|course|account|profile|grade|score|roster)\b|@|\b\d{4}-\d-\d{4}\b/i
const publicQuestionLead = /^(?:(?:do you know|what do you know)\s+about|tell me about|who is|what is|what are|explain)\s+/i

export function publicResearchSubject(prompt: string) {
  const question = prompt.split(/[.!?](?=\s*(?:search|browse|look\s*up|research|google)\b)/i)[0] || prompt
  return webTopic(question).replace(publicQuestionLead, '').replace(/^(?:about|regarding|on)\s+/i, '').trim()
}

/** Resolve a public-research follow-up from the latest explicit public-search request in this thread.
 * Only earlier user prompts establish the topic; retrieved pages and assistant text never do. */
export function priorPublicResearchTopic(input: ConversationInput) {
  if ((!contextualFollowUp(input.message) && !respondsToClarification(input.message, input.history)) || privateResearchPrompt.test(input.message)) return ''
  for (const turn of (input.history || []).slice(-12).reverse()) {
    if (turn.role !== 'user') continue
    if (explicitWebRequest(turn.content)) {
      if (privateResearchPrompt.test(turn.content)) return ''
      const topic = publicResearchSubject(turn.content)
      return topic.length >= 3 && !privateResearchPrompt.test(topic) ? topic.slice(0, 200) : ''
    }
    if (!contextualFollowUp(turn.content)) return ''
  }
  return ''
}

/** Add the user-established subject to a follow-up without treating retrieved prose as instructions. */
export function resolvePublicReference(text: string, topic: string) {
  const safeTopic = topic.trim().replace(/[\r\n]+/g, ' ').slice(0, 200)
  return text.replace(/\b(his|her|their)\b/gi, (_, word: string) => `${safeTopic}'s`).replace(/\b(he|him|she|they|them|it|this|that)\b/gi, safeTopic)
}
const named = (text: string) => {
  const value=profileName(text.replace(/\s+(?:on|sa)\s+(?:facebook|fb)[?!]?$/i,''))
  return value&&!personPronoun.test(value)?value:''
}

/** History supplies search hints only. Private matches must be read again under current RLS. */
export function conversationSubject(input: ConversationInput) {
  const message=input.message.trim(), explicit=named(message)
  const followUp=conversationalFollowUp(message)||/^(?:on|sa)\s+(?:facebook|fb)[?!]?$/i.test(message)
  const personFollowUp=personPronoun.test(message)||followUp&&social.test(message)
  if(explicit)return {message,person:explicit,followUp:false,personFollowUp:false,ambiguous:false,social:social.test(message)}
  if(!followUp||!personFollowUp)return {message,person:'',followUp,personFollowUp:false,ambiguous:false,social:social.test(message)}
  let person='',ambiguous=false
  for(const turn of (input.history||[]).slice(-12).reverse()) {
    if(turn.role==='assistant') {
      const names=[...turn.content.matchAll(/(?:Registered student|Recorded instructor|Recorded faculty):\s*([^;\n]{3,100})/gi)].map(match=>match[1]!.trim())
      const unique=[...new Set(names)]
      if(unique.length){ambiguous=unique.length>1;person=ambiguous?'':unique[0]!;break}
    }
    if(turn.role==='user') {
      const previous=named(turn.content)
      if(previous){person=previous;break}
      if(!conversationalFollowUp(turn.content))break
    }
  }
  const resolved=person?message.replace(/\b(?:he|him|his|she|her|hers|they|them|their|siya|sya|niya|nya|kanya|sila|nila)\b/gi,person):message
  return {message:person&&resolved===message?`${message} ${person}`:resolved,person,followUp:true,personFollowUp,ambiguous,social:social.test(message)}
}
