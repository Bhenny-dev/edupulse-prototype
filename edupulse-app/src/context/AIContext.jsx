import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { aiRequest, getAiHealth } from '../lib/aiClient'
import { clearLegacyLocalModelDataOnce } from '../lib/legacyLocalModelCleanup'
import { visibleForOwner } from '../lib/agentRunScope.js'
import { useAuth } from './AuthContext'
import { clearProviderAuthorization, providerAuthorizationReturn, PROVIDER_CALLBACK_PATH } from '../lib/providerOAuth'

const AIContext = createContext(null)
export function AIProvider({ children }) {
  const { user, authLoading } = useAuth()
  const userId = user?.accountId || user?.id, role = user?.role
  const [healthState, setHealthState] = useState(null)
  const healthScope = `${userId || 'public'}:${role || 'guest'}`
  const health = visibleForOwner(healthState, healthScope)
  const [checking, setChecking] = useState(false), [healthError, setHealthError] = useState('')
  const latestHealth = useRef(0), callbackRequest = useRef(null)
  const [connectionNotice, setConnectionNotice] = useState(''), [connectionRevision, setConnectionRevision] = useState(0)
  const [connectionFailed, setConnectionFailed] = useState(false)
  useEffect(() => { void clearLegacyLocalModelDataOnce() }, [])
  const clearConnectionNotice = useCallback(() => { setConnectionNotice(''); setConnectionFailed(false) }, [])
  const [callback] = useState(() => providerAuthorizationReturn(new URL(window.location.href)))
  const refresh = useCallback(async signal => {
    const sequence = ++latestHealth.current
    setChecking(true); setHealthError('')
    try { const status = await getAiHealth(signal); if (!signal?.aborted && sequence === latestHealth.current) setHealthState({ ownerId: healthScope, value: status }); return status }
    catch (error) { if (!signal?.aborted && sequence === latestHealth.current) setHealthError(error.message); throw error }
    finally { if (sequence === latestHealth.current) setChecking(false) }
  }, [healthScope])
  useEffect(() => {
    if(authLoading)return
    const controller = new AbortController()
    latestHealth.current++
    setHealthState(null)
    setChecking(false); setHealthError('')
    if (userId) void refresh(controller.signal).catch(() => {})
    return () => controller.abort()
  }, [userId, role, refresh,authLoading])
  useEffect(() => {
    if (!callback) return
    const clean = new URL(window.location.href)
    for (const name of ['provider_callback', 'code', 'state', 'error', 'error_description']) clean.searchParams.delete(name)
    if (clean.pathname === PROVIDER_CALLBACK_PATH) clean.pathname = '/'
    window.history.replaceState(window.history.state, '', clean)
    if (authLoading) return
    if (!userId) { setConnectionNotice('Sign in to EduPulse, then reconnect OpenRouter. The provider return could not be linked to an active EduPulse session.'); return }
    window.location.hash = '/settings?tab=ai-provider'
    let alive = true
    if (callback.error || !callback.code || !callback.state) { setConnectionFailed(true); setConnectionNotice('Provider authorization was not completed. Your saved connection is unchanged.'); return }
    callbackRequest.current ||= aiRequest('provider-oauth', 'POST', { operation: 'complete', code: callback.code, state: callback.state })
    void callbackRequest.current.then(async result => {
      if (!alive) return
      clearProviderAuthorization()
      setConnectionFailed(false)
      setConnectionRevision(value => value + 1)
      setConnectionNotice(result.warning || 'OpenRouter authorized and saved. Choose an available model below. Usage follows your OpenRouter account limits.')
      await refresh()
    }).catch(err => { if (alive) { setConnectionFailed(true); setConnectionNotice(err.message) } })
    return () => { alive = false }
  }, [callback, userId, authLoading, refresh])
  const ready = Boolean(health?.ready)
  const label = checking && !health ? 'Checking saved AI connection…' : healthError ? 'AI connection unavailable' : ready ? `${health.provider} · ${health.model}${health.connection?.source === 'personal' && !health.connection.testedAt ? ' · not tested' : ''}` : 'Set up Pulse AI'
  return <AIContext.Provider value={{ health, refresh, checking, healthError, ready, label, connectionNotice, connectionFailed, authorizationProvider: callback ? 'openrouter' : null, clearConnectionNotice, connectionRevision }}>{callback && !userId && connectionNotice && <div role="alert" className="ai-return-notice"><span>{connectionNotice}</span><button type="button" onClick={clearConnectionNotice}>Dismiss</button></div>}{children}</AIContext.Provider>
}
export const useAI = () => useContext(AIContext)
