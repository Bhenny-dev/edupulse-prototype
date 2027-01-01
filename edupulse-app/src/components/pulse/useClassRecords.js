import { useMemo } from 'react'
import { loadedCourses } from '../../agents/loadedCourses'
import { useAcademicRecords } from '../../context/AcademicContext'
import { useWorkspace } from '../../context/WorkspaceContext'
import { termCalendar } from '../../utils/blockCalendar'
import { courseFinishedWeeks, NO_FINISHED_WEEKS } from '../../utils/finishedWeeks'
import { weekTopics } from '../../utils/instructorCourses'

/** The class and the saved item a class card names, read from the current records each time the card is shown. */
export default function useClassRecords(proposal, userId) {
  const workspace = useWorkspace(), academic = useAcademicRecords(), { data } = academic
  const course = useMemo(() => loadedCourses(data, userId, proposal.term, workspace.syllabi).find(entry => entry.id === proposal.classId), [data, userId, proposal.term, proposal.classId, workspace.syllabi])
  const syllabus = course?.syllabus, saved = proposal.itemId ? workspace.content[proposal.itemId] : null
  const item = useMemo(() => saved && saved.syllabusId === syllabus?.id ? { ...saved, id: proposal.itemId } : undefined, [saved, syllabus?.id, proposal.itemId])
  const page = query => `/dashboard?${new URLSearchParams({ course: proposal.classId, term: proposal.term, ...query })}`
  const topic = item && weekTopics(syllabus.courseOutline.find(row => row.week === item.week) || { week: item.week, contents: [] }).find(entry => entry.id === item.content.courseTopicId)
  return {
    workspace, academic, course, syllabus, item, page,
    finished: course ? courseFinishedWeeks(data, course, syllabus?.id) : NO_FINISHED_WEEKS,
    calendar: course ? termCalendar(data.institutional, course.semester, course.academicYear) : null,
    /** Where the item is on the class page. */
    place: item && page({ tab: 'drafting', week: String(item.week), ...(topic ? { focusTopic: topic.id } : {}) }),
    missing: academic.loaded ? 'This class is no longer in your teaching load.' : 'Reading your classes…',
  }
}
