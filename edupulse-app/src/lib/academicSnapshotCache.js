const CACHE_PREFIX = 'edupulse-academic-snapshot:v2:'
const LEGACY_CACHE_PREFIX = 'edupulse-academic-snapshot:v1:'
export const ACADEMIC_CACHE_SCOPE = 'authorized-full-projection'
const CACHE_MAX_AGE = 5 * 60 * 1000

/** @param {{id?: string|number, accountId?: string|number, supportActor?: string|number, supportSubject?: string|number}|null|undefined} user
 *  @param {string|null|undefined} role
 *  @returns {string|null} A cache key scoped to one actor, verified subject, role and API projection.
 */
export function academicCacheKey(user, role) {
  const actorId = user?.supportActor || user?.accountId || user?.id
  const subjectId = user?.supportSubject || user?.id
  if (!actorId || !subjectId || !role || (user?.supportSubject && String(user.supportSubject) !== String(user.id))) return null
  return `${CACHE_PREFIX}${encodeURIComponent(actorId)}:${encodeURIComponent(subjectId)}:${encodeURIComponent(role)}:${ACADEMIC_CACHE_SCOPE}`
}

/** @param {string|null|undefined} cacheKey @param {number} [now] */
export function readAcademicCache(cacheKey, now = Date.now()) {
  if (!cacheKey) return null
  try {
    const raw = sessionStorage.getItem(cacheKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const age = now - parsed?.savedAt
    if (parsed?.cacheKey !== cacheKey || parsed?.scope !== ACADEMIC_CACHE_SCOPE || !Number.isFinite(parsed?.savedAt) || age < 0 || age > CACHE_MAX_AGE || !parsed?.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) return null
    return parsed.data
  } catch {
    return null
  }
}

/** @param {string|null|undefined} cacheKey @param {object} data @param {number} [now] */
export function writeAcademicCache(cacheKey, data, now = Date.now()) {
  if (!cacheKey) return
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ cacheKey, scope: ACADEMIC_CACHE_SCOPE, savedAt: now, data }))
  } catch {
    // Storage can be unavailable or full; the live request remains authoritative.
  }
}

/** @param {string|null|undefined} cacheKey */
export function clearAcademicCache(cacheKey) {
  if (!cacheKey) return
  try {
    sessionStorage.removeItem(cacheKey)
  } catch {
    // Ignore storage failures.
  }
}

export function clearAllAcademicCaches() {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index)
      if (key?.startsWith(CACHE_PREFIX) || key?.startsWith(LEGACY_CACHE_PREFIX)) sessionStorage.removeItem(key)
    }
  } catch {
    // Ignore storage failures.
  }
}

export function clearLegacyAcademicCaches() {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index)
      if (key?.startsWith(LEGACY_CACHE_PREFIX)) sessionStorage.removeItem(key)
    }
  } catch {
    // Ignore storage failures.
  }
}
