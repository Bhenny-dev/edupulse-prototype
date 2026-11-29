import { useMemo } from 'react'
import { useAcademicRecords } from '../../context/AcademicContext'
import useAcademicTerm from './useAcademicTerm'
import { recordsForLoadTerm } from '../../utils/loadTerms'
import { deanRecords, deanDirectory } from './deanRecordModel'
import { useDeanAction } from './deanActions'
import { DeanDialog, UploadButton } from './DeanCommon'
import DeanClassListImport from './DeanClassListImport'

/** Registrar class lists dropped in Pulse open the same block import as Course → Class lists: each list is matched
 *  to an assigned block section and nothing is saved until the Dean confirms. */
export function PulseClassListCard({ attachments, onReview, notice }) {
  const { loaded, data } = useAcademicRecords(), { writable } = useAcademicTerm()
  const lists = attachments.map(item => `${item.classList.label} (${item.roster.students.length} enrolled)`).join(', ')
  return <section className="pulse-action" aria-label="Registrar class lists">
    <p>{attachments.length === 1 ? 'This is a registrar class list' : 'These are registrar class lists'}: {lists}. Review the block matches before adding students.</p>
    {writable && loaded && data.directory ? <button className="btn btn-primary btn-sm" onClick={() => onReview(attachments.map(item => ({ name: item.fileName, report: item.classList })))}>Review block matches</button>
      : <p className="pulse-action-note">{writable ? 'Open an authorized Dean or Program Coordinator view to review block matches.' : 'Choose the current or next semester to add class lists.'}</p>}
    {notice && <p role="status">{notice.text}</p>}
  </section>
}

export default function PulseClassListImport({ files, onFiles, onClose, onSaved }) {
  const { data: allData, loaded } = useAcademicRecords(), { term, writable, semester, academicYear } = useAcademicTerm()
  const data = useMemo(() => recordsForLoadTerm(allData, term), [allData, term])
  const students = useMemo(() => deanDirectory(data, deanRecords(data)).students, [data])
  const action = useDeanAction()
  if (!loaded || !allData.directory || !writable) return null
  if (!files.length) return <DeanDialog title="Class lists" onClose={onClose}>
    <p>Choose the registrar class list files again to review their block matches.</p>
    <UploadButton label="Upload class lists" onFiles={onFiles} />
  </DeanDialog>
  return <DeanClassListImport files={files} data={data} students={students} action={{ ...action, setNotice: onSaved }} term={{ semester, academicYear }} onClose={onClose} />
}
