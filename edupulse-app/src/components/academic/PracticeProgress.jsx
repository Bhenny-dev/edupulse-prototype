import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { coversMaterial } from '../../utils/teachingCoverage'
import { percent } from './academicData'
import { Empty, Panel } from './AcademicUI'
import StudentProgressBar from './StudentProgressBar'

export function practiceTopics(attempts) {
  const topics = new Map()
  for (const attempt of attempts) for (const item of attempt.feedback || []) {
    if (!item.topic && !item.citation) continue
    const source = item.citation
    const key = source ? [source.publication, source.version, source.section].join(':') : item.topic.toLowerCase()
    const topic = topics.get(key) || { key, name: source ? source.section : item.topic, source, correct: 0, total: 0 }
    topic.correct += item.correct ? 1 : 0
    topic.total += 1
    topics.set(key, topic)
  }
  return [...topics.values()]
}

export function PracticeProgress({ attempts, label, topics, materials = [] }) {
  const history = attempts.filter(item => item.max_score > 0).map((item, index) => ({
    attempt: index + 1,
    score: percent(item.score, item.max_score),
  }))
  const measured = new Set(topics.map(topic => topic.source?.publication).filter(Boolean))
  const unmeasured = materials.filter(material => !measured.has(material.id))
  const strengths = topics.filter(topic => percent(topic.correct, topic.total) >= 75)
  const review = topics.filter(topic => percent(topic.correct, topic.total) < 75)
  const name = topic => [topic.source?.title, topic.name].filter(Boolean).join(' · ')
  return <>
    <Panel title={label}>
      {history.length ? <>
        <div className="practice-trend-summary"><span>Baseline <strong>{history[0].score}%</strong></span><span>Latest <strong>{history.at(-1).score}%</strong></span><span>{history.length} scored</span></div>
        <div className="practice-chart" role="img" aria-label={`${label}. Scores by attempt: ${history.map(point => point.score + '%').join(', ')}`}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={history} margin={{ top: 12, right: 22, left: 0, bottom: 6 }}>
              <CartesianGrid stroke="var(--gray-200)" vertical={false}/>
              <XAxis dataKey="attempt" allowDecimals={false} tickFormatter={number => '#' + number}/>
              <YAxis domain={[0, 100]} width={46} tickFormatter={number => number + '%'}/>
              <Tooltip labelFormatter={number => 'Practice ' + number} formatter={value => [value + '%', 'Score']}/>
              <Line dataKey="score" stroke="var(--sky-600)" strokeWidth={3} dot={{ r: 5 }} isAnimationActive={false}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      </> : <Empty>Complete a practice attempt to establish your baseline.</Empty>}
    </Panel>
    <Panel title="Topic progress">
      {topics.map(topic => <div className="practice-topic-progress" key={topic.key}>
        <strong>{name(topic)}</strong>
        <StudentProgressBar value={topic.correct} total={topic.total} label={name(topic) + ' correct'} text={`${topic.correct}/${topic.total} correct`}/>
      </div>)}
      {!topics.length && <Empty>Topic progress appears after you answer practice questions.</Empty>}
      {unmeasured.length > 0 && <details className="practice-presets"><summary>Materials without scored practice ({unmeasured.length})</summary>
        <ul className="practice-topic-list">{unmeasured.map(material => <li key={material.id}>{material.title}</li>)}</ul>
      </details>}
    </Panel>
    {topics.length > 0 && <div className="practice-evaluation">
      <Panel title="Strengths"><TopicList entries={strengths} name={name} empty="Keep practising to build a strength."/></Panel>
      <Panel title="Areas to improve"><TopicList entries={review} name={name} empty="Your scored topics are at or above 75%."/></Panel>
    </div>}
  </>
}

function TopicList({ entries, name, empty }) {
  return entries.length ? <ul className="practice-topic-list">{entries.map(topic =>
    <li key={topic.key}><strong>{name(topic)}</strong> <span>{percent(topic.correct, topic.total)}% · {topic.total} {topic.total === 1 ? 'question' : 'questions'}</span></li>
  )}</ul> : <Empty>{empty}</Empty>
}

export function StreamPracticeComparison({ assessments, attempts, materials, topics }) {
  const comparisons = assessments.flatMap(assessment => {
    const covered = materials.filter(material => coversMaterial(assessment, material) || assessment.practice_material_ids?.includes(material.id))
    const related = topics.filter(topic => covered.some(material => material.id === topic.source?.publication &&
      String(material.source_version) === String(topic.source.version)))
    if (!related.length) return []
    const record = attempts.find(attempt => assessment.id === attempt.publication_id && attempt.grading_status !== 'pending_review' && attempt.max_score > 0)
    const practice = percent(related.reduce((n, topic) => n + topic.correct, 0), related.reduce((n, topic) => n + topic.total, 0))
    const official = record ? percent(record.score, record.max_score) : null
    const review = (official !== null && official < 75) || practice < 75
    return [{ assessment, practice, official, review, material: (related.find(topic => percent(topic.correct, topic.total) < 75) || related[0]).source.title }]
  })
  if (!comparisons.length) return null
  return <Panel title="Related Stream assessments">
    <ul className="practice-topic-list">{comparisons.map(({ assessment, practice, official, review, material }) => <li key={assessment.id}>
      <strong>{assessment.title}</strong>
      <p>Related practice {practice}% · {official === null ? 'No scored Stream result yet' : 'Stream score ' + official + '%'}</p>
      <p>{review ? `Review ${material} and try another practice on the same material.` : official === null
        ? 'Your practice shows strength on the material you covered. Review it before taking the Stream assessment.'
        : 'Your practice and Stream results both show strength on the related material.'}</p>
    </li>)}</ul>
  </Panel>
}
