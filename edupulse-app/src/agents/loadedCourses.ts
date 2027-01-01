import type { AcademicData } from '../components/academic/academicData'
import { approvedSyllabusForCourse, instructorCourses, syllabusForCourse, type InstructorCourse } from '../utils/instructorCourses'
import { recordsForLoadTerm } from '../utils/loadTerms'

type Syllabus = Parameters<typeof approvedSyllabusForCourse>[0][number]
export type LoadedCourse<T extends Syllabus = Syllabus> = InstructorCourse & { syllabus: T | null }

/** The courses the Dean loaded for this instructor in one term, each with the syllabus its class uses. */
export function loadedCourses<T extends Syllabus>(data: AcademicData, instructorId: string, term: string, syllabi: T[]): LoadedCourse<T>[] {
  return instructorCourses(recordsForLoadTerm(data, term), instructorId, syllabi).map(course => ({ ...course, syllabus: approvedSyllabusForCourse(syllabi, course) || syllabusForCourse(syllabi, course) || null }))
}

/** The class an address such as `?course=IT%20204~2026-2027~2nd%20Semester` or `?course=<syllabus id>` has open. */
export const openCourse = <T extends Syllabus>(courses: LoadedCourse<T>[], id: string | null) => id ? courses.find(course => course.id === id) || courses.find(course => course.id.split('~').slice(0, 3).join('~') === id || course.courseIds.includes(id) || course.syllabus?.id === id) || null : null
