import { useEffect, useRef } from 'react'
import { ClipboardCheck, ExternalLink } from 'lucide-react'
import { COMMAND_NAMES } from '../../agents/classProposals'
import { sourceCount } from '../../lib/rag/draftPassages'
import { deliveryLine, lateOpening, weekDeliveries } from '../../utils/blockCalendar'
import { addTeachingWeek, checkItem, deliverItem, deliveryScheduled, hideItem, removeDraftItem, reviseItem, setDelivery } from '../../utils/classItems'
import { classStep, settingChanges } from '../../utils/classSteps'
import { Spinner } from '../ui/LoadingFeedback'
import { Done } from './ActionParts'
import { useCardState } from './cardState'
import useClassRecords from './useClassRecords'

const SAVED = {
  check: 'Marked checked.', deliver: 'Checked course content delivered using the block-section schedules.', hide: 'Item removed from delivery.',
  revise: 'Draft revision prepared. Review and check it before delivering again.', 'remove-draft': 'Draft removed.', settings: 'Delivery settings saved.',
}
/** The first sentence of an announcement is its title until the instructor writes another one. */
const firstSentence = text => { const line = text.split(/(?<=[.!?])\s|\n/)[0].replace(/[.!]$/, ''); return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line }

/** One question about a class command, with an answer on each button. */
export function ClassChoices({ proposal, ctx }) {
  return <section className="pulse-action" aria-label="Class command">
    <p>{proposal.text}</p>
    <div className="ai-actions">{proposal.choices.map(choice => <button key={choice.label} type="button" className="btn btn-secondary btn-sm" onClick={() => choice.path ? ctx.navigate(choice.path) : ctx.choose(choice.message || proposal.message, choice)}>{choice.label}</button>)}</div>
  </section>
}

/** What a class command will change, read from the current records. Only its button saves, through the same actions as the class page. */
export default function ClassCommandCard({ proposal, ctx }) {
  const { workspace, academic, course, syllabus, item, finished, calendar, page, place, missing } = useClassRecords(proposal, ctx.userId), { data } = academic
  const { command } = proposal
  const [state, setState, readState] = useCardState(proposal, { status: 'pending', said: '', title: firstSentence(proposal.body || ''), body: proposal.body || '', block: proposal.block || '', topic: proposal.topic || '', ilos: '', week: proposal.week || '' })
  const { said } = state, set = (key, value) => setState({ [key]: value })
  const button = useRef(null)
  // After a first step the same card goes on, so the keyboard continues at its next button.
  const seen = useRef(said)
  useEffect(() => { if (said !== seen.current) { seen.current = said; button.current?.focus() } }, [said])
  const taken = syllabus?.courseOutline || [], free = Array.from({ length: 52 }, (_, index) => index + 1).filter(week => !taken.some(row => row.week === week) && !finished.has(week))
  const week = free.includes(Number(state.week)) ? Number(state.week) : free[0]
  const busy = state.status === 'saving', disabled = busy || workspace.loading || workspace.saving || !course
  const label = COMMAND_NAMES[command]

  const run = async (work, receipt, first = false) => {
    if (readState().status === 'saving') return
    setState({ status: 'saving' }); ctx.finishTicket?.(proposal.ticketId, 'working')
    try {
      await work()
      if (first) setState({ status: 'pending', said: receipt.text })
      else { setState({ status: 'done', receipt }); ctx.finishTicket?.(proposal.ticketId) }
    } catch (failure) { setState({ status: 'error', message: failure.message }); ctx.finishTicket?.(proposal.ticketId, 'error') }
  }
  const save = change => async () => { await workspace.commit(change); void academic.load(true) }
  const cancel = () => { setState({ status: 'cancelled' }); ctx.finishTicket?.(proposal.ticketId, 'stopped') }

  if (state.status === 'cancelled') return <p className="pulse-action-note">Cancelled. {said ? `${said} Nothing else was changed.` : 'Nothing was changed.'}</p>
  if (state.status === 'done') return <Done actions={state.receipt.path && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(state.receipt.path)}><ExternalLink size={13} /> Open</button>}><strong>{state.receipt.name}</strong> {state.receipt.text}{proposal.more && <> Ask for the next step now.</>}</Done>

  const alerts = <>
    {said && <p role="status" className="pulse-action-note">{said}</p>}
    {state.status === 'error' && <p role="alert" className="connected-pulse-warning">{state.message}</p>}
    {proposal.more && <p className="pulse-action-note">Ask for the next step after you confirm this one.</p>}
  </>
  const confirm = (text, extra) => <button ref={button} type="submit" className="btn btn-primary btn-sm" aria-busy={busy} disabled={disabled} {...extra}>{busy && <Spinner />}{text}</button>
  const stop = <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={cancel}>Cancel</button>
  const shell = (name, onSubmit, children) => <form className="pulse-action" aria-label={label} onSubmit={event => { event.preventDefault(); if (!disabled) void onSubmit() }}>
    <header><ClipboardCheck size={15} aria-hidden="true" /><strong>{label}{name ? `: ${name}` : ''}</strong></header>{children}</form>
  if (!course) return shell('', () => {}, <><p className="pulse-action-note">{missing}</p><div className="ai-actions">{stop}</div></>)

  if (command === 'announce') {
    const post = () => run(async () => { await academic.command({ operation: 'announcement', command: { action: 'save', course_code: course.code, academic_year: course.academicYear, semester: course.semester, ...(state.block ? { block: state.block } : {}), title: state.title.trim(), body: state.body.trim(), attachments: [] } }) }, { name: state.title.trim(), text: 'Announcement posted.', path: page({ tab: 'stream', ...(state.block ? { block: state.block } : {}) }) })
    return shell(course.code, post, <>
      {course.blocks.length > 1 && <label className="form-label">For<select className="form-input" value={state.block} disabled={busy} onChange={event => set('block', event.target.value)}><option value="">All block sections</option>{course.blocks.map(block => <option key={block} value={block}>Block {block}</option>)}</select></label>}
      <label className="form-label">Title<input className="form-input" required maxLength={200} value={state.title} disabled={busy} onChange={event => set('title', event.target.value)} /></label>
      <label className="form-label">Message<textarea className="form-input" rows={4} required maxLength={5000} value={state.body} disabled={busy} onChange={event => set('body', event.target.value)} /></label>
      <p className="pulse-action-note">Students of {state.block ? `block ${state.block}` : 'every block'} see it in Stream after you confirm.</p>
      {alerts}<div className="ai-actions">{confirm('Confirm')}{stop}</div></>)
  }
  if (command === 'add-week') {
    if (!free.length) return shell(course.code, () => {}, <><p className="pulse-action-note">Every week of this teaching plan is in use or finished.</p><div className="ai-actions">{stop}</div></>)
    const add = () => run(save(value => addTeachingWeek(value, { syllabus, finished, week, sections: [{ id: crypto.randomUUID(), contents: [state.topic.trim()].filter(Boolean), ilos: state.ilos.trim(), activities: '', assessments: '', assessmentTypes: [] }] })), { name: `Week ${week}`, text: `of ${course.code} saved.`, path: page({ tab: 'drafting', week: String(week) }) })
    return shell(course.code, add, <>
      {proposal.week && !free.includes(proposal.week) && <p className="pulse-action-note">Week {proposal.week} is already in the teaching plan or finished. Choose another week.</p>}
      <div className="pulse-action-fields">
        <label className="form-label">Topic title<input className="form-input" required maxLength={2000} value={state.topic} disabled={busy} onChange={event => set('topic', event.target.value)} /></label>
        <label className="form-label">Week<select className="form-input" value={week} disabled={busy} onChange={event => set('week', event.target.value)}>{free.map(number => <option key={number} value={number}>Week {number}</option>)}</select></label>
      </div>
      <label className="form-label">Learning outcomes<textarea className="form-input" rows={2} required maxLength={5000} value={state.ilos} disabled={busy} placeholder="What students can do after this week" onChange={event => set('ilos', event.target.value)} /></label>
      {alerts}<div className="ai-actions">{confirm('Confirm')}{stop}</div></>)
  }

  const schedules = (data.deliverySchedules || []).filter(schedule => schedule.syllabus_id === syllabus?.id)
  const step = classStep(command, { item, finished, syllabusActive: syllabus?.status === 'active' && !syllabus.suspended, scheduled: Boolean(item && deliveryScheduled(item, { syllabusId: syllabus.id, course, schedules, calendar })), blocksPath: page({ view: 'blocks' }) })
  const name = item && (item.content.title || item.title)
  const actions = { check: value => checkItem(value, { entry: item }), deliver: value => deliverItem(value, { entry: item, syllabusId: syllabus.id }), hide: value => hideItem(value, { entry: item }), revise: value => reviseItem(value, { entry: item, finished }), 'remove-draft': value => removeDraftItem(value, { entry: item, finished }), settings: value => setDelivery(value, { entry: item, ...proposal.values }) }
  const submit = () => step.action && run(save(actions[step.action]), { name, text: SAVED[step.action], ...(step.action === 'remove-draft' ? {} : { path: place }) }, step.first)
  const count = item && (item.content.questions || item.content.sections || []).length, noun = item?.type === 'assessment' ? 'question' : 'section'
  const change = command === 'settings' && item && !step.first && !step.blocked ? settingChanges(item, proposal.values) : null
  const openings = item && course ? weekDeliveries(item.week, course.blocks, course.slots || {}, schedules, calendar) : []
  const opens = command === 'deliver' && item && !step.blocked && !item.releaseAt ? deliveryLine(openings) : ''
  const release = change && ('releaseAt' in proposal.values ? proposal.values.releaseAt : item.releaseAt), late = change && !release ? lateOpening(proposal.values.dueAt, openings) : ''
  return shell(name || '', submit, <>
    {item && <p className="pulse-action-note">{course.code} · Week {item.week} · {item.type === 'assessment' ? 'Assessment' : 'Teaching material'}{command === 'check' && count ? ` · ${count} ${noun}${count === 1 ? '' : 's'}` : ''}</p>}
    {command === 'check' && !step.blocked && count > 0 && <p className="pulse-action-note">{sourceCount(item.content) || `No source was recorded for its ${noun}s.`}</p>}
    {step.blocked && <p>{step.blocked}</p>}
    {step.notes?.map(note => <p key={note}>{note}</p>)}
    {opens && <p className="pulse-action-note">{opens}</p>}
    {change && <><ul className="pulse-action-values">{change.rows.map(row => <li key={row.label}><strong>{row.label}</strong> <span>{row.from}</span> <span aria-hidden="true">→</span> <span className="sr-only">to</span> <strong>{row.to}</strong></li>)}</ul>{late && <p role="note" className="connected-pulse-warning">{late}</p>}{change.notes.map(note => <p key={note} className="pulse-action-note">{note}</p>)}</>}
    {alerts}
    <div className="ai-actions">
      {step.action && confirm(step.button)}
      {step.open && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(step.open.path)}><ExternalLink size={13} /> {step.open.label}</button>}
      {step.blocked && item && !step.open && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctx.navigate(place)}><ExternalLink size={13} /> Open</button>}
      {stop}
    </div>
  </>)
}
