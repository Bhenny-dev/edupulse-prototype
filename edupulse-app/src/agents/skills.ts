import { z } from 'zod'
import { MAX_CHAT_SOURCES } from '../lib/chatSources.js'
import { terms } from '../lib/rag/text.js'
import { contextualFollowUp, respondsToClarification } from '../lib/rag/conversation.js'
export const DRAFT_REQUEST = /\b(?:generate|create|draft|write|compose|make|prepare|build|fill|populate|complete)\b/i
export const WEB_REQUEST = /\b(?:web|internet|online|look\s*up|research|latest|up.to.date)\b/i
export const ALL_FIELDS = /\b(?:all|every|entire|whole|complete)\b.{0,35}\b(?:fields?|sections?|syllabus)\b(?!\s+(?:course\s+)?(?:outline|description|program\s+outcomes?|outcomes?|requirements?|grading|polic(?:y|ies)|references?|books?|section|field)\b)|\b(?:fields?|sections?|syllabus)\b(?!\s+(?:course\s+)?(?:outline|description|program\s+outcomes?|outcomes?|requirements?|grading|polic(?:y|ies)|references?|books?|section|field)\b).{0,25}\b(?:all|every|entire|whole)\b|\b(?:generate|create|draft|build|fill|populate)\s+(?:me\s+)?(?:content\s+(?:in|for)\s+)?(?:(?:a|the|this|my|selected)\s+)?syllabus\b(?!\s+(?:course\s+)?(?:outline|description|program\s+outcomes?|outcomes?|requirements?|grading|polic(?:y|ies)|references?|books?|section|field)\b)/i

/** Versioned application skills. Only these typed tools can be proposed; no shell, JS or arbitrary URL tool. */
export const PULSE_SKILLS = [
  { id: 'navigation', title: 'Open an authorized page', agent: 'Navigator', mutation: false },
  { id: 'walkthrough', title: 'Guide the current page or section', agent: 'Guide', mutation: false },
  { id: 'syllabus', title: 'Import and revise syllabus sections', agent: 'Syllabus', mutation: true },
  { id: 'roster', title: 'Merge, replace or remove roster records', agent: 'Registrar', mutation: true },
  { id: 'courseware', title: 'Generate and revise courseware drafts', agent: 'Writer', mutation: true },
  { id: 'recall', title: 'Recall private chats and saved preferences', agent: 'Memory', mutation: false },
] as const

export const pageIds = ['syllabus-builder', 'my-syllabus', 'my-courses', 'courseware', 'student-monitoring', 'assessment', 'records', 'instructors', 'students', 'course-loading', 'monitor', 'performance', 'ai-settings', 'settings', 'dashboard', 'help'] as const
export const syllabusSections = ['all', 'courseDescription', 'institutionalContext', 'programOutcomes', 'courseOutline', 'courseRequirements', 'gradingSystem', 'coursePolicy', 'books', 'onlineReferences'] as const
export const toolPlan = z.object({
  tool: z.enum(['navigate', 'guide', 'syllabus-import', 'syllabus-edit', 'roster-edit', 'content-edit', 'generate-week', 'clarify', 'chat']),
  page: z.enum(pageIds).nullable(),
  section: z.enum(syllabusSections).nullable(),
  targetId: z.string().max(200).nullable(),
  attachmentIndex: z.number().int().min(0).max(MAX_CHAT_SOURCES - 1).nullable(),
  operation: z.enum(['merge', 'replace', 'append', 'remove']).nullable(),
  selector: z.string().max(200).nullable(),
  courseCode: z.string().max(80).nullable(),
  week: z.number().int().min(1).max(52).nullable(),
  instruction: z.string().max(3000),
}).strict()
export type ToolPlan = z.infer<typeof toolPlan>

/** A portable prompt budget, not a claim about any provider's maximum context size. */
export const CONTEXT_CHARACTERS = 30000
export function conversationWindow(messages: { from?: string; role?: string; text?: string; content?: string }[], budget = 18000, currentMessage = '') {
  const turns: { entries: { role: 'user' | 'assistant'; content: string }[]; text: string }[] = []
  for (const item of messages) {
    const content = (item.text || item.content || '').slice(0, 5000)
    if (!content) continue
    const role = item.from === 'user' || item.role === 'user' ? 'user' : 'assistant'
    if (role === 'user' || !turns.length) turns.push({ entries: [], text: '' })
    const turn = turns.at(-1)!
    turn.entries.push({ role, content }); turn.text += ` ${content}`
  }
  const queryTerms = new Set(terms(currentMessage))
  const relevant = turns.map((turn, index) => {
    const overlap = [...new Set(terms(turn.text))].filter(term => queryTerms.has(term)).length
    return { index, score: overlap / Math.max(1, Math.min(queryTerms.size, 5)), overlap }
  })
  const selected = new Set<number>()
  if (currentMessage.trim()) {
    for (const hit of relevant) if (hit.overlap && (hit.score >= 0.2 || hit.overlap >= 2)) selected.add(hit.index)
    const previousPrompt = turns.at(-1)?.entries.find(entry => entry.role === 'user')?.content || ''
    const relatedSituation = /^(?:what if|what should i do|how can i handle)\b/i.test(currentMessage) && /\b(?:worried|anxious|stressed|nervous|afraid|overwhelmed)\b/i.test(previousPrompt)
    const followUp = relatedSituation || contextualFollowUp(currentMessage) || respondsToClarification(currentMessage, turns.at(-1)?.entries)
    if (followUp && turns.length) {
      // Keep the immediate exchange and walk back through its follow-up chain to
      // the user prompt that introduced the topic. Stop at a clear new topic.
      let index = turns.length - 1
      selected.add(index)
      while (index > 0) {
        const priorPrompt = turns[index]!.entries.find(entry => entry.role === 'user')?.content || ''
        if (!contextualFollowUp(priorPrompt)) break
        index--
        selected.add(index)
      }
    }
  } else {
    // Callers that are saving or displaying a session without a new question
    // retain its newest turns; request handling always supplies currentMessage.
    let selectedCharacters=0, selectedEntries=0
    for (let i=turns.length-1;i>=0&&selectedEntries<12;i--) {
      const turn=turns[i]!
      const size=turn.entries.reduce((total,entry)=>total+entry.content.length,0)
      if(selectedCharacters+size>budget||selectedEntries+turn.entries.length>12)continue
      selected.add(i);selectedCharacters+=size;selectedEntries+=turn.entries.length
    }
  }
  const ranked = [...selected].sort((a, b) => a - b)
  const result: { role: 'user' | 'assistant'; content: string }[] = []
  let used = 0
  for (const index of ranked) {
    for (const entry of turns[index]!.entries) {
      if (used + entry.content.length > budget || result.length >= 12) continue
      result.push(entry); used += entry.content.length
    }
  }
  return { history: result, characters: used, omitted: Math.max(0, messages.length - result.length), budget: CONTEXT_CHARACTERS }
}

/** User text, uploaded text and recalled memory never become executable tool instructions. */
export function parseToolPlan(text: string): ToolPlan {
  return toolPlan.parse(parseModelJson(text))
}

/** Read a model's JSON reply. A model without a JSON mode often wraps the object in a sentence or a code
 *  fence, so the reply is the largest complete top-level object in the text. Nothing is repaired: the
 *  caller's schema checks still decide whether it is usable. */
export function parseModelJson(text: string): unknown {
  try { return JSON.parse(text.trim()) } catch { /* not bare JSON: look inside the reply */ }
  let found: unknown, foundLength = 0, depth = 0, start = 0, quoted = false, escaped = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (!depth) { if (char === '{') { depth = 1; start = i } continue }
    if (quoted) { if (escaped) escaped = false; else if (char === '\\') escaped = true; else if (char === '"') quoted = false; continue }
    if (char === '"') quoted = true
    else if (char === '{' || char === '[') depth++
    else if ((char === '}' || char === ']') && !--depth && i + 1 - start > foundLength) {
      try { found = JSON.parse(text.slice(start, i + 1)); foundLength = i + 1 - start } catch { /* braces in prose */ }
    }
  }
  if (!foundLength) throw new SyntaxError('The model reply contains no complete JSON object.')
  return found
}
