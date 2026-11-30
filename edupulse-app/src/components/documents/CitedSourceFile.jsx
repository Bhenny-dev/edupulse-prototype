import { useCallback, useEffect, useMemo, useState } from 'react'
import { aiRequest } from '../../lib/aiClient'
import { teachingFileBytes } from '../../utils/teachingFiles'
import { LoadingStatus } from '../ui/LoadingFeedback'
import { PdfPages, TextPage, WordPages } from './FilePages'
import SlidePages from './SlidePages'
import ModalLayer from '../ui/ModalLayer'

export function CitedSourceFileDialog({ title, location, onClose, ...source }) {
  return <ModalLayer onDismiss={onClose} className="overlay-backdrop cited-original-overlay"><section className="modal-content pulse-source-dialog" role="dialog" aria-modal="true" aria-label="Original source reference">
    <div className="modal-header"><h2>{title}</h2><button type="button" className="modal-close" aria-label="Close original source" onClick={onClose}>×</button></div>
    {location&&<p className="text-sm text-muted">{location}</p>}
    <CitedSourceFile {...source} />
  </section></ModalLayer>
}

/** The immutable retained copy or the authorized original teaching attachment. */
export default function CitedSourceFile({ retained, attachment, page, quote }) {
  const [state, setState] = useState({file:null,error:''})
  const [attempt,setAttempt] = useState(0)
  const id = retained?.id, hash = retained?.sha256, path = attachment?.path, name = attachment?.name
  const fail = useCallback(() => setState(previous=>({...previous,error:'The original file could not be displayed here. You can download the original for review.'})),[])
  const citation = useMemo(() => ({page,quote}),[page,quote])
  useEffect(() => {
    const controller = new AbortController()
    setState({file:null,error:''})
    void (async () => {
      if (id) {
        const original = await aiRequest('syllabus-sources','POST',{operation:'open',id},controller.signal)
        if (original.sha256 !== hash) throw new Error('This file version no longer matches the citation.')
        const bytes=Uint8Array.from(atob(original.base64),char=>char.charCodeAt(0))
        const checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('')
        if(checksum!==hash)throw new Error('The original file did not match the retained checksum.')
        return {name:original.name,mime:original.mime,bytes}
      }
      return {name,bytes:await teachingFileBytes(path,controller.signal)}
    })().then(file => {if(!controller.signal.aborted)setState({file,error:''})})
      .catch(error => {if(!controller.signal.aborted)setState({file:null,error:error.message})})
    return () => controller.abort()
  },[id,hash,path,name,attempt])
  const {file,error} = state
  const download = () => {
    const url = URL.createObjectURL(new Blob([file.bytes],{type:file.mime || 'application/octet-stream'}))
    const link = document.createElement('a')
    link.href = url; link.download = file.name; link.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  if (!file && !error) return <LoadingStatus label="Checking access and opening the original file…" />
  const format = file?.name?.split('.').at(-1)?.toLowerCase()
  return <div className="cited-file">
    {file && <div className="cited-file-actions"><span>{file.name}</span><button type="button" className="btn btn-secondary btn-sm" onClick={download}>Download original</button></div>}
    {error ? <><p role="alert">{error}</p>{!file && <button type="button" className="btn btn-secondary btn-sm" onClick={()=>setAttempt(value=>value+1)}>Retry opening file</button>}</> :
      <div className="cited-file-pages" role="region" aria-label="Original cited file" tabIndex={0}>
        {format==='pdf' || file.mime==='application/pdf' ? <PdfPages bytes={file.bytes} onFail={fail} citation={citation} /> :
          format==='docx' || /^html?$/.test(format) ? <WordPages bytes={file.bytes} onFail={fail} citation={citation} format={format==='docx'?'docx':'html'} /> :
          format==='pptx' ? <SlidePages bytes={file.bytes} onFail={fail} citation={citation} /> :
          /^(?:txt|csv|md|markdown|tsv)$/.test(format) ? <TextPage bytes={file.bytes} citation={citation} /> :
          <p role="status">Download the original file to review its contents.</p>}
      </div>}
  </div>
}
