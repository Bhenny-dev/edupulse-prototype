import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { aiRequest, getAiHealth } from '../lib/aiClient'
import { clearLegacyLocalModelDataOnce } from '../lib/legacyLocalModelCleanup'
import { visibleForOwner } from '../lib/agentRunScope.js'
import { useAuth } from './AuthContext'
import { clearProviderAuthorization, providerAuthorizationReturn, PROVIDER_CALLBACK_PATH } from '../lib/providerOAuth'
import { keyName } from '../lib/savedKeys'

const AIContext = createContext(null)
export function AIProvider({ children }) {
  const { user, authLoading } = useAuth()
  const userId = user?.accountId || user?.id, role = user?.role
  const [healthState, setHealthState] = useState(null)
  const healthScope = `${userId || 'public'}:${role || 'guest'}`
  const { health = null, checking = false, healthError = '' } = visibleForOwner(healthState, healthScope) || {}
  const latestHealth = useRef(0), callbackRequest = useRef(null)
  const currentHealthScope = useRef(healthScope)
  currentHealthScope.current = healthScope
  const [connectionNotice, setConnectionNotice] = useState(''), [connectionRevision, setConnectionRevision] = useState(0)
  const [connectionFailed, setConnectionFailed] = useState(false)
  useEffect(() => { void clearLegacyLocalModelDataOnce() }, [])
  const clearConnectionNotice = useCallback(() => { setConnectionNotice(''); setConnectionFailed(false) }, [])
  const [callback] = useState(() => providerAuthorizationReturn(new URL(window.location.href)))
  const refresh = useCallback(async signal => {
    if (currentHealthScope.current !== healthScope) throw new Error('The active EduPulse view changed.')
    const sequence = ++latestHealth.current
    const update = fields => {
      if (sequence === latestHealth.current && currentHealthScope.current === healthScope) {
        setHealthState(previous => ({ ownerId: healthScope, value: { ...visibleForOwner(previous, healthScope), ...fields } }))
      }
    }
    update({ checking: true, healthError: '' })
    try {
      const health = await getAiHealth(signal)
      if (!signal?.aborted) update({ health })
      return health
    } catch (error) {
      if (!signal?.aborted) update({ healthError: error.message })
      throw error
    } finally {
      update({ checking: false })
    }
  }, [healthScope])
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
      setConnectionNotice(result.warning || 'OpenRouter authorized and saved. “Change model” in the key’s menu lists its models. Usage follows your OpenRouter account limits.')
      await refresh()
    }).catch(err => { if (alive) { setConnectionFailed(true); setConnectionNotice(err.message) } })
    return () => { alive = false }
  }, [callback, userId, authLoading, refresh])
  const ready = Boolean(health?.ready)
  // Only an account's own saved key has a name. A guest's key and this server's own key are called by their provider.
  const keyLabel = health?.connection?.id ? keyName(health.connection) : ''
  const label = checking && !health ? 'Checking saved AI connection…' : healthError ? 'AI connection unavailable' : ready ? `${keyLabel || health.provider} · ${health.connection?.modelName || health.model}${health.connection?.source === 'personal' && !health.connection.testedAt ? ' · not tested' : ''}` : 'Set up Pulse AI'
  return <AIContext.Provider value={{ health, refresh, checking, healthError, ready, label, keyLabel, connectionNotice, connectionFailed, authorizationProvider: callback ? 'openrouter' : null, clearConnectionNotice, connectionRevision }}>{callback && !userId && connectionNotice && <div role="alert" className="ai-return-notice"><span>{connectionNotice}</span><button type="button" onClick={clearConnectionNotice}>Dismiss</button></div>}{children}</AIContext.Provider>
}
export const useAI = () => useContext(AIContext)
