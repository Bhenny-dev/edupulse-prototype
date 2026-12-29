import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { useAI } from '../../context/AIContext'
import { useWorkspace } from '../../context/WorkspaceContext'
import { ASSESSMENT_FORMATS } from '../../data/assessmentFormats'
import { AI_PROVIDER_RECOVERY_ERRORS } from '../../lib/aiProviderRecovery'
import { keyName } from '../../lib/savedKeys'
import { dollars, estimateCost, modelName } from '../../utils/generationCost'
import { collectSyllabusReferences } from '../../lib/rag/syllabusReferences'
import { draftingReason, draftingRoom, workspaceSize } from '../../utils/draftingReason'
import { isOutlineExam } from '../../utils/outlineSections'
import { DEFAULT_QUESTIONS, MAX_QUESTIONS, MIN_QUESTIONS, draftTasks } from '../../utils/topicGeneration'
import { SwitchKey } from '../ai/SavedKeyMenu'
import { LoadingProgress, LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import PageModal from '../ui/PageModal'
import { pulse as pulseBus } from '../pulse/pulseBus'
import DraftingReason from './DraftingReason'
import useTopicDrafts from './useTopicDrafts'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`
const NAMES = { material: 'teaching material', assessment: 'assessment' }
const wanted = task => ['material', 'assessment'].filter(type => task[type])
const STATES = { waiting: 'Waiting', working: 'Working…', saved: 'Draft saved', kept: 'Already complete', source: 'Needs a reference', failed: 'Not finished', stopped: 'Not started' }

/** Drafts everything the chosen weeks still lack, topic by topic: materials from the references, then assessments from those materials. */
export default function GenerateDrafts({ syllabus, finished, startWeek, onClose, onOpenSources, onOpen, onSaved }) {
  const workspace = useWorkspace(), ai = useAI(), runDrafts = useTopicDrafts()
  const open = useMemo(() => syllabus.courseOutline.filter(row => !isOutlineExam(row) && !finished.has(row.week)).map(row => row.week).sort((a, b) => a - b), [syllabus, finished])
  const missing = weeks => draftTasks(workspace, syllabus, weeks, finished)
  const [choice, setChoice] = useState(() => open.includes(startWeek) ? String(startWeek) : String(open.find(week => missing([week]).some(task => wanted(task).length)) ?? open[0] ?? ''))
  const [types, setTypes] = useState({ material: true, assessment: true }), [total, setTotal] = useState(String(DEFAULT_QUESTIONS))
  const [format, setFormat] = useState(''), [instruction, setInstruction] = useState('')
  const [run, setRun] = useState(null), [status, setStatus] = useState(''), [progress, setProgress] = useState(null), [message, setMessage] = useState(''), [keyProblem, setKeyProblem] = useState(false)
  const formId = useId(), next = useRef(null), controller = useRef(null), mounted = useRef(true), latestFinished = useRef(finished)
  latestFinished.current = finished
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort() } }, [])
  // Home does not read the AI status, so the dialog reads it to name the model.
  const { health, refresh: refreshAI } = ai, unknown = !health
  useEffect(() => {
    if (!unknown) return undefined
    const reading = new AbortController()
    void refreshAI(reading.signal).catch(() => {})
    return () => reading.abort()
  }, [unknown, refreshAI])
  const busy = Boolean(status)
  const select = weeks => missing(weeks).map(task => ({ ...task, material: task.material && types.material, assessment: task.assessment && types.assessment }))
  const chosen = choice === 'all' ? open : [Number(choice)], planned = select(chosen)
  const tasks = run ? run.tasks : planned, pending = planned.filter(task => wanted(task).length)
  const target = Math.min(MAX_QUESTIONS, Math.max(MIN_QUESTIONS, Number(total) || DEFAULT_QUESTIONS))
  const requests = pending.reduce((sum, task) => sum + (task.material ? Math.max(1, task.topic.contents.length) : 0) + (task.assessment ? Math.ceil(target / 10) : 0), 0)
  const model = health?.model, cost = model && estimateCost(model, requests)
  const references = useMemo(() => { try { return collectSyllabusReferences(syllabus).length } catch { return 80 } }, [syllabus])
  // What stands in the way is said before anything starts. An unknown AI status blocks nothing; the run checks it.
  const connected = health ? Boolean(health.ready || health.connection) : undefined, { syllabi, content, registrations } = workspace
  const size = useMemo(() => workspaceSize({ syllabi, content, registrations }), [syllabi, content, registrations])
  const reason = draftingReason({ syllabus, finished, connected, week: choice === 'all' ? undefined : Number(choice), missing: missing(chosen).some(task => wanted(task).length) })
    || draftingRoom(size, { topics: pending.length, contents: pending.reduce((sum, task) => sum + (task.material ? Math.max(1, task.topic.contents.length) : 0), 0), assessments: pending.filter(task => task.assessment).length }, target)
  // The list of saved keys goes once one is in use; the keyboard continues at the button it made possible.
  const keyWasMissing = useRef(false)
  useEffect(() => {
    if (connected === false) keyWasMissing.current = true
    else if (connected && keyWasMissing.current) { keyWasMissing.current = false; next.current?.focus() }
  }, [connected])
  const start = async (chosen, limited = false) => {
    if (controller.current || !chosen.length) return
    const active = new AbortController(), first = !run
    controller.current = active
    const show = update => { if (mounted.current) update() }
    setMessage(''); setKeyProblem(false); setStatus('Checking AI availability…')
    setRun(previous => ({ tasks: previous?.tasks || chosen, results: { ...previous?.results, ...Object.fromEntries(chosen.map(task => [task.key, { key: task.key, state: 'waiting', saved: [], ids: previous?.results[task.key]?.ids || [] }])) } }))
    let checked = false
    try {
      if (!ai.ready) {
        const health = await ai.refresh(active.signal)
        if (!health.ready) throw Object.assign(new Error(health.message || 'Connect a hosted provider in AI settings, then retry.'), { code: 'MODEL_UNAVAILABLE' })
      }
      checked = true
      const { results, halted, haltedCode } = await runDrafts({
        tasks: chosen, syllabusId: syllabus.id, signal: active.signal, finished: () => latestFinished.current, limited, format, target, instruction,
        onStatus: value => show(() => { if (!active.signal.aborted) setStatus(value) }), onProgress: value => show(() => setProgress(value)),
        onUpdate: result => show(() => setRun(previous => {
          const ids = [...new Set([...(previous.results[result.key]?.ids || []), ...result.ids])]
          return { ...previous, results: { ...previous.results, [result.key]: { ...result, ids } } }
        })),
      })
      const saved = results.reduce((sum, result) => sum + result.saved.length, 0)
      if (saved) { pulseBus.progress('courseware-generated', syllabus.courseCode); onSaved?.() }
      show(() => {
        setKeyProblem(!active.signal.aborted && AI_PROVIDER_RECOVERY_ERRORS.has(haltedCode))
        setMessage(`${saved ? `${plural(saved, 'draft')} saved. Review each one, mark it checked, then deliver it.` : 'No draft was saved.'}${active.signal.aborted ? ' Generation stopped.' : halted ? ` Generation stopped: ${halted}` : ''}`)
      })
    } catch (error) {
      show(() => {
        setKeyProblem(!active.signal.aborted && AI_PROVIDER_RECOVERY_ERRORS.has(error.code))
        setMessage(active.signal.aborted ? 'Generation stopped before a new draft was saved.' : error.message)
        // Nothing started: return to the choices, or mark the retried topics so they can be tried again.
        if (first && !checked) setRun(null)
        else setRun(previous => ({ ...previous, results: Object.fromEntries(Object.entries(previous.results).map(([key, result]) => [key, ['waiting', 'working'].includes(result.state) ? { ...result, state: 'stopped' } : result])) }))
      })
    } finally {
      controller.current = null
      show(() => { setStatus(''); setProgress(null) })
    }
  }
  // Only what is still missing is asked for again; drafts already saved are left alone.
  const again = states => {
    const keys = tasks.filter(task => states.includes(run?.results[task.key]?.state)).map(task => task.key)
    return busy || !keys.length ? [] : select([...new Set(tasks.filter(task => keys.includes(task.key)).map(task => task.week))]).filter(task => keys.includes(task.key) && wanted(task).length)
  }
  const needSource = again(['source']), unfinished = again(['failed', 'stopped'])
  const keySwitched = key => {
    setKeyProblem(false)
    setMessage(`“${keyName(key)}” is now in use.${unfinished.length ? ' “Try again” continues with what is still missing.' : ''}`)
    next.current?.focus()
  }
  // The buttons and the live status stay in view while the choices and the topic list scroll.
  const footer = open.length > 0 && <>
    <div className="generate-drafts-status">
      {!run && (reason ? <DraftingReason reason={reason} /> : <p className="text-sm">{pending.length ? `${plural(pending.reduce((sum, task) => sum + wanted(task).length, 0), 'draft')} for ${plural(pending.length, 'topic')}, using at least ${plural(requests, 'request')} to ${model ? modelName(model) : 'your connected AI provider'}${ai.keyLabel ? ` with “${ai.keyLabel}”` : ''}${cost ? `, about ${dollars(cost)}` : ''}. You can stop at any time; saved drafts stay.` : 'The chosen week already has what you selected.'}</p>)}
      {!run && !reason && cost > 0 && <p className="text-sm text-muted">This is an estimate at Anthropic's list prices. Retries add to it. <a href="https://platform.claude.com/spending/cost" target="_blank" rel="noreferrer">Your real costs in Claude Console</a></p>}
      {!run && !reason && requests > 200 && <p className="text-sm">This is a long run. If it stops, finished drafts stay saved and the same button continues later.</p>}
      {busy && <LoadingStatus label={status} />}
      {progress && <LoadingProgress label={`${progress.accepted} of ${progress.target} questions validated`} value={progress.accepted} max={progress.target} />}
    </div>
    {busy ? <button type="button" className="btn btn-secondary" onClick={() => { controller.current?.abort(); setStatus('Stopping generation…') }}>Stop generation</button> : <button type="button" className="btn btn-secondary" onClick={onClose}>{run ? 'Close' : 'Cancel'}</button>}
    {run && !busy && <button type="button" className="btn btn-ghost" onClick={() => { setRun(null); setMessage(''); setKeyProblem(false) }}>Draft more</button>}
    {run && unfinished.length > 0 && <button ref={next} type="button" className="btn btn-primary" onClick={() => void start(unfinished)}>Try again</button>}
    {!run && <button ref={next} type="submit" form={formId} className="btn btn-primary" disabled={!pending.length || Boolean(reason)}><Sparkles size={15} aria-hidden="true" />Generate drafts</button>}
  </>
  return <PageModal title="Generate drafts" subtitle={`${syllabus.courseCode} · from the approved syllabus`} closeLabel="Close generate drafts" closeDisabled={busy} onClose={onClose} footer={footer}>
    {!open.length ? <DraftingReason reason={draftingReason({ syllabus, finished, missing: false })} /> : <form id={formId} className="instructor-course-form" aria-label="Generate drafts" onSubmit={event => { event.preventDefault(); if (!run) void start(pending) }}>
      <p className="text-sm text-muted">Teaching materials are written from the syllabus topic and the readable references. Each assessment is written only from the teaching materials it covers. Everything is saved as a draft for you to review, and nothing you already saved is replaced.</p>
      {!run && <>
        <label>Week<select className="form-input" aria-label="Week" value={choice} onChange={event => setChoice(event.target.value)}>
          {open.map(week => <option key={week} value={week}>Week {week}</option>)}
          {open.length > 1 && <option value="all">All weeks that are not finished</option>}
        </select></label>
        <fieldset className="assessment-material-selection"><legend>Draft</legend>
          <label className="instructor-check"><input type="checkbox" checked={types.material} onChange={event => setTypes(previous => ({ ...previous, material: event.target.checked }))} /> Teaching materials</label>
          <label className="instructor-check"><input type="checkbox" checked={types.assessment} onChange={event => setTypes(previous => ({ ...previous, assessment: event.target.checked }))} /> Assessments</label>
        </fieldset>
        {types.assessment && <>
          <label>Questions per assessment<input className="form-input" type="number" min={MIN_QUESTIONS} max={MAX_QUESTIONS} step={1} required value={total} onChange={event => setTotal(event.target.value)} /></label>
          <label>Assessment type<select className="form-input" aria-label="Assessment type" value={format} onChange={event => setFormat(event.target.value)}><option value="">As the syllabus states for each topic</option>{ASSESSMENT_FORMATS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        </>}
        <label>Instructions (optional)<textarea className="form-input" maxLength={3500} value={instruction} placeholder="For example: use examples from local businesses." onChange={event => setInstruction(event.target.value)} /></label>
        <p className="text-sm text-muted">The syllabus lists {plural(references, 'reference')}. Those that cannot be read are skipped, and a topic without a usable one is reported so you can decide. <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSources}>{references ? 'Check references' : 'Add a reference'}</button></p>
      </>}
      <ul className="generate-drafts-topics" aria-label="Topics to draft">{tasks.map(task => {
        const result = run?.results[task.key], needs = wanted(task).map(type => NAMES[type]).join(' and ')
        return <li key={task.key} data-state={result?.state || 'planned'}>
          <div><strong>{task.topic.title}</strong><span className="text-sm text-muted">Week {task.week}</span>
            {result?.message && ['source', 'failed'].includes(result.state) && <p className="text-sm">{result.message}</p>}</div>
          <span className="class-chip">{result?.state === 'working' ? <Spinner size={12} /> : ['saved', 'kept'].includes(result?.state) && <Check size={12} aria-hidden="true" />}{result ? STATES[result.state] : needs ? `Needs ${needs}` : 'Nothing to draft'}</span>
          {!busy && result?.ids.map(id => workspace.content[id] && <button type="button" key={id} className="btn btn-ghost btn-sm" onClick={() => onOpen(id)}>Open {NAMES[workspace.content[id].type]}</button>)}
        </li>
      })}</ul>
      {message && <div className="reader-notice"><p role="status">{message}</p>{keyProblem && <SwitchKey onSwitched={keySwitched} />}</div>}
      {needSource.length > 0 && <div className="reader-notice" role="alert" aria-label="Not enough source context">
        <p><strong>{plural(needSource.length, 'topic')} had no reference that could be used.</strong> Attach one that covers the topic, or draft from the syllabus outline and the context available. That draft is marked as having limited sources.</p>
        <div className="instructor-topic-actions"><button type="button" className="btn btn-secondary" onClick={onOpenSources}>Attach more sources</button><button type="button" className="btn btn-primary" onClick={() => void start(needSource, true)}>Generate from what is available</button></div>
      </div>}
    </form>}
  </PageModal>
}
