import type { CourseInput } from '../../../server/contracts.js'
import type { Evidence } from './types.js'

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

export function draftPassage(item:Item, sources:Evidence[], teaching?:string, locations:CourseInput['teachingLocations'] = []): DraftPassage | undefined {
  const quote=item.sourceQuote?.trim()
  if (!quote || quote.length < 12) return
  const candidates: {text:string;title:string;location:string;page?:number;retained?:Evidence['retained'];attachment?:DraftPassage['attachment']}[]=teaching ? (locations.length ? locations.map(loc=>({text:teaching.slice(loc.start,loc.end),title:loc.title,location:loc.section,attachment:loc.attachment})) :
    [{text:teaching,title:'Preceding teaching material',location:''}]) :
    sources.slice(0,3).map(source=>({text:source.text.slice(0,1200),title:source.title,location:[source.page ? 'Page '+source.page : '',source.section].filter(Boolean).join(' · '),page:source.page||undefined,retained:source.retained}))
  for (const source of candidates) {
    const index=source.text.indexOf(quote)
    if (index < 0) continue
    const marker=teaching && [...source.text.slice(0,index).matchAll(/^\[\[(Page|Slide) (\d+)\]\]/gm)].at(-1)
    const location=[source.location,marker && marker[1]+' '+marker[2]].filter(Boolean).join(' · ')
    const page=marker?Number(marker[2]):source.page
    return {key:passageKey(item),title:source.title,location,quote,before:source.text.slice(Math.max(0,index-85),index),after:source.text.slice(index+quote.length,index+quote.length+85),...(page?{page}:{}),...(source.retained?{retained:source.retained}:{}),...(source.attachment?{attachment:source.attachment}:{})}
  }
}
