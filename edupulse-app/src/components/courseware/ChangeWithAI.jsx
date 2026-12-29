import { useEffect, useId, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useWorkspace } from '../../context/WorkspaceContext'
import { useToast } from '../../context/ToastContext'
import { AI_PROVIDER_RECOVERY_ERRORS } from '../../lib/aiProviderRecovery'
import { ASSESSMENT_QUESTIONS, MATERIAL_SECTIONS } from '../../lib/assessmentLimits'
import { keyName } from '../../lib/savedKeys'
import { ADD_LIMIT, ADD_USUAL, applyChange, assessmentsOf, CHANGE_LIMIT, changeList, changeNote, changeRequests, CHANGES, NOTHING_WRITTEN, prepareAgain, prepareChange } from '../../utils/contentChange'
import { draftingReason } from '../../utils/draftingReason'
import { needsSource } from '../../utils/topicGeneration'
import { SwitchKey } from '../ai/SavedKeyMenu'
import useAIStatus from '../ai/useAIStatus'
import { LoadingProgress, LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import PageModal from '../ui/PageModal'
import ChangePreview from './ChangePreview'
import DraftingReason from './DraftingReason'
import './change-with-ai.css'

const plain = text => String(text || '').replace(/[#*_`>|]+/g, ' ').replace(/\s+/g, ' ').trim()
const shorten = text => text.length > 140 ? `${text.slice(0, 140).trimEnd()}…` : text

/** Corrects, rewrites, removes or adds questions or sections of one item, or writes all of it again. The instructor compares before and after; only the button in that review saves. */
export default function ChangeWithAI({ item, syllabus, finished, locked = '', disabled = false, onClose, onSaved }) {
  const workspace = useWorkspace(), ai = useAIStatus(), { addToast } = useToast()
  const list = changeList(item.content), written = list ? item.content[list] : [], noun = list === 'sections' ? 'section' : 'question'
  const [chosen, setChosen] = useState([]), [choice, setChoice] = useState('correct'), [words, setWords] = useState('')
  const [amount, setAmount] = useState({ add: String(ADD_USUAL[list] || 1), again: String(written.length) }), [place, setPlace] = useState('')
  const [progress, setProgress] = useState(null), [working, setWorking] = useState(''), [review, setReview] = useState(null), [problem, setProblem] = useState(null)
  const formId = useId(), focus = useRef(null), controller = useRef(null), mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort() } }, [])
  // The button that started a step goes with it, so the keyboard continues at what took its place.
  const stage = working ? 'working' : review ? 'review' : 'choose', seen = useRef(stage)
  useEffect(() => { if (seen.current !== stage) { seen.current = stage; focus.current?.focus() } }, [stage])
  const kind = CHANGES.find(change => change.id === choice), targets = chosen.filter(position => written[position]).sort((a, b) => a - b)
  const removing = choice === 'remove', limit = CHANGE_LIMIT[list], unavailable = locked || (list ? '' : NOTHING_WRITTEN)
  const adding = choice === 'add', again = choice === 'again', most = list === 'sections' ? MATERIAL_SECTIONS : ASSESSMENT_QUESTIONS.max
  // "Write it all again" asks for a number only for an assessment; a material follows its topic.
  const counted = adding || again && list === 'questions', count = Number(amount[choice]), least = again ? ASSESSMENT_QUESTIONS.min : 1, top = again ? most : Math.min(ADD_LIMIT[list], most - written.length)
  const requests = list ? changeRequests(choice, { item, syllabus, count }) : 0
  const missing = counted ? top < 1 ? `This item already has ${most} ${noun}s, the most it can have.` : Number.isInteger(count) && count >= least && count <= top ? '' : `Choose ${least} to ${top} ${noun}s.` : again ? '' : !targets.length ? `Choose at least one ${noun}.` : !removing && targets.length > limit ? `Choose at most ${limit} ${noun}s for one change.` : choice === 'custom' && !words.trim() ? 'Say what should change.' : ''
  const needsKey = !removing && ai.connected === false && draftingReason({ syllabus, finished, connected: false, missing: true, week: item.week })
  const step = async (label, task) => {
    if (controller.current) return
    const active = new AbortController(), show = update => { if (mounted.current) update() }
    controller.current = active
    setProblem(null); setWorking(label)
    try { const done = await task(active.signal); show(done) }
    catch (failure) { show(() => setProblem(active.signal.aborted ? { text: 'Stopped. Nothing changed.' } : { text: failure.message, key: AI_PROVIDER_RECOVERY_ERRORS.has(failure.code), source: again && needsSource(failure) })) }
    finally { controller.current = null; show(() => { setWorking(''); setProgress(null) }) }
  }
  const prepare = (limited = false) => { setReview(null); return step('Preparing the change…', async signal => {
    if (!removing) await ai.check(signal)
    const show = update => { if (mounted.current && !signal.aborted) update() }
    const common = { item, syllabus, content: workspace.content, signal, onStatus: value => show(() => setWorking(value)), onProgress: value => show(() => setProgress(value)) }
    const after = place === '' ? written.length : Number(place) + 1
    const result = again ? await prepareAgain({ ...common, message: words.trim(), limited, ...(counted ? { count } : {}) })
      : adding ? await prepareChange({ ...common, change: { command: 'add', targets: [], count, ...(list === 'sections' ? { insertAt: Math.min(after, written.length) } : {}) }, message: words.trim() || (list === 'sections' ? 'Add what this topic still lacks.' : '') })
        : await prepareChange({ ...common, change: { command: removing ? 'remove' : 'rewrite', targets, ...(kind.part ? { part: kind.part } : {}) }, message: choice === 'custom' ? words.trim() : kind.message })
    return () => setReview({ entry: item, result, limited, note: changeNote(choice, list, targets, result.changed.length) })
  }) }
  const save = () => step('Saving the change…', async () => {
    await workspace.commit(value => applyChange(value, { ...review, finished }))
    addToast('Change saved as a draft. Check it before you deliver it.', 'success')
    return onSaved
  })
  const keySwitched = key => { setProblem({ text: `“${keyName(key)}” is now in use. “Prepare preview” tries again with it.`, solved: true }); focus.current?.focus() }
  const delivered = ['published', 'hidden'].includes(item.status), quizzes = review && list === 'sections' ? assessmentsOf(workspace, item) : []
  const busy = Boolean(working)
  const footer = !unavailable && <>
    <div className="generate-drafts-status">
      {busy ? <LoadingStatus label={working} /> : review ? <>
        {delivered && <p className="text-sm">{item.content.title || item.title} will be unavailable to students while you revise and check it. Recorded scores and reading history stay saved.</p>}
        {item.status === 'checked' && <p className="text-sm">It needs checking again.</p>}
        {quizzes.length > 0 && <p className="text-sm">Written from this material: {quizzes.join(', ')}. Check {quizzes.length > 1 ? 'their' : 'its'} questions after saving.</p>}
        <p className="text-sm text-muted">The text it has now is kept under Earlier versions.</p>
      </> : needsKey ? <DraftingReason reason={needsKey} /> : <p className="text-sm">{missing || (removing ? 'You see what goes before anything is saved. No AI request.' : `About ${requests} AI request${requests === 1 ? '' : 's'}. You compare before and after, and nothing is saved until you save it.`)}</p>}
      {progress && <LoadingProgress label={`${progress.accepted} of ${progress.target} questions validated`} value={progress.accepted} max={progress.target} />}
    </div>
    {review ? <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setReview(null); setProblem(null) }}>Discard</button>
      {(review.result.whole || review.result.changed.some(change => change.after !== null)) && <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void prepare(review.limited)}>Try again</button>}
      <button type="button" className="btn btn-primary" aria-busy={busy} disabled={busy || disabled} onClick={() => void save()}>{busy && <Spinner />}{review.result.whole ? 'Replace with this version' : 'Save change'}</button>
    </> : busy ? <button ref={focus} type="button" className="btn btn-secondary" onClick={() => controller.current?.abort()}>Stop</button> : <>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
      <button ref={focus} type="submit" form={formId} className="btn btn-primary" disabled={disabled || Boolean(missing || needsKey)}><Sparkles size={15} aria-hidden="true" />Prepare preview</button>
    </>}
  </>
  return <PageModal title="Change with AI" subtitle={[item.content.title || item.title, `Week ${item.week}`].join(' · ')} closeLabel="Close change with AI" closeDisabled={busy} onClose={onClose} footer={footer}>
    {problem && <div className="reader-notice"><p role={problem.solved ? 'status' : 'alert'}>{problem.text}</p>{problem.key && <SwitchKey onSwitched={keySwitched} />}{problem.source && <div className="instructor-topic-actions"><button type="button" className="btn btn-secondary btn-sm" disabled={busy || disabled} onClick={() => void prepare(true)}>Generate from what is available</button></div>}</div>}
    {unavailable ? <p>{unavailable}</p> : review ? <>
      <h3 ref={focus} tabIndex={-1} className="change-review-heading">Before and after</h3>
      <ChangePreview content={review.entry.content} result={review.result} />
    </> : <form id={formId} className="instructor-course-form" aria-label="Change with AI" onSubmit={event => { event.preventDefault(); if (!missing && !needsKey) void prepare() }}>
      <fieldset className="assessment-material-selection" disabled={busy}><legend>Change</legend>
        <div className="change-choices">{CHANGES.filter(change => !change.only || change.only === list).map(change => <label key={change.id} className="instructor-check"><input type="radio" name={`${formId}-change`} value={change.id} checked={choice === change.id} onChange={() => setChoice(change.id)} /> {change.label}</label>)}</div>
        {choice === 'custom' && <label>What should change?<textarea className="form-input" rows={3} maxLength={1000} required value={words} placeholder="For example: use an example from a small store." onChange={event => setWords(event.target.value)} /></label>}
        {counted && <label>{list === 'sections' ? 'New sections' : again ? 'Questions' : 'New questions'}<input className="form-input" type="number" min={least} max={Math.max(least, top)} step={1} required value={amount[choice]} onChange={event => setAmount(previous => ({ ...previous, [choice]: event.target.value }))} /></label>}
        {adding && list === 'sections' && <label>Where<select className="form-input" aria-label="Where" value={place} onChange={event => setPlace(event.target.value)}><option value="">At the end</option>{written.slice(0, -1).map((section, position) => <option key={position} value={position}>After section {position + 1}: {section.heading}</option>)}</select></label>}
        {(adding || again) && <label>Instructions (optional)<textarea className="form-input" rows={2} maxLength={1000} value={words} placeholder="For example: use an example from a small store." onChange={event => setWords(event.target.value)} /></label>}
        {again && <p className="text-sm text-muted">{list === 'sections' ? 'The whole text is written again from the references of the syllabus.' : 'All questions are written again from the teaching materials this assessment covers.'} Its title, files, dates and limits stay.</p>}
      </fieldset>
      {!adding && !again && <fieldset className="assessment-material-selection change-items" disabled={busy}><legend>{list === 'sections' ? 'Sections' : 'Questions'}</legend>
        <p className="change-items-count text-sm text-muted"><span role="status">{targets.length} of {written.length} chosen</span>{targets.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChosen([])}>Clear</button>}</p>
        <ul>{written.map((entry, position) => <li key={entry.id || position}><label className="instructor-check"><input type="checkbox" checked={chosen.includes(position)} onChange={event => setChosen(previous => event.target.checked ? [...previous, position] : previous.filter(value => value !== position))} />
          <span><strong>{list === 'sections' ? 'Section' : 'Question'} {position + 1}</strong><span className="text-sm text-muted">{shorten(plain(list === 'sections' ? `${entry.heading}: ${entry.body}` : entry.text))}</span></span></label></li>)}</ul>
      </fieldset>}
    </form>}
  </PageModal>
}
