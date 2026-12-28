import { useEffect, useMemo, useState } from 'react'
import { aiRequest } from '../../lib/aiClient'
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
  const { loaded, data, managementView } = useAcademicRecords(), { writable } = useAcademicTerm()
  const lists = attachments.map(item => `${item.classList.label} (${item.roster.students.length} enrolled)`).join(', ')
  return <section className="pulse-action" aria-label="Registrar class lists">
    <p>{attachments.length === 1 ? 'This is a registrar class list' : 'These are registrar class lists'}: {lists}. Review the block matches before adding students.</p>
    {writable && loaded && (data.directory || ['schedule', 'delivery', 'performance', 'rosters'].includes(managementView)) ? <button className="btn btn-primary btn-sm" onClick={() => onReview(attachments.map(item => ({ name: item.fileName, report: item.classList })))}>Review block matches</button>
      : <p className="pulse-action-note">{writable ? 'Open an authorized Dean or Program Coordinator view to review block matches.' : 'Choose the current or next semester to add class lists.'}</p>}
    {notice && <p role="status">{notice.text}</p>}
  </section>
}

export default function PulseClassListImport({ files, onFiles, onClose, onSaved }) {
  const records = useAcademicRecords(), { term, writable, semester, academicYear } = useAcademicTerm()
  const needsReviewData = ['schedule', 'delivery', 'performance', 'rosters'].includes(records.managementView)
  const [review, setReview] = useState(null), [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!needsReviewData || !writable || !files.length) return
    const controller = new AbortController()
    setReview(null)
    queueMicrotask(() => {
      if (controller.signal.aborted) return
      void aiRequest('academic', 'GET', undefined, controller.signal, {headers:{'X-EduPulse-Management-Term':term}})
        .then(data => {
          if (!data.directory) throw new Error(data.directoryError || 'Student accounts could not be verified.')
          if (!controller.signal.aborted) setReview({ term, data })
        })
        .catch(error => { if (!controller.signal.aborted) setReview({ term, error: error.message }) })
    })
    return () => controller.abort()
  }, [needsReviewData, writable, files.length, term, retry])
  const allData = needsReviewData && review?.term === term && review.data ? review.data : records.data
  const data = useMemo(() => recordsForLoadTerm(allData, term), [allData, term])
  const students = useMemo(() => deanDirectory(data, deanRecords(data)).students, [data])
  const action = useDeanAction()
  if (!writable || (!needsReviewData && (!records.loaded || !allData.directory))) return null
  if (!files.length) return <DeanDialog title="Class lists" onClose={onClose}>
    <p>Choose the registrar class list files again to review their block matches.</p>
    <UploadButton label="Upload class lists" onFiles={onFiles} />
  </DeanDialog>
  if (needsReviewData && !allData.directory) return <DeanDialog title="Class lists" onClose={onClose}>
    {review?.term === term && review.error ? <>
      <p role="alert">{review.error}</p>
      <button type="button" className="btn btn-secondary" onClick={() => setRetry(value => value + 1)}>Retry loading block matches</button>
    </> : <p role="status">Loading block matches…</p>}
  </DeanDialog>
  return <DeanClassListImport files={files} data={data} students={students} action={{ ...action, setNotice: onSaved }} term={{ semester, academicYear }} onClose={onClose} />
}
