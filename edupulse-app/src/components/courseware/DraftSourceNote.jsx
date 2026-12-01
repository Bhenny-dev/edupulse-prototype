import {useId,useState} from 'react'
import {BookOpen} from 'lucide-react'
import {useWorkspaceViewState} from '../../context/WorkspaceContext'
import {passageKey} from '../../lib/rag/draftPassages'
import {CitedSourceFileDialog} from '../documents/CitedSourceFile'
import './draft-source-note.css'

export default function DraftSourceNote({item,content}) {
  const saved=content.ai?.passages?.find(entry=>entry.key===passageKey(item))
  const sources=saved&&!saved.retained&&!saved.attachment ? (content.ai?.sources||[]).filter(source=>source.title===saved.title&&source.retained&&source.text?.includes(saved.quote)) : []
  const passage=sources.length===1 ? {...saved,retained:sources[0].retained,page:sources[0].page} : saved
  return passage ? <SourceNote passage={passage} owner={content._storeId||content.ai?.requestId||content.courseItemId}/> : null
}

function SourceNote({passage,owner}) {
  const id=useId()
  const [pinned,setPinned]=useWorkspaceViewState(`draft-passage:${owner}:${passage.key}`,false)
  const [original,setOriginal]=useWorkspaceViewState(`draft-passage:${owner}:${passage.key}:original`,false)
  const [hover,setHover]=useState(false)
  const [above,setAbove]=useState(false)
  const position=element=>setAbove(window.innerHeight-element.getBoundingClientRect().bottom<220)
  const open=pinned||hover
  const close=()=>{setHover(false);setPinned(false)}
  const file=passage.retained||passage.attachment
  return <><span className="draft-source-note" data-above={above} onPointerEnter={event=>{position(event.currentTarget);if(event.pointerType==='mouse')setHover(true)}} onPointerLeave={()=>setHover(false)}
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setHover(false)}} onKeyDown={event=>{if(event.key==='Escape'&&open){event.stopPropagation();close()}}}>
    <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} aria-controls={open?id:undefined}
      onFocus={event=>{position(event.currentTarget);setHover(true)}} onClick={()=>{setHover(false);setPinned(!pinned)}}><BookOpen size={14} aria-hidden="true"/>Source passage</button>
    {open&&<span id={id} role="note" className="draft-source-excerpt"><strong>{passage.title}</strong>{passage.location&&<small>{passage.location}</small>}
      <span>{passage.before}<mark>{passage.quote}</mark>{passage.after}</span>
      {file&&<button type="button" className="btn btn-secondary btn-sm" onClick={()=>{setPinned(true);setOriginal(true)}}>Open original at passage</button>}</span>}
  </span>
  {file&&original&&<CitedSourceFileDialog title={passage.title} location={passage.location} retained={passage.retained} attachment={passage.attachment} page={passage.page} quote={passage.quote} onClose={()=>setOriginal(false)}/>}</>
}
