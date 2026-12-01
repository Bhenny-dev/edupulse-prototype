import type { AcademicData, Publication } from '../components/academic/academicData'
import { studentRecorded } from '../components/academic/monitoringModel'
import { isDelivered, recordsNow } from '../components/academic/studentProgress'

export function streamParticipation(data: AcademicData, block = '') {
  const members = new Map<string, Set<string>>()
  for (const row of data.enrollments) {
    if (row.suspended) continue
    const students = members.get(row.course_id) || new Set<string>()
    students.add(row.student_email.toLowerCase())
    members.set(row.course_id, students)
  }
  const publications = new Map(data.publications.map(item => [item.id, item]))
  const completed = new Map<string, Set<string>>()
  const record = (row: AcademicData['accesses'][number] | AcademicData['attempts'][number]) => {
    const item = publications.get(row.publication_id)
    const email = row.student_email?.toLowerCase()
    if (!item || !email || !studentRecorded(row) || !members.get(item.course_id)?.has(email)) return
    if ('source_version' in row && String(row.source_version) !== String(item.source_version)) return
    const students = completed.get(item.id) || new Set<string>()
    students.add(email)
    completed.set(item.id, students)
  }
  data.accesses.filter(row => publications.get(row.publication_id)?.type !== 'assessment').forEach(record)
  data.attempts.filter(row => publications.get(row.publication_id)?.type === 'assessment').forEach(record)
  const fileCounts = new Map(data.submissionParticipation?.filter(item => item.block === block.trim().toLowerCase()).map(item => [item.publication_id, item.completed]))
  const now = recordsNow(data)
  return (item: Publication, blockOpening?: string | null) => {
    const effective = blockOpening && item.delivery_mode === 'block_schedule' ? { ...item, delivery_open_at: blockOpening } : item
    if (item.content?.fileAssessment && !data.submissionParticipation) return null
    return isDelivered(effective, now) ? {
      expected: members.get(item.course_id)?.size || 0,
      completed: (item.content?.fileAssessment ? fileCounts.get(item.id) : completed.get(item.id)?.size) || 0,
    } : null
  }
}
