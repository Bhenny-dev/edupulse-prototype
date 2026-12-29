import { useCallback, useEffect } from 'react'
import { useAI } from '../../context/AIContext'

/** The AI status for a dialog that sends requests. Home does not read it, so the dialog reads it once. `connected` stays undefined until it is known. */
export default function useAIStatus() {
  const ai = useAI(), { health, ready, refresh } = ai, unknown = !health
  useEffect(() => {
    if (!unknown) return undefined
    const reading = new AbortController()
    void refresh(reading.signal).catch(() => {})
    return () => reading.abort()
  }, [unknown, refresh])
  /** Asks again before a request when the last answer was not "ready", and says why nothing can be sent. */
  const check = useCallback(async signal => {
    if (ready) return
    const now = await refresh(signal)
    if (!now.ready) throw Object.assign(new Error(now.message || 'Connect a hosted provider in AI settings, then retry.'), { code: 'MODEL_UNAVAILABLE' })
  }, [ready, refresh])
  return { ...ai, connected: health ? Boolean(health.ready || health.connection) : undefined, check }
}
