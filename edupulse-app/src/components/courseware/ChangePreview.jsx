import { useMemo, useState } from 'react'
import { assessmentLabel, writtenFormat } from '../../data/assessmentFormats'
import { sourceCount } from '../../lib/rag/draftPassages'
import { changedContent } from '../../utils/contentChange'
import CoursewareText from './CoursewareText'
import DocumentViewer from './DocumentViewer'
import DraftSourceNote from './DraftSourceNote'
import ReadOnlyAssessment from './ReadOnlyAssessment'
import './change-with-ai.css'

function ItemText({ item, section }) {
  if (section) return <><h5>{item.heading}</h5><CoursewareText>{item.body}</CoursewareText></>
  const format = item.responseFormat || (item.type === 'short_answer' ? 'essay' : item.type) || 'multiple_choice'
  return <><small className="text-muted">{assessmentLabel(format)}</small><CoursewareText>{item.text}</CoursewareText>
    {item.options?.length > 0 && <ul>{item.options.map((option, position) => <li key={position}>{typeof option === 'string' ? option : option.text}{position === item.correctIndex && <strong> (correct answer)</strong>}</li>)}</ul>}
    {item.explanation && <><h5>{writtenFormat(format) ? 'Marking guide' : 'Answer explanation'}</h5><CoursewareText>{item.explanation}</CoursewareText></>}</>
}

/** An item that was written again, as a whole: the new text first, the saved one a click away. */
function WholePreview({ content, next }) {
  const [side, setSide] = useState('after'), source = side === 'after' ? next : content
  // Its own id keeps an opened source apart from the reader underneath. Attached files stay as they are, so only the text is compared.
  const shown = { ...source, attachments: [], _storeId: `preview-${side}:${content.courseItemId}` }
  return <div className="change-preview">
    <div className="instructor-topic-actions" role="group" aria-label="Version shown">
      {[['before', 'Before'], ['after', 'After']].map(([id, label]) => <button key={id} type="button" className={`btn btn-sm ${side === id ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={side === id} onClick={() => setSide(id)}>{label}</button>)}
      <span role="status" className="text-sm text-muted">{sourceCount(shown)}</span>
    </div>
    {shown.questions ? <ReadOnlyAssessment key={side} content={shown} /> : <DocumentViewer key={side} content={shown} embedded readOnly />}
  </div>
}

/** Every changed question or section before and after, each with its source. `content` is the saved content the change was prepared from. */
export default function ChangePreview({ content, result }) {
  return result.whole ? <>{result.notes.length > 0 && <Notes notes={result.notes} />}<WholePreview content={content} next={result.whole} /></> : <ItemPreview content={content} result={result} />
}
const Notes = ({ notes }) => <ul className="change-preview-notes" aria-label="Notes about this change">{notes.map(note => <li key={note}>{note}</li>)}</ul>

function ItemPreview({ content, result }) {
  const next = useMemo(() => changedContent(content, result), [content, result])
  const section = result.list === 'sections', noun = section ? 'Section' : 'Question', old = content[result.list]
  const side = (from, position, when) => <div role="group" aria-label={`${noun} ${position + 1} ${when}`} className="change-preview-side">
    <h4>{when === 'before the change' ? 'Before' : 'After'}</h4>
    <ItemText item={from[result.list][position]} section={section} />
    <DraftSourceNote item={from[result.list][position]} content={from} index={position} label={`${noun} ${position + 1} ${when}`} remember={false} />
  </div>
  return <div className="change-preview">
    {result.notes.length > 0 && <Notes notes={result.notes} />}
    {result.changed.map(({ before, after }) => <section key={`${before}:${after}`} aria-label={`${noun} ${(after ?? before) + 1}`} className="change-preview-item">
      <h3>{noun} {(after ?? before) + 1}{before === null ? ' · new' : after === null ? ' · will be removed' : ''}</h3>
      <div className="change-preview-sides">{before !== null && old[before] && side(content, before, 'before the change')}{after !== null && side(next, after, 'after the change')}</div>
    </section>)}
  </div>
}
