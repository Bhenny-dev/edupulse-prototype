import { useCallback, useEffect, useRef, useState } from 'react'
import { aiRequest } from '../../lib/aiClient'
import { archivedMessage } from './archivedMessage'

/**
 * Archive text and file names only. Restored action cards cannot replay mutations.
 * `resume` continues a thread across an account view switch (pulseContinuity): same id, and its saved messages are not sent again.
 */
export default function usePulseArchive(user, messages, setMessages, panelOpen, resume = null) {
  const userKey = user?.accountId || user?.id || null
  const needsHistory = panelOpen || messages.length > 0
  const [requestedHistory, setRequestedHistory] = useState(false)
  const [state, setState] = useState({ threads: [], memories: [], automaticMemory: true, mode: 'session', loading: false, saving: false, error: '' })
  const [threadId, setThreadId] = useState(() => resume?.id || null), [revision, setRevision] = useState(0)
  const [contextKey,setContextKey]=useState(()=>crypto.randomUUID())
  const current = useRef({ messages }), active = useRef(null), saved = useRef(new Set()), owner = useRef(0), created = useRef(false), saving = useRef(false)
  const resumedThread = useRef(resume)
  current.current = { messages }
  const refresh = useCallback(async () => {
    if (!userKey) return
    const version = owner.current
    const result = await aiRequest('conversations')
    if (version === owner.current) setState(previous => ({ ...previous, ...result, error: '' }))
    return result
  }, [userKey])
  useEffect(() => {
    owner.current++
    setContextKey(crypto.randomUUID())
    // A Pulse instance keeps one principal (the app remounts it for another), so the resumed thread applies to this key only.
    const resumed = resumedThread.current
    active.current = resumed?.id || null; created.current = Boolean(resumed?.id && resumed.created); saved.current = new Set(resumed?.saved || []); saving.current = false; setThreadId(resumed?.id || null)
    setState({ threads: [], memories: [], automaticMemory: true, mode: 'session', loading: false, saving: false, error: '' })
    return () => { owner.current++ }
  }, [userKey])
  useEffect(() => {
    if (needsHistory) setRequestedHistory(true)
  }, [needsHistory])
  useEffect(() => {
    if (!userKey || !requestedHistory) return
    const version = owner.current, controller = new AbortController()
    setState(previous => ({ ...previous, loading: true }))
    void aiRequest('conversations', 'GET', undefined, controller.signal).then(result => {
      if (version === owner.current && !controller.signal.aborted) setState(previous => ({ ...previous, ...result, loading: false }))
    }).catch(error => { if (version === owner.current && !controller.signal.aborted) setState(previous => ({ ...previous, error: error.message, loading: false })) })
    return () => controller.abort()
  }, [userKey, requestedHistory])
  useEffect(() => {
    if (!userKey || !requestedHistory || state.loading || state.error || !messages.length || saving.current) return
    const version = owner.current
    const timer = setTimeout(async () => {
      const pending = []
      let bytes = 0
      for (const message of current.current.messages.map(archivedMessage).filter(message => message.text && !saved.current.has(message.id))) {
        const size = new TextEncoder().encode(JSON.stringify(message)).length
        if (pending.length >= 20 || bytes + size > 180000) break
        pending.push(message); bytes += size
      }
      if (!pending.length || saving.current) return
      saving.current = true; setState(previous => ({ ...previous, saving: true }))
      try {
        if (!active.current) { active.current = crypto.randomUUID(); setThreadId(active.current) }
        const id = active.current
        if (!created.current) {
          await aiRequest('conversations', 'POST', { operation: 'create', id, title: pending.find(message => message.role === 'user')?.text.slice(0, 160) || 'Pulse conversation' })
          if (version !== owner.current) return
          created.current = true
        }
        await aiRequest('conversations', 'POST', { operation: 'append', id, messages: pending })
        if (version !== owner.current) return
        pending.forEach(message => saved.current.add(message.id))
        await refresh()
      } catch (error) { if (version === owner.current) {
        if (error.code === 'CONVERSATION_FULL') { active.current = null; created.current = false; setThreadId(null) }
        else setState(previous => ({ ...previous, error: error.message }))
      } }
      finally { if (version === owner.current) { saving.current = false; setState(previous => ({ ...previous, saving: false })); setRevision(value => value + 1) } }
    }, 350)
    return () => clearTimeout(timer)
  }, [messages, userKey, requestedHistory, state.loading, state.error, refresh, revision])
  const ensureThread = async title => {
    if (!user?.authenticated || !userKey) return null
    const version = owner.current
    if (!active.current) { active.current = crypto.randomUUID(); setThreadId(active.current) }
    const id = active.current
    if (!created.current) {
      try {
        await aiRequest('conversations', 'POST', { operation: 'create', id, title: title.slice(0, 160) || 'Pulse conversation' })
        if (version !== owner.current) return null
        created.current = true
      } catch (error) { if (version === owner.current) setState(previous => ({ ...previous, error: error.message })); return null }
    }
    return id
  }
  const hasUnsaved = () => current.current.messages.some(message => archivedMessage(message).text && !saved.current.has(message.id))
  const openThread = async id => {
    if (saving.current || hasUnsaved()) throw new Error('Wait for this conversation to finish saving.')
    const version = owner.current, result = await aiRequest('conversations', 'GET', undefined, undefined, { query: { id } })
    if (version !== owner.current) return
    active.current = id; created.current = true; saved.current = new Set(result.messages.map(message => message.id)); setThreadId(id)
    setContextKey(crypto.randomUUID())
    setMessages(result.messages.map(message => ({ id: message.id, from: message.role === 'user' ? 'user' : 'pulse', text: message.text, mode: 'archived', attachedNames: message.attachments })))
    setState(previous => ({ ...previous, ...result, error: '' }))
  }
  const newThread = () => {
    if (saving.current || state.error || hasUnsaved()) throw new Error('Save or retry this conversation before starting a new one.')
    active.current = null; created.current = false; saved.current = new Set(); setThreadId(null); setMessages([])
    setContextKey(crypto.randomUUID())
  }
  const command = async input => { await aiRequest('conversations', 'POST', input); await refresh() }
  const deleteThread = async id => { if (active.current === id && (saving.current || hasUnsaved())) throw new Error('Wait for this conversation to finish saving before deleting it.'); await command({ operation: 'delete', id }); if (active.current === id) { active.current = null; created.current = false; saved.current = new Set(); setThreadId(null); setMessages([]);setContextKey(crypto.randomUUID()) } }
  const rename = async (id, title) => { const name = title.replace(/\s+/g, ' ').trim().slice(0, 160); if (!name) throw new Error('Enter a name for this conversation.'); await command({ operation: 'rename', id, title: name }) }
  const title = state.threads.find(thread => thread.id === threadId)?.title || ''
  const snapshot = () => ({ id: active.current, created: created.current, saved: [...saved.current] })
  return { ...state, loading: state.loading || Boolean(userKey && needsHistory && !requestedHistory), contextKey,threadId, title, ensureThread, unsaved: hasUnsaved(), refresh, openThread, newThread, deleteThread, rename, command, snapshot, retry: () => { setState(previous => ({ ...previous, error: '' })); setRevision(value => value + 1) } }
}
