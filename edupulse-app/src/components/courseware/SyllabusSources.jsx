import {parseCitation} from '../../utils/referenceParsing'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {BookOpen,Download,Plus,RefreshCw,Search,Upload,Trash2} from 'lucide-react'
import {useWorkspace,useWorkspaceViewState} from '../../context/WorkspaceContext'
import {addClassReference,addedReferenceTokens,collectSyllabusReferences,readingLabel,referenceReport,referenceToken,removeSyllabusReference} from '../../lib/rag/syllabusReferences'
import {readSyllabusReferences,syllabusSources,downloadRetainedSource,indexSyllabusReference,aiSessionVersion} from '../../lib/aiClient'
import {LoadingStatus} from '../ui/LoadingFeedback'
import ModalLayer from '../ui/ModalLayer'
import {jsonValue} from '../../utils/jsonValue'
import ReferenceIntake from '../syllabus/ReferenceIntake'
import CoursewareActions from './CoursewareActions'
import RetainedSourceReview from '../ai/RetainedSourceReview'
import { ReferenceReportNames } from './ReferenceReadingNotice'
import './syllabus-sources.css'

export default function SyllabusSources({syllabus,defaultOpen=false,readOnly=false}){
 const references=useMemo(()=>{try{return {rows:collectSyllabusReferences(syllabus),error:''}}catch(failure){return {rows:[],error:failure.message}}},[syllabus])
 const signature=JSON.stringify(references.rows),empty=!references.rows.length&&!references.error
 const added=useMemo(()=>addedReferenceTokens(syllabus),[syllabus])
 const {commit}=useWorkspace()
 const [startOpen]=useState(empty),[adding,setAdding]=useWorkspaceViewState(`syllabus-source-add:${syllabus.id}`,startOpen)
 // The approved file stays as it is; only the list of references in the workspace changes.
 const change=update=>commit(data=>{
  const current=data.syllabi.find(value=>value.id===syllabus.id)
  if(!current||jsonValue(current.courseOutline)!==jsonValue(syllabus.courseOutline))throw new Error('The syllabus changed in the meantime. Reopen its references and try again. Text that was already read is kept.')
  return {...data,syllabi:data.syllabi.map(value=>value.id===syllabus.id?update(value):value)}
 })
 const [cache,setCache]=useWorkspaceViewState(`syllabus-sources:${syllabus.id}`,null)
 const [expanded,setExpanded]=useWorkspaceViewState(`syllabus-sources-open:${syllabus.id}`,defaultOpen)
 const sources=cache?.signature===signature?cache.rows:null
 const setSources=useCallback(rows=>setCache(previous=>({signature,rows:typeof rows==='function'?rows(previous?.signature===signature?previous.rows:[]):rows})),[signature,setCache])
 const [viewing,setViewing]=useWorkspaceViewState(`syllabus-source-reader:${syllabus.id}`,null)
 const [menu,setMenu]=useWorkspaceViewState(`syllabus-source-menu:${syllabus.id}`,null)
 const [linkTarget,setLinkTarget]=useWorkspaceViewState(`syllabus-source-link:${syllabus.id}`,null)
 const [link,setLink]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[removing,setRemoving]=useState(null)
 const closeReader=()=>{
  const returnKey=`retained-source:${viewing}`
  setViewing(null)
  // Let the reader unmount and its modal layer restore focus first, then make
  // the originating View control the final keyboard target on narrow screens too.
  window.setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const target=[...document.querySelectorAll('[data-focus-return]')].find(element=>element.getAttribute('data-focus-return')===returnKey)
   target?.focus({preventScroll:true})
  })),0)
 }
 // T9.4: other public pages for a reference whose cited link or catalog record gave no readable text.
 const [candidates,setCandidates]=useState({})
 const [progress,setProgress]=useState(null),[reported,setReported]=useState(false)
 const reading=useRef(null)
 useEffect(()=>()=>reading.current?.abort(),[])
 const fileInput=useRef(null),attachTarget=useRef(null),mounted=useRef(true),lock=useRef(false)
 const load=useCallback(async()=>{if(!references.rows.length)return;try{const result=await syllabusSources({operation:'list',references:references.rows});if(mounted.current)setSources(previous=>result.sources.map(row=>!row.snapshot?previous.find(old=>old.key===row.key&&old.status==='unavailable')||row:previous.find(old=>old.snapshot?.id===row.snapshot.id&&old.message?.startsWith('Retained, but knowledge indexing failed:'))||row))}catch(failure){if(mounted.current)setError(failure.message)}},[references.rows,setSources])
 useEffect(()=>{mounted.current=true;if(sources===null)void load();const update=event=>{if(event.detail?.sessionVersion!==aiSessionVersion())return;if(event.detail?.sources){const byToken=new Map(event.detail.sources.map(row=>[referenceToken(row.reference),row]));setSources(previous=>references.rows.map(reference=>byToken.get(referenceToken(reference))||previous.find(row=>referenceToken(row.reference)===referenceToken(reference))||{reference,status:reference.url?'unread':'attachment-needed'}))}else void load()};window.addEventListener('edupulse-sources-updated',update);return()=>{mounted.current=false;window.removeEventListener('edupulse-sources-updated',update)}},[load,sources])
 const perform=async task=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await task();await load()}catch(failure){if(mounted.current)setError(failure.message)}finally{lock.current=false;if(mounted.current)setBusy(false)}}
 const read=async(reference,refresh=false)=>{
  const controller=reading.current=new AbortController(),version=aiSessionVersion()
  setReported(false)
  try{
   await readSyllabusReferences({syllabus,references:reference?[reference]:references.rows,refresh,signal:controller.signal,onProgress:({done,total,sources:read})=>{
    if(!mounted.current||version!==aiSessionVersion())return
    if(!reference)setProgress({done,total})
    const map=new Map(read.map(row=>[referenceToken(row.reference),row]))
    setSources(previous=>references.rows.map(ref=>map.get(referenceToken(ref))||previous.find(row=>referenceToken(row.reference)===referenceToken(ref))||{reference:ref,status:ref.url?'unread':'attachment-needed'}))
   }})
   if(!reference&&mounted.current)setReported(true)
  }catch(failure){if(!controller.signal.aborted)throw failure}
  finally{if(mounted.current)setProgress(null)}
 }

 if(empty&&readOnly)return null
 const rows=sources||references.rows.map(reference=>({reference,status:reference.url?'unread':'attachment-needed'}))
 return <details className="card syllabus-sources" data-pulse-target="Syllabus sources" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}>
  <summary><BookOpen size={17} aria-hidden="true" /><strong>Syllabus sources ({references.rows.length})</strong><span className="text-sm text-muted">{rows.filter(row=>row.snapshot&&!row.metadataOnly).length} retained text{rows.some(row=>row.metadataOnly)?` / ${rows.filter(row=>row.metadataOnly).length} catalog records`:''}</span></summary>
  <div className="syllabus-sources-body" aria-busy={busy}>
   <div className="syllabus-sources-toolbar"><p className="text-sm text-muted">Search every citation, retain readable linked sources, and index their text for private knowledge search. Catalog matches identify a work; they do not supply the book text or verify its edition.</p>{!readOnly&&!empty&&<button className="btn btn-secondary btn-sm" disabled={busy||!!references.error} onClick={()=>void perform(()=>read(null))}><RefreshCw size={14} />Search and read sources</button>}</div>
   {busy?<LoadingStatus label={progress?readingLabel(progress):'Searching, retaining and indexing sources...'} />:reported&&<div className="reference-reading"><p role="status">{referenceReport(rows).text}</p><ReferenceReportNames report={referenceReport(rows)} /></div>}{(error||references.error)&&<p role="alert">{error||references.error}</p>}
   {!readOnly&&<details className="syllabus-add-reference" open={adding} onToggle={event=>setAdding(event.currentTarget.open)}><summary><Plus size={15} aria-hidden="true" /> Add a reference</summary>
    {empty&&<p className="text-sm">This syllabus lists no references. Add a link or a file that covers its topics, so drafts can be written from it.</p>}
    <ReferenceIntake syllabus={syllabus} list={false} onAdd={reference=>change(value=>addClassReference(value,reference))} />
   </details>}
   <input hidden ref={fileInput} type="file" accept=".pdf,.docx,.html,.htm,.txt,.md" aria-label="Attach readable reference copy" onChange={event=>{const file=event.target.files?.[0],reference=attachTarget.current;event.target.value='';if(!file||!reference)return;void perform(async()=>{if(file.size>2_000_000)throw new Error('Use a readable copy or chapter up to 2 MB.');const bytes=new Uint8Array(await file.arrayBuffer());let text='';for(const byte of bytes)text+=String.fromCharCode(byte);const result=await syllabusSources({operation:'attach',reference,name:file.name,base64:btoa(text)});const retained=result.sources[0]?.snapshot;if(retained)await indexSyllabusReference(retained.id,syllabus.courseCode)})}} />
   <ul className="syllabus-source-list">{rows.map((row,index)=>{const display=row.snapshot?.reference||row.reference,parsed=parseCitation(display.title),title=parsed.title||display.title,authors=display.authors||parsed.authors,year=display.year||parsed.year,publisher=display.publisher||parsed.publisher;return <li key={row.key||index}>
    <div className="syllabus-source-description"><strong>{title}</strong>{added.has(referenceToken(row.reference))&&<span className="text-sm syllabus-source-added">Added by {readOnly?'the instructor':'you'}, not in the approved syllabus file</span>}{(authors||year||publisher)&&<span className="text-sm">{[authors,year?`(${year})`:'',publisher].filter(Boolean).join(' / ')}</span>}{row.metadataOnly&&<span className="text-sm">Possible catalog match; verify the edition.</span>}{row.metadataOnly&&<details><summary>Original syllabus citation</summary><p>{row.reference.title}</p></details>}{/^https?:\/\//i.test(row.snapshot?.url||row.reference.url)&&<a href={row.snapshot?.url||row.reference.url} target="_blank" rel="noreferrer" className="text-sm">Open source link</a>}
     <span className="text-sm text-muted">{row.metadataOnly?'Saved catalog/search listing - metadata only':row.snapshot?`Retained ${new Date(row.snapshot.created_at).toLocaleDateString()} · ${row.snapshot.versions} saved ${row.snapshot.versions===1?'version':'versions'}${row.snapshot.truncated?' · Partial searchable text':''}`:row.status==='unavailable'?'Source search or reading unavailable':row.status==='attachment-needed'?'Book metadata only · Attach a readable copy':'Link listed · Not read yet'}</span>
     {row.message&&(row.status==='unavailable'||row.snapshot)&&<span className="text-sm text-muted">{row.message}</span>}
     {!readOnly&&row.key&&linkTarget===row.key&&<form className="syllabus-source-candidates" aria-label={`Attach link for ${title}`} onSubmit={event=>{
       event.preventDefault()
       void perform(async()=>{
         const saved=await syllabusSources({operation:'attach-link',reference:row.reference,url:link.trim()})
         setLinkTarget(null);setLink('')
         const id=saved.sources?.[0]?.snapshot?.id
         if(id)await indexSyllabusReference(id,syllabus.courseCode)
       })
     }}>
       <label>Source URL<input className="form-input" type="url" required maxLength={2000} value={link} onChange={event=>setLink(event.target.value)} placeholder="https://" /></label>
       <div className="ai-actions"><button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={()=>{setLinkTarget(null);setLink('')}}>Cancel</button><button className="btn btn-primary btn-sm" disabled={busy}>Read and attach link</button></div>
     </form>}
     {!readOnly&&candidates[row.key]&&<div className="syllabus-source-candidates" role="region" aria-label={`Other pages for ${title}`}>
      {candidates[row.key].candidates?.length?<><p className="text-sm text-muted">Open a page to check it. Using a page saves its text under this citation for your review; the syllabus citation stays as written.</p><ul>{candidates[row.key].candidates.map(page=><li key={page.url}><strong>{page.title}</strong>{page.snippet&&<span className="text-sm text-muted">{page.snippet}</span>}<span className="syllabus-source-candidate-actions"><a className="btn btn-ghost btn-sm" href={page.url} target="_blank" rel="noreferrer noopener">Open</a><button className="btn btn-secondary btn-sm" disabled={busy} onClick={()=>void perform(async()=>{const saved=await syllabusSources({operation:'attach-link',reference:row.reference,url:page.url}),id=saved.sources?.[0]?.snapshot?.id;if(id)await indexSyllabusReference(id,syllabus.courseCode);setCandidates(previous=>{const next={...previous};delete next[row.key];return next})})}>Use this page</button></span></li>)}</ul></>:<p className="text-sm text-muted">{candidates[row.key].message||'No other public page was found for this reference. Attach a readable copy instead.'}</p>}
     </div>}
    </div><div className="syllabus-source-actions">{row.snapshot&&<button className="btn btn-secondary btn-sm" data-focus-return={`retained-source:${row.snapshot.id}`} disabled={busy} onClick={event=>{event.currentTarget.focus({preventScroll:true});setViewing(row.snapshot.id)}}>View</button>}<CoursewareActions disabled={busy||!row.key} open={!!row.key&&menu===row.key} onOpenChange={next=>setMenu(current=>(typeof next==='function'?next(current===row.key):next)?row.key:null)} label={`Source actions for ${row.reference.title}`} actions={[
     ...(row.snapshot?[{label:'Download retained copy',icon:Download,onSelect:()=>void perform(()=>downloadRetainedSource(row.snapshot.id))}]:[]),
     ...(readOnly?[]:[{label:row.snapshot?'Search or read again':'Search or read source',icon:RefreshCw,onSelect:()=>void perform(()=>read(row.reference,true))}]),
     ...(!readOnly&&(!row.snapshot||row.metadataOnly)?[{label:'Find other pages',icon:Search,onSelect:()=>void perform(async()=>{const result=await syllabusSources({operation:'candidates',reference:row.reference});setCandidates(previous=>({...previous,[row.key]:result}))})}]:[]),
     ...(!readOnly?[{label:'Attach source link',icon:BookOpen,onSelect:()=>{setLink('');setLinkTarget(row.key)}},{label:'Attach readable copy',icon:Upload,onSelect:()=>{attachTarget.current=row.reference;fileInput.current?.click()}}]:[]),
     ...(!readOnly&&added.has(referenceToken(row.reference))?[{label:'Remove added reference',icon:Trash2,onSelect:()=>void perform(()=>change(value=>removeSyllabusReference(value,row.reference)))}]:[]),
     ...(!readOnly&&row.snapshot?[{label:'Remove retained version',icon:Trash2,onSelect:()=>setRemoving(row.snapshot)}]:[]),
    ]} /></div>
   </li>})}</ul>
  </div>
  {viewing&&rows.some(row=>row.snapshot?.id===viewing)&&<RetainedSourceReview id={viewing} onClose={closeReader} />}
  {removing&&<ModalLayer onDismiss={()=>setRemoving(null)}><section className="modal-content" role="dialog" aria-label="Remove retained source version"><h2>Remove this retained version?</h2><p>The saved copy of {removing.reference.title} and its indexed search passages will be removed. Existing courseware keeps its citation text and checksum.</p><div className="modal-actions"><button className="btn btn-ghost" disabled={busy} onClick={()=>setRemoving(null)}>Cancel</button><button className="btn btn-secondary" disabled={busy} onClick={()=>void perform(async()=>{await syllabusSources({operation:'remove',id:removing.id});setRemoving(null)})}>Remove retained version</button></div></section></ModalLayer>}
 </details>
}
