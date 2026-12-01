import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { aiRequest } from '../../lib/aiClient'
import ModalLayer from '../ui/ModalLayer'
import { LoadingStatus } from '../ui/LoadingFeedback'
import CoursewareText from '../courseware/CoursewareText'
import CitedSourceFile from '../documents/CitedSourceFile'
import { sourceRange } from '../documents/sourceAnchors'
import { bibliographicLabel } from '../../lib/rag/syllabusReferences'

import { sourceDestination } from '../../lib/systemChatPolicy'

const SOURCE_KIND = {
  account: 'Authorized EduPulse record',
  private: 'Retained library source',
  attachment: 'Attached file',
  'public-guide': 'Built-in EduPulse product guide',
  web: 'Public web source',
}

function sourceLocation(source) {
  const location = [source.page && `Page ${source.page}`, source.section && `Section: ${source.section}`].filter(Boolean).join(' · ')
  if (location) return location
  if (source.origin === 'web' && source.url) {
    try { return `Website: ${new URL(source.url).hostname}` } catch { /* malformed URLs have no verified location */ }
  }
  return ''
}

function citedQuote(text, source, citation) {
  const line = citation && text?.split('\n').filter(row => row.includes(`[${citation}]`))
    .map(row => row.replace(/^\s*[-*•]\s*/,'').replace(/\[\d{1,2}\]/g,'').trim())
    .find(quote => sourceRange(source.text, quote))
  return line || source.text.split(/\n+|(?<=[.!?])\s+/).find(row=>row.length>=45)?.trim().slice(0,400) || source.text.trim().slice(0,400)
}

/** Navigation references survive reload; source text and access decisions are fetched afresh. */
export default function PulseSourceDialog({ reference, messages, role, onClose }) {
  const latestMessages = useRef(messages); latestMessages.current = messages
  const [state, setState] = useState({ loading: true, source: null, error: '' })
  const [retry,setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setState({ loading: true, source: null, error: '' })
    void (async () => {
      if (reference.indexed) {
        const {source} = await aiRequest('syllabus-sources','POST',{operation:'indexed-citation',id:reference.sourceId},controller.signal)
        const {start,end}=reference
        const quote=Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end<=source.text.length&&end>start&&end-start<=400
          ? source.text.slice(start,end) : citedQuote('',source)
        if (!controller.signal.aborted) setState({ loading:false, source, quote, error:'' })
        return
      }
      let thread = latestMessages.current.map(message => ({ id: message.id, role: message.from === 'user' ? 'user' : 'assistant', text: message.text }))
      if (!thread.some(message => message.id === reference.messageId) && reference.threadId) thread = (await aiRequest('conversations', 'GET', undefined, controller.signal, { query: { id: reference.threadId } })).messages
      const index = thread.findIndex(message => message.id === reference.messageId)
      const preceding = index >= 0 ? thread.slice(0, index) : []
      const question = preceding.findLast(message => message.role === 'user')
      if (!question) throw new Error('This source cannot be restored from the saved conversation. Ask the question again to search your current records.')
      const answer = await aiRequest('system-chat', 'POST', { message: question.text.slice(0, 4000), viewRole: role, grounding: 'auto', task: 'answer', history: preceding.slice(0, -1).slice(-8).map(message => ({ role: message.role, content: message.text.slice(0, 3000) })), allowWeb: false }, controller.signal)
      const source = answer.sources?.find(item => item.id === reference.sourceId)
      if (!source) throw new Error('This source is no longer available in the current authorized search. Ask again or open the course to review its current content.')
      if (!controller.signal.aborted) setState({ loading: false, source, quote:citedQuote(thread[index]?.text,source,source.citation), error: '' })
    })().catch(error => { if (!controller.signal.aborted) setState({ loading: false, source: null, error: error.message }) })
    return () => controller.abort()
  }, [reference, role, retry]) // Later chat messages do not restart source verification.
  const source = state.source, destination = sourceDestination(source?.destination)
  const location = source && sourceLocation(source)
  return <ModalLayer onDismiss={onClose} className={source?.retained?'overlay-backdrop cited-original-overlay':undefined}><section className="modal-content pulse-source-dialog" role="dialog" aria-modal="true" aria-label="System source reference">
    <div className="modal-header"><h2>Source reference</h2><button className="modal-close" aria-label="Close source reference" onClick={onClose}>×</button></div>
    {state.loading && <LoadingStatus label="Checking the current source..." />}
    {state.error && <><p role="alert">{state.error}</p><button type="button" className="btn btn-secondary btn-sm" onClick={()=>setRetry(value=>value+1)}>Retry source</button></>}
    {source && <><h3>{source.title}</h3><p className="text-sm text-muted">{[SOURCE_KIND[source.origin] || 'Retrieved source',location].filter(Boolean).join(' · ')}</p>
      {source.retained ? <><p className="text-sm">{bibliographicLabel({...source.retained.reference,title:''})}</p><CitedSourceFile retained={source.retained} page={source.page} quote={state.quote}/></> :
        <blockquote><CoursewareText>{source.origin==='private' ? state.quote : source.text}</CoursewareText></blockquote>}
      {source.origin === 'public-guide' && <p className="text-sm text-muted">This is general product help, not an attached course reference. It does not verify generated teaching material or assessment content.</p>}
      {destination && <p className="text-sm text-muted">Open the linked record to review its current, authorized page.</p>}
      {!source.retained && source.origin === 'private' && <p className="text-sm text-muted">This index contains the passage text. The original file is unavailable.</p>}
      {destination && <Link className="btn btn-primary" to={destination.path} onClick={onClose}>{destination.label}</Link>}</>}
  </section></ModalLayer>
}

export function pulseSourceReference(threadId, message, source) {
  const base={threadId,messageId:message.id,sourceId:source.id}
  if (source.origin!=='private'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(source.id)) return base
  const quote=citedQuote(message.text,source,source.citation)
  const offsets=sourceRange(source.text,quote)
  return {...base,indexed:true,...(offsets&&offsets.end-offsets.start<=400?offsets:{})}
}
