import { useEffect, useMemo, useState } from 'react'
import { useAcademicRecords } from '../../context/AcademicContext'

const BATCH = 200
const NONE = { attempts: [], accesses: [] }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Results and first opens for the students on screen. Most Dean pages load without these rows, so they are
 * requested here for the named students only; a full read or the preview already holds them. `source` is the
 * loaded snapshot: a new one (after a saved change or a refresh) reads the same students again.
 */
export default function useStudentRecords(data, source, emails, enabled) {
  const { command } = useAcademicRecords()
  const onRequest = enabled && data.studentRecords === 'on-request'
  const key = onRequest ? [...new Set(emails.map(email => String(email || '').trim().toLowerCase()).filter(email => EMAIL.test(email)))].sort().join('\n') : ''
  const [state, setState] = useState({ key: '', records: NONE, error: '' }), [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!key) return undefined
    let current = true
    const list = key.split('\n'), batches = []
    for (let index = 0; index < list.length; index += BATCH) batches.push(list.slice(index, index + BATCH))
    Promise.all(batches.map(emails => command({ operation: 'student-records', emails }))).then(
      parts => current && setState({ key, error: '', records: { attempts: parts.flatMap(part => part.attempts), accesses: parts.flatMap(part => part.accesses) } }),
      failure => current && setState({ key, records: NONE, error: failure.message || 'Student results could not be loaded.' }))
    return () => { current = false }
  }, [key, source, command, attempt])
  const loading = Boolean(key) && state.key !== key
  const records = key && !loading ? state.records : NONE
  const merged = useMemo(() => onRequest ? { ...data, ...records } : data, [data, onRequest, records])
  return { data: merged, loading, error: key && !loading ? state.error : '', retry: () => { setState({ key: '', records: NONE, error: '' }); setAttempt(attempt + 1) } }
}
