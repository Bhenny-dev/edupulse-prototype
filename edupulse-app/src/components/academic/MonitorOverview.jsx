import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Panel, Table, CsvButton } from './AcademicUI'
import { percent } from './academicData'
import { deliveryProgressRows } from './deliveryOversight'
import './delivery-progress.css'

const headers = ['Course', 'Assessments taken', 'Materials accessed', 'Overall course progress']
const label = ({completed, expected}) => expected ? `${completed} of ${expected}` : 'No eligible activity'
function Progress({value, name, available}) {
  if (!available) return <span className="text-muted" aria-label="Unavailable">—</span>
  if (!value.expected) return <span className="text-muted">{label(value)}</span>
  return <div className="delivery-progress-meter">
    <div><strong>{percent(value.completed, value.expected)}%</strong><span>{label(value)}</span></div>
    <progress value={value.completed} max={value.expected} aria-label={name} />
  </div>
}

export default function MonitorOverview({data,term}) {
  const [params, setParams] = useSearchParams()
  const search = params.get('q') || ''
  const available = Array.isArray(data.deliveryParticipation)
  const instructor = params.get('instructor')
  const courses = useMemo(() => deliveryProgressRows(data, instructor, term), [data, instructor, term])
  const rows = courses.filter(row => `${row.code} ${row.title}`.toLowerCase().includes(search.trim().toLowerCase()))
  const update = (name, value) => {
    const next = new URLSearchParams(window.location.hash.split('?')[1] || '')
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next, {replace: true})
  }
  return <Panel title="Course delivery progress" actions={<CsvButton headers={headers} name="course-delivery-progress" rows={rows.map(row=>[
    `${row.code} ${row.title} (${row.term.replace('|', ' ')})`,
    ...[row.assessments, row.materials, row.overall].map(value=>available ? label(value) : 'Unavailable'),
  ])}/>}>
    <div className="academic-filters delivery-progress-filters">
      <label className="academic-filter">Search courses<input className="form-input" type="search" value={search} onChange={event=>update('q',event.target.value)} placeholder="Course code or title" /></label>
      {instructor && <button className="btn btn-secondary btn-sm" onClick={()=>update('instructor','')}>Show all instructors</button>}
    </div>
    <p className="text-sm text-muted mb-16">Overall progress combines submitted assessments and opened materials across enrolled learners.</p>
    {!available && <p role="status" className="text-sm text-muted mb-16">Participation totals are unavailable for these records.</p>}
    <Table label="Course delivery progress" headers={headers} empty={search?'No courses match your search.':'No courses are recorded for this selection.'} rows={rows.map(row=>[
      <div key={row.key} className="delivery-progress-course"><strong>{row.code}</strong><span>{row.title}</span>{row.term!=='unspecified'&&<small>{row.term.replace('|',' · ')}</small>}</div>,
      ...[row.assessments,row.materials,row.overall].map((value,index)=><Progress key={headers[index+1]} value={value} name={`${row.code} ${headers[index+1]}`} available={available}/>),
    ])} />
  </Panel>
}
