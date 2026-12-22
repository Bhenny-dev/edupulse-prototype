import { useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { aiRequest } from '../../lib/aiClient'
import { deliveryState } from '../../utils/blockDelivery'
import { publishedTopic, weekTopics } from '../../utils/instructorCourses'
import { isOutlineExam } from '../../utils/outlineSections'
import { isTeachingMaterial } from '../../utils/teachingCoverage'
import { ClassCard } from '../classroom/ClassCards'
import ModalLayer from '../ui/ModalLayer'
import PageModal from '../ui/PageModal'
import { SkeletonContent, Spinner } from '../ui/LoadingFeedback'
import { Panel, Empty } from './AcademicUI'
import { currentAttempts, percent } from './academicData'
import { enrolledCourses } from './StudentClassDetail'
import { isDelivered, recordsNow } from './studentProgress'
import { practiceTopics, PracticeProgress, StreamPracticeComparison } from './PracticeProgress'

const formats = { multiple_choice: 'Multiple choice', true_false: 'True or false', identification: 'Identification' }
const initialConfig = { week: '', topic: '', materials: [], format: 'multiple_choice', itemCount: 5 }
const MAX_PRACTICE_MATERIALS = 6
const emptyHistory = { sets: [], attempts: [] }
const sessionKey = set => set.session_id || set.id
const chronological = (a, b) => a.submitted_at.localeCompare(b.submitted_at)

function PracticeFeedback({ set, attempt, onReference }) {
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
          {item.citation?.quote && <button type="button" className="btn btn-secondary btn-sm mt-8" onClick={() => onReference(index)}>View source for question {index + 1}</button>}
        </li>)}
      </ol>
    </>}
    {!answers.length && <p>Item feedback is available for attempts completed with the current practice form.</p>}
  </>
}

function PracticeReference({ source, destination, onClose }) {
  const id = useId()
  return <ModalLayer onDismiss={onClose} onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="modal-content practice-reference" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="modal-header"><h2 id={id}>Teaching material reference</h2><button type="button" className="modal-close" aria-label="Close reference" onClick={onClose}>×</button></div>
      <h3>{source.title}</h3><p className="text-sm text-muted">{source.section}</p>
      <blockquote>{source.before}<mark>{source.quote}</mark>{source.after}</blockquote>
      {destination && <Link className="btn btn-secondary btn-sm" to={destination}>Open teaching material</Link>}
    </section>
  </ModalLayer>
}

function PracticePreset({ title, description, label, entries, value, change, empty, hint, button, busy, disabled, generate }) {
  return <Panel title={title}>
    <p className="text-sm text-muted mb-16">{description}</p>
    <label className="academic-filter">{label}
      <select aria-label={label} className="form-input" value={value} onChange={event => change(event.target.value)} disabled={!entries.length}>
        <option value="">{entries.length ? 'Choose a source' : empty}</option>
        {entries.map(item => <option key={item.id} value={item.id}>Week {item.week} · {item.title}</option>)}
      </select>
    </label>
    {!entries.length && <p className="text-sm text-muted mt-8">{hint}</p>}
    <button aria-busy={Boolean(busy)} className="btn btn-primary mt-16" disabled={!entries.some(item => item.id === value) || busy || disabled}
      onClick={() => generate(entries.find(item => item.id === value))}>{busy && <Spinner />}{busy ? 'Preparing practice…' : button}</button>
  </Panel>
}

export default function StudentPractice({ data, adminTest = false }) {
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
    .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))
  const attempts = practice.attempts.filter(attempt => user?.supportSubject || !attempt.is_test)
  const setId = params.get('practice')
  const attemptId = params.get('practiceAttempt')
  const candidate = sets.find(set => set.id === setId)
  const courseId = params.get('practiceCourse') || candidate?.course_id
  const courses = enrolledCourses(data).filter(course => !course.suspended)
  const course = courses.find(item => item.id === courseId)
  const courseSets = sets.filter(set => set.course_id === course?.id)
  const sessionId = params.get('practiceSession') || (candidate?.course_id === course?.id && candidate ? sessionKey(candidate) : null)
  const sessionSets = courseSets.filter(set => sessionId === sessionKey(set))
  const selected = sessionSets.find(set => set.id === setId)
  const reviewed = selected && attempts.find(attempt => attempt.id === attemptId && attempt.set_id === selected.id)
  const referenceIndex = params.get('practiceReference')
  const reference = referenceIndex !== null && /^\d+$/.test(referenceIndex) ? reviewed?.feedback?.[Number(referenceIndex)]?.citation : null
  const answers = draft?.set === selected?.id ? draft?.answers || {} : {}

  useEffect(() => {
    const controller = new AbortController()
    aiRequest('practice', 'POST', { operation: 'list' }, controller.signal)
      .then(setHistory).catch(failure => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [loadRetry])

  const route = (course, session, set, attempt, reference = null, build = false) => {
    const next = new URLSearchParams(params)
    const references = { practiceCourse: course, practiceSession: session, practice: set, practiceAttempt: attempt, practiceReference: reference, practiceBuild: build ? '1' : null }
    for (const [name, value] of Object.entries(references)) {
      if (value != null && value !== false) next.set(name, String(value))
      else next.delete(name)
    }
    setParams(next)
  }
  const show = (set, attempt = null, reference = null) =>
    route(course.id, set ? sessionKey(set) : sessionId, set?.id, attempt, reference)
  const answer = (index, value) => setDraft(previous => ({
    set: selected.id, submission: previous?.set === selected.id ? previous.submission : crypto.randomUUID(),
    answers: { ...(previous?.set === selected.id ? previous.answers : {}), [index]: value }
  }))
  const start = set => {
    setError('')
    setDraft({ set: set.id, answers: {}, submission: crypto.randomUUID() })
    show(set)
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

  const now = recordsNow(data)
  const publications = data.publications.filter(item => item.course_id === course?.id)
  const reading = publications.filter(item => isTeachingMaterial(item) && item.content && isDelivered(item, now) && deliveryState(item, now) !== 'closed')
  const weeks = [...new Set(reading.map(item => item.week))].sort((a, b) => a - b)
  const weeklyReading = reading.filter(item => String(item.week) === config.week)
  const outlineWeek = course?.outline?.find(row => String(row.week) === config.week)
  const weekPlan = outlineWeek && !isOutlineExam(outlineWeek) ? weekTopics(outlineWeek) : []
  const topicByMaterial = new Map(weeklyReading.map(item => [item.id, publishedTopic(weekPlan, item.content)?.id]))
  const topicsWithReading = new Set(topicByMaterial.values())
  const topicOptions = weekPlan.filter(topic => topicsWithReading.has(topic.id))
  const available = config.topic ? weeklyReading.filter(item => topicByMaterial.get(item.id) === config.topic) : weeklyReading
  const checked = available.filter(item => config.materials.includes(item.id))
  const advanced = reading.filter(item => item.content.advancedReading === true)
  const finished = publications.filter(item => item.active && item.type === 'assessment' &&
    (data.attempts || []).some(attempt => attempt.publication_id === item.id))
  const sessions = new Map()
  for (const set of courseSets) {
    const key = sessionKey(set)
    const group = sessions.get(key) || []
    group.push(set)
    sessions.set(key, group)
  }
  const resultsFor = group => {
    const ids = new Set(group.map(set => set.id))
    return attempts.filter(attempt => ids.has(attempt.set_id)).sort(chronological)
  }
  const actualGraded = resultsFor(courseSets.filter(set => !set.is_test && !set.seeded_from_assessment))
  const samples = resultsFor(courseSets.filter(set => set.seeded_from_assessment))
  const demoOnly = user?.supportSubject && !actualGraded.length && courseSets.some(set => set.is_test)
  const graded = demoOnly ? resultsFor(courseSets.filter(set => set.is_test)) : actualGraded
  const topics = practiceTopics(graded)
  const sessionResults = resultsFor(sessionSets)
  const latest = sessionSets.at(-1)
  const completed = sessionResults.some(attempt => attempt.set_id === latest?.id)
  const source = reference && publications.find(item => item.id === reference.publication && String(item.source_version) === String(reference.version) &&
    item.active && isTeachingMaterial(item) && item.content && isDelivered(item, now) && deliveryState(item, now) !== 'closed')
  const destination = source ? '/courseware?' + new URLSearchParams({ course: course.id, publication: source.id, ...(params.has('term') ? {term:params.get('term')} : {}) }) : null
  const retryAllowed = set => allowed && !set.seeded_from_assessment && Boolean(set.is_test) === Boolean(user?.supportSubject)
  const ready = selected?.questions.every((question, index) =>
    question.options?.length ? Number.isInteger(answers[index]) : Boolean(answers[index]?.trim() && /[\p{L}\p{N}]/u.test(answers[index])))
  const preset = (item, source) => generate({ operation: 'generate', source, publication: item.id, version: item.source_version })
  const save = async () => {
    const submission = draft?.set === selected.id ? draft.submission : crypto.randomUUID()
    if (draft?.set !== selected.id) setDraft({ set: selected.id, answers, submission })
    const result = await run({ operation: 'submit', set: selected.id, submission, responses: selected.questions.map((_, index) => answers[index]) })
    if (result) { setDraft(null); show(selected, result.id) }
  }

  if (!history) return error ? <Panel title="Practice history"><p role="alert">{error}</p>
    <button className="btn btn-secondary" onClick={() => { setError(''); setLoadRetry(value => value + 1) }}>Retry practice history</button>
  </Panel> : <SkeletonContent label="Loading practice assessments..." variant="page" />

  const building = params.get('practiceBuild') === '1'
  const openCourse = id => {
    setConfig(initialConfig)
    setQuizSource('')
    setMockSource('')
    setError('')
    route(id)
  }
  const closeSession = () => {
    if (saving) return
    setDraft(null)
    setError('')
    route(course.id)
  }
  const retry = set => set.context ? generate({ operation: 'regenerate', set: set.id }) : start(set)
  const sessionSources = latest?.context?.materials || []
  const official = currentAttempts({ ...data, publications, attempts: data.attempts.filter(attempt => !attempt.is_test) })

  return <>
    <section className="class-card-grid" aria-label="Courses for practice">
      {courses.map(item => {
        const ids = new Set(sets.filter(set => set.course_id === item.id && !set.is_test && !set.seeded_from_assessment).map(set => set.id))
        const scores = attempts.filter(attempt => ids.has(attempt.set_id) && attempt.max_score > 0).sort(chronological)
        const last = scores.at(-1)
        return <ClassCard key={item.id} code={item.course_code} title={item.course_title}
          lines={[scores.length ? scores.length + (scores.length === 1 ? ' scored attempt' : ' scored attempts') : 'No scored practice yet']}
          status={last ? 'Latest score ' + percent(last.score, last.max_score) + '%' :
            sets.some(set => set.course_id === item.id && set.seeded_from_assessment) ? 'Sample session available' : undefined}
          label={`Open practice for ${item.course_code} ${item.course_title}`} onOpen={() => openCourse(item.id)}/>
      })}
    </section>
    {!courses.length && <Empty>No enrolled courses for the selected term.</Empty>}
    {courseId && !course && <p role="alert">This practice course is unavailable in the selected term.</p>}
    {course && <PageModal title={course.course_code + ' — ' + course.course_title} subtitle="Practice assessments"
      closeLabel="Close course practice" onClose={() => { if (!saving) openCourse(null) }}>
      {error && !latest && <p role="alert" className="connected-pulse-warning">{error}</p>}
      {sessionId && (!latest || (setId && !selected) || (attemptId && !reviewed)) && <p role="alert">This saved practice view is unavailable.</p>}
      {!building && <div className="practice-course-toolbar">
        <button className="btn btn-primary" disabled={!!saving || !allowed || !reading.length}
          onClick={() => { setError(''); route(course.id, null, null, null, null, true) }}>
          {courseSets.some(set => !set.seeded_from_assessment) ? 'New practice session' : 'Generate your first practice assessment'}
        </button>
        {!reading.length && <span className="text-sm text-muted">Practice opens when teaching materials are available for this course.</span>}
      </div>}
      {building && <Panel title="Build a practice assessment" actions={<button type="button" className="btn btn-ghost" disabled={!!saving} onClick={() => route(course.id)}>Cancel</button>}>
        <div className="practice-filters">
          <label className="form-label">Week
            <select className="form-input" value={config.week} disabled={!weeks.length || !!saving}
              onChange={event => setConfig({ ...config, week: event.target.value, topic: '', materials: [] })}>
              <option value="">Choose a week</option>
              {weeks.map(week => <option key={week} value={week}>Week {week}</option>)}
            </select>
          </label>
          {topicOptions.length > 0 && <label className="form-label">Topic
            <select className="form-input" value={config.topic} disabled={!!saving}
              onChange={event => setConfig({ ...config, topic: event.target.value, materials: [] })}>
              <option value="">All topics in this week</option>
              {topicOptions.map(topic => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
            </select>
          </label>}
          <label className="form-label">Assessment format
            <select className="form-input" value={config.format} disabled={!!saving} onChange={event => setConfig({ ...config, format: event.target.value })}>
              {Object.entries(formats).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="form-label">Number of questions
            <select className="form-input" value={config.itemCount} disabled={!!saving}
              onChange={event => setConfig({ ...config, itemCount: Number(event.target.value) })}>
              {[3, 4, 5, 6, 7, 8, 9, 10].map(count => <option key={count}>{count}</option>)}
            </select>
          </label>
        </div>
        {available.length > 0 && <fieldset className="practice-materials mt-16" disabled={!!saving}>
          <legend>Teaching materials</legend>
          <p className="text-sm text-muted">Choose up to six materials.</p>
          {available.length <= MAX_PRACTICE_MATERIALS && <div>
            <button type="button" className="btn btn-secondary btn-sm"
              disabled={checked.length === available.length}
              onClick={() => setConfig({ ...config, materials: available.map(item => item.id) })}>Select all listed materials</button>
          </div>}
          {available.map(item => <label key={item.id}><input type="checkbox" checked={config.materials.includes(item.id)}
            disabled={checked.length >= MAX_PRACTICE_MATERIALS && !config.materials.includes(item.id)}
            onChange={event => setConfig({ ...config, materials: event.target.checked ? [...config.materials, item.id] : config.materials.filter(id => id !== item.id) })} />{item.title}</label>)}
        </fieldset>}
        <button className="btn btn-primary mt-16" disabled={!checked.length || !!saving || !allowed} aria-busy={saving === 'customize'}
          onClick={() => generate({ operation: 'customize', context: { format: config.format, itemCount: config.itemCount, materials: checked.map(item => ({publication: item.id, version: item.source_version})) } })}>
          {saving === 'customize' && <Spinner />}{saving === 'customize' ? 'Generating practice…' : 'Generate practice'}
        </button>
      </Panel>}
      {!graded.length && samples.length
        ? <Panel title="Course practice progress"><Empty>Complete your own practice attempt to establish your baseline.</Empty></Panel>
        : <PracticeProgress attempts={graded} topics={topics} materials={reading} label={demoOnly ? 'Demonstration progress' : 'Course practice progress'}/>}
      {!graded.length && samples.length > 0 && <PracticeProgress attempts={samples} topics={practiceTopics(samples)} label="Sample course progress" />}
      {!demoOnly && <StreamPracticeComparison assessments={publications.filter(item => item.active && item.type === 'assessment' && deliveryState(item, now) !== 'unconfigured')}
        attempts={official} materials={publications.filter(isTeachingMaterial)} topics={topics}/>}
      <Panel title="Practice sessions">
        {sessions.size ? [...sessions.entries()].reverse().map(([id, group]) => {
          const results = resultsFor(group)
          const head = group[0]
          return <section className="practice-session-row" key={id}>
            <div><h3>{head.title}</h3>
              <p className="text-sm text-muted">{[head.context && 'Week ' + head.context.materials[0]?.week, head.context && formats[head.context.format],
                results.length ? results.length + (results.length === 1 ? ' scored attempt' : ' scored attempts') : 'Ready to take',
                head.seeded_from_assessment && 'Seeded sample', head.is_test && 'Admin demonstration'].filter(Boolean).join(' · ')}</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" aria-label={'Open session ' + head.title} disabled={!!saving}
              onClick={() => { setError(''); route(course.id, id) }}>Open session</button>
          </section>
        }) : <Empty>Your saved sessions will appear here.</Empty>}
      </Panel>
      <details className="practice-presets"><summary>More ways to practise</summary>
        <PracticePreset title="Practice from a finished quiz" description="Generate new practice on the topics of a quiz you already submitted, using the teaching it covers."
          label="Finished quiz" entries={finished} value={quizSource} change={setQuizSource} empty="No submitted quiz yet" hint="Submit an instructor quiz first. It then appears here for practice."
          button="Generate practice on the same topics" disabled={!!saving || !allowed} busy={saving === 'assessment'} generate={item => preset(item, 'assessment')} />
        <PracticePreset title="Mock quiz from advanced reading" description="Generate practice from reading your instructor marked as advanced."
          label="Advanced reading" entries={advanced} value={mockSource} change={setMockSource} empty="No advanced reading yet" hint="Your instructors have not delivered reading marked as advanced yet. Mock quizzes appear here when they do."
          button="Generate mock quiz" disabled={!!saving || !allowed} busy={saving === 'advanced'} generate={item => preset(item, 'advanced')} />
      </details>
      {latest && (!setId || selected) && (!attemptId || reviewed) && <PageModal key={`${selected?.id || 'overview'}:${reviewed?.id || ''}`} title={sessionSets[0].title}
        subtitle={latest.seeded_from_assessment ? 'Seeded sample' : reviewed ? 'Practice result' : selected ? 'Practice assessment' : 'Practice session'} closeLabel="Close practice" onClose={closeSession}>
        {error && <p role="alert" className="connected-pulse-warning">{error}</p>}
        {latest.seeded_from_assessment && <p className="mb-16">These sample attempts show how practice works. Your personal progress uses your own attempts.</p>}
        {selected && <button type="button" className="btn btn-secondary btn-sm mb-16" disabled={!!saving}
          onClick={() => { setDraft(null); show(null) }}>Session overview</button>}
        {reviewed && <PracticeFeedback set={selected} attempt={reviewed} onReference={index => show(selected, reviewed.id, index)}/>}
        {!selected && sessionSources.length > 0 && <p>{sessionSources.map(item => item.title).join(' · ')} · {latest.context.itemCount || latest.questions.length} questions</p>}
        {selected && !reviewed ? <>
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
        </> : <>
          {retryAllowed(latest) && <button className="btn btn-primary mb-16" disabled={!!saving} onClick={() => completed ? retry(latest) : start(latest)}>
            {saving === 'regenerate' ? 'Generating new questions…' : completed ? (latest.context ? 'Regenerate and retry' : 'Practice again') : 'Take practice'}
          </button>}
          <PracticeProgress attempts={sessionResults} topics={practiceTopics(sessionResults)} label="Session progress"
            materials={sessionSources.map(item => ({id:item.publication,title:item.title}))}/>
          <Panel title="Session attempts">
            {sessionResults.length ? sessionResults.map((attempt, index) => <div key={attempt.id} className="practice-result-row">
              <span>Practice {index + 1}: {attempt.score}/{attempt.max_score}</span>
              <progress aria-label={'Practice ' + (index + 1) + ' score'} value={attempt.score} max={attempt.max_score} />
              <button className="btn btn-secondary btn-sm" disabled={!!saving || reviewed?.id === attempt.id}
                onClick={() => { setError(''); show(sessionSets.find(set => set.id === attempt.set_id), attempt.id) }}>Review result</button>
            </div>) : <Empty>Scored attempts will appear here.</Empty>}
          </Panel>
        </>}
        {reference?.quote && <PracticeReference source={reference} destination={destination} onClose={() => show(selected, reviewed.id)}/>}
      </PageModal>}
    </PageModal>}
  </>
}
