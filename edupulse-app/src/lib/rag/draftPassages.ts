import type { CourseInput } from '../../../server/contracts.js'
import type { Evidence } from './types.js'
import { TEACHING_EVIDENCE } from './rank.js'
import { jaccard, numbers, terms } from './text.js'

type Item = { heading?:string; body?:string; text?:string; explanation?:string; options?: readonly (string | {text:string})[]; correctIndex?:number; sourceQuote?:string }
export type DraftPassage = { key:string; title:string; location:string; quote:string; before:string; after:string; page?:number; retained?:Evidence['retained']; attachment?:{path:string;name:string} }

/** Ignore presentation-only citation renumbering and option labels when checking the saved item. */
export function passageKey(item:Item) {
  const values = item.body !== undefined ? [item.heading,item.body] :
    [item.text,item.explanation,item.correctIndex,...(item.options || []).map(option => typeof option === 'string' ? option : option.text)]
  const value = JSON.stringify(values).replace(/\[\d+\]/g,'')
  let hash = 2166136261
  for (let i=0;i<value.length;i++) hash = Math.imul(hash ^ value.charCodeAt(i),16777619)
  return (hash >>> 0).toString(16)
}

const LETTERS: Record<string,string> = { 'ﬀ':'ff','ﬁ':'fi','ﬂ':'fl','ﬃ':'ffi','ﬄ':'ffl','…':'...','‹':'<','›':'>' }
/** One character as the comparison sees it: files and models use different quotation marks, dashes and ligatures. */
const plain = (char:string) => LETTERS[char] ?? (/[“”„‟″«»]/.test(char) ? '"' : /[‘’‚‛′`´]/.test(char) ? "'" : /[‐‑‒–—―−]/.test(char) ? '-' : /[\u00ad\u200b-\u200f\u2060\ufeff]/.test(char) ? '' : char.toLowerCase())
/** The text with even spacing, and the position each character had in the original. */
function comparable(value:string) {
  let text = ''
  const at:number[] = []
  for (let i=0;i<value.length;i++) {
    if (/\s/.test(value[i]!)) { if (text && !text.endsWith(' ')) { text += ' '; at.push(i) } continue }
    for (const char of plain(value[i]!)) { text += char; at.push(i) }
  }
  return { text, at }
}

const NEGATION = /\b(?:not|no|never|none|cannot|without)\b|n['’]t\b/gi
/** The source sentence (or two together) that a quotation with a slip or two was copied from. */
function nearestSentence(quote:string, text:string) {
  const wanted = new Set(terms(quote)).size
  if (wanted < 5) return
  const sentences = [...text.matchAll(/[^.!?\n]+(?:[.!?]+|\n|$)/g)].filter(match => match[0].trim()).map(match => ({ start: match.index!, end: match.index! + match[0].trimEnd().length }))
  const facts = (value:string) => numbers(value).join() + '|' + (value.match(NEGATION) || []).length
  let best: {start:number;end:number;score:number} | undefined
  for (const [index, sentence] of sentences.entries()) for (const last of [sentence, sentences[index+1]]) {
    if (!last || last.end - sentence.start > 400) continue
    const passage = text.slice(sentence.start,last.end), score = jaccard(quote,passage)
    if (score >= 0.8 && score > (best?.score || 0) && facts(passage) === facts(quote)) best = { start: sentence.start + passage.length - passage.trimStart().length, end: last.end, score }
  }
  return best
}

/**
 * Finds the passage an item quotes. Spacing, line breaks, quotation marks, dashes and letter case may
 * differ from the source; the wording may not. What is returned is always the source's own text.
 */
function locate(quote:string, source:string, prepared=comparable(source)) {
  const bare = quote.replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g,'').replace(/^(?:\.{3}|…)\s*|\s*(?:\.{3}|…)$/g,'')
  // The Writer sees footnote markers as "(note 12)"; the source still says "[12]".
  for (const candidate of [quote, bare, bare.replace(/\(note (\d{1,3})\)/g,'[$1]')]) {
    const wanted = comparable(candidate).text.trim()
    const index = wanted.length < 12 ? -1 : prepared.text.indexOf(wanted)
    if (index >= 0) return { start: prepared.at[index]!, end: prepared.at[index+wanted.length-1]!+1 }
  }
  return nearestSentence(bare, source)
}

/** A real passage can still be beside the point: it must share wording with the item it is meant to support. */
export function supportsItem(item:Item, quote:string) {
  const option = item.options?.[item.correctIndex ?? -1]
  const said = new Set(terms([item.heading,item.body,item.text,item.explanation,typeof option === 'string' ? option : option?.text].filter(Boolean).join(' ')))
  const quoted = new Set(terms(quote)), shared = [...quoted].filter(term => said.has(term)).length
  return shared >= 2 || shared > 0 && shared / Math.min(quoted.size,said.size) >= 0.25
}

/** Prepares the evidence once, then finds the passage each item of a draft quotes. */
export function passageFinder(sources:Evidence[], teaching?:string, locations:CourseInput['teachingLocations'] = []) {
  const candidates: {text:string;title:string;location:string;page?:number;retained?:Evidence['retained'];attachment?:DraftPassage['attachment']}[]=teaching ? (locations.length ? locations.map(loc=>({text:teaching.slice(loc.start,loc.end),title:loc.title,location:loc.section,attachment:loc.attachment})) :
    [{text:teaching,title:'Preceding teaching material',location:''}]) :
    sources.slice(0,TEACHING_EVIDENCE.passages).map(source=>({text:source.text.slice(0,1200),title:source.title,location:[source.page ? 'Page '+source.page : '',source.section].filter(Boolean).join(' · '),page:source.page||undefined,retained:source.retained}))
  const prepared = candidates.map(source=>comparable(source.text))
  return (item:Item): DraftPassage | undefined => {
    const wanted=item.sourceQuote?.trim()
    if (!wanted || wanted.length < 12) return
    for (const [position,source] of candidates.entries()) {
      const hit=locate(wanted,source.text,prepared[position])
      if (!hit) continue
      const marker=teaching && [...source.text.slice(0,hit.start).matchAll(/^\[\[(Page|Slide) (\d+)\]\]/gm)].at(-1)
      const location=[source.location,marker && marker[1]+' '+marker[2]].filter(Boolean).join(' · ')
      const page=marker?Number(marker[2]):source.page
      return {key:passageKey(item),title:source.title,location,quote:source.text.slice(hit.start,hit.end),before:source.text.slice(Math.max(0,hit.start-85),hit.start),after:source.text.slice(hit.end,hit.end+85),...(page?{page}:{}),...(source.retained?{retained:source.retained}:{}),...(source.attachment?{attachment:source.attachment}:{})}
    }
  }
}
export const draftPassage = (item:Item, sources:Evidence[], teaching?:string, locations?:CourseInput['teachingLocations']) => passageFinder(sources,teaching,locations)(item)

type Recorded = { questions?: Item[]; sections?: Item[]; coverage?: { materialIds?: string[] }; ai?: { requestId?: string; manualAttachment?: boolean; passages?: DraftPassage[]; sources?: Evidence[] } }
/** Whether an item was written by the AI, so its sections or questions can have a recorded source. */
export const recordsPassages = (content: Recorded | null | undefined) => Boolean(content?.ai && !content.ai.manualAttachment && (content.ai.passages || content.ai.requestId))
/** The passage saved with a section or question. An edited item no longer matches its key, so it has none. */
export function itemPassage(item: Item, content: Recorded): DraftPassage | undefined {
  const key = passageKey(item), saved = content.ai?.passages?.find(entry => entry.key === key)
  if (!saved || saved.retained || saved.attachment) return saved
  const sources = (content.ai?.sources || []).filter(source => source.title === saved.title && source.retained && source.text?.includes(saved.quote))
  return sources.length === 1 ? { ...saved, retained: sources[0]!.retained, ...(sources[0]!.page ? { page: sources[0]!.page } : {}) } : saved
}
/** "47 of 50 questions have a source passage", or nothing for an item the AI did not write. */
export function sourceCount(content: Recorded | null | undefined) {
  const questions = Boolean(content?.questions?.length), items = (questions ? content!.questions : content?.sections) || []
  if (!content || !recordsPassages(content) || !items.length) return ''
  const sourced = items.filter(item => itemPassage(item, content)).length
  return `${sourced} of ${items.length} ${questions ? 'question' : 'section'}${items.length === 1 ? '' : 's'} ${sourced === 1 || items.length === 1 ? 'has' : 'have'} a source passage`
}

/** Citation numbers can change after a quotation was kept, so they do not count here. */
const wording = (value: string) => comparable(value.replace(/\s*\[\d+\]/g, '')).text.trim()
/** Where the lesson behind a question comes from: the section of the covered materials that holds the quoted sentence, and that section's own
 * reference. `changed` means no covered section holds the sentence any more. A passage from a file is its own source. */
export function passageChain(passage: DraftPassage, question: Recorded, saved: Record<string, { content?: Recorded & { title?: string } } | undefined>): { section?: string; passage?: DraftPassage; changed?: boolean } | null {
  if (passage.attachment || passage.retained) return null
  const materials = (question.coverage?.materialIds || []).flatMap(id => saved[id]?.content || [])
  if (!materials.length) return null
  const wanted = wording(passage.quote)
  for (const material of materials) for (const section of material.sections || [])
    if (wording(`${section.heading || ''}\n${section.body || ''}`).includes(wanted)) return { section: [material.title, section.heading].filter(Boolean).join(' · '), passage: itemPassage(section, material) }
  return { changed: true }
}
