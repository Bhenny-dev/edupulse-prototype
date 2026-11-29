import { useState } from 'react'
import { Clock } from 'lucide-react'
import { scheduleHours } from '../../utils/teachingLoad'
import { DeanDialog } from './DeanCommon'
import { Spinner } from '../ui/LoadingFeedback'

export default function DeanBlockMeetingDialog({ load, section, action, onClose }) {
  const [version] = useState(section.updatedAt)
  const [fields, setFields] = useState(() => section.slots[0] || { index: 0, days: '', time: '', room: '' })
  const [problem, setProblem] = useState('')
  const label = `${load.code} ${section.block}`
  const change = (name, value) => setFields(previous => ({ ...previous, [name]: value }))

  async function save(event) {
    event.preventDefault()
    if (scheduleHours(fields.time, fields.days) === null) return setProblem('Enter meeting days and a valid start and end time.')
    setProblem('')
    const result = await action.run('Saving class meeting', {
      action: 'block.schedule', key: section.key, slot: fields.index, expected_instructor: load.instructorId,
      expected_updated_at: version, days: fields.days, time: fields.time, room: fields.room,
    }, () => ({ text: `Class meeting saved for ${label}.` }))
    if (result) onClose()
  }

  return <DeanDialog title={`Edit class meeting for ${label}`} subtitle={`${load.instructorName} · ${load.semester} · ${load.academicYear}`} icon={Clock} size="narrow" onClose={onClose}
    footer={<><button type="button" className="btn btn-secondary" onClick={onClose} disabled={Boolean(action.busy)}>Cancel</button><button form="dean-meeting-form" type="submit" className="btn btn-primary" aria-busy={Boolean(action.busy)} disabled={Boolean(action.busy)}>{Boolean(action.busy) && <Spinner />}Save meeting</button></>}>
    <form id="dean-meeting-form" className="dean-form" onSubmit={save}>
      {(problem || action.error) && <p role="alert" className="connected-pulse-warning">{problem || action.error}</p>}
      {section.slots.length > 1 && <label className="dean-field">Meeting to edit<select className="form-select" value={fields.index} onChange={event => { setProblem(''); action.setError(''); setFields(section.slots.find(slot => slot.index === Number(event.target.value))) }}>
        {section.slots.map(slot => <option key={slot.index} value={slot.index}>{[slot.days, slot.time, slot.room].filter(Boolean).join(' · ')}</option>)}
      </select></label>}
      <label className="dean-field">Meeting days<input className="form-input" required maxLength={80} value={fields.days} placeholder="TTH" onChange={event => change('days', event.target.value)} /></label>
      <label className="dean-field">Start and end time<input className="form-input" required maxLength={150} value={fields.time} placeholder="7:30 AM - 10:00 AM" onChange={event => change('time', event.target.value)} /></label>
      <label className="dean-field">Room (optional)<input className="form-input" maxLength={150} value={fields.room} onChange={event => change('room', event.target.value)} /></label>
      <p className="text-sm text-muted">Choose a time without overlap. A class can start when another ends.</p>
    </form>
  </DeanDialog>
}
