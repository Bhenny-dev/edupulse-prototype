// View models for the account role dashboards. Signed-in accounts render the
// same dashboard components as the preview personas (see dashboardPreview.js),
// filled from their authorized academic records and their own workspace.
// Account models never fall back to a sample value; a missing record stays empty.
import type { AcademicData, Course } from '../components/academic/academicData'
import { currentAttempts, percent, studentAttempt, topicSummary } from '../components/academic/academicData'
import { pendingReminders, recordsNow } from '../components/academic/studentProgress'

type BlockInfo = { block?: string; yearLevel?: string | number; students?: number; adviser?: string }
type AccountCourse = Course & { block_info?: BlockInfo[] }

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export const shortLabel = (text: string) => (text.length > 14 ? `${text.slice(0, 13)}…` : text)
const courses = (data: AcademicData) => data.courses as AccountCourse[]

export function accountStudentModel(data: AcademicData, user?: { email?: string } | null, now = recordsNow(data)) {
  const email = user?.email?.toLowerCase()
  const assigned=data.assignedCourses||[]
  const assignedCourses=[...data.courses,...assigned.filter(item=>!data.courses.some(course=>course.id===item.id))]
  const marked = currentAttempts(data).filter(a => (!email || a.student_email?.toLowerCase() === email) && a.grading_status !== 'pending_review' && a.max_score > 0)
  const publicationOf = (id: string) => data.publications.find(p => p.id === id)
  const released = data.publications.filter(p => p.active && (!p.release_at || new Date(p.release_at).getTime() <= now))
  const pending = pendingReminders(data, now, email)
  const total = marked.reduce((sum, a) => ({ score: sum.score + a.score, max: sum.max + a.max_score }), { score: 0, max: 0 })
  const enrollment = data.enrollments.find(e => e.block_section)
  const info = enrollment && courses(data).flatMap(c=>c.block_info||[]).find(b => b.block === enrollment.block_section)
  const year = parseInt(String(enrollment?.year_level||assigned.find(c=>c.id===enrollment?.course_id)?.year_level||info?.yearLevel||''), 10)
  const code = (id: string) => data.courses.find(c => c.id === id)?.course_code || 'Course'
  return {
    kpis: {
      enrolled: assignedCourses.length,
      average: marked.length ? percent(total.score, total.max) : null,
      mastered: topicSummary(data, email).filter(t => t.value >= 75).length,
      pending: pending.length,
    },
    // Most urgent first: missed (red), due within 3 Manila days (orange), then delivered and waiting (blue).
    reminders: pending.slice(0, 6),
    block: data.homeBlock ? {code:data.homeBlock.code,year:`Year ${data.homeBlock.year_level}`,students:data.homeBlock.students,adviser:info?.adviser||'Not recorded'} : enrollment ? {
      code: enrollment.block_section,
      year: year ? `Year ${year}` : 'Not recorded',
      students: info?.students ?? 'Not recorded',
      adviser: info?.adviser || 'Not recorded',
    } : null,
    courses: assignedCourses.map(course => {
      const latest = marked.filter(a => publicationOf(a.publication_id)?.course_id === course.id).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0]
      const membership=assigned.find(c=>c.id===course.id)
      return { id:course.id,code: course.course_code, title: course.course_title || course.course_code, available:course.active&&!membership?.suspended,suspended:membership?.suspended,score: latest ? percent(latest.score, latest.max_score) : null }
    }),
    sources: data.courses.map(course => ({
      code: course.course_code,
      items: (course.source_links || []).filter(link => typeof link === 'string' && /^https?:\/\//i.test(link)).map(link => ({ id: link, label: link.replace(/^https?:\/\//i, ''), href: link })),
    })),
    trend: [...marked].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)).map(a => ({ week: `W${publicationOf(a.publication_id)?.week ?? '?'}`, score: percent(a.score, a.max_score) })),
    trendDomain: [0, 100],
    upcoming: released.filter(p => (p.type === 'activity' || p.type === 'assessment' && !studentAttempt(data,p,email)) && p.due_at && new Date(p.due_at).getTime() > now).sort((a, b) => String(a.due_at).localeCompare(String(b.due_at)))
      .map(p => ({ id: p.id, title: p.title, course: code(p.course_id), due: new Date(p.due_at as string).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), type: p.type === 'activity' ? 'Activity' : 'Assessment' })),
  }
}
