import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { useWorkspace } from './WorkspaceContext'
import { aiRequest, isReadOnlyAcademicCommand } from '../lib/aiClient'
import { CURRENT_LOAD_TERM, validLoadTerm } from '../utils/loadTerms'
import { expandParticipation } from '../utils/managementRecords'
import { academicCacheKey, clearAcademicCache, clearAllAcademicCaches, clearLegacyAcademicCaches, readAcademicCache, writeAcademicCache } from '../lib/academicSnapshotCache'

const EMPTY_ACADEMIC = { classSchedule: [], announcements: [], classCodes: [], classJoins: [], courses: [],assignedCourses:[], publications: [], deliverySchedules: [], enrollments: [], attempts: [], accesses: [],reading:[],sessions:[], institutional: [], faculty: [], events: [], notices: [] }
const AcademicContext = createContext(null)

// Load on identity entry and after this tab's confirmed mutations. Focus, timers and
// reconnects preserve the loaded snapshot; other tabs announce updates for manual refresh.

export function AcademicProvider({ children }) {
  const { user,authLoading } = useAuth()
  useEffect(() => { clearLegacyAcademicCaches() }, [])
  // A view switch preserves the surrounding chat, but never reuses another view's records.
  return <AcademicSession key={`${user?.supportActor || user?.accountId || user?.id}:${user?.supportSubject || user?.id}:${user?.role}:${!!user?.authenticated}`} user={user} authLoading={authLoading}>{children}</AcademicSession>
}

function AcademicSession({ children, user,authLoading }) {
  const workspace = useWorkspace()
  const { pathname, search } = useLocation()
  const workspaceVersion = workspace.recordsRevision ?? workspace.revision
  const currentWorkspaceVersion = useRef(workspaceVersion)
  currentWorkspaceVersion.current = workspaceVersion
  const role = user?.role
  const params = new URLSearchParams(search)
  const staffManagement = ['dean', 'associate_dean'].includes(role)
  const plainManagementHome = staffManagement && pathname === '/dashboard'
    && !['loads', 'overview', 'alerts'].includes(params.get('tab')) && !params.has('instructor') && !params.has('loads') && !params.has('item')
  const plainDelivery = staffManagement && pathname === '/syllabi-delivery' && !params.has('item') && !params.has('publication')
  const managementView = plainManagementHome ? 'home' : plainDelivery ? 'delivery' : staffManagement && pathname === '/schedule' ? 'schedule'
    // A link to one item or material needs its content, which only the full read carries.
    : !staffManagement || params.has('item') || params.has('publication') ? null
      : pathname === '/performance' && role === 'dean' ? 'performance' : pathname === '/records' && role === 'associate_dean' ? 'rosters' : 'people'
  // These views hold every term, so changing the term filter makes no request.
  const allTerms = ['people', 'rosters', 'performance'].includes(managementView)
  const selectedTerm = params.get('term') ?? workspace.viewState.get('academic-term') ?? CURRENT_LOAD_TERM
  const managementTerm = allTerms ? 'all' : managementView ? (typeof selectedTerm === 'string' && validLoadTerm(selectedTerm) ? selectedTerm : 'unspecified') : null
  // Instructor pages read the classes first and student activity for the open class only.
  const classReads = role === 'instructor' && pathname !== '/performance'
  const accountCacheKey = academicCacheKey(user, role)
  const cacheKey = accountCacheKey && managementTerm ? `${accountCacheKey}:management-${managementView}:${encodeURIComponent(managementTerm)}` : accountCacheKey && classReads ? `${accountCacheKey}:classes` : accountCacheKey
  const enabled = Boolean(!authLoading && user?.authenticated && role !== 'admin' && cacheKey)
  const currentRole = useRef(role), alive = useRef(true), request = useRef(null), channel = useRef(null)
  currentRole.current = role
  const currentCacheKey = useRef(cacheKey), currentEnabled = useRef(enabled)
  currentCacheKey.current = cacheKey; currentEnabled.current = enabled
  const timing = useRef({ invalidation: 0 })
  const [refreshAvailable,setRefreshAvailable]=useState(false)
  const seenRevision = useRef(null)
  const [snapshot, setSnapshot] = useState(() => {
    const cachedData = enabled ? readAcademicCache(cacheKey) : null
    return { cacheKey, role, data: cachedData || EMPTY_ACADEMIC, loaded: Boolean(cachedData) }
  })
  const [loading, setLoading] = useState(enabled && !snapshot.loaded), [error, setError] = useState('')
  if (snapshot.cacheKey !== cacheKey) {
    const cachedData = enabled ? readAcademicCache(cacheKey) : null
    setSnapshot({ cacheKey, role, data: cachedData || EMPTY_ACADEMIC, loaded: Boolean(cachedData) })
    setLoading(enabled)
    setError('')
  }
  const [openClasses, setOpenClasses] = useState(''), openClassesRef = useRef(''), [classError, setClassError] = useState(''), [classRetry, setClassRetry] = useState(0)
  openClassesRef.current = openClasses
  const [online, setOnline] = useState(navigator.onLine !== false)
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current?.controller.abort() } }, [])

  const load = useCallback((invalidate = false) => {
    if (!enabled || !cacheKey || !alive.current || currentRole.current !== role || currentCacheKey.current !== cacheKey || navigator.onLine === false) return Promise.resolve()
    if (invalidate === true) timing.current.invalidation++
    if (request.current?.cacheKey === cacheKey) return request.current.promise
    request.current?.controller.abort()
    const controller = new AbortController(), entry = { role, cacheKey, controller, promise: null }
    request.current = entry
    setLoading(true); setError('')
    const valid = () => alive.current && currentEnabled.current && currentRole.current === role && currentCacheKey.current === cacheKey && !controller.signal.aborted
    entry.promise = (async () => {
      try {
        let version
        do {
          version = timing.current.invalidation
          const projectionVersion = currentWorkspaceVersion.current
          entry.projectionVersion = projectionVersion
          // Confirmed workspace saves project records transactionally. Opening or
          // restoring a view must only read them, never replay a projection write.
          const records = await aiRequest('academic', 'GET', undefined, controller.signal,
            managementTerm ? { headers: { 'X-EduPulse-Management-Term': managementTerm, 'X-EduPulse-Academic-View': managementView } }
              : classReads ? { headers: { 'X-EduPulse-Academic-View': 'instructor', ...(openClassesRef.current ? { 'X-EduPulse-Academic-Classes': openClassesRef.current } : {}) } } : {})
          if (!valid()) return
          // A mutation arriving during a GET invalidates that response; read the newer projection.
          if (version === timing.current.invalidation) {
            const nextData = { ...Object.fromEntries(Object.keys(EMPTY_ACADEMIC).map(key => [key, Array.isArray(records[key]) ? records[key] : []])), homeBlock:role==='student'&&records.homeBlock&&typeof records.homeBlock.code==='string'?records.homeBlock:null,
              // The server's clock, kept as an offset from this device's, so due dates and reminders do not depend on the device clock.
              clockOffset:Number.isFinite(Date.parse(records.serverNow))?Date.parse(records.serverNow)-Date.now():0,
              // Dean-only account directory (object) and its unavailable notice travel with the records.
              ...(records.directory && typeof records.directory === 'object' && !Array.isArray(records.directory) ? { directory: records.directory } : {}),
              ...(classReads && Array.isArray(records.classActivity) ? { classActivity: records.classActivity } : {}),
              ...(records.studentRecords === 'on-request' ? { studentRecords: 'on-request' } : {}),
              ...(records.participation ? expandParticipation(records, records.participation) : {}),
              ...(Array.isArray(records.deliveryParticipation)?{deliveryParticipation:records.deliveryParticipation}:{}),
              ...(Array.isArray(records.termChoices) ? { termChoices: records.termChoices } : {}),
              ...(Array.isArray(records.blockChoices) ? { blockChoices: records.blockChoices } : {}),
              ...(Array.isArray(records.managementAlerts) ? { managementAlerts: records.managementAlerts } : {}),
              ...(typeof records.classroomError==='string'?{classroomError:records.classroomError}:{}),
              ...(typeof records.scheduleError==='string'?{scheduleError:records.scheduleError}:{}),
              ...(typeof records.directoryError === 'string' ? { directoryError: records.directoryError } : {}) }
            setSnapshot({ cacheKey, role, projectionVersion, data: nextData, loaded: true });setRefreshAvailable(false)
            writeAcademicCache(cacheKey, nextData)
          }
        } while (valid() && version !== timing.current.invalidation)
      } catch (failure) {
        if (valid()) {
          if ([401, 403].includes(failure.status)) {
            setSnapshot({ cacheKey, role, data: EMPTY_ACADEMIC, loaded: false })
            clearAcademicCache(cacheKey)
          }
          setError(failure.message)
        }
      } finally {
        if (request.current === entry) { request.current = null; if (alive.current) setLoading(false) }
      }
    })()
    return entry.promise
  }, [enabled, cacheKey, role, managementTerm, managementView, classReads])

  useEffect(() => {
    if (enabled) void load(true)
    return () => { request.current?.controller.abort(); request.current = null }
  }, [enabled, load])
  useEffect(() => {
    if (!enabled || managementTerm && !allTerms || workspace.loading || workspace.saving || workspace.dirty || workspace.error || workspace.conflict || seenRevision.current === workspaceVersion) return
    seenRevision.current = workspaceVersion
    // The same projection may finish before or during confirmation of a
    // cached workspace. A different revision requires fresh records.
    const pending = request.current
    const savedVersion = snapshot.cacheKey === cacheKey ? snapshot.projectionVersion : undefined
    const projectionVersion = pending?.cacheKey === cacheKey ? pending.projectionVersion : savedVersion
    if (projectionVersion !== workspaceVersion) void load(true)
  }, [allTerms, cacheKey, enabled, load, managementTerm, snapshot.cacheKey, snapshot.projectionVersion, workspace.loading, workspace.saving, workspace.dirty, workspace.error, workspace.conflict, workspaceVersion])

  useEffect(() => {
    if (!enabled) {
      if (!authLoading && !user?.authenticated) clearAllAcademicCaches()
      return
    }
    const wake = () => {
      setOnline(navigator.onLine !== false)
    }
    const offline = () => { setOnline(false); request.current?.controller.abort(); request.current = null; setLoading(false) }
    const changed = () => {
      channel.current?.postMessage('invalidate') // No records, tokens, names or command payloads cross tabs.
      void load(true)
    }
    if (typeof BroadcastChannel === 'function') {
      try {
        channel.current = new BroadcastChannel(`edupulse-records-${user.id}`)
        channel.current.onmessage = event => { if (event.data === 'invalidate') setRefreshAvailable(true) }
      } catch { /* Manual refresh remains available without cross-tab messaging. */ }
    }
    window.addEventListener('online', wake); window.addEventListener('offline', offline)
    window.addEventListener('edupulse-records-change', changed)
    return () => {
      channel.current?.close(); channel.current = null
      window.removeEventListener('online', wake); window.removeEventListener('offline', offline)
      window.removeEventListener('edupulse-records-change', changed)
    }
  }, [authLoading, enabled, load, user?.authenticated, user?.id])
  // Opening a class adds its activity to the loaded snapshot. A later full read asks for both together.
  const loadedClasses = snapshot.cacheKey === cacheKey && snapshot.loaded ? snapshot.data.classActivity : undefined
  const missingClasses = enabled && Array.isArray(loadedClasses) ? openClasses.split(',').filter(id => id && !loadedClasses.includes(id)).join(',') : ''
  useEffect(() => {
    if (!missingClasses || loading || !online) return undefined
    const controller = new AbortController(), courses = missingClasses.split(',')
    setClassError('')
    aiRequest('academic', 'GET', undefined, controller.signal, { headers: { 'X-EduPulse-Academic-View': 'class', 'X-EduPulse-Academic-Classes': missingClasses } }).then(activity => {
      if (controller.signal.aborted) return
      setSnapshot(previous => {
        if (previous.cacheKey !== cacheKey || !Array.isArray(previous.data.classActivity)) return previous
        const items = new Set(previous.data.publications.filter(item => courses.includes(item.course_id)).map(item => item.id))
        const merged = Object.fromEntries(['attempts', 'accesses', 'reading', 'sessions'].map(key => [key, [...previous.data[key].filter(row => !items.has(row.publication_id)), ...(Array.isArray(activity[key]) ? activity[key] : [])]]))
        return { ...previous, data: { ...previous.data, ...merged, classActivity: [...new Set([...previous.data.classActivity, ...courses])] } }
      })
    }).catch(failure => {
      if (controller.signal.aborted) return
      // Access that ended between the two reads clears the records already shown, as the first read does.
      if ([401, 403].includes(failure.status)) { setSnapshot({ cacheKey, role, data: EMPTY_ACADEMIC, loaded: false }); clearAcademicCache(cacheKey); setError(failure.message) }
      else setClassError(failure.message)
    })
    return () => controller.abort()
  }, [missingClasses, cacheKey, role, loading, online, classRetry])
  const openClassRecords = useCallback(ids => { setClassError(''); setOpenClasses(ids) }, []), retryClass = useCallback(() => setClassRetry(value => value + 1), [])
  const command = useCallback(async (input, options) => {
    // Business commands are sent once. Only their authorized readback is automatic.
    const result = await aiRequest('academic', 'POST', input, undefined, options)
    if (alive.current && currentRole.current === role && currentCacheKey.current === cacheKey) {
      if(input.operation==='read-publication')setSnapshot(previous=>previous.cacheKey===cacheKey?({...previous,data:{...previous.data,publications:previous.data.publications.map(item=>item.id===result.id&&item.source_version===result.source_version?result:item)}}):previous)
      else if(!isReadOnlyAcademicCommand(input))void load(input.operation==='class-join')
    }
    return result
  }, [cacheKey, load, role])
  const sameView = enabled && snapshot.cacheKey === cacheKey && snapshot.role === role
  const verifying = authLoading && Boolean(user?.authenticated && role !== 'admin')
  return <AcademicContext.Provider value={{ data: sameView ? snapshot.data : EMPTY_ACADEMIC, loading: sameView ? loading : enabled || verifying, loaded: sameView && snapshot.loaded, managementView, projectionCurrent: sameView && snapshot.projectionVersion === workspaceVersion, error: sameView ? error : '', online, refreshAvailable, load, command, openClassRecords, activityCurrent: !enabled || sameView && !missingClasses, classError, retryClass }}>{children}</AcademicContext.Provider>
}

/** Requests the activity of the open class; false until it has arrived. Previews and full reads already hold it. */
export function useClassActivity(courseIds) {
  const { openClassRecords, activityCurrent } = useAcademicRecords()
  const ids = [...new Set(courseIds || [])].sort().join(',')
  useEffect(() => {
    openClassRecords?.(ids)
    return () => openClassRecords?.('')
  }, [ids, openClassRecords])
  return activityCurrent
}

export function useAcademicRecords() {
  const value = useContext(AcademicContext)
  if (!value) throw new Error('AcademicProvider is required')
  return value
}
