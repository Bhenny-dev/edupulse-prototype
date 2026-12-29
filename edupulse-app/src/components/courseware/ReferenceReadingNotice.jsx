import { BookOpen } from 'lucide-react'
import { LoadingStatus } from '../ui/LoadingFeedback'
import { readingLabel } from '../../lib/rag/syllabusReferences'

const GROUPS = [['readable', 'Can be read'], ['listings', 'Book listings without text'], ['unopened', 'Could not be opened']]

export function ReferenceReportNames({ report }) {
  return <details><summary>Show the references</summary><dl className="reference-report">{GROUPS.filter(([key]) => report[key].length).map(([key, label]) => <div key={key}><dt>{label}</dt>{report[key].map((title, index) => <dd key={index}>{title}</dd>)}</div>)}</dl></details>
}

/** What came of reading a syllabus's references: progress first, then how many can be read, with their names. */
export default function ReferenceReadingNotice({ reading, onOpen }) {
  if (!reading) return null
  return <section className="card mb-16 reference-reading" aria-label="Syllabus references"><div className="card-body">
    {reading.state === 'reading' ? <LoadingStatus label={readingLabel(reading)} />
      : <p role="status">{reading.state === 'done' ? reading.report.text : reading.message}</p>}
    {reading.state === 'done' && <ReferenceReportNames report={reading.report} />}
    {reading.state !== 'reading' && onOpen && <button type="button" className="btn btn-secondary btn-sm" onClick={onOpen}><BookOpen size={15} aria-hidden="true" /> Open references</button>}
  </div></section>
}
