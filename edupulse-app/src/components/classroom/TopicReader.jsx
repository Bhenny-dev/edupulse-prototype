import { Plus, Sparkles } from 'lucide-react'
import { useWorkspaceViewState } from '../../context/WorkspaceContext'
import { NEEDS_MATERIAL } from '../../utils/draftingReason'
import PageModal from '../ui/PageModal'

export default function TopicReader({ scope, group, items, isAssessment, authoring, locked = '', renderItem, onClose, initialTab = 'materials', hideEmptyAssessments = false }) {
  const { topic, week } = group
  const [tab, setTab] = useWorkspaceViewState(`${scope}:topic-tab:${week}:${topic.id}`, initialTab)
  const showAssessmentTab = !hideEmptyAssessments || items.some(isAssessment)
  const activeTab = showAssessmentTab ? tab : 'materials'
  const assessments = activeTab === 'assessments'
  const materials = items.filter(item => !isAssessment(item) && item.saved?.status !== 'hidden')
  const visible = items.filter(item => isAssessment(item) === assessments)
  return <PageModal title={topic.title} subtitle={`Week ${week}`} closeLabel="Close topic" onClose={onClose}>
    <nav className="tabs" aria-label="Topic sections">
      <button type="button" className={`tab ${activeTab === 'materials' ? 'active' : ''}`} aria-pressed={activeTab === 'materials'} onClick={() => setTab('materials')}>Teaching materials</button>
      {showAssessmentTab && <button type="button" className={`tab ${assessments ? 'active' : ''}`} aria-pressed={assessments} onClick={() => setTab('assessments')}>Assessments</button>}
    </nav>
    {locked && <p className="reader-notice">{locked}</p>}
    {authoring && !locked && <div className="class-section-tools stream-topic-actions">
      {!assessments ? <>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => authoring.addMaterial(week, topic)}><Plus size={14} aria-hidden="true" />Add teaching material</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => authoring.addMaterial(week, topic, true)}><Sparkles size={14} aria-hidden="true" />Generate teaching material with AI</button>
      </> : <>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => authoring.addAssessment(week, topic)}>Add assessment</button>
        {materials.some(item => item.saved && !item.content?.submissionOnly) ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => authoring.addAssessment(week, topic, undefined, false, true)}><Sparkles size={14} aria-hidden="true" />Generate assessment with AI</button> : <span className="text-sm text-muted">{NEEDS_MATERIAL}</span>}
        {materials.some(item => item.saved) && <label className="form-label">Per teaching material<select className="form-input" value="" onChange={event => {
          if (event.target.value) authoring.addAssessment(week, topic, event.target.value)
        }}><option value="">Choose a teaching material</option>{materials.filter(item => item.saved).map(item => <option key={item.id} value={item.id}>{item.content.title || item.title}</option>)}</select></label>}
        {materials.length > 0 && !group.entries.some(item => item.content?.overallAssessment && item.saved?.status !== 'hidden') &&
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => authoring.addAssessment(week, topic, undefined, true)}>Add overall assessment</button>}
      </>}
    </div>}
    {visible.length ? visible.map(entry => renderItem(entry, topic, group.entries)) : <p className="text-muted">{assessments ? 'No assessments in this topic yet.' : 'No teaching materials in this topic yet.'}</p>}
  </PageModal>
}
