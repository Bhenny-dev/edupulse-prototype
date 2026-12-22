import { sourceRange } from '../documents/sourceAnchors'

export function citedQuote(text, source, citation) {
  const line = citation && text?.split('\n').filter(row => row.includes(`[${citation}]`))
    .map(row => row.replace(/^\s*[-*•]\s*/,'').replace(/\[\d{1,2}\]/g,'').trim())
    .find(quote => sourceRange(source.text, quote))
  return line || source.text.split(/\n+|(?<=[.!?])\s+/).find(row=>row.length>=45)?.trim().slice(0,400) || source.text.trim().slice(0,400)
}

export function pulseSourceReference(threadId, message, source) {
  const base={threadId,messageId:message.id,sourceId:source.id,...(Number.isInteger(source.citation)&&typeof message.id==='string'&&message.id.length<=100&&!message.id.includes(':')?{returnFocusKey:`pulse-citation:${message.id}:${source.citation}`}:{})}
  if (source.origin!=='private'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(source.id)) return base
  const quote=citedQuote(message.text,source,source.citation)
  const offsets=sourceRange(source.text,quote)
  return {...base,indexed:true,...(offsets&&offsets.end-offsets.start<=400?offsets:{})}
}
