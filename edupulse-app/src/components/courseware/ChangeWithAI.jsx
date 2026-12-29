import { useEffect, useId, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useWorkspace } from '../../context/WorkspaceContext'
import { useToast } from '../../context/ToastContext'
import { AI_PROVIDER_RECOVERY_ERRORS } from '../../lib/aiProviderRecovery'
import { keyName } from '../../lib/savedKeys'
import { applyChange, assessmentsOf, CHANGE_LIMIT, changeList, changeNote, CHANGES, NOTHING_WRITTEN, prepareChange } from '../../utils/contentChange'
import { draftingReason } from '../../utils/draftingReason'
import { SwitchKey } from '../ai/SavedKeyMenu'
import useAIStatus from '../ai/useAIStatus'
import { LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import PageModal from '../ui/PageModal'
import ChangePreview from './ChangePreview'
import DraftingReason from './DraftingReason'
import './change-with-ai.css'

const plain = text => String(text || '').replace(/[#*_`>|]+/g, ' ').replace(/\s+/g, ' ').trim()
const shorten = text => text.length > 140 ? `${text.slice(0, 140).trimEnd()}…` : text

/** Corrects, rewrites or removes chosen questions or sections of one item. The instructor compares before and after; only "Save change" saves. */
export default function ChangeWithAI({ item, syllabus, finished, locked = '', disabled = false, onClose, onSaved }) {
  const workspace = useWorkspace(), ai = useAIStatus(), { addToast } = useToast()
  const list = changeList(item.content), written = list ? item.content[list] : [], noun = list === 'sections' ? 'section' : 'question'
  const [chosen, setChosen] = useState([]), [choice, setChoice] = useState('correct'), [words, setWords] = useState('')
  const [working, setWorking] = useState(''), [review, setReview] = useState(null), [problem, setProblem] = useState(null)
  const formId = useId(), focus = useRef(null), controller = useRef(null), mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort() } }, [])
  // The button that started a step goes with it, so the keyboard continues at what took its place.
  const stage = working ? 'working' : review ? 'review' : 'choose', seen = useRef(stage)
  useEffect(() => { if (seen.current !== stage) { seen.current = stage; focus.current?.focus() } }, [stage])
  const kind = CHANGES.find(change => change.id === choice), targets = chosen.filter(position => written[position]).sort((a, b) => a - b)
  const removing = choice === 'remove', limit = CHANGE_LIMIT[list], unavailable = locked || (list ? '' : NOTHING_WRITTEN)
  const missing = !targets.length ? `Choose at least one ${noun}.` : !removing && targets.length > limit ? `Choose at most ${limit} ${noun}s for one change.` : choice === 'custom' && !words.trim() ? 'Say what should change.' : ''
  const needsKey = !removing && ai.connected === false && draftingReason({ syllabus, finished, connected: false, missing: true, week: item.week })
  const step = async (label, task) => {
    if (controller.current) return
    const active = new AbortController(), show = update => { if (mounted.current) update() }
    controller.current = active
    setProblem(null); setWorking(label)
    try { const done = await task(active.signal); show(done) }
    catch (failure) { show(() => setProblem(active.signal.aborted ? { text: 'Stopped. Nothing changed.' } : { text: failure.message, key: AI_PROVIDER_RECOVERY_ERRORS.has(failure.code) })) }
    finally { controller.current = null; show(() => setWorking('')) }
  }
  const prepare = () => { setReview(null); return step('Preparing the change…', async signal => {
    if (!removing) await ai.check(signal)
    const result = await prepareChange({ item, syllabus, content: workspace.content, change: { command: removing ? 'remove' : 'rewrite', targets, ...(kind.part ? { part: kind.part } : {}) }, message: choice === 'custom' ? words.trim() : kind.message, signal })
    return () => setReview({ entry: item, result, note: changeNote(choice, list, targets) })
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
      </> : needsKey ? <DraftingReason reason={needsKey} /> : <p className="text-sm">{missing || (removing ? 'You see what goes before anything is saved.' : 'You compare before and after. Nothing is saved until you save it.')}</p>}
    </div>
    {review ? <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setReview(null); setProblem(null) }}>Discard</button>
      {!review.result.changed.every(change => change.after === null) && <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void prepare()}>Try again</button>}
      <button type="button" className="btn btn-primary" aria-busy={busy} disabled={busy || disabled} onClick={() => void save()}>{busy && <Spinner />}Save change</button>
    </> : busy ? <button ref={focus} type="button" className="btn btn-secondary" onClick={() => controller.current?.abort()}>Stop</button> : <>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
      <button ref={focus} type="submit" form={formId} className="btn btn-primary" disabled={disabled || Boolean(missing || needsKey)}><Sparkles size={15} aria-hidden="true" />Prepare preview</button>
    </>}
  </>
  return <PageModal title="Change with AI" subtitle={[item.content.title || item.title, `Week ${item.week}`].join(' · ')} closeLabel="Close change with AI" closeDisabled={busy} onClose={onClose} footer={footer}>
    {problem && <div className="reader-notice"><p role={problem.solved ? 'status' : 'alert'}>{problem.text}</p>{problem.key && <SwitchKey onSwitched={keySwitched} />}</div>}
    {unavailable ? <p>{unavailable}</p> : review ? <>
      <h3 ref={focus} tabIndex={-1} className="change-review-heading">Before and after</h3>
      <ChangePreview content={review.entry.content} result={review.result} />
    </> : <form id={formId} className="instructor-course-form" aria-label="Change with AI" onSubmit={event => { event.preventDefault(); if (!missing && !needsKey) void prepare() }}>
      <fieldset className="assessment-material-selection" disabled={busy}><legend>Change</legend>
        <div className="change-choices">{CHANGES.filter(change => !change.only || change.only === list).map(change => <label key={change.id} className="instructor-check"><input type="radio" name={`${formId}-change`} value={change.id} checked={choice === change.id} onChange={() => setChoice(change.id)} /> {change.label}</label>)}</div>
        {choice === 'custom' && <label>What should change?<textarea className="form-input" rows={3} maxLength={1000} required value={words} placeholder="For example: use an example from a small store." onChange={event => setWords(event.target.value)} /></label>}
      </fieldset>
      <fieldset className="assessment-material-selection change-items" disabled={busy}><legend>{list === 'sections' ? 'Sections' : 'Questions'}</legend>
        <p className="change-items-count text-sm text-muted"><span role="status">{targets.length} of {written.length} chosen</span>{targets.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChosen([])}>Clear</button>}</p>
        <ul>{written.map((entry, position) => <li key={entry.id || position}><label className="instructor-check"><input type="checkbox" checked={chosen.includes(position)} onChange={event => setChosen(previous => event.target.checked ? [...previous, position] : previous.filter(value => value !== position))} />
          <span><strong>{list === 'sections' ? 'Section' : 'Question'} {position + 1}</strong><span className="text-sm text-muted">{shorten(plain(list === 'sections' ? `${entry.heading}: ${entry.body}` : entry.text))}</span></span></label></li>)}</ul>
      </fieldset>
    </form>}
  </PageModal>
}
