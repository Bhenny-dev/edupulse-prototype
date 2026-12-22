import { useState } from 'react'
import { ArrowLeft, Download, Pencil } from 'lucide-react'
import OriginalFile from './OriginalFile'
import CoursewareText from './CoursewareText'
import TeachingAttachments from './TeachingAttachments'
import DraftEvidence from '../ai/DraftEvidence'
import { Spinner } from '../ui/LoadingFeedback'
import { downloadTeachingFile } from '../../utils/teachingFiles'
import '../documents/file-pages.css'

/** A teaching material that came from an uploaded file: the file itself is the document, not the text read from it. */
export default function OriginalDocument({ content, files, others, isStudent, canEdit, onBack, onEdit, trackReading, embedded, onAttachFile, onAttachLink, attachBlocked }) {
  const [downloading, setDownloading] = useState(() => new Set()), [error, setError] = useState('')
  const download = async file => {
    setDownloading(previous => new Set([...previous, file.path])); setError('')
    try { await downloadTeachingFile(file) }
    catch (failure) { setError(failure.message) }
    finally { setDownloading(previous => { const next = new Set(previous); next.delete(file.path); return next }) }
  }
  return <div className="doc-original" aria-busy={downloading.size > 0}>
    <div className="doc-original-bar">
      {!embedded&&<button className="btn btn-ghost btn-sm" onClick={onBack}><ArrowLeft size={14} /> Back</button>}
      <div className="doc-original-title"><strong>{content.title}</strong>{files.length === 1 && <span className="text-sm text-muted">{files[0].name}</span>}</div>
      {canEdit && <button className="btn btn-secondary btn-sm" onClick={onEdit}><Pencil size={14} /> Edit text</button>}
      {files.map(file => <button key={file.path} className="btn btn-secondary btn-sm" disabled={downloading.has(file.path)} onClick={() => void download(file)}>{downloading.has(file.path) ? <Spinner size={14} /> : <Download size={14} />} {downloading.has(file.path) ? 'Preparing download...' : files.length === 1 ? 'Download original' : file.name}</button>)}
    </div>
    {error && <p role="alert">{error}</p>}
    <TeachingAttachments attachments={others} onAttachFile={onAttachFile} onAttachLink={onAttachLink} attachBlocked={attachBlocked} />
    {content.originalAttachments && content.readableTeaching && content.sections?.length > 0 && <div className="doc-original-instructions">
      {content.sections.map((section, index) => <section key={index}><h3>{section.heading}</h3><CoursewareText>{section.body}</CoursewareText></section>)}
    </div>}
    <div className="doc-original-files" data-reading-content={trackReading ? '' : undefined}>
      {files.map(file => <section key={file.path} className="doc-original-file" aria-label={`Original file ${file.name}`}>
        {files.length > 1 && <h3>{file.name}</h3>}
        <OriginalFile file={file} flow={trackReading} />
      </section>)}
    </div>
    {!isStudent && <DraftEvidence metadata={content.ai} />}
  </div>
}
