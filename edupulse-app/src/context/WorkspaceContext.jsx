import { jsonValue } from '../utils/jsonValue'
import { emptyPatch, workspacePatch } from '../utils/workspacePatch'
import { rosterOnlyChange, sameRoster, withRoster } from '../utils/workspaceRoster'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import { aiRequest } from '../lib/aiClient'
import { DEFAULT_SYLLABI, BLOCK_SECTION_REGISTRATIONS } from '../data/mockData'
import { recordAudit } from '../lib/audit'
import { readWorkspaceViews, saveWorkspaceViews, workspaceViewKey } from '../utils/workspaceViewState'

const WorkspaceContext = createContext(null)
const empty = () => ({ syllabi: [], content: {}, registrations: [] })
const clone = value => JSON.parse(JSON.stringify(value))
function initialJournal(key, owner, preview) {
  try {
    const pending = JSON.parse(sessionStorage.getItem(key) || 'null')
    const saved = pending?.dirty ? pending : JSON.parse(localStorage.getItem(key) || 'null')
    if (Array.isArray(saved?.data?.syllabi) && saved.data.content && typeof saved.data.content === 'object' && Number.isInteger(saved.revision) && saved.revision >= 0) return saved
  } catch { /* Recover usable legacy content below. */ }
  const data = preview ? { syllabi: clone(DEFAULT_SYLLABI).map(s => ({ ...s, sample: true })), content: {}, registrations: clone(BLOCK_SECTION_REGISTRATIONS) } : empty()
  try {
    const legacy = JSON.parse(localStorage.getItem(`edupulse-content-v1-${owner}`) || '{}')
    data.content = Object.fromEntries(Object.entries(legacy).filter(([, item]) => item?.content?.title && ['material', 'activity', 'assessment'].includes(item.type)))
  } catch { /* Empty old cache. */ }
  return { data, revision: 0, dirty: false }
}

export function WorkspaceProvider({ children }) {
  const { user,authLoading } = useAuth()
  const owner = user?.authenticated ? (user.supportSubject ? `support-${user.accountId}-${user.id}` : user.id) : 'preview'
  return <WorkspaceSession key={owner} owner={owner} user={user} authLoading={authLoading} preview={!user?.authenticated}>{children}</WorkspaceSession>
}
function WorkspaceSession({ children, owner, user, preview,authLoading }) {
  const key = `edupulse-workspace-v2-${owner}`
  const [journal, setJournal] = useState(() => initialJournal(key, owner, preview))
  const [mode, setMode] = useState(null), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false)
  const [error, setError] = useState(''), [cacheError, setCacheError] = useState(''), [conflict, setConflict] = useState(false), [backedUp, setBackedUp] = useState(false)
  const current = useRef(journal), mounted = useRef(true), writeLock = useRef(false)
  // The last copy confirmed by the server. A newer copy that differs from it only in the class lists (a student
  // joined with a class code, the Dean added a block) merges into pending edits instead of becoming a conflict.
  const base = useRef(journal.dirty ? null : journal.data), partialSave = useRef(false)
  // The last revision that could change class records. A draft autosave advances the revision but not this one.
  const [recordsRevision, setRecordsRevision] = useState(journal.revision)
  const viewStateKey=workspaceViewKey(owner,user?.role)
  const viewState=useMemo(()=>readWorkspaceViews(viewStateKey),[viewStateKey])
  const [refreshAvailable,setRefreshAvailable]=useState(false)
  current.current = journal
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    try {
      const serialized = JSON.stringify(journal)
      sessionStorage.setItem(key, serialized)
      localStorage.setItem(key, serialized)
      setCacheError('')
    }
    catch { setCacheError('Device storage is full or unavailable. Export a backup before leaving this page.') }
  }, [key, journal])
  const load = useCallback(async (discard = false, signal, background = false) => {
    setLoading(true); setError('')
    try {
      // A background check names the revision it holds; the document comes back only when it changed.
      const remote = await aiRequest('workspace', 'GET', undefined, signal, background ? { query: { known: String(current.current.revision) } } : {})
      if (!mounted.current || signal?.aborted) return
      setMode(remote.mode); setRefreshAvailable(false)
      partialSave.current = remote.partialSave === true
      if (!remote.unchanged) setRecordsRevision(remote.revision)
      if (remote.mode === 'preview') { const next={...current.current,dirty:false};current.current=next;setConflict(false);setJournal(next);return }
      if (remote.unchanged) {
        if (remote.revision === current.current.revision) setConflict(false)
        return
      }
      const local = current.current
      if (remote.data && remote.revision === local.revision) base.current = remote.data
      if (!discard && local.dirty && remote.revision > local.revision && jsonValue(remote.data) === jsonValue(local.data)) {
        const next={data:local.data,revision:remote.revision,dirty:false};base.current = remote.data;current.current=next;setConflict(false);setJournal(next);return
      }
      if (!discard && local.dirty && remote.revision !== local.revision) {
        if (remote.data && rosterOnlyChange(base.current, remote.data) && sameRoster(local.data, base.current)) {
          const next={data:withRoster(local.data,remote.data),revision:remote.revision,dirty:true};base.current = remote.data;current.current=next;setConflict(false);setJournal(next);return
        }
        setConflict(true); setError('A newer saved workspace exists. Pending edits remain on this device. Export them before loading the latest copy.'); return
      }
      setConflict(false)
      if (discard || !local.dirty) { const next={data:remote.data||local.data,revision:remote.revision,dirty:!remote.data&&(local.data.syllabi.length>0||Object.keys(local.data.content).length>0)};base.current = remote.data || null;current.current=next;setJournal(next) }
    } catch (err) { if (mounted.current && !signal?.aborted) setError(err.message) }
    finally { if (mounted.current && !signal?.aborted) setLoading(false) }
  }, [])
  useEffect(() => {
    if (authLoading) return
    const controller = new AbortController()
    const confirmedRevision = !preview && !current.current.dirty && current.current.revision > 0
    void load(false, controller.signal, confirmedRevision)
    return () => controller.abort()
  }, [load, authLoading, preview])
  useEffect(() => {
    if (authLoading || !journal.dirty || loading || saving || conflict || error || !mode) return
    if (mode === 'preview') { setJournal(previous => ({ ...previous, dirty: false })); return }
    const timer = setTimeout(async () => {
      if (writeLock.current) return
      writeLock.current = true
      const sent = current.current
      setSaving(true)
      try {
        if (new TextEncoder().encode(JSON.stringify(sent.data)).length > 2_950_000) throw new Error('Workspace is near its 3 MB limit. Export a backup and remove unused approved-file attachments.')
        // The last confirmed copy is known, so only what differs from it travels. An older server gets the whole document.
        const patch = partialSave.current && sent.revision > 0 ? workspacePatch(base.current, sent.data) : null
        if (patch && emptyPatch(patch)) { if (mounted.current) setJournal(previous => ({ ...previous, dirty: previous.data !== sent.data })); return }
        const saved = await aiRequest('workspace', 'PUT', patch ? { revision: sent.revision, patch } : { revision: sent.revision, data: sent.data })
        if (mounted.current && saved.recordsChanged !== false) setRecordsRevision(saved.revision)
        void recordAudit(user, 'workspace_save', 'success', `Revision ${saved.revision}`)
        base.current = sent.data
        if (mounted.current) setJournal(previous => ({ data: previous.data, revision: saved.revision, dirty: previous.data !== sent.data }))
      } catch (err) {
        // Only the class lists changed on the server: keep the pending edits on the newer lists and save again.
        const latest = err.status === 409 ? await aiRequest('workspace').catch(() => null) : null
        if (mounted.current && latest?.data && rosterOnlyChange(base.current, latest.data) && sameRoster(current.current.data, base.current)) {
          base.current = latest.data; setRecordsRevision(latest.revision)
          setJournal(previous => ({ data: withRoster(previous.data, latest.data), revision: latest.revision, dirty: true }))
          return
        }
        void recordAudit(user, 'workspace_save', 'failure', 'Save failed'); if (mounted.current) { setError(err.message); setConflict(err.status === 409) }
      }
      finally { writeLock.current = false; if (mounted.current) setSaving(false) }
    }, 1500)
    return () => clearTimeout(timer)
  }, [journal, mode, loading, saving, conflict, error, user,authLoading])
  const update = useCallback(change => {
    setBackedUp(false)
    setJournal(previous => ({ ...previous, data: change(previous.data), dirty: true }))
  }, [])
  const setSyllabi = useCallback(change => update(data => ({ ...data, syllabi: typeof change === 'function' ? change(data.syllabi) : change })), [update])
  const setContent = useCallback(change => update(data => ({ ...data, content: typeof change === 'function' ? change(data.content) : change })), [update])
  const setRegistrations = useCallback(change => update(data => ({ ...data, registrations: typeof change === 'function' ? change(data.registrations) : change })), [update])
  // Only what differs from the copy the server confirmed travels: the whole workspace can take minutes on a slow connection.
  // An older server, or a change that a patch cannot express, still gets the complete document.
  const send = useCallback(async (revision, confirmed, data) => {
    const patch = partialSave.current && revision > 0 ? workspacePatch(confirmed, data) : null
    const saved = await aiRequest('workspace', 'PUT', patch && !emptyPatch(patch) ? { revision, patch } : { revision, data })
    return { ...saved, data: saved.data || data }
  }, [])
  // Confirmed agent writes use the same revision-checked API and wait for persistence.
  // The proposed snapshot is not applied optimistically or allowed to replace later local edits.
  const commit = useCallback(async change => {
    if (authLoading || !mounted.current || loading || saving || writeLock.current) throw new Error('Wait for the current workspace load or save, then confirm again.')
    if (conflict || error || !mode) throw new Error(error || 'Resolve the workspace connection before applying an agent change.')
    const before = current.current
    let next = change(before.data), rebased = false
    if (new TextEncoder().encode(JSON.stringify(next)).length > 2_950_000) throw new Error('The workspace is near its size limit. Export a backup and remove unused attachments first.')
    if (mode === 'preview') {
      current.current={...before,data:next,dirty:false}
      setJournal(previous => ({ ...previous, data: next, dirty: false }))
      return { mode: 'preview', data: next, persisted: false }
    }
    writeLock.current = true; setSaving(true)
    try {
      let result
      try { result = await send(before.revision, base.current, next) }
      catch (failure) {
        // A lost response can follow a successful commit. Read before retrying a write.
        const latest = await aiRequest('workspace').catch(() => null)
        if (latest?.revision === before.revision + 1 && jsonValue(latest.data) === jsonValue(next)) result = latest
        // The newer copy changed only the class lists: apply the same change to it, once.
        else if (failure.status === 409 && latest?.data && rosterOnlyChange(base.current, latest.data) && sameRoster(before.data, base.current)) {
          next = change(withRoster(before.data, latest.data)); rebased = true
          result = await send(latest.revision, latest.data, next)
        }
        else throw failure
      }
      if (!mounted.current) throw new Error('The account changed before this update completed. Reopen the account workspace to verify its status.')
      base.current = result.data; if (result.recordsChanged !== false) setRecordsRevision(result.revision)
      const latest=current.current
      const keep = local => rebased ? withRoster(local, result.data) : local
      current.current={data:latest.data===before.data?result.data:keep(latest.data),revision:result.revision,dirty:latest.data!==before.data}
      setJournal(previous => {
        const confirmed={data:previous.data===before.data?result.data:keep(previous.data),revision:result.revision,dirty:previous.data!==before.data}
        current.current=confirmed
        return confirmed
      })
      void recordAudit(user, 'workspace_save', 'success', `Confirmed Pulse update, revision ${result.revision}`)
      return { ...result, persisted: true }
    } catch (failure) { if (failure.status === 409) { setConflict(true); setError(failure.message) } throw failure }
    finally { writeLock.current = false; if (mounted.current) setSaving(false) }
  }, [loading, saving, conflict, error, mode, user,authLoading,send])
  const exportBackup = useCallback(() => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(current.current.data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a'); link.href = url; link.download = `edupulse-workspace-${new Date().toISOString().slice(0, 10)}.json`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000); setBackedUp(true)
  }, [])
  useEffect(() => {
    if (preview) return
    // Other tabs may announce a change; applying it is an explicit user action.
    const wake = event => {
      if (event?.type === 'storage' && event.key !== key) return
      if(event?.type==='storage')setRefreshAvailable(true)
    }
    window.addEventListener('storage',wake)
    return ()=>window.removeEventListener('storage',wake)
  },[preview,key])
  const refresh = () => {
    const confirmedRevision = mode === 'cloud' && base.current !== null
      && !current.current.dirty && !conflict && !error && current.current.revision > 0
    return load(false, undefined, confirmedRevision)
  }
  return <WorkspaceContext.Provider value={{ ...journal.data, revision: journal.revision, recordsRevision, viewState, viewStateKey, refreshAvailable, refresh, setSyllabi, setContent, setRegistrations, updateWorkspace:update, commit, loading, saving, dirty: journal.dirty, mode, error: cacheError || error, conflict, backedUp, exportBackup, retry: () => mode ? setError('') : load(), reload: () => load(true) }}>{children}</WorkspaceContext.Provider>
}
export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('WorkspaceProvider is required')
  return value
}
export function WorkspaceStatus() {
  const workspace = useWorkspace()
  return <span className="sr-only" role="status" data-testid="workspace-save-state">{workspace.error || (workspace.conflict ? 'Workspace save conflict' : workspace.loading ? 'Loading' : workspace.saving ? 'Saving' : workspace.dirty ? 'Pending save' : workspace.mode ? 'Saved' : 'Unavailable')}</span>
}

/** Navigation references survive reload in this tab, scoped to account, subject and role. */
export function useWorkspaceViewState(key, initial) {
  const {viewState,viewStateKey}=useWorkspace()
  const read=()=>key&&viewState.has(key)?viewState.get(key):typeof initial==='function'?initial():initial
  const scope=useRef({viewState,key})
  const [value,setValue]=useState(read)
  if(scope.current.viewState!==viewState||scope.current.key!==key){scope.current={viewState,key};setValue(read())}
  useEffect(()=>{if(key){viewState.set(key,value);saveWorkspaceViews(viewStateKey,viewState)}},[viewState,viewStateKey,key,value])
  return [value,setValue]
}
