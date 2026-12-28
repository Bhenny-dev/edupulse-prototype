import { BookOpen } from 'lucide-react'

/** Shared course identity and section navigation for an assigned class workspace. */
export default function ClassWorkspaceNavigation({ title, description, meta = [], syllabusStatus, showSyllabus = false, tone, tabs, activeTab, onSelect }) {
  return <>
    <section className="class-workspace-identity" data-tone="course" style={{ '--course-hue': `${tone}deg` }} aria-label="Course information">
      <h1>{title}</h1>
      {description && <p className="class-workspace-description">{description}</p>}
      <div className="class-workspace-meta">
        {meta.map(item => <span className="class-chip" key={item}>{item}</span>)}
        {syllabusStatus && <span className="class-chip">Syllabus: {syllabusStatus}</span>}
        {!syllabusStatus && <span className="class-chip">Syllabus not added</span>}
      </div>
    </section>
    <nav className="class-workspace-navigation" aria-label="Class sections">
      <div className="class-workspace-tabs">
        {tabs.map(([key, label]) => <button type="button" key={key} className={`class-workspace-tab ${activeTab === key ? 'active' : ''}`} aria-pressed={activeTab === key} onClick={() => onSelect(key)}>{label}</button>)}
        {showSyllabus && <button type="button" className={`class-workspace-tab class-workspace-syllabus ${activeTab === 'class-syllabus' ? 'active' : ''}`} aria-pressed={activeTab === 'class-syllabus'} onClick={() => onSelect('class-syllabus')}><BookOpen size={16} aria-hidden="true" />Syllabus</button>}
      </div>
    </nav>
  </>
}
