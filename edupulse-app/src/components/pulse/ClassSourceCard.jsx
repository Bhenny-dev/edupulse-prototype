import { BookOpen, ExternalLink } from 'lucide-react'
import { itemPassage, passageChain, sourceCount } from '../../lib/rag/draftPassages'
import { changeList, positionNames } from '../../utils/writtenItems'
import CoursewareText from '../courseware/CoursewareText'
import DraftSourceNote from '../courseware/DraftSourceNote'
import { ChangedLesson, NoSource } from '../courseware/SourcePassageDialog'
import useClassRecords from './useClassRecords'

/** Where a saved question or section comes from, read from its record. No AI request, and nothing to confirm. */
export default function ClassSourceCard({ proposal, ctx }) {
  const { workspace, course, item, place, missing } = useClassRecords(proposal, ctx.userId)
  const list = item && changeList(item.content), entry = list && item.content[list][proposal.position]
  const label = entry ? positionNames(list, [proposal.position]) : '', noun = list === 'sections' ? 'sections' : 'questions'
  const passage = entry && itemPassage(entry, item.content), chain = passage && list === 'questions' ? passageChain(passage, item.content, workspace.content) : null
  const gone = !course ? missing : !list || proposal.position !== undefined && !entry ? 'This item changed since you asked. Ask again to see its source.' : ''
  return <section className="pulse-action" aria-label="Source">
    <header><BookOpen size={15} aria-hidden="true" /><strong>{gone ? 'Source' : `Source of ${label || `the ${noun}`}: ${item.content.title || item.title}`}</strong></header>
    {gone ? <p>{gone}</p> : <>
      <p className="pulse-action-note">{course.code} · Week {item.week} · {item.type === 'assessment' ? 'Assessment' : 'Teaching material'}</p>
      {entry ? <>
        {list === 'questions' ? <CoursewareText>{entry.text}</CoursewareText> : <p><strong>{entry.heading}</strong></p>}
        {passage ? <div className="source-passage-quote">
          <p><strong>{passage.title}</strong>{passage.location && <small>{passage.location}</small>}</p>
          <blockquote><mark>{passage.quote}</mark></blockquote>
        </div> : <NoSource />}
        {chain?.changed && <ChangedLesson />}
        {chain?.section && <p className="pulse-action-note">Lesson section: {chain.section}</p>}
      </> : <p>{sourceCount(item.content) ? `${sourceCount(item.content)}.` : `No source was recorded for its ${noun}.`} Open it to see each one.</p>}
      <div className="ai-actions">
        {passage && <DraftSourceNote item={entry} content={item.content} index={proposal.position} text="Open source passage" remember={false} />}
        {place && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(place)}><ExternalLink size={13} /> Open</button>}
      </div>
    </>}
  </section>
}
