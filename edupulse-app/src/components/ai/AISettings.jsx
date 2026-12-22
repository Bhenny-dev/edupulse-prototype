import { Spinner, SkeletonContent } from '../ui/LoadingFeedback'
import { useCallback, useEffect, useState } from 'react'
import { Cloud, RefreshCw, Workflow, Search } from 'lucide-react'
import { useAI } from '../../context/AIContext'
import { useAuth } from '../../context/AuthContext'
import ProviderConnection from './ProviderConnection'
import { AGENT_META } from './agentMeta'
import './ai.css'

export default function AISettings() {
  const { user } = useAuth()
  const ai = useAI(), { health, refresh: refreshShared } = ai
  const [busy, setBusy] = useState(true), [error, setError] = useState('')
  const refresh = useCallback(async signal => {
    setBusy(true); setError('')
    try { await refreshShared(signal) } catch (err) { if (!signal?.aborted) setError(err.message) }
    finally { if (!signal?.aborted) setBusy(false) }
  }, [refreshShared])
  useEffect(() => { const controller = new AbortController(); void refresh(controller.signal); return () => controller.abort() }, [refresh, user?.id])
  const pipeline = health?.pipeline
  const generationVerified = health?.connection?.source !== 'personal' || Boolean(health?.connection?.testedAt)
  return <div className="ai-library">
    <ProviderConnection />
    <div className="card mb-24" data-pulse-target="AI pipeline status"><div className="card-header"><h3><Workflow size={18} /> Agentic RAG pipeline</h3><button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => refresh()}>{busy ? <Spinner size={14} /> : <RefreshCw size={14} />} Check status</button></div>
      <div className="card-body">
        {busy && !health ? <SkeletonContent label="Checking AI services…" rows={4} /> : !health ? <p>AI service status is unavailable. Use Check status to retry.</p> : <div className="ai-pipeline-grid" aria-busy={busy}>
          <div><h5><Cloud size={12} /> Hosted generation</h5><span className={`badge ${ai.ready && generationVerified ? 'badge-published' : 'badge-draft'}`}>{ai.ready ? health?.connection?.source !== 'personal' ? 'Connected' : generationVerified ? 'Generation verified' : 'Model listed · not tested' : busy ? 'Checking…' : 'Not connected'}</span><p>{health?.model ? `${health.provider} · ${health.model}` : 'Choose a hosted provider above.'}</p><small>{health?.message}</small></div>
          <div><h5><Search size={12} /> Source retrieval</h5><strong>PostgreSQL full-text search</strong><p>{health?.database.message}</p><small>{pipeline?.retrieval || 'Keyword ranking. No model is downloaded or run on this device.'}</small></div>
          <div><h5>Private source library</h5><strong>{health?.database.kind || '—'}</strong><p>{health?.database.message}</p><small>Source passages are searched inside the authorized account scope.</small></div>
          <div><h5>Document sandbox</h5><strong>{pipeline?.extraction.sandbox || '—'}</strong><p>{pipeline ? `${pipeline.extraction.formats.map(f => f.toUpperCase()).join(', ')} · up to ${Math.round(pipeline.extraction.maxBytes / 1e6)} MB` : ''}</p><small>Text extraction is bounded and isolated. Scanned images require a searchable text copy.</small></div>
        </div>}
        <div className="ai-agent-chips" aria-label="Named agents">{Object.entries(AGENT_META).map(([name, meta]) => <span key={name} className="ai-agent-chip" style={{ '--agent-color': meta.color }} title={meta.role}>{name}</span>)}</div>
        <p className="ai-notice">{user?.authenticated ? 'Documents are private to your verified account.' : 'Preview access searches the public product guide. Sign in to build a private library.'} Generation uses your hosted provider. Retrieval uses keyword search; EduPulse does not run AI models on this device.</p>
        {error && <p role="alert" className="ai-notice">{error}</p>}
        {health?.checkedAt && <p className="text-sm text-muted">Last checked: {new Date(health.checkedAt).toLocaleString()}</p>}
      </div></div>
  </div>
}
