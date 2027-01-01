import { useEffect, useRef, useState } from 'react'
import { ExternalLink, Sparkles } from 'lucide-react'
import { COMMAND_NAMES } from '../../agents/classProposals'
import { AI_PROVIDER_RECOVERY_ERRORS } from '../../lib/aiProviderRecovery'
import { sourceCount } from '../../lib/rag/draftPassages'
import { keyName } from '../../lib/savedKeys'
import { applyChange, changeEffects, changeList, changeNote, changeRequests, NOTHING_WRITTEN, positionNames, prepareAgain, prepareChange } from '../../utils/contentChange'
import { finishedMessage, finishedReason } from '../../utils/finishedWeeks'
import { needsSource } from '../../utils/topicGeneration'
import { SwitchKey } from '../ai/SavedKeyMenu'
import useAIStatus from '../ai/useAIStatus'
import ChangePreview from '../courseware/ChangePreview'
import { LoadingProgress, LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import PageModal from '../ui/PageModal'
import { Done } from './ActionParts'
import { endWork, startWork, stopWork, useCardState } from './cardState'
import useClassRecords from './useClassRecords'

/** The same changes as "Change with AI" on the class page, asked for in a sentence: prepared here, compared here, and saved only by the card's button. */
export default function ClassChangeCard({ proposal, ctx }) {
  const { workspace, academic, course, syllabus, item, finished, place, missing } = useClassRecords(proposal, ctx.userId), ai = useAIStatus()
  const { command, change, count } = proposal, list = item && changeList(item.content)
  const again = command === 'regenerate', removing = command === 'remove-items', adding = command === 'add-items'
  // A few items are prepared at once. A longer piece of writing first says what it costs.
  const waits = again || adding && list === 'questions' && change.count > 10
  const [state, setState, readState] = useCardState(proposal, { status: 'pending', started: false })
  const { status, review, problem } = state, [comparing, setComparing] = useState(false)
  const next = useRef(null), pressed = useRef(false)
  // A pressed button goes with its step, so the keyboard continues at what took its place, unless it moved elsewhere. A step that began by itself leaves the message box alone.
  useEffect(() => { if (pressed.current && [document.body, null].includes(document.activeElement)) next.current?.focus() }, [status])

  const locked = item && finished.get(item.week), name = item && (item.content.title || item.title)
  const unavailable = !course ? missing : !item ? 'This item is no longer in the class. Ask again to choose another one.' : !list ? NOTHING_WRITTEN : locked ? `${finishedMessage([item.week])} ${finishedReason(locked)}` : ''
  const noun = list === 'sections' ? 'section' : 'question', counted = number => `${number} ${noun}${number === 1 ? '' : 's'}`
  const about = !item || !list ? '' : adding ? `${change.count} new ${noun}${change.count === 1 ? '' : 's'}` : again ? counted(list === 'questions' ? count ?? item.content[list].length : item.content[list].length) : positionNames(list, change.targets)

  const prepare = async (limited = false) => {
    if (['working', 'saving'].includes(readState().status)) return
    const signal = startWork(proposal.card), show = changes => { if (!signal.aborted) setState(changes) }
    setState({ status: 'working', started: true, label: 'Preparing the change…', progress: null, problem: null, review: null })
    try {
      if (!removing) await ai.check(signal)
      const common = { item, syllabus, content: workspace.content, signal, onStatus: label => show({ label }), onProgress: progress => show({ progress }) }
      const result = again ? await prepareAgain({ ...common, message: proposal.wish || '', limited, ...(count ? { count } : {}) })
        : await prepareChange({ ...common, change, message: command === 'change-items' ? proposal.request : proposal.wish || '' })
      signal.throwIfAborted()
      setState({ status: 'review', review: { entry: item, result, limited, note: changeNote(again ? 'again' : adding ? 'add' : removing ? 'remove' : 'custom', list, change?.targets || [], result.changed.length) } })
    } catch (failure) {
      setState({ status: 'pending', problem: signal.aborted ? { text: 'Stopped. Nothing changed.' } : { text: failure.message, key: AI_PROVIDER_RECOVERY_ERRORS.has(failure.code), source: again && needsSource(failure) } })
    } finally { endWork(proposal.card) }
  }
  const save = async () => {
    if (readState().status !== 'review') return
    setState({ status: 'saving', problem: null }); ctx.finishTicket?.(proposal.ticketId, 'working')
    try {
      await workspace.commit(value => applyChange(value, { ...review, finished }))
      void academic.load(true)
      setState({ status: 'done' }); ctx.finishTicket?.(proposal.ticketId)
    } catch (failure) { setState({ status: 'review', problem: { text: failure.message } }); ctx.finishTicket?.(proposal.ticketId, 'error') }
  }
  const cancel = () => { setState({ status: 'cancelled', review: null }); ctx.finishTicket?.(proposal.ticketId, 'stopped') }
  const press = step => () => { pressed.current = true; void step() }
  // Read from the store, not from this render: React runs the first effects twice while developing.
  const ready = !unavailable && !waits && !state.started
  useEffect(() => { if (ready && !readState().started) void prepare() }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'cancelled') return <p className="pulse-action-note">Cancelled. Nothing was changed.</p>
  if (status === 'done') return <Done actions={place && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(place)}><ExternalLink size={13} /> Open</button>}><strong>{name}</strong> Change saved as a draft. Check it before you deliver it.{proposal.more && <> Ask for the next step now.</>}</Done>
  const busy = status === 'working' || status === 'saving', whole = review?.result.whole, requests = item && list ? changeRequests(again ? 'again' : 'add', { item, syllabus, count: again ? count ?? item.content[list].length : change.count }) : 0
  const stop = <button type="button" className="btn btn-ghost btn-sm" onClick={cancel}>Cancel</button>
  const label = COMMAND_NAMES[command]
  return <section className="pulse-action pulse-change" aria-label={label}>
    <header><Sparkles size={15} aria-hidden="true" /><strong>{label}{name ? `: ${name}` : ''}</strong></header>
    {item && <p className="pulse-action-note">{course.code} · Week {item.week} · {item.type === 'assessment' ? 'Assessment' : 'Teaching material'}{about && ` · ${about}`}</p>}
    {unavailable ? <><p>{unavailable}</p><div className="ai-actions">{item && place && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(place)}><ExternalLink size={13} /> Open</button>}{stop}</div></> : <>
      {problem && <div><p role={problem.solved ? 'status' : 'alert'} className="connected-pulse-warning">{problem.text}</p>{problem.key && <SwitchKey onSwitched={key => { setState({ problem: { text: `“${keyName(key)}” is now in use. “Try again” continues with it.`, solved: true } }); next.current?.focus() }} />}</div>}
      {review && <>
        <h4 ref={status === 'review' ? next : null} tabIndex={-1}>Before and after</h4>
        {whole ? <>
          <p><strong>The new version has {counted(whole[list].length)}.</strong> {sourceCount(whole)}{sourceCount(whole) && '.'}</p>
          {review.result.notes.map(note => <p key={note} className="pulse-action-note">{note}</p>)}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setComparing(true)}>Compare before and after</button>
        </> : <ChangePreview content={review.entry.content} result={review.result} />}
        {changeEffects(workspace, review.entry).map(effect => <p key={effect}>{effect}</p>)}
        <p className="pulse-action-note">The text it has now is kept under Earlier versions.</p>
      </>}
      {proposal.more && <p className="pulse-action-note">Ask for the next step after you confirm this one.</p>}
      {status === 'pending' && !problem && waits && <p>About {requests} AI request{requests === 1 ? '' : 's'}. You compare before and after, and nothing is saved until you save it.</p>}
      {status === 'working' && <LoadingStatus label={state.label} />}
      {status === 'working' && state.progress && <LoadingProgress label={`${state.progress.accepted} of ${state.progress.target} questions validated`} value={state.progress.accepted} max={state.progress.target} />}
      {/* Each step has its own buttons: a reused one would keep the focus while it turns from Stop into Save change. */}
      <div key={status === 'working' ? 'working' : review ? 'review' : 'pending'} className="ai-actions">
        {status === 'working' ? <button ref={next} type="button" className="btn btn-secondary btn-sm" onClick={press(() => stopWork(other => other !== proposal.card))}>Stop</button>
          : review ? <>
            <button type="button" className="btn btn-primary btn-sm" aria-busy={busy} disabled={busy || workspace.loading || workspace.saving} onClick={() => void save()}>{busy && <Spinner />}{whole ? 'Replace with this version' : 'Save change'}</button>
            {!removing && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={press(() => prepare(review.limited))}>Try again</button>}
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={cancel}>Discard</button>
          </> : <>
            {problem?.source && <button type="button" className="btn btn-primary btn-sm" onClick={press(() => prepare(true))}>Generate from what is available</button>}
            <button ref={next} type="button" className={`btn btn-sm ${problem?.source ? 'btn-secondary' : 'btn-primary'}`} onClick={press(() => prepare())}>{state.started ? 'Try again' : 'Start'}</button>
            {stop}
          </>}
      </div>
    </>}
    {comparing && whole && <PageModal title="Before and after" subtitle={[name, `Week ${item.week}`].join(' · ')} closeLabel="Close before and after" onClose={() => setComparing(false)}><ChangePreview content={review.entry.content} result={review.result} /></PageModal>}
  </section>
}
