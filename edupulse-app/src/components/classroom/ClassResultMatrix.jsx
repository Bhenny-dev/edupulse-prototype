import { currentAttempts, percent } from '../academic/academicData'
import { isDelivered, recordsNow } from '../academic/studentProgress'
import { studentRecorded } from '../academic/monitoringModel'
import './class-results.css'

const label = value => value === null ? '—' : `${value}%`
const emailKey = value => (value || '').trim().toLowerCase()

export function classResults(data, { personal = false, includeDemonstrations = false } = {}) {
  const now = recordsNow(data)
  const publications = data.publications.filter(item => item.active && isDelivered(item, now))
    .sort((a, b) => a.week - b.week || a.title.localeCompare(b.title))
  const assessments = publications.filter(item => item.type === 'assessment' && !item.content?.fileAssessment)
  const materials = publications.filter(item => item.type !== 'assessment' && !item.content?.submissionOnly)
  const key = (id, email) => JSON.stringify([id, personal ? '' : emailKey(email)])
  const records = rows => rows.filter(row => includeDemonstrations || studentRecorded(row))
  const attempts = new Map(currentAttempts({ ...data, publications: assessments, attempts: records(data.attempts) })
    .map(attempt => [key(attempt.publication_id, attempt.student_email), attempt]))
  const opens = new Set(records(data.accesses).map(access => key(access.publication_id, access.student_email)))
  const members = personal ? [{ display_name: 'Your results', student_email: '', course_id: '', suspended: false }] : data.enrollments
  const rows = members.map(student => {
    const qualifies = publication => personal || student.course_id === publication.course_id
    const scores = assessments.map(item => qualifies(item) ? attempts.get(key(item.id, student.student_email)) || null : undefined)
    const accessed = materials.map(item => qualifies(item) ? opens.has(key(item.id, student.student_email)) : null)
    const eligible = accessed.filter(value => value !== null).length
    const opened = accessed.filter(Boolean).length
    const marked = scores.filter(attempt => attempt && attempt.grading_status !== 'pending_review' && attempt.max_score > 0)
    const earned = marked.reduce((sum, attempt) => sum + attempt.score, 0)
    const possible = marked.reduce((sum, attempt) => sum + attempt.max_score, 0)
    return { student, scores, accessed, eligible, opened, earned, possible, scoreAverage: percent(earned, possible), accessAverage: percent(opened, eligible) }
  })
  const activeRows = rows.filter(row => personal || !row.student.suspended)
  const totals = activeRows.reduce((sum, row) => ({ opened: sum.opened + row.opened, eligible: sum.eligible + row.eligible, earned: sum.earned + row.earned, possible: sum.possible + row.possible }), { opened: 0, eligible: 0, earned: 0, possible: 0 })
  const accessByMaterial = materials.map((_, index) => percent(activeRows.filter(row => row.accessed[index] === true).length, activeRows.filter(row => row.accessed[index] !== null).length))
  return { assessments, materials, rows, accessByMaterial, accessAverage: percent(totals.opened, totals.eligible), scoreAverage: percent(totals.earned, totals.possible) }
}

export function ClassPerformanceSummary({ results, personal = false, progress }) {
  return <section aria-label="Course performance" className="class-section">
    <div className="class-section-heading"><h2>Performance</h2></div>
    {personal && progress && <section aria-label="Overall course progress" className="class-course-progress">
      <h3>Overall course progress</h3>
      <div className="class-course-progress-bar">
        <progress aria-label="Overall course progress" value={progress.percent ?? 0} max="100" />
        <strong>{progress.percent ?? 0}%</strong>
      </div>
      <p>{progress.total ? `${progress.done} of ${progress.total} items done` : 'No delivered items yet'}</p>
    </section>}
    <dl className="class-result-summary">
      <div><dt>{personal ? 'Your material access' : 'Overall material access'}</dt><dd>{label(results.accessAverage)}</dd></div>
      <div><dt>{personal ? 'Your average score' : 'Overall average score'}</dt><dd>{label(results.scoreAverage)}</dd></div>
    </dl>
  </section>
}

export default function ClassResultMatrix({ results, kind, personal = false, busy = false, onOpen }) {
  const material = kind === 'access', items = material ? results.materials : results.assessments
  const title = material ? 'Teaching Material Access' : 'Scores'
  return <section className="class-section" aria-label={title}>
    <div className="class-section-heading"><h2>{title}</h2></div>
    <p className="text-sm text-muted mb-16">{material ? 'Access counts the first recorded open of each teaching material.' : 'Average scores use earned points divided by possible points from the latest marked submissions. Missing and pending submissions are excluded.'}</p>
    {!items.length ? <p>{material ? 'No teaching materials have opened for this class.' : 'No assessments have opened for this class.'}</p> : !results.rows.length ? <p>No enrolled students in this block.</p> :
      <div className="class-result-scroll" role="region" aria-label={`${title} table`} tabIndex={0}>
        <table className="class-result-table">
          <thead><tr><th scope="col">{personal ? 'Result' : 'Student'}</th>{items.map((item, index) => <th scope="col" key={item.id}><small>Week {item.week}</small>{onOpen ? <button type="button" className="btn btn-ghost btn-sm" disabled={busy} data-student-open={item.id} onClick={event => onOpen(item, event.currentTarget, material ? undefined : results.rows[0]?.scores[index] ? 'scores' : 'questions')}>{item.title}</button> : item.title}</th>)}<th scope="col">{material ? 'Access rate' : 'Average score'}</th></tr></thead>
          <tbody>{results.rows.map(row => <tr key={JSON.stringify([row.student.course_id, row.student.student_email])}>
            <th scope="row">{row.student.display_name || row.student.student_email}{row.student.suspended && <small>Suspended</small>}</th>
            {items.map((item, index) => {
              const score = row.scores[index]
              const access = row.accessed[index]
              return <td key={item.id}>{material ? access === null ? '—' : access ? 'Opened' : 'Not opened' : score === undefined ? '—' : !score ? 'No submission' : score.grading_status === 'pending_review' ? 'Pending review' : `${score.score} / ${score.max_score}`}</td>
            })}
            <td><strong>{label(material ? row.accessAverage : row.scoreAverage)}</strong></td>
          </tr>)}</tbody>
          {material && !personal && <tfoot><tr><th scope="row">Class average</th>{items.map((item, index) => <td key={item.id}>{label(results.accessByMaterial[index])}</td>)}<td><strong>{label(results.accessAverage)}</strong></td></tr></tfoot>}
        </table>
      </div>}
  </section>
}
