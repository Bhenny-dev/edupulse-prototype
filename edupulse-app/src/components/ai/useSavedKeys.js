import { useEffect, useRef, useState } from 'react'
import { useAI } from '../../context/AIContext'
import { useAuth } from '../../context/AuthContext'
import { aiRequest } from '../../lib/aiClient'
import { recordAudit } from '../../lib/audit'
import { inOrder, keyRef, listedKeys } from '../../lib/savedKeys'

const read = (signal, query) => aiRequest('providers', 'GET', undefined, signal, { query })
const listed = (result, loading = false) => ({ keys: listedKeys(result).sort(inOrder), connection: result.connection || null, models: result.models || [], loading, error: result.warning || '' })

/**
 * The account's saved keys, to switch them outside Settings. What is saved opens at once, also while a provider
 * is down. With `live`, the provider in use is then asked for its current models.
 */
export default function useSavedKeys(open, live = false) {
  const ai = useAI(), { user } = useAuth()
  const [state, setState] = useState(() => listed({})), [busy, setBusy] = useState('')
  const reading = useRef(null), life = useRef(null)
  useEffect(() => {
    const controller = new AbortController()
    life.current = controller
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (!open) return undefined
    const controller = new AbortController(), { signal } = controller
    reading.current = controller
    setState(before => ({ ...before, loading: true, error: '' }))
    void (async () => {
      try {
        const saved = await read(signal, { saved: 'true' }), more = live && Boolean(saved.connection)
        if (signal.aborted) return
        setState(listed(saved, more))
        if (!more) return
        const current = await read(signal)
        if (!signal.aborted) setState(listed(current))
      } catch (failure) {
        if (!signal.aborted) setState(before => ({ ...before, loading: false, error: failure.message }))
      }
    })()
    return () => controller.abort()
  }, [open, live, ai.connectionRevision])

  /** Sends one change, which then continues without this list. Answers whether it was saved while the list is still open. */
  const change = async (key, body, at) => {
    if (busy) return false
    const { signal } = life.current
    reading.current?.abort()
    setBusy(at); setState(before => ({ ...before, loading: false, error: '' }))
    try {
      const result = await aiRequest('providers', 'POST', body)
      void recordAudit(user, 'ai_connection', 'success', key.provider)
      setState(listed(result))
      await ai.refresh().catch(() => {})
      return !signal.aborted
    } catch (failure) {
      void recordAudit(user, 'ai_connection', 'failure', key.provider)
      // Another tab disconnected this key, so the list is read again.
      if (failure.code === 'KEY_NOT_FOUND') await read(signal, { saved: 'true' }).then(result => setState(listed(result)), () => {})
      setState(before => ({ ...before, error: failure.message }))
      return false
    } finally { setBusy('') }
  }
  return {
    ...state, busy,
    use: key => change(key, { operation: 'use', connectionId: key.id }, keyRef(key)),
    choose: (key, model) => change(key, { provider: key.provider, model, ...(key.id ? { connectionId: key.id } : key.provider === 'anthropic' ? { workspaceId: key.workspaceId || '' } : {}) }, model),
  }
}
