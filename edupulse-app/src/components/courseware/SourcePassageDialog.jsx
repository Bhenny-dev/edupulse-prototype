import { X } from 'lucide-react'
import ModalLayer from '../ui/ModalLayer'
import CoursewareText from './CoursewareText'
import './draft-source-note.css'

function Passage({ passage, onOriginal }) {
  return <div className="source-passage-quote">
    <p><strong>{passage.title}</strong>{passage.location && <small>{passage.location}</small>}</p>
    <blockquote>{passage.before}<mark>{passage.quote}</mark>{passage.after}</blockquote>
    {(passage.retained || passage.attachment) && <button type="button" className="btn btn-secondary btn-sm" onClick={onOriginal}>Open original at passage</button>}
  </div>
}

/** What is said when an item has no recorded passage. */
export const NoSource = () => <>
  <p><strong>No source recorded</strong></p>
  <p>This may be an example the AI wrote, or text you edited. Check it against your references before you mark it checked.</p>
</>
export const ChangedLesson = () => <p role="note">The teaching material has changed since this question was written. This passage is no longer in it.</p>

/** The passage behind one section or question in its surrounding text, and for a question the reference behind that lesson section. */
export default function SourcePassageDialog({ item, label, passage, chain, onOriginal, onLesson, onClose }) {
  const title = `Source of ${label.toLowerCase()}`
  return <ModalLayer onDismiss={onClose} returnFocusKey={`source-passage:${label}`}>
    <section className="modal-content source-passage-dialog" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-header"><h2>{title}</h2><button type="button" className="modal-close" aria-label="Close source passage" onClick={onClose}><X size={20} aria-hidden="true" /></button></div>
      <div className="source-passage-item">{item.body === undefined ? <CoursewareText>{item.text || ''}</CoursewareText> : <strong>{item.heading}</strong>}</div>
      {passage ? <Passage passage={passage} onOriginal={onOriginal} /> : <NoSource />}
      {chain?.changed && <ChangedLesson />}
      {chain?.section && <section aria-label="Reference behind the lesson"><h3>This lesson section comes from</h3>
        {chain.passage ? <Passage passage={chain.passage} onOriginal={onLesson} /> : <p>No source recorded for this lesson section.</p>}
        <p className="text-sm text-muted">Lesson section: {chain.section}</p>
      </section>}
    </section>
  </ModalLayer>
}
