import { LoadingStatus } from '../ui/LoadingFeedback'
import { useAcademicRecords } from '../../context/AcademicContext'

/** Shown in place of student activity that has not arrived, so an unread class never looks like one with no submissions. */
export default function ClassActivityStatus() {
  const { activityCurrent, classError, retryClass } = useAcademicRecords()
  if (activityCurrent) return null
  return classError
    ? <p role="alert">{classError} <button type="button" className="btn btn-secondary btn-sm" onClick={retryClass}>Retry loading student activity</button></p>
    : <LoadingStatus label="Loading student activity..." />
}
