import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { aiRequest } from '../../lib/aiClient'
import ModalLayer from '../ui/ModalLayer'
import PageModal from '../ui/PageModal'
import { LoadingStatus } from '../ui/LoadingFeedback'
import CoursewareText from '../courseware/CoursewareText'
import CitedSourceFile from '../documents/CitedSourceFile'
import { bibliographicLabel } from '../../lib/rag/syllabusReferences'
import { citedQuote } from './pulseSourceReference'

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

/** Navigation references survive reload; source text and access decisions are fetched afresh. */
export default function PulseSourceDialog({ reference, messages, role, onClose }) {
  const {threadId,messageId,sourceId,indexed,start,end,returnFocusKey}=reference
  const latestMessages = useRef(messages)
  useLayoutEffect(() => { latestMessages.current = messages }, [messages])
  const [retry,setRetry] = useState(0)
  const requestKey=JSON.stringify([threadId,messageId,sourceId,indexed,start,end,role,retry])
  const [state, setState] = useState({ requestKey:'', loading: true, source: null, error: '' })
  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      if (indexed) {
        const {source} = await aiRequest('syllabus-sources','POST',{operation:'indexed-citation',id:sourceId},controller.signal)
        const quote=Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end<=source.text.length&&end>start&&end-start<=400
          ? source.text.slice(start,end) : citedQuote('',source)
        if (!controller.signal.aborted) setState({ requestKey, loading:false, source, quote, error:'' })
        return
      }
      let thread = latestMessages.current.map(message => ({ id: message.id, role: message.from === 'user' ? 'user' : 'assistant', text: message.text }))
      if (!thread.some(message => message.id === messageId) && threadId) thread = (await aiRequest('conversations', 'GET', undefined, controller.signal, { query: { id: threadId } })).messages
      const index = thread.findIndex(message => message.id === messageId)
      const preceding = index >= 0 ? thread.slice(0, index) : []
      const question = preceding.findLast(message => message.role === 'user')
      if (!question) throw new Error('This source cannot be restored from the saved conversation. Ask the question again to search your current records.')
      const answer = await aiRequest('system-chat', 'POST', { message: question.text.slice(0, 4000), viewRole: role, grounding: 'auto', task: 'answer', history: preceding.slice(0, -1).slice(-8).map(message => ({ role: message.role, content: message.text.slice(0, 3000) })), allowWeb: false }, controller.signal)
      const source = answer.sources?.find(item => item.id === sourceId)
      if (!source) throw new Error('This source is no longer available in the current authorized search. Ask again or open the course to review its current content.')
      if (!controller.signal.aborted) setState({ requestKey, loading: false, source, quote:citedQuote(thread[index]?.text,source,source.citation), error: '' })
    })().catch(error => { if (!controller.signal.aborted) setState({ requestKey, loading: false, source: null, error: error.message }) })
    return () => controller.abort()
  }, [requestKey, indexed, start, end, sourceId, messageId, threadId, role]) // Later chat messages do not restart source verification.
  const currentState=state.requestKey===requestKey?state:{loading:true,source:null,error:''}
  const source = currentState.source, destination = sourceDestination(source?.destination)
  const location = source && sourceLocation(source)
  const content = <>
    {currentState.loading && <LoadingStatus label="Checking the current source..." />}
    {currentState.error && <><p role="alert">{currentState.error}</p><button type="button" className="btn btn-secondary btn-sm" onClick={()=>setRetry(value=>value+1)}>Retry source</button></>}
    {source && <><h3>{source.title}</h3>{!source.retained&&<p className="text-sm text-muted">{[SOURCE_KIND[source.origin] || 'Retrieved source',location].filter(Boolean).join(' · ')}</p>}
      {source.retained ? <><p className="text-sm">{bibliographicLabel({...source.retained.reference,title:''})}</p><CitedSourceFile retained={source.retained} page={source.page} quote={currentState.quote}/></> :
        <blockquote><CoursewareText>{source.origin==='private' ? currentState.quote : source.text}</CoursewareText></blockquote>}
      {source.origin === 'public-guide' && <p className="text-sm text-muted">This is general product help, not an attached course reference. It does not verify generated teaching material or assessment content.</p>}
      {destination && <p className="text-sm text-muted">Open the linked record to review its current, authorized page.</p>}
      {!source.retained && source.origin === 'private' && <p className="text-sm text-muted">This index contains the passage text. The original file is unavailable.</p>}
      {destination && !source.retained && <Link className="btn btn-primary" to={destination.path} onClick={onClose}>{destination.label}</Link>}</>}
  </>
  if(source?.retained)return <PageModal title="Source reference" subtitle={[SOURCE_KIND[source.origin] || 'Retrieved source',location].filter(Boolean).join(' · ')} label="System source reference" closeLabel="Close source reference" onClose={onClose} returnFocusKey={returnFocusKey} fullScreen overlayClassName="cited-original-overlay" className="cited-original-page" bodyClassName="cited-original-body" footer={destination&&<Link className="btn btn-primary" to={destination.path} onClick={onClose}>{destination.label}</Link>}>{content}</PageModal>
  return <ModalLayer onDismiss={onClose} returnFocusKey={returnFocusKey}><section className="modal-content pulse-source-dialog" role="dialog" aria-modal="true" aria-label="System source reference">
    <div className="modal-header"><h2>Source reference</h2><button className="modal-close" aria-label="Close source reference" onClick={onClose}>×</button></div>
    {content}
  </section></ModalLayer>
}
