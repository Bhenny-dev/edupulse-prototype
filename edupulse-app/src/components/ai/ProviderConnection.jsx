import { Spinner, SkeletonContent, LoadingStatus } from '../ui/LoadingFeedback'
import { useEffect, useState } from 'react'
import { Cpu, Plug, RefreshCw } from 'lucide-react'
import { aiRequest } from '../../lib/aiClient'
import { useAI } from '../../context/AIContext'
import { useAuth } from '../../context/AuthContext'
import { recordAudit } from '../../lib/audit'
import { rememberProviderAuthorization } from '../../lib/providerOAuth'
import openaiLogo from '../../assets/providers/openai.svg'
import claudeLogo from '../../assets/providers/claude-color.svg'
import geminiLogo from '../../assets/providers/gemini-color.svg'
import openrouterLogo from '../../assets/providers/openrouter.svg'
import deepseekLogo from '../../assets/providers/deepseek-color.svg'
import hermesLogo from '../../assets/providers/hermesagent.svg'

const providers = [
  { id: 'gemini', name: 'Google Gemini · free tier', link: 'https://aistudio.google.com/api-keys' },
  { id: 'groq', name: 'Groq · free tier', link: 'https://console.groq.com/keys' },
  { id: 'openrouter', name: 'OpenRouter · free models', link: 'https://openrouter.ai/settings/keys' },
  { id: 'huggingface', name: 'Hugging Face Inference · free credits', link: 'https://huggingface.co/settings/tokens' },
  { id: 'openai', name: 'OpenAI', link: 'https://platform.openai.com/api-keys' },
  { id: 'anthropic', name: 'Claude (Anthropic)', link: 'https://platform.claude.com/settings/keys' },
  { id: 'deepseek', name: 'DeepSeek', link: 'https://platform.deepseek.com/api_keys' },
  { id: 'hermes', name: 'Hermes (Nous Portal)', link: 'https://portal.nousresearch.com' },
]

export default function ProviderConnection() {
  const ai = useAI()
  const { user } = useAuth()
  const [provider, setProvider] = useState(user?.authenticated ? 'openai' : 'gemini')
  const [key, setKey] = useState(''), [models, setModels] = useState([]), [connection, setConnection] = useState(null)
  const [connections, setConnections] = useState([]), [loading, setLoading] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0), [loadFailed, setLoadFailed] = useState(false)
  const [workspaceId, setWorkspaceId] = useState(''), [workspaces, setWorkspaces] = useState([])
  const [busy, setBusy] = useState(false), [busyLabel, setBusyLabel] = useState(''), [editingKey, setEditingKey] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')

  function beginBusy(label) { setBusyLabel(label); setBusy(true) }
  function endBusy() { setBusyLabel(''); setBusy(false) }

  useEffect(() => {
    let alive = true
    const controller = new AbortController()
    setLoading(true); setLoadFailed(false); setError('')
    aiRequest('providers', 'GET', undefined, controller.signal).then(result => {
      if (!alive) return
      setConnection(result.connection); setConnections(result.connections || []); setModels(result.models || [])
      if (result.warning) setError(result.warning)
      if (ai.authorizationProvider) setProvider(ai.authorizationProvider)
      else if (result.connection) setProvider(result.connection.provider)
    }).catch(err => { if (alive) { setError(err.message); setLoadFailed(true) } }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false; controller.abort() }
  }, [ai.authorizationProvider, ai.connectionRevision, user?.id, loadAttempt])
  useEffect(() => { if (ai.health?.connection?.provider === provider) setConnection(ai.health.connection) }, [ai.health, provider])
  useEffect(() => { setWorkspaceId(connection?.provider === 'anthropic' ? connection.workspaceId || '' : '') }, [connection?.provider, connection?.workspaceId])

  async function connect(event, model) {
    event?.preventDefault(); beginBusy('Connecting to hosted provider…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try {
      const result = await aiRequest('providers', 'POST', { provider, ...(!model && key.trim() ? { apiKey: key.trim() } : {}), ...(model ? { model } : {}), ...(provider === 'anthropic' ? { workspaceId: model ? connection?.workspaceId || '' : workspaceId.trim() } : {}) })
      setConnection(result.connection); setModels(result.models || [])
      setConnections(previous => [...previous.filter(item => item.provider !== provider).map(item => ({ ...item, active: false })), { ...result.connection, active: true }])
      void recordAudit(user, 'ai_connection', 'success', provider)
      setKey(''); setEditingKey(false)
      try {
        const status = await ai.refresh()
        setNotice(`Connection saved. ${status.message}`)
      } catch { setNotice('Connection saved. The status check could not finish; use Check active connection to retry.') }
    } catch (err) { void recordAudit(user, 'ai_connection', 'failure', provider); setError(err.message) }
    finally { endBusy() }
  }

  async function authorizeOpenRouter() {
    beginBusy('Opening OpenRouter authorization…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try {
      const result = await aiRequest('provider-oauth', 'POST', { operation: 'start', provider: 'openrouter' })
      rememberProviderAuthorization(result.authorizationUrl); window.location.assign(result.authorizationUrl)
    } catch (err) { setError(err.message); endBusy() }
  }
  async function checkConnection() {
    beginBusy('Checking active connection…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try { const status = await ai.refresh(); setNotice(status.message) }
    catch (err) { setError(err.message) } finally { endBusy() }
  }
  async function testModel() {
    beginBusy('Testing selected model…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try {
      const result = await aiRequest('provider-test', 'POST', {})
      setConnection(result.connection)
      await ai.refresh()
      setNotice('Generation verified. The selected model answered a test request. Provider limits can still change.')
    } catch (err) { setError(err.message); await ai.refresh().catch(() => {}) }
    finally { endBusy() }
  }
  async function loadWorkspaces() {
    beginBusy('Loading Claude workspaces…'); setError(''); setNotice('')
    try {
      const result = await aiRequest('provider-workspaces', 'POST', { ...(editingKey || !savedCredential ? { apiKey: key.trim() } : {}) })
      setWorkspaces(result.workspaces)
      setNotice(result.workspaces.length ? 'Choose the workspace for this connection, then save it. No workspace was selected automatically.' : 'No workspaces were returned. Use the workspace ID from Claude Console if this key needs one.')
    } catch (err) { setError(err.message) } finally { endBusy() }
  }
  function chooseProvider(value) {
    const saved = connections.find(item => item.provider === value) || (connection?.provider === value ? connection : null)
    setProvider(value); setConnection(saved); setModels([]); setKey(''); setWorkspaceId(saved?.workspaceId || ''); setWorkspaces([]); setEditingKey(false); setError(''); setNotice(''); ai.clearConnectionNotice()
  }
  const savedCredential = connection?.source === 'personal' && connection.provider === provider
  async function disconnect() {
    beginBusy('Disconnecting hosted provider…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try {
      await aiRequest('providers', 'DELETE', undefined, undefined, { query: { provider } })
      void recordAudit(user, 'ai_connection', 'success', 'Disconnected')
      setConnections(previous => previous.filter(item => item.provider !== provider)); setConnection(null); setModels([]); setNotice('Provider removed from your saved connections.'); await ai.refresh()
    } catch (err) { setError(err.message) } finally { endBusy() }
  }
  const selected = providers.find(item => item.id === provider)
  const shownError = error || (ai.connectionFailed ? ai.connectionNotice : '')
  const shownNotice = notice || (!ai.connectionFailed ? ai.connectionNotice : '')
  const verified = ai.ready && (ai.health?.connection?.source !== 'personal' || ai.health?.connection?.testedAt)

  return <div className="card mb-24" data-pulse-target="AI connection"><div className="card-header"><h3><Cpu size={18} /> Pulse AI connection</h3><span className={`badge ${verified ? 'badge-published' : 'badge-draft'}`}>{ai.label}</span></div>
    <div className="card-body" aria-busy={loading || busy}>
      <p>Choose a hosted AI provider for Pulse.</p>
      {user?.authenticated && <p className="text-sm text-muted">This provider key belongs only to your account. Switching the admin view keeps the same account and key.</p>}
      <div className="ai-connection-options" role="group" aria-label="AI providers">
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={openaiLogo} alt="" width="36" height="36" /><strong>ChatGPT plan</strong><button type="button" className="btn btn-secondary btn-sm" disabled aria-label="Connect ChatGPT plan" title="ChatGPT plan sign-in requires OpenAI approval for this hosted app.">Connect</button></div>
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={openaiLogo} alt="" width="36" height="36" /><strong>OpenAI API</strong><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect OpenAI API" onClick={() => chooseProvider('openai')}>Connect</button></div>
        <div><img className="ai-provider-logo" src={claudeLogo} alt="" width="36" height="36" /><strong>Claude</strong><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Claude API" onClick={() => chooseProvider('anthropic')}>Connect</button></div>
        <div><img className="ai-provider-logo" src={geminiLogo} alt="" width="36" height="36" /><strong>Gemini</strong><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Gemini" onClick={() => chooseProvider('gemini')}>Connect</button></div>
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={openrouterLogo} alt="" width="36" height="36" /><strong>OpenRouter</strong><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading || !user} aria-label="Connect with OpenRouter" onClick={authorizeOpenRouter}>Connect</button></div>
        <div><img className="ai-provider-logo" src={deepseekLogo} alt="" width="36" height="36" /><strong>DeepSeek</strong><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect DeepSeek" onClick={() => chooseProvider('deepseek')}>Connect</button></div>
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={hermesLogo} alt="" width="36" height="36" /><strong>Hermes</strong><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Hermes" onClick={() => chooseProvider('hermes')}>Connect</button></div>
      </div>
      <details className="ai-connection-help"><summary>Connection details</summary><p>API usage has its own credits and permissions. ChatGPT and Claude subscriptions do not supply API keys. ChatGPT plan sign-in requires approval for this hosted app. <a href="https://developers.openai.com/siwc/token-sharing-open-source" target="_blank" rel="noreferrer">ChatGPT connection requirements</a></p></details>
      {loading ? <SkeletonContent label="Loading saved AI connections…" rows={3} /> : <>
        {connections.length > 0 && <p className="text-sm text-muted">Saved to your account: {connections.map(item => `${item.provider}${item.active ? ' (active)' : ''}`).join(', ')}. Select a provider below to reuse its saved connection.</p>}
        <label className="form-label" htmlFor="ai-provider">AI provider</label>
        <select id="ai-provider" className="form-input" value={provider} disabled={busy} onChange={event => chooseProvider(event.target.value)}>{providers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <form onSubmit={connect} className="ai-provider-content">
          {savedCredential && !editingKey ? <div role="status"><label className="form-label" htmlFor="saved-provider-key">Saved provider credential</label><input id="saved-provider-key" className="form-input" type="password" value="saved-credential" readOnly aria-describedby="saved-provider-note" /><p id="saved-provider-note" className="text-sm text-muted">{user?.authenticated ? 'Saved encrypted to your EduPulse account. Sign out and return without reconnecting.' : 'Saved for this browser session.'} Provider expiry or revocation still applies. This masked indicator does not contain your key.</p><button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { setEditingKey(true); setWorkspaceId(''); setWorkspaces([]) }}>Replace API key</button></div> : <><label className="form-label" htmlFor="provider-key">Provider API key</label><input id="provider-key" className="form-input" type="password" disabled={busy} autoComplete="off" spellCheck={false} value={key} onChange={event => setKey(event.target.value)} placeholder="Paste your provider key" maxLength={1024} />{savedCredential && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => { setEditingKey(false); setKey(''); setWorkspaceId(connection.workspaceId || ''); setWorkspaces([]) }}>Keep saved credential</button>}</>}
          <p className="text-sm text-muted">Saved credentials are encrypted on the server and private to your account. Sign out clears the device connection; Disconnect provider removes the saved connection. Keys are never returned to application JavaScript or stored in local storage. <a href={selected.link} target="_blank" rel="noreferrer">Get a key from {selected.name}</a>. Provider quotas and charges apply.</p>
          {provider === 'deepseek' && <p className="text-sm text-muted">DeepSeek runs with thinking turned off, so structured drafts come back complete. Its key is checked when the models load.</p>}
          {provider === 'hermes' && <p className="text-sm text-muted">Hermes connects with a Nous Portal API key. The Portal lists its own model catalogue and Hermes models come first when it offers them. The key is checked with a one-token request when you connect.</p>}
          {provider === 'anthropic' && <div className="ai-provider-content">
            <label className="form-label" htmlFor="claude-workspace">Claude workspace</label>
            <input id="claude-workspace" className="form-input" value={workspaceId} disabled={busy} onChange={event => setWorkspaceId(event.target.value)} list="claude-workspaces" placeholder="Optional for scoped keys" autoComplete="off" spellCheck={false} maxLength={107} aria-describedby="claude-workspace-note" />
            <datalist id="claude-workspaces">{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</datalist>
            <p id="claude-workspace-note" className="text-sm text-muted">Leave blank for a key scoped to one workspace. Other keys need the workspace ID from <a href="https://platform.claude.com/settings/workspaces" target="_blank" rel="noreferrer">Claude Console</a>. This selects where API usage is billed and data is handled.</p>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy || (!key.trim() && (!savedCredential || editingKey))} onClick={loadWorkspaces}>Load Claude workspaces</button>
            {workspaces.length > 0 && <><label className="form-label" htmlFor="claude-workspace-choice">Available Claude workspaces</label><select id="claude-workspace-choice" className="form-input" disabled={busy} value={workspaces.some(workspace => workspace.id === workspaceId) ? workspaceId : ''} onChange={event => setWorkspaceId(event.target.value)}><option value="">Choose a workspace</option>{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></>}
          </div>}
          <div className="ai-actions"><button className="btn btn-primary" disabled={busy || (!key.trim() && (!savedCredential || editingKey))}>{busy ? <Spinner /> : <Plug size={16} />} {busy ? 'Connecting…' : provider === 'anthropic' && workspaceId.trim() !== (connection?.workspaceId || '') ? 'Save workspace and load models' : savedCredential && !editingKey ? ai.health?.connection?.provider === provider ? 'Refresh models' : 'Use saved connection' : 'Connect and load models'}</button>{connection?.source === 'personal' && <button type="button" className="btn btn-secondary" disabled={busy} onClick={disconnect}>Disconnect provider</button>}</div>
          {connection?.provider === provider && models.length > 0 && <div className="ai-provider-content"><label className="form-label" htmlFor="provider-model">Available model</label><select id="provider-model" className="form-input" value={connection.model} disabled={busy} onChange={event => { void connect(null, event.target.value) }}>{!connection.model && <option value="" disabled>Choose a model</option>}{models.map(model => <option key={model.id} value={model.id}>{model.name}</option>)}</select><p className="text-sm text-muted">{models.length} models discovered from the API{models.some(model => model.free) ? `; ${models.filter(model => model.free).length} free models are listed first` : ''}. Model listing does not verify inference access or quota. Your selection takes effect without reloading.</p></div>}
        </form>
        <div className="ai-actions ai-provider-content"><button className="btn btn-secondary btn-sm" disabled={busy} onClick={checkConnection}>{busy && !error && !notice ? <Spinner size={14} /> : <RefreshCw size={14} />} Check active connection</button>{connection?.provider === provider && connection.model && <button className="btn btn-primary btn-sm" disabled={busy || editingKey || ai.health?.connection?.provider !== provider || (provider === 'anthropic' && workspaceId.trim() !== (connection.workspaceId || ''))} onClick={testModel}>{busy && <Spinner size={14} />} Test selected model</button>}</div>
        {connection?.provider === provider && <p className="text-sm text-muted">Test selected model sends a short generation request and uses provider quota.{connection.testedAt ? ` Last successful generation: ${new Date(connection.testedAt).toLocaleString()}.` : ' Generation has not been verified.'}</p>}
        {busy && <LoadingStatus label={busyLabel || 'Updating hosted provider…'} />}
      </>}
      {loadFailed && !loading && <button className="btn btn-secondary btn-sm" onClick={() => setLoadAttempt(value => value + 1)}>Retry saved connections</button>}
      {shownError && <p role="alert" className="ai-notice">{shownError}</p>}{shownNotice && shownNotice !== shownError && <p role="status" className="ai-notice">{shownNotice}</p>}
    </div>
  </div>
}
