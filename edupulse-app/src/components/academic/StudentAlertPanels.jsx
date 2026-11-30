import { useState } from 'react'
import { BookOpen, ClipboardCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageModal from '../ui/PageModal'
import { LoadingStatus } from '../ui/LoadingFeedback'
import { studentClassPath } from '../../utils/studentClassPath'

const urgency = {
  blue: { label: 'Safe', rank: 0 },
  orange: { label: 'Due soon', rank: 1 },
  red: { label: 'Critical', rank: 2 },
}

const searchWords = value => String(value || '').normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, ' ').trim()

export function StudentAlertRail({ assessmentCount, materialCount, onOpen }) {
  return <nav className="class-home-rail" aria-label="Student alerts">
    <button type="button" className="class-rail-button" data-panel="assessments" data-label="Assessments"
      aria-label={assessmentCount ? `Assessments, ${assessmentCount} unanswered` : 'Assessments'}
      onClick={() => onOpen('assessments')}>
      <ClipboardCheck size={22} aria-hidden="true" />
      {assessmentCount > 0 && <span className="class-rail-badge" aria-hidden="true">{assessmentCount}</span>}
    </button>
    <button type="button" className="class-rail-button" data-panel="materials" data-label="Learning materials"
      aria-label={materialCount ? `Learning materials, ${materialCount} unopened` : 'Learning materials'}
      onClick={() => onOpen('materials')}>
      <BookOpen size={22} aria-hidden="true" />
      {materialCount > 0 && <span className="class-rail-badge" aria-hidden="true">{materialCount}</span>}
    </button>
  </nav>
}

export function StudentAlertPanel({ panel, items, courses, term, loading, loaded, error, onClose }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const assessmentPanel = panel === 'assessments'
  const title = assessmentPanel ? 'Assessment alerts' : 'Learning material access'
  const noun = assessmentPanel ? 'unanswered assessment' : 'unopened learning material'
  const searchTerms = searchWords(search).split(' ').filter(Boolean)
  const visible = items.filter(item => {
    const text = searchWords([item.title, item.course.course_code, item.course.course_title, item.publication.week].join(' '))
    return (filter === 'all' || item.urgency === filter) && searchTerms.every(word => text.includes(word))
  })
  const grouped = courses.map(course => ({
    course,
    items: visible.filter(item => item.course.id === course.id),
  })).filter(group => group.items.length)
  const courseCount = new Set(items.map(item => item.course.id)).size

  return <PageModal title={title}
    subtitle={`${items.length} ${noun}${items.length === 1 ? '' : 's'} across ${courseCount} ${courseCount === 1 ? 'course' : 'courses'}`}
    label={title} closeLabel={`Close ${title} and return to Home`} onClose={onClose}
    className="class-modal student-alert-modal" bodyClassName="student-alert-body">
    {loading && !loaded ? <LoadingStatus label="Loading your alerts..." /> : <>
      {error && <p className="connected-pulse-warning" role="alert">{error}</p>}
      <div className="student-alert-tools">
        <label className="form-label">Search {assessmentPanel ? 'assessments' : 'learning materials'}
          <input className="form-input" type="search" value={search}
            placeholder="Course or item title" onChange={event => setSearch(event.target.value)} />
        </label>
        <label className="form-label">Urgency
          <select className="form-select" value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">All urgency</option>
            <option value="blue">Safe</option>
            <option value="orange">Due soon</option>
            <option value="red">Critical</option>
          </select>
        </label>
      </div>
      {!loading && !error && !visible.length && <p role="status" className="text-muted">
        {items.length ? 'No alerts match your search and urgency filter.' : `You have no ${noun}s right now.`}
      </p>}
      {grouped.map(({ course, items: courseItems }) => {
        const mostUrgent = [...courseItems].sort((a, b) => urgency[b.urgency].rank - urgency[a.urgency].rank)[0].urgency
        return <section key={course.id} className="student-alert-course" aria-label={`${course.course_code} ${course.course_title}`}>
          <header className="student-alert-course-banner" data-urgency={mostUrgent}>
            <div><h3>{course.course_code}</h3><p>{course.course_title}</p></div>
            <span>{urgency[mostUrgent].label} · {courseItems.length} {courseItems.length === 1 ? 'item' : 'items'}</span>
          </header>
          <ul className="student-alert-list">
            {courseItems.map(item => <li key={item.id} className="student-alert-row" data-urgency={item.urgency}>
              <div className="student-alert-copy">
                <span className="student-alert-urgency">{urgency[item.urgency].label}</span>
                <strong>{item.title}</strong>
                <span className="text-sm text-muted">
                  {assessmentPanel ? 'Unanswered assessment' : 'Learning material not opened'} · Week {item.publication.week}
                </span>
                {item.when && <span className="text-sm text-muted">{item.when}</span>}
              </div>
              <Link className="btn btn-secondary btn-sm"
                aria-label={`Go to ${course.course_code}, Week ${item.publication.week}: ${item.title}`}
                state={{ classEntry: true }}
                to={studentClassPath(course.id, { term, studentTab: 'stream', week: item.publication.week })}>
                Go to Week {item.publication.week}
              </Link>
            </li>)}
          </ul>
        </section>
      })}
    </>}
  </PageModal>
}
