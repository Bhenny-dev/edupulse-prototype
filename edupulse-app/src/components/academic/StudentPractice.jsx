import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { aiRequest } from '../../lib/aiClient'
import { deliveryState } from '../../utils/blockDelivery'
import { isTeachingMaterial } from '../../utils/teachingCoverage'
import PageModal from '../ui/PageModal'
import { SkeletonContent, Spinner } from '../ui/LoadingFeedback'
import { KPIs, Panel, Empty } from './AcademicUI'
import { percent } from './academicData'
import { enrolledCourses } from './StudentClassDetail'
import { isDelivered, recordsNow } from './studentProgress'

const formats = { multiple_choice: 'Multiple choice', true_false: 'True or false', identification: 'Identification' }
const initialConfig = { course: '', week: '', materials: [], format: 'multiple_choice' }
const emptyHistory = { sets: [], attempts: [] }

function PracticeFeedback({ set, attempt }) {
  const answers = attempt.feedback || []
  const weaknesses = [...new Set(answers.filter(item => !item.correct).map(item => item.topic).filter(Boolean))]
  const strengths = [...new Set(answers.filter(item => item.correct && !weaknesses.includes(item.topic)).map(item => item.topic).filter(Boolean))]
  return <>
    <p role="status"><strong>Practice score {attempt.score}/{attempt.max_score}</strong></p>
    {answers.length > 0 && <>
      <p><strong>Strengths</strong> {strengths.join(', ') || (attempt.score ? 'Questions answered correctly are listed below.' : 'Keep practising the topics below.')}</p>
      <p><strong>Areas to improve</strong> {weaknesses.join(', ') || (attempt.score === attempt.max_score ? 'You answered every question correctly.' : 'Review the questions marked incorrect below.')}</p>
      <ol className="practice-feedback">
        {answers.map((item, index) => <li key={index}>
          <strong>{set.questions[index]?.text}</strong>
          <p><strong>{item.correct ? 'Correct' : 'Incorrect'}</strong></p>
          <p>Your answer · {item.answer}</p>
          <p>Answer key · {item.expected?.join(' / ')}</p>
          {item.explanation && <p>{item.explanation}</p>}
        </li>)}
      </ol>
    </>}
    {!answers.length && <p>Item feedback is available for attempts completed with the current practice form.</p>}
  </>
}

function PracticePreset({ title, description, label, entries, courseName, value, change, empty, hint, button, busy, disabled, generate }) {
  return <Panel title={title}>
    <p className="text-sm text-muted mb-16">{description}</p>
    <label className="academic-filter">{label}
      <select aria-label={label} className="form-input" value={value} onChange={event => change(event.target.value)} disabled={!entries.length}>
        <option value="">{entries.length ? 'Choose a source' : empty}</option>
        {entries.map(item => <option key={item.id} value={item.id}>{courseName(item.course_id)} · Week {item.week} · {item.title}</option>)}
      </select>
    </label>
    {!entries.length && <p className="text-sm text-muted mt-8">{hint}</p>}
    <button aria-busy={Boolean(busy)} className="btn btn-primary mt-16" disabled={!entries.some(item => item.id === value) || busy || disabled}
      onClick={() => generate(entries.find(item => item.id === value))}>{busy && <Spinner />}{busy ? 'Preparing practice…' : button}</button>
  </Panel>
}

export default function StudentPractice({ data, allData = data, adminTest = false }) {
  const { user } = useAuth()
  const [history, setHistory] = useState(null)
  const [error, setError] = useState('')
  const [loadRetry, setLoadRetry] = useState(0)
  const [saving, setSaving] = useState('')
  const lock = useRef(false)
  const [config, setConfig] = useState(initialConfig)
  const [quizSource, setQuizSource] = useState('')
  const [mockSource, setMockSource] = useState('')
  const [draft, setDraft] = useState(null)
  const [params, setParams] = useSearchParams()
  const allowed = !user?.supportSubject || adminTest
  const practice = history || emptyHistory
  const sets = practice.sets.filter(set => user?.supportSubject || !set.is_test)
  const attempts = practice.attempts.filter(attempt => user?.supportSubject || !attempt.is_test)
  const setId = params.get('practice')
  const attemptId = params.get('practiceAttempt')
  const selected = sets.find(set => set.id === setId)
  const reviewed = selected && attempts.find(attempt => attempt.id === attemptId && attempt.set_id === selected.id)
  const answers = draft?.set === selected?.id ? draft?.answers || {} : {}

  useEffect(() => {
    const controller = new AbortController()
    aiRequest('practice', 'POST', { operation: 'list' }, controller.signal)
      .then(setHistory).catch(failure => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [loadRetry])

  const show = (set, attempt) => {
    const next = new URLSearchParams(params)
    set ? next.set('practice', set) : next.delete('practice')
    attempt ? next.set('practiceAttempt', attempt) : next.delete('practiceAttempt')
    setParams(next)
  }
  const answer = (index, value) => setDraft(previous => ({
    set: selected.id, submission: previous?.set === selected.id ? previous.submission : crypto.randomUUID(),
    answers: { ...(previous?.set === selected.id ? previous.answers : {}), [index]: value }
  }))
  const start = set => {
    setError('')
    setDraft({ set: set.id, answers: {}, submission: crypto.randomUUID() })
    show(set.id)
  }

  const run = async body => {
    if (lock.current) return null
    lock.current = true
    setSaving(body.source || body.operation)
    setError('')
    try {
      const result = await aiRequest('practice', 'POST', { ...body, ...(user?.supportSubject ? { adminTest: true } : {}) })
      const key = body.operation === 'submit' ? 'attempts' : 'sets'
      setHistory(old => ({ ...old, [key]: [...old[key].filter(item => item.id !== result.id), result] }))
      return result
    } catch (failure) {
      setError(failure.message || 'Practice could not be confirmed. Try again.')
      return null
    } finally {
      lock.current = false
      setSaving('')
    }
  }
  const generate = async body => {
    const set = await run(body)
    if (set) start(set)
  }

  const courseNames = new Map(enrolledCourses(allData).map(course => [course.id, course.course_code]))
  const courseName = id => courseNames.get(id) || 'Course'
  const now = recordsNow(data)
  const reading = data.publications.filter(item => isTeachingMaterial(item) && item.content && isDelivered(item, now) && deliveryState(item, now) !== 'closed')
  const availableCourses = enrolledCourses(data).filter(course => reading.some(item => item.course_id === course.id))
  const weeks = [...new Set(reading.filter(item => item.course_id === config.course).map(item => item.week))].sort((a, b) => a - b)
  const available = reading.filter(item => item.course_id === config.course && String(item.week) === config.week)
  const checked = available.filter(item => config.materials.includes(item.id))
  const advanced = reading.filter(item => item.content.advancedReading === true)
  const finished = data.publications.filter(item => item.active && item.type === 'assessment' &&
    (data.attempts || []).some(attempt => attempt.publication_id === item.id))
  const sessions = new Map()
  for (const set of sets) {
    const key = set.session_id || set.id
    const group = sessions.get(key) || []
    group.push(set)
    sessions.set(key, group)
  }
  const graded = attempts.filter(attempt => Boolean(attempt.is_test) === Boolean(user?.supportSubject))
  const total = graded.reduce((sum, attempt) => sum + attempt.score, 0)
  const max = graded.reduce((sum, attempt) => sum + attempt.max_score, 0)
  const retryAllowed = set => allowed && Boolean(set.is_test) === Boolean(user?.supportSubject)
  const ready = selected?.questions.every((question, index) =>
    question.options?.length ? Number.isInteger(answers[index]) : Boolean(answers[index]?.trim() && /[\p{L}\p{N}]/u.test(answers[index])))
  const preset = (item, source) => generate({ operation: 'generate', source, publication: item.id, version: item.source_version })
  const save = async () => {
    const submission = draft?.set === selected.id ? draft.submission : crypto.randomUUID()
    if (draft?.set !== selected.id) setDraft({ set: selected.id, answers, submission })
    const result = await run({ operation: 'submit', set: selected.id, submission, responses: selected.questions.map((_, index) => answers[index]) })
    if (result) { setDraft(null); show(selected.id, result.id) }
  }

  if (!history) return error ? <Panel title="Practice history"><p role="alert">{error}</p>
    <button className="btn btn-secondary" onClick={() => { setError(''); setLoadRetry(value => value + 1) }}>Retry practice history</button>
  </Panel> : <SkeletonContent label="Loading practice assessments..." variant="page" />

  return <>
    <KPIs items={[[ "Practice sessions", sessions.size ], [ "Practice attempts", graded.length ], [ "Practice average", max ? percent(total, max) + '%' : 'Not attempted' ]]} />
    {error && !selected && <p role="alert" className="connected-pulse-warning">{error}</p>}
    {history && setId && (!selected || (attemptId && !reviewed)) && <p role="alert">This saved practice view is unavailable.</p>}
    <Panel title="Build a practice assessment">
      <p className="text-sm text-muted mb-16">Choose delivered teaching for your practice. Practice scores stay separate from course grades.</p>
      <div className="practice-filters">
        <label className="form-label">Course
          <select className="form-input" value={config.course} disabled={!!saving}
            onChange={event => setConfig({ ...config, course: event.target.value, week: '', materials: [] })}>
            <option value="">Choose a course</option>
            {availableCourses.map(course => <option key={course.id} value={course.id}>{course.course_code} · {course.course_title}</option>)}
          </select>
        </label>
        <label className="form-label">Week
          <select className="form-input" value={config.week} disabled={!weeks.length || !!saving}
            onChange={event => setConfig({ ...config, week: event.target.value, materials: [] })}>
            <option value="">Choose a week</option>
            {weeks.map(week => <option key={week} value={week}>Week {week}</option>)}
          </select>
        </label>
        <label className="form-label">Assessment format
          <select className="form-input" value={config.format} disabled={!!saving} onChange={event => setConfig({ ...config, format: event.target.value })}>
            {Object.entries(formats).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {available.length > 0 && <fieldset className="practice-materials mt-16" disabled={!!saving}>
        <legend>Teaching materials</legend>
        <p className="text-sm text-muted">Choose up to six materials.</p>
        {available.map(item => <label key={item.id}><input type="checkbox" checked={config.materials.includes(item.id)}
          disabled={checked.length >= 6 && !config.materials.includes(item.id)}
          onChange={event => setConfig({ ...config, materials: event.target.checked ? [...config.materials, item.id] : config.materials.filter(id => id !== item.id) })} />{item.title}</label>)}
      </fieldset>}
      {!availableCourses.length && <p role="status">Available teaching materials will appear here when an enrolled class delivers them.</p>}
      <button className="btn btn-primary mt-16" disabled={!checked.length || !!saving || !allowed} aria-busy={saving === 'customize'}
        onClick={() => generate({ operation: 'customize', context: { format: config.format, materials: checked.map(item => ({publication: item.id, version: item.source_version})) } })}>
        {saving === 'customize' && <Spinner />}{saving === 'customize' ? 'Generating practice…' : 'Generate practice'}
      </button>
    </Panel>
    <Panel title="Practice sessions">
      {sessions.size ? [...sessions.values()].reverse().map(group => {
        const latest = group.at(-1)
        const variants = new Map(group.map(set => [set.id, set]))
        const results = attempts.filter(attempt => variants.has(attempt.set_id)).sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))
        const completed = results.some(attempt => attempt.set_id === latest.id)
        const sources = latest.context?.materials || []
        return <section className="academic-course" key={latest.session_id || latest.id}>
          <h3>{group[0].title}</h3>
          <p>{courseName(latest.course_id)}{sources.length ? ' · Week ' + sources[0].week + ' · ' + formats[latest.context.format] : ''}{latest.is_test ? ' · Admin demonstration' : ''}</p>
          {sources.length > 0 && <p className="text-sm text-muted">{sources.map(source => source.title).join(' · ')}</p>}
          {results.map((attempt, index) => <div key={attempt.id} className="practice-result-row">
            <span>Practice {index + 1}: {attempt.score}/{attempt.max_score}</span>
            <progress aria-label={'Practice ' + (index + 1) + ' score'} value={attempt.score} max={attempt.max_score} />
            <button className="btn btn-secondary btn-sm" disabled={!!saving} onClick={() => { setError(''); show(attempt.set_id, attempt.id) }}>Review result</button>
          </div>)}
          {!completed && retryAllowed(latest) && <button className="btn btn-secondary mt-16" disabled={!!saving} onClick={() => start(latest)}>Take practice</button>}
          {completed && retryAllowed(latest) && (latest.context
            ? <button className="btn btn-secondary mt-16" disabled={!!saving} onClick={() => generate({ operation: 'regenerate', set: latest.id })}>{saving === 'regenerate' ? 'Generating new questions…' : 'Regenerate and retry'}</button>
            : <button className="btn btn-secondary mt-16" disabled={!!saving} onClick={() => start(latest)}>Practice again</button>)}
        </section>
      }) : <Empty>No practice sessions yet. Generate one from your delivered teaching materials.</Empty>}
    </Panel>
    <PracticePreset title="Practice from a finished quiz" description="Generate new practice on the topics of a quiz you already submitted, using the teaching it covers."
      label="Finished quiz" entries={finished} courseName={courseName} value={quizSource} change={setQuizSource} empty="No submitted quiz yet" hint="Submit an instructor quiz first. It then appears here for practice."
      button="Generate practice on the same topics" disabled={!!saving || !allowed} busy={saving === 'assessment'} generate={item => preset(item, 'assessment')} />
    <PracticePreset title="Mock quiz from advanced reading" description="Generate practice from reading your instructor marked as advanced."
      label="Advanced reading" entries={advanced} courseName={courseName} value={mockSource} change={setMockSource} empty="No advanced reading yet" hint="Your instructors have not delivered reading marked as advanced yet. Mock quizzes appear here when they do."
      button="Generate mock quiz" disabled={!!saving || !allowed} busy={saving === 'advanced'} generate={item => preset(item, 'advanced')} />
    {selected && (!attemptId || reviewed) && <PageModal title={selected.title} subtitle={reviewed ? 'Practice result' : 'Practice assessment'}
      closeLabel="Close practice" onClose={() => { if (!saving) { setDraft(null); setError(''); show(null) } }}>
      {error && <p role="alert" className="connected-pulse-warning">{error}</p>}
      {reviewed ? <>
        <PracticeFeedback set={selected} attempt={reviewed} />
        {selected.context && retryAllowed(selected) && <button className="btn btn-primary" disabled={!!saving}
          onClick={() => generate({ operation: 'regenerate', set: selected.id })}>{saving === 'regenerate' ? 'Generating new questions…' : 'Regenerate and retry'}</button>}
      </> : <>
        {selected.questions.map((question, index) => <fieldset key={index} className="academic-question" disabled={!!saving || !retryAllowed(selected)}>
          <legend>{index + 1}. {question.text}</legend>
          {question.options?.length ? question.options.map((option, choice) => <label key={choice}>
            <input type="radio" name={'practice-' + index} checked={answers[index] === choice} onChange={() => answer(index, choice)} />{option}
          </label>) : <label>Your answer <input className="form-input" type="text" maxLength={200} value={answers[index] || ''}
            onChange={event => answer(index, event.target.value)} /></label>}
        </fieldset>)}
        <button className="btn btn-primary" disabled={!!saving || !ready || !retryAllowed(selected)} aria-busy={saving === 'submit'} onClick={save}>
          {saving === 'submit' && <Spinner />}{saving === 'submit' ? 'Checking and saving…' : 'Save practice attempt'}
        </button>
      </>}
    </PageModal>}
  </>
}
