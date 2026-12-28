import type { Access, AcademicData, Attempt, Course } from '../components/academic/academicData'

/** The second attempt value and the first access value are positions in `students`. */
type AttemptEntry = [Attempt['source_version'], number, number, number, string, string | null, Attempt['topic_scores'] | null, number[] | null, boolean | null]
type AccessEntry = [number, string, boolean | null]
export type ManagementParticipation = { students: string[]; attempts: Record<string, AttemptEntry[]>; accesses: Record<string, AccessEntry[]>; questions: Record<string, { text?: unknown; topic?: unknown }[]> }

/** The Performance read groups rows by publication to stay small. The page gets the same rows as every other view. */
export function expandParticipation(records: Pick<AcademicData, 'publications'>, participation: ManagementParticipation) {
  const { students } = participation
  const attempts: Attempt[] = Object.entries(participation.attempts).flatMap(([publication_id, rows]) => rows.map(
    ([source_version, student, score, max_score, submitted_at, grading_status, topic_scores, question_scores, is_test]) =>
      ({ publication_id, source_version, student_email: students[student], score, max_score, submitted_at, grading_status: grading_status ?? undefined, topic_scores: topic_scores ?? undefined, question_scores: question_scores ?? undefined, is_test: Boolean(is_test) })))
  const accesses: Access[] = Object.entries(participation.accesses).flatMap(([publication_id, rows]) => rows.map(
    ([student, first_opened_at, is_test]) => ({ publication_id, student_email: students[student], first_opened_at, is_test: Boolean(is_test) })))
  const publications = records.publications.map(item => participation.questions[item.id] ? { ...item, content: { ...item.content, questions: participation.questions[item.id] } } : item)
  return { attempts, accesses, publications }
}

/** Weeks with outcomes and contents: listed by the compact staff read, or counted from the full outline. */
export const plannedWeeks = (course?: Pick<Course, 'outline' | 'planned_weeks'>): number[] =>
  course?.planned_weeks ?? (course?.outline || []).filter(row => row.ilos?.trim() && row.contents?.length).map(row => row.week)
export const outlineWeeks = (course: Pick<Course, 'outline' | 'outline_weeks'>) => course.outline_weeks ?? (course.outline?.length || 0)
