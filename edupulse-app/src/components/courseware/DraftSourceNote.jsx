import { useMemo } from 'react'
import { BookOpen } from 'lucide-react'
import { useWorkspace, useWorkspaceViewState } from '../../context/WorkspaceContext'
import { itemPassage, passageChain, passageKey, recordsPassages } from '../../lib/rag/draftPassages'
import { CitedSourceFileDialog } from '../documents/CitedSourceFile'
import SourcePassageDialog from './SourcePassageDialog'
import './draft-source-note.css'

/** "Source passage" for one AI-made section or question. `content` is the saved item, which alone keeps the passages. Never shown to students.
 * A preview of unsaved text is gone after a reload, so it passes `remember={false}` and its own `label`. `text` is the wording of the button. */
export default function DraftSourceNote({ item, content, index, label = `${item.body === undefined ? 'Question' : 'Section'} ${index + 1}`, remember = true, text = 'Source passage' }) {
  if (!recordsPassages(content)) return null
  return <SourceNote item={item} content={content} label={label} remember={remember} text={text} />
}

function SourceNote({ item, content, label, remember, text }) {
  const { content: saved } = useWorkspace()
  const view = remember ? `draft-passage:${content._storeId || content.ai.requestId || content.courseItemId}:${passageKey(item)}` : null
  const [open, setOpen] = useWorkspaceViewState(view, false), [original, setOriginal] = useWorkspaceViewState(view && `${view}:original`, false), [lesson, setLesson] = useWorkspaceViewState(view && `${view}:lesson`, false)
  const passage = useMemo(() => itemPassage(item, content), [item, content])
  const chain = useMemo(() => open && item.body === undefined && passage ? passageChain(passage, content, saved) : null, [open, item, passage, content, saved])
  const shown = original ? passage : lesson ? chain?.passage : null, closeOriginal = () => { setOriginal(false); setLesson(false) }
  return <>
    <button type="button" className="btn btn-ghost btn-sm draft-source-note" data-focus-return={`source-passage:${label}`} aria-haspopup="dialog" aria-label={`${text} of ${label.toLowerCase()}`} onClick={() => setOpen(true)}><BookOpen size={14} aria-hidden="true" />{text}</button>
    {open && <SourcePassageDialog item={item} label={label} passage={passage} chain={chain} onOriginal={() => setOriginal(true)} onLesson={() => setLesson(true)} onClose={() => { closeOriginal(); setOpen(false) }} />}
    {open && shown && <CitedSourceFileDialog title={shown.title} location={shown.location} retained={shown.retained} attachment={shown.attachment} page={shown.page} quote={shown.quote} onClose={closeOriginal} />}
  </>
}
