/** Route signed-in instructors to the assigned-class workflow while keeping the public sample preview separate. */
/** @param {{authenticated?: boolean, role?: string} | null | undefined} user @param {string} syllabusId @param {string | number} week */
export function coursewareReviewPath(user, syllabusId, week) {
  const query = new URLSearchParams({ course: syllabusId, week: String(week) })
  if (user?.authenticated && user.role === 'instructor') query.set('tab', 'drafting')
  return `${user?.authenticated && user.role === 'instructor' ? '/dashboard' : '/courseware'}?${query}`
}

/** Upgrade legacy Courseware links only for signed-in instructors; student and preview links keep their existing route. */
/** @param {string} path @param {{authenticated?: boolean, role?: string} | null | undefined} user */
export function resolveInstructorCoursewarePath(path, user) {
  if (!user?.authenticated || user.role !== 'instructor') return path
  const url = new URL(path, 'https://edupulse.invalid')
  if (url.origin !== 'https://edupulse.invalid' || url.pathname !== '/courseware') return path
  const query = new URLSearchParams(url.search)
  if (!query.has('course')) return '/dashboard'
  query.set('tab', 'drafting')
  query.delete('view')
  return `/dashboard?${query}`
}
