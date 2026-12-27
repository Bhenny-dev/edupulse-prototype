import { useCallback, useEffect, useSyncExternalStore, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useAcademicRecords } from '../context/AcademicContext'
import { useWorkspace } from '../context/WorkspaceContext'
import { pendingReminders, recordsNow } from '../components/academic/studentProgress'

import { studentClassPath } from '../utils/studentClassPath'

// Notifications — SYSTEM_SPEC §5. Unopened-material and unanswered-assessment
// reminders fan out to BOTH the instructor and the student; syllabus-status
// and delivery-gap notices go to Dean and Program Coordinator accounts.
// The top-bar bell and the Notifications page read this one list, so their
// unread counts always agree.
export const ROLE_NOTIFICATIONS = {
  admin: [],
  dean: [
    { id: 1, message: 'IT 107 (Sir Rogelio L. Guisdan) is still Drafted — not yet checked or routed for approval', time: '2h ago', type: 'warning', category: 'syllabus_status', read: false },
    { id: 2, message: 'WMAD 303-1 approved file uploaded — Course Outline extraction pending', time: '1d ago', type: 'info', category: 'syllabus_status', read: true },
    { id: 3, message: 'IT 106 has no published courseware for Week 4 of its outline yet', time: '1d ago', type: 'warning', category: 'delivery_gap', read: true },
    { id: 4, message: 'Marielle Angela Fianza-Buya confirmed AI-proposed loading for 4 courses', time: '3d ago', type: 'success', category: 'course_loading', read: true },
    { id: 5, message: 'EduSuite class list import completed — 387 records', time: '1w ago', type: 'info', category: 'records', read: true },
  ],
  associate_dean: [
    { id: 1, message: 'IT 107 (Sir Rogelio L. Guisdan) is still Drafted — not yet checked or routed for approval', time: '2h ago', type: 'warning', category: 'syllabus_status', read: false },
    { id: 2, message: 'WMAD 303-1 approved file uploaded — Course Outline extraction pending', time: '1d ago', type: 'info', category: 'syllabus_status', read: true },
  ],
  instructor: [
    { id: 1, message: 'New courseware draft ready for review: Week 5 — Loop Structures Lab', time: '1h ago', type: 'info', category: 'courseware', read: false },
    { id: 2, message: '5 students in BSIT-3A have not opened "Week 1 — What is Programming"', time: '4h ago', type: 'warning', category: 'unopened_material', read: false },
    { id: 3, message: '2 students missed "Week 4 — Conditional Statements: Seatwork & Quiz"', time: '1d ago', type: 'warning', category: 'missing_assessment', read: true },
    { id: 4, message: 'AI Auto-draft completed for the IT 106 Course Outline (3 items)', time: '5d ago', type: 'info', category: 'courseware', read: true },
    { id: 5, message: 'Reminder: WMAD 303-1 syllabus is Checked — ready to download for approval', time: '5d ago', type: 'warning', category: 'syllabus_status', read: true },
  ],
  student: [
    { id: 1, message: 'New material published: Week 3 — Variables & Data Types', time: '30m ago', type: 'info', category: 'courseware', read: false },
    { id: 2, message: 'Reminder: you haven\'t opened "Week 1 — What is Programming: Lecture Notes"', time: '2h ago', type: 'warning', category: 'unopened_material', read: false },
    { id: 3, message: 'Unanswered assessment: "Week 1 — Recitation & Short Quiz"', time: '1d ago', type: 'warning', category: 'missing_assessment', read: true },
    { id: 4, message: 'Score recorded for Week 1 — Recitation & Short Quiz', time: '2d ago', type: 'success', category: 'assessment', read: true },
    { id: 5, message: 'Due soon: Week 4 — Conditional Statements: Seatwork & Quiz', time: '3d ago', type: 'warning', category: 'assessment', read: true },
  ],
}

// Read state is kept per account and role on this device and shared between the bell and the page.
const KEY = 'edupulse-notifications-read-v1'
const PREFERENCES_KEY = 'edupulse-notification-preferences-v2'
const LEGACY_PREFERENCES_KEY = 'edupulse-notification-preferences'
export const DEFAULT_NOTIFICATION_PREFERENCES = {
  emailNotif: false,
  weeklyDigest: false,
  syllabusAlerts: true,
  coursewareAlerts: true,
  performanceAlerts: true,
}
const listeners = new Set()
let cache = null
let preferencesCache = null
function readStore() {
  if (cache) return cache
  try { cache = JSON.parse(localStorage.getItem(KEY) || '{}') } catch { cache = {} }
  if (!cache || typeof cache !== 'object') cache = {}
  return cache
}
function writeStore(next) {
  cache = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* Read state still applies for this session. */ }
  listeners.forEach(listener => listener())
}
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener) }

function readPreferenceStore() {
  if (preferencesCache) return preferencesCache
  try { preferencesCache = JSON.parse(localStorage.getItem(PREFERENCES_KEY) || '{}') } catch { preferencesCache = {} }
  if (!preferencesCache || typeof preferencesCache !== 'object') preferencesCache = {}
  return preferencesCache
}

function readLegacyPreferences() {
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_PREFERENCES_KEY) || '{}')
    return legacy && typeof legacy === 'object' ? legacy : {}
  } catch { return {} }
}

function preferenceAccount(user) {
  return user?.authenticated && user.id ? `${user.id}:${user.role || 'unknown'}` : `preview:${user?.role || 'unknown'}`
}

export function useNotificationPreferences(user) {
  const store = useSyncExternalStore(subscribe, readPreferenceStore, readPreferenceStore)
  const account = preferenceAccount(user)
  const legacyPending = !store.__legacyMigrated && !store[account]
  const preferences = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(legacyPending ? readLegacyPreferences() : {}), ...(store[account] || {}) }
  useEffect(() => {
    if (store.__legacyMigrated) return
    const legacy = readLegacyPreferences()
    const next = { ...readPreferenceStore(), __legacyMigrated: true }
    if (Object.keys(legacy).length && !next[account]) next[account] = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...legacy }
    preferencesCache = next
    try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next)) } catch { preferencesCache = null; return }
    listeners.forEach(listener => listener())
  }, [account, store])
  const setPreference = useCallback((key, value) => {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_NOTIFICATION_PREFERENCES, key)) return false
    const current = readPreferenceStore()
    const next = { ...current, [account]: { ...preferencesFor(account, current), [key]: Boolean(value) } }
    preferencesCache = next
    try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next)) } catch { preferencesCache = null; return false }
    listeners.forEach(listener => listener())
    return true
  }, [account])
  return { preferences, setPreference }
}

function preferencesFor(account, store = readPreferenceStore()) {
  return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(store[account] || {}) }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== PREFERENCES_KEY && event.key !== LEGACY_PREFERENCES_KEY) return
    cache = null
    preferencesCache = null
    listeners.forEach(listener => listener())
  })
}

export function useNotifications(role) {
  const { user } = useAuth()
  const { preferences } = useNotificationPreferences(user)
  const { data, loading, error, command } = useAcademicRecords()
  const [noticeError,setNoticeError]=useState('')
  const workspace = useWorkspace()
  const store = useSyncExternalStore(subscribe, readStore, readStore)
  const account = user?.authenticated ? `${user.id}:${role}` : role
  const seen = new Set(store[account] || [])
  const current = []
  const publications = role === 'student' ? new Map(data.publications.filter(item => item.active).map(item => [item.id,item])) : null
  function courseItemPath(publication, tab = 'materials') {
    const item = publications?.get(publication)
    if (!item) return undefined
    return studentClassPath(item.course_id,{studentTab:tab,item:item.id})
  }
  const add = (id, message, category, type = 'info', time = 'Current records', path) =>
    current.push({ id, message, category, type, time, path, read: false })
  if (role === 'student') {
    // Blue (delivered), orange (due within 3 days, Manila) and red (due date missed) reuse the info, warning and error looks.
    const look = { blue: 'info', orange: 'warning', red: 'error' }
    pendingReminders(data, recordsNow(data)).forEach(reminder => add(reminder.key, reminder.kind === 'assessment' ? `Unanswered assessment: ${reminder.title}` : `Not opened: ${reminder.title}`, reminder.kind === 'assessment' ? 'missing_assessment' : 'unopened_material', look[reminder.state], reminder.when || 'Current records', courseItemPath(reminder.id)))
  } else if (['dean', 'associate_dean', 'instructor'].includes(role)) {
    const noticeCourses = data.managementAlerts || data.courses
    noticeCourses.forEach(course => {
      if (!course.active) add(`syllabus:${course.id}`, `${course.course_code}: no active syllabus in the shared records`, 'syllabus_status', 'warning')
      else if (!(course.hasPublication ?? data.publications.some(item => item.active && item.course_id === course.id))) add(`delivery:${course.id}`, `${course.course_code}: no published courseware`, 'delivery_gap', 'warning')
    })
    if (role === 'instructor') Object.entries(workspace.content).filter(([, item]) => item.status === 'draft').forEach(([id, item]) => add(`draft:${id}`, `Courseware draft awaiting review: ${item.content.title}`, 'courseware'))
  }
  const persisted=(data.notices || []).map(item=>({id:item.id,message:`${item.title}${item.detail?` — ${item.detail}`:''}`,category:'academic',type:'info',time:new Date(item.created_at).toLocaleString(),read:Boolean(item.read_at),path:courseItemPath(item.publication_id,item.path==='/performance'?'scores':'materials')}))
  const notifications = (user?.authenticated ? (error ? [] : [...persisted,...current]) : ROLE_NOTIFICATIONS[role] || [])
    .map(n => ({ ...n, read: n.read || seen.has(n.id) }))
    .filter(n => {
      const preferenceKey = n.category === 'syllabus_status' || n.category === 'delivery_gap' ? 'syllabusAlerts'
        : n.category === 'courseware' ? 'coursewareAlerts'
          : ['unopened_material', 'missing_assessment', 'assessment'].includes(n.category) ? 'performanceAlerts' : null
      return !preferenceKey || preferences[preferenceKey] !== false
    })
  const markRead = useCallback(async ids => {
    try {
      setNoticeError('')
      const savedIds=ids.filter(id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id))
      if(user?.authenticated&&savedIds.length)await command({operation:'read',ids:savedIds})
      const current=readStore();writeStore({...current,[account]:[...new Set([...(current[account] || []),...ids])].slice(-2000)})
    } catch(failure){setNoticeError(failure.message)}
  }, [account,user?.authenticated,command])
  return {
    notifications,
    unreadCount: notifications.filter(n => !n.read).length,
    markRead,
    markAllRead: () => markRead(notifications.map(n => n.id)),
    loading: user?.authenticated && loading,
    error: user?.authenticated && (noticeError || error),
  }
}
