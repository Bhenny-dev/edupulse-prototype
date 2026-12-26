import { Spinner, SkeletonContent } from '../ui/LoadingFeedback'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Cloud, RefreshCw, Workflow, Search } from 'lucide-react'
import { useAI } from '../../context/AIContext'
import { useAuth } from '../../context/AuthContext'
import { recordAgentRun, visibleAgentRun } from '../../lib/agentRunScope.js'
import ProviderConnection from './ProviderConnection'
import { AGENT_META } from './agentMeta'
import './ai.css'

const AGENT_NAMES = Object.keys(AGENT_META)

function agentState(report) {
  if (!report) return 'Not in last run'
  if (report.status === 'declined') return 'Blocked by policy'
  if (report.status === 'skipped') return 'Skipped'
  if (report.status === 'done' && report.goalMet) return 'Completed'
  return 'Warning'
}

export default function AISettings() {
  const { user } = useAuth()
  const agentOwnerId = `${user?.accountId || user?.id || 'public'}`
  const ai = useAI(), { health, refresh: refreshShared } = ai
  const [busy, setBusy] = useState(true), [error, setError] = useState(''), [agentRunState, setAgentRunState] = useState(() => ({ ownerId: agentOwnerId, value: null }))
  const refresh = useCallback(async signal => {
    setBusy(true); setError('')
    try { await refreshShared(signal) } catch (err) { if (!signal?.aborted) setError(err.message) }
    finally { if (!signal?.aborted) setBusy(false) }
  }, [refreshShared])
  useEffect(() => { const controller = new AbortController(); void refresh(controller.signal); return () => controller.abort() }, [refresh, user?.id])
  useEffect(() => { setAgentRunState({ ownerId: agentOwnerId, value: null }) }, [agentOwnerId])
  useEffect(() => {
    const onReport = event => setAgentRunState(current => recordAgentRun(current, event.detail, agentOwnerId))
    window.addEventListener('edupulse-agent-report', onReport)
    return () => window.removeEventListener('edupulse-agent-report', onReport)
  }, [agentOwnerId])
  useEffect(() => {
    const saved = health?.pipeline?.recentAgentRun
    if (!saved) return
    setAgentRunState(current => recordAgentRun(current, saved, agentOwnerId))
  }, [health?.pipeline?.recentAgentRun, agentOwnerId])
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 60_000)
    const onVisibility = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility) }
  }, [refresh, user?.id])

  const pipeline = health?.pipeline
  const generationVerified = health?.connection?.source !== 'personal' || Boolean(health?.connection?.testedAt)
  const agentRun = visibleAgentRun(agentRunState, agentOwnerId)
  const agentReports = useMemo(() => new Map((agentRun?.agents || []).map(report => [report.agent, report])), [agentRun])
  const connectionStatus = !health?.ready ? busy ? 'Checking connection' : 'Unavailable' : health.connection?.source !== 'personal' ? 'Connected' : generationVerified ? 'Generation verified' : health.connection?.catalogCount ? 'Model listed · generation not tested' : 'Saved connection · catalog not synchronized'
  return <div className="ai-library">
    <ProviderConnection />
    <div className="card mb-24" data-pulse-target="AI pipeline status"><div className="card-header"><h3><Workflow size={18} /> Agentic RAG pipeline</h3></div>
      <div className="card-body">
        {busy && !health ? <SkeletonContent label="Checking AI services…" rows={4} /> : !health ? <p>AI service status is unavailable. Open diagnostics below to retry.</p> : <div className="ai-pipeline-grid" aria-busy={busy}>
          <div><h5><Cloud size={12} /> Hosted generation</h5><span className={`badge ${health?.ready && generationVerified ? 'badge-published' : 'badge-draft'}`}>{connectionStatus}</span><p>{health?.model ? `${health.provider} · ${health.model}` : 'Choose a hosted provider above.'}</p><small>{health?.message}</small></div>
          <div><h5><Search size={12} /> Source retrieval</h5><strong>PostgreSQL full-text search</strong><p>{health?.database.message}</p><small>{pipeline?.retrieval || 'Keyword ranking. No model is downloaded or run on this device.'}</small></div>
          <div><h5>Private source library</h5><strong>{user?.authenticated && health?.database.ready ? 'Private to this account' : health?.database.kind || 'Unavailable'}</strong><p>{health?.database.message}</p><small>Source passages are searched inside the authorized account scope.</small></div>
          <div><h5>Document sandbox</h5><strong>{pipeline?.extraction.sandbox || 'Status unavailable'}</strong><p>{pipeline ? `${pipeline.extraction.formats.map(f => f.toUpperCase()).join(', ')} · up to ${Math.round(pipeline.extraction.maxBytes / 1e6)} MB` : ''}</p><small>Text extraction is bounded and isolated. Scanned images require a searchable text copy.</small></div>
        </div>}
        <section className="ai-agent-status" aria-label="Agent execution status">
          <div className="ai-agent-status-heading"><h4>Agent activity</h4><p>{agentRun ? `Latest run · ${new Date(agentRun.checkedAt).toLocaleString()}` : 'No agent run has been observed in this page session.'}</p></div>
          <div className="ai-agent-status-grid">{AGENT_NAMES.map(name => {
            const report = agentReports.get(name), state = agentState(report)
            return <div className={`ai-agent-status-card is-${state.toLowerCase().replaceAll(' ', '-')}`} key={name}>
              <strong>{name}</strong><span>{state}</span><small>{report ? `${report.steps} ${report.steps === 1 ? 'step' : 'steps'} · ${report.ms} ms` : AGENT_META[name].role}</small>
            </div>
          })}</div>
          <p className="text-sm text-muted">Statuses come from the latest run observed for this account. Agents absent from that run are shown as not run; provider connectivity alone does not mark an agent ready.</p>
        </section>
        <p className="ai-notice">{user?.authenticated ? 'Documents are private to your verified account.' : 'Preview access searches the public product guide. Sign in to build a private library.'} Generation uses your hosted provider. Retrieval uses keyword search; EduPulse does not run AI models on this device.</p>
        {error && <p role="alert" className="ai-notice">{error}</p>}
        <details className="ai-status-diagnostics"><summary>Pipeline diagnostics</summary><p>Service status refreshes when this page opens and every minute while it is visible.</p><button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => refresh()}>{busy ? <Spinner size={14} /> : <RefreshCw size={14} />} Refresh status now</button>{health?.checkedAt && <p className="text-sm text-muted">Last checked: {new Date(health.checkedAt).toLocaleString()}</p>}</details>
      </div></div>
  </div>
}
