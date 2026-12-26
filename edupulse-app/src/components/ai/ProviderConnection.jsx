import { Spinner, SkeletonContent, LoadingStatus } from '../ui/LoadingFeedback'
import { useEffect, useRef, useState } from 'react'
import { Cloud, Cpu, Network, Plug, RefreshCw, Sparkles, Zap } from 'lucide-react'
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
  { id: 'gemini', name: 'Google Gemini · free tier on eligible models*', link: 'https://aistudio.google.com/api-keys' },
  { id: 'groq', name: 'Groq · free plan limits*', link: 'https://console.groq.com/keys' },
  { id: 'openrouter', name: 'OpenRouter · free models', link: 'https://openrouter.ai/settings/keys' },
  { id: 'cohere', name: 'Cohere · free trial (evaluation only)*', link: 'https://dashboard.cohere.com/api-keys' },
  { id: 'cerebras', name: 'Cerebras · one-time $5 trial credits (evaluation only)*', link: 'https://cloud.cerebras.ai/' },
  { id: 'publicai', name: 'Public AI · one-time $2 starter credit*', link: 'https://platform.publicai.co/settings/api-keys' },
  { id: 'nvidia', name: 'NVIDIA NIM · free preview (testing only)*', link: 'https://build.nvidia.com/explore/discover' },
  { id: 'sambanova', name: 'SambaNova · free tier*', link: 'https://cloud.sambanova.ai/apis' },
  { id: 'cloudflare', name: 'Cloudflare Workers AI · daily free allocation*', link: 'https://dash.cloudflare.com/profile/api-tokens' },
  { id: 'huggingface', name: 'Hugging Face Inference · no included Free credits*', link: 'https://huggingface.co/settings/tokens' },
  { id: 'openai', name: 'OpenAI API · provider pricing', link: 'https://platform.openai.com/api-keys' },
  { id: 'anthropic', name: 'Claude API · provider pricing', link: 'https://platform.claude.com/settings/keys' },
  { id: 'deepseek', name: 'DeepSeek · API pricing', link: 'https://platform.deepseek.com/api_keys' },
  { id: 'hermes', name: 'Hermes (Nous Portal) · plan pricing', link: 'https://portal.nousresearch.com' },
]

export default function ProviderConnection() {
  const ai = useAI()
  const { user } = useAuth()
  const [provider, setProvider] = useState('gemini')
  const [key, setKey] = useState(''), [models, setModels] = useState([]), [connection, setConnection] = useState(null)
  const [connections, setConnections] = useState([]), [loading, setLoading] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0), [loadFailed, setLoadFailed] = useState(false)
  const [workspaceId, setWorkspaceId] = useState(''), [workspaces, setWorkspaces] = useState([]), [accountId, setAccountId] = useState('')
  const [busy, setBusy] = useState(false), [busyLabel, setBusyLabel] = useState(''), [editingKey, setEditingKey] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const requestRef = useRef(0), abortRef = useRef(null), pasteTimerRef = useRef(null), pendingPasteRef = useRef('')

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
  useEffect(() => { setAccountId(connection?.provider === 'cloudflare' ? connection.cloudflareAccountId || '' : '') }, [connection?.provider, connection?.cloudflareAccountId])
  useEffect(() => () => { abortRef.current?.abort(); window.clearTimeout(pasteTimerRef.current) }, [])
  async function connect(event, model, pastedKey, providerOverride) {
    event?.preventDefault()
    abortRef.current?.abort()
    const controller = new AbortController(), requestId = ++requestRef.current
    abortRef.current = controller
    const targetProvider = providerOverride || provider
    const submittedKey = typeof pastedKey === 'string' ? pastedKey.trim() : key.trim()
    const savedTarget = connections.find(item => item.provider === targetProvider) || (connection?.provider === targetProvider ? connection : null)
    const restoring = !model && !submittedKey && Boolean(savedTarget)
    beginBusy(model ? 'Saving the selected model…' : restoring ? 'Restoring the saved connection and models…' : 'Validating the credential and discovering models…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try {
      const result = await aiRequest('providers', 'POST', { provider: targetProvider, ...(!model && submittedKey ? { apiKey: submittedKey } : {}), ...(model ? { model } : {}), ...(targetProvider === 'anthropic' ? { workspaceId: model ? savedTarget?.workspaceId || '' : workspaceId.trim() } : {}), ...(targetProvider === 'cloudflare' ? { cloudflareAccountId: model ? savedTarget?.cloudflareAccountId || '' : accountId.trim() } : {}) }, controller.signal)
      if (requestId !== requestRef.current) return
      setConnection(result.connection); setModels(result.models || [])
      setConnections(previous => [...previous.filter(item => item.provider !== targetProvider).map(item => ({ ...item, active: false })), { ...result.connection, active: true }])
      void recordAudit(user, 'ai_connection', 'success', targetProvider)
      setKey(''); setEditingKey(false)
      pendingPasteRef.current = ''
      await ai.refresh().catch(() => {})
      setNotice(`${restoring ? 'Saved connection restored' : model ? 'Model selection saved' : 'Credential accepted'} and the model list synchronized. A listed model does not confirm generation access or quota; generation checks are optional.`)
    } catch (err) { if (requestId === requestRef.current && !controller.signal.aborted) { void recordAudit(user, 'ai_connection', 'failure', targetProvider); setError(err.message) } }
    finally { if (requestId === requestRef.current) endBusy() }
  }

  function handleCredentialPaste(event) {
    const pastedKey = event.clipboardData?.getData('text')?.trim()
    if (!pastedKey) return
    event.preventDefault()
    setKey(pastedKey); setError(''); setNotice(''); pendingPasteRef.current = pastedKey
    window.clearTimeout(pasteTimerRef.current)
    if (provider === 'cloudflare' && !/^[a-f0-9]{32}$/i.test(accountId.trim())) {
      setNotice('Credential pasted. Add the Cloudflare account ID and EduPulse will finish the connection automatically.')
      return
    }
    pasteTimerRef.current = window.setTimeout(() => { pendingPasteRef.current = ''; void connect(null, undefined, pastedKey, provider) }, 250)
  }
  function changeCloudflareAccountId(value) {
    setAccountId(value)
    if (pendingPasteRef.current && /^[a-f0-9]{32}$/i.test(value.trim())) {
      window.clearTimeout(pasteTimerRef.current)
      const pastedKey = pendingPasteRef.current
      pasteTimerRef.current = window.setTimeout(() => { pendingPasteRef.current = ''; void connect(null, undefined, pastedKey, 'cloudflare') }, 250)
    }
  }

  async function authorizeOpenRouter() {
    beginBusy('Opening OpenRouter authorization…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try {
      const result = await aiRequest('provider-oauth', 'POST', { operation: 'start', provider: 'openrouter' })
      rememberProviderAuthorization(result.authorizationUrl); window.location.assign(result.authorizationUrl)
    } catch (err) { setError(err.message); endBusy() }
  }
  async function checkConnection() {
    beginBusy('Synchronizing the saved model list…'); setError(''); setNotice(''); ai.clearConnectionNotice()
    try { const result = await aiRequest('providers', 'GET'); setConnection(result.connection); setConnections(result.connections || []); setModels(result.models || []); if (result.warning) setError(result.warning); else setNotice('The provider model list is synchronized. Generation access and quota remain account-specific.'); await ai.refresh() }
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
    window.clearTimeout(pasteTimerRef.current); pendingPasteRef.current = ''
    abortRef.current?.abort(); requestRef.current++
    setProvider(value); setConnection(saved); setModels([]); setKey(''); setWorkspaceId(saved?.workspaceId || ''); setAccountId(saved?.cloudflareAccountId || ''); setWorkspaces([]); setEditingKey(false); setError(''); setNotice(''); ai.clearConnectionNotice()
    if (saved && saved.provider !== connection?.provider) void connect(null, undefined, '', value)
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
  const selectedModel = models.find(model => model.id === connection?.model)
  const shownError = error || (ai.connectionFailed ? ai.connectionNotice : '')
  const shownNotice = notice || (!ai.connectionFailed ? ai.connectionNotice : '')
  const configured = connection?.provider === provider && Boolean(connection.model)

  return <div className="card mb-24" data-pulse-target="AI connection"><div className="card-header"><h3><Cpu size={18} /> Pulse AI connection</h3><span className={`badge ${configured ? 'badge-published' : 'badge-draft'}`}>{busy ? busyLabel || 'Updating connection…' : configured ? 'Connected · model listed' : 'Choose a hosted provider'}</span></div>
    <div className="card-body" aria-busy={loading || busy}>
      <p>Choose a hosted AI provider for Pulse.</p>
      {user?.authenticated && <p className="text-sm text-muted">This provider key belongs only to your account. Switching the admin view keeps the same account and key.</p>}
      <details className="ai-provider-browse"><summary>Browse providers and access plans</summary><div className="ai-connection-options" role="group" aria-label="AI providers">
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={openaiLogo} alt="" width="36" height="36" /><strong>ChatGPT plan</strong><small>Hosted sign-in approval required</small><button type="button" className="btn btn-secondary btn-sm" disabled aria-label="Connect ChatGPT plan" title="ChatGPT plan sign-in requires OpenAI approval for this hosted app.">Connect</button></div>
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={openaiLogo} alt="" width="36" height="36" /><strong>OpenAI API</strong><small>Paid API usage</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect OpenAI API" onClick={() => chooseProvider('openai')}>Connect</button></div>
        <div><img className="ai-provider-logo" src={claudeLogo} alt="" width="36" height="36" /><strong>Claude</strong><small>Paid API usage</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Claude API" onClick={() => chooseProvider('anthropic')}>Connect</button></div>
        <div><img className="ai-provider-logo" src={geminiLogo} alt="" width="36" height="36" /><strong>Gemini</strong><small>Free tier on eligible models</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Gemini" onClick={() => chooseProvider('gemini')}>Connect</button></div>
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={openrouterLogo} alt="" width="36" height="36" /><strong>OpenRouter</strong><small>Free and paid model routes</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading || !user} aria-label="Connect with OpenRouter" onClick={authorizeOpenRouter}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Sparkles size={28} /></span><strong>Cohere</strong><small>Evaluation trial only</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Cohere" onClick={() => chooseProvider('cohere')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Cpu size={28} /></span><strong>Cerebras</strong><small>One-time trial; evaluation only</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Cerebras" onClick={() => chooseProvider('cerebras')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Cpu size={28} /></span><strong>Public AI</strong><small>$2 starter credit; one-time</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Public AI" onClick={() => chooseProvider('publicai')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Cpu size={28} /></span><strong>NVIDIA NIM</strong><small>Free preview; testing only</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect NVIDIA NIM" onClick={() => chooseProvider('nvidia')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Zap size={28} /></span><strong>Groq</strong><small>Free on select models</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Groq" onClick={() => chooseProvider('groq')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Network size={28} /></span><strong>Hugging Face</strong><small>No included Free credits</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Hugging Face Inference" onClick={() => chooseProvider('huggingface')}>Connect</button></div>
        <div><img className="ai-provider-logo" src={deepseekLogo} alt="" width="36" height="36" /><strong>DeepSeek</strong><small>Paid API usage</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect DeepSeek" onClick={() => chooseProvider('deepseek')}>Connect</button></div>
        <div><img className="ai-provider-logo ai-provider-logo-mono" src={hermesLogo} alt="" width="36" height="36" /><strong>Hermes</strong><small>Free variants and priced models</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Hermes" onClick={() => chooseProvider('hermes')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Cpu size={28} /></span><strong>SambaNova</strong><small>Free preview; evaluation only</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect SambaNova" onClick={() => chooseProvider('sambanova')}>Connect</button></div>
        <div><span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Cloud size={28} /></span><strong>Cloudflare AI</strong><small>10,000 free neurons per day</small><button type="button" className="btn btn-secondary btn-sm" disabled={busy || loading} aria-label="Connect Cloudflare Workers AI" onClick={() => chooseProvider('cloudflare')}>Connect</button></div>
      </div></details>
      <details className="ai-connection-help"><summary>Connection details</summary><p>API usage has its own credits and permissions. ChatGPT and Claude subscriptions do not supply API keys. ChatGPT plan sign-in requires approval for this hosted app. <a href="https://developers.openai.com/siwc/token-sharing-open-source" target="_blank" rel="noreferrer">ChatGPT connection requirements</a></p></details>
      {loading ? <SkeletonContent label="Loading saved AI connections…" rows={3} /> : <>
        {connections.length > 0 && <p className="text-sm text-muted">Saved to your account: {connections.map(item => `${item.provider}${item.active ? ' (active)' : ''}`).join(', ')}. Selecting a saved provider restores it and synchronizes its model list automatically.</p>}
        <label className="form-label" htmlFor="ai-provider">AI provider</label>
        <select id="ai-provider" className="form-input" value={provider} disabled={busy} onChange={event => chooseProvider(event.target.value)}>{providers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        {configured && <div className="ai-provider-status" role="status"><strong>{provider === 'hermes' ? 'Catalog loaded · key unverified' : 'Connected · model listed'}</strong><span>{models.length || connection.catalogCount || 0} available text models</span><span>Default model: {selectedModel?.name || connection.model}</span><span>{connection.catalogSyncedAt ? `Last synchronized ${new Date(connection.catalogSyncedAt).toLocaleString()}` : 'Model list synchronization time unavailable'}</span><small>{provider === 'hermes' ? 'Nous Portal’s public model catalog does not validate this API key. A real generation request will check access and use your provider quota.' : 'Credential and model listing were accepted. Generation access and provider quota have not been tested.'}</small></div>}
        {!configured && <p className="text-sm text-muted">Paste an API key to validate it and load compatible text models automatically. This does not send a generation request.</p>}
        <form onSubmit={connect} className="ai-provider-content">
          {savedCredential && !editingKey ? <div role="status"><label className="form-label" htmlFor="saved-provider-key">Saved provider credential</label><input id="saved-provider-key" className="form-input" type="password" value="saved-credential" readOnly aria-describedby="saved-provider-note" /><p id="saved-provider-note" className="text-sm text-muted">{user?.authenticated ? 'Saved encrypted to your EduPulse account. Sign out and return without reconnecting.' : 'Saved for this browser session.'} Provider expiry or revocation still applies. This masked indicator does not contain your key.</p></div> : <><label className="form-label" htmlFor="provider-key">Provider API key</label><input id="provider-key" className="form-input" type="password" disabled={busy} autoComplete="off" spellCheck={false} value={key} onChange={event => setKey(event.target.value)} onPaste={handleCredentialPaste} placeholder="Paste your provider key" maxLength={1024} /></>}
          <p className="text-sm text-muted">Saved credentials are encrypted on the server and private to your account. Sign out clears the device connection; Disconnect provider removes the saved connection. Keys are never returned to application JavaScript or stored in local storage. <a href={selected.link} target="_blank" rel="noreferrer">Get a key from {selected.name}</a>. Provider quotas and charges apply.</p>
          {provider === 'deepseek' && <p className="text-sm text-muted">DeepSeek runs with thinking turned off, so structured drafts come back complete. Its key is checked when the models load.</p>}
          {provider === 'gemini' && <p className="text-sm text-muted">Google may use prompts and responses sent through its Free tier to improve its products. Check your school’s data policy before sending protected course or student information; paid-tier data terms differ.</p>}
          {provider === 'huggingface' && <p className="text-sm text-muted">Hugging Face Free accounts have no included monthly Inference Providers credits. Some models may have live routes listed at $0, but account access can vary and default routing can choose a paid route. Check the selected model's route before generating. Paid usage requires purchased credits or an eligible paid plan; custom provider keys are billed by that provider.</p>}
          {provider === 'cohere' && <p className="text-sm text-muted">Cohere trial keys are free for evaluation and proof-of-concept work, not production delivery. The Chat trial currently allows 20 requests per minute and 1,000 calls per month. Use a paid production key for live course delivery; limits and model access can change.</p>}
          {provider === 'cerebras' && <p className="text-sm text-muted">Cerebras offers a one-time $5 promotional credit after adding a valid payment method. It expires after 30 days, does not renew, and API access pauses when it runs out unless you separately buy credits. This trial is for development, evaluation, and experimentation, not production use.</p>}
          {provider === 'publicai' && <p className="text-sm text-muted">New Public AI accounts receive a one-time $2 starter balance for models billed at the listed per-token rates; it does not renew. Its API docs do not list structured JSON mode, so EduPulse asks for JSON in the prompt and validates the response. Public AI says requests may be routed to independent model providers, no data-processing agreements are available, and sensitive data should not be sent. Check school policy before sending course or student data.</p>}
          {provider === 'nvidia' && <p className="text-sm text-muted">NVIDIA Developer Program access is free for prototyping, research, development and testing. It is not licensed for production use or services serving real end users; production requires NVIDIA AI Enterprise. Model listings do not confirm account access or rate limits. Use synthetic data only; do not send real course or student data.</p>}
          {provider === 'hermes' && <p className="text-sm text-muted">Hermes connects with a Nous Portal API key. The Portal lists its own model catalogue and Hermes models come first when it offers them. Its public model list cannot validate a key; EduPulse does not send a generation request during setup.</p>}
          {provider === 'sambanova' && <p className="text-sm text-muted">SambaNova’s current Free Tier lists gpt-oss-120b and gemma-4-31B-it at 20 requests per day per model when no payment method is linked. All SambaCloud models are previews for evaluation and experimentation, not production use; quotas and availability can change.</p>}
          {provider === 'cloudflare' && <div className="ai-provider-content">
            <label className="form-label" htmlFor="cloudflare-account-id">Cloudflare account ID</label>
            <input id="cloudflare-account-id" className="form-input" value={accountId} disabled={busy} onChange={event => changeCloudflareAccountId(event.target.value)} placeholder="32-character account ID" autoComplete="off" spellCheck={false} maxLength={32} pattern="[a-fA-F0-9]{32}" aria-describedby="cloudflare-account-note" />
            <p id="cloudflare-account-note" className="text-sm text-muted">Workers AI needs an account ID and an API token with Workers AI access. Find the ID in <a href="https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/" target="_blank" rel="noreferrer">Cloudflare account details</a>. Cloudflare includes 10,000 free neurons per day; some models require a paid plan.</p>
          </div>}
          {(!savedCredential || editingKey || (provider === 'cloudflare' && accountId.trim() !== (connection?.cloudflareAccountId || '')) || (provider === 'anthropic' && workspaceId.trim() !== (connection?.workspaceId || ''))) && <div className="ai-actions"><button className="btn btn-primary" disabled={busy || (!key.trim() && (!savedCredential || editingKey))}>{busy ? <Spinner /> : <Plug size={16} />} {busy ? 'Connecting…' : provider === 'anthropic' && workspaceId.trim() !== (connection?.workspaceId || '') ? 'Save workspace and synchronize' : provider === 'cloudflare' && accountId.trim() !== (connection?.cloudflareAccountId || '') ? (savedCredential ? 'Save account ID and synchronize' : 'Connect and synchronize') : 'Connect and synchronize'}</button></div>}
          <details className="ai-provider-advanced"><summary>Advanced settings and diagnostics</summary>
            {savedCredential && !editingKey && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { setEditingKey(true); setWorkspaceId(''); setWorkspaces([]) }}>Replace API key</button>}
            {savedCredential && editingKey && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { window.clearTimeout(pasteTimerRef.current); pendingPasteRef.current = ''; setKey(''); setEditingKey(false); setError(''); setNotice('') }}>Keep saved credential</button>}
            {provider === 'anthropic' && <div className="ai-provider-content"><label className="form-label" htmlFor="claude-workspace">Claude workspace</label><input id="claude-workspace" className="form-input" value={workspaceId} disabled={busy} onChange={event => setWorkspaceId(event.target.value)} list="claude-workspaces" placeholder="Optional for scoped keys" autoComplete="off" spellCheck={false} maxLength={107} aria-describedby="claude-workspace-note" /><datalist id="claude-workspaces">{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</datalist><p id="claude-workspace-note" className="text-sm text-muted">Leave blank for a key scoped to one workspace. Other keys need the workspace ID from <a href="https://platform.claude.com/settings/workspaces" target="_blank" rel="noreferrer">Claude Console</a>. This selects where API usage is billed and data is handled.</p><button type="button" className="btn btn-secondary btn-sm" disabled={busy || (!key.trim() && (!savedCredential || editingKey))} onClick={loadWorkspaces}>Load Claude workspaces</button>{workspaces.length > 0 && <><label className="form-label" htmlFor="claude-workspace-choice">Available Claude workspaces</label><select id="claude-workspace-choice" className="form-input" disabled={busy} value={workspaces.some(workspace => workspace.id === workspaceId) ? workspaceId : ''} onChange={event => setWorkspaceId(event.target.value)}><option value="">Choose a workspace</option>{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></>}</div>}
            {connection?.provider === provider && models.length > 0 && <div className="ai-provider-content"><label className="form-label" htmlFor="provider-model">Manually select a model</label><select id="provider-model" className="form-input" value={connection.model} disabled={busy} onChange={event => { void connect(null, event.target.value, undefined, provider) }}>{!connection.model && <option value="" disabled>Choose a model</option>}{models.map(model => <option key={model.id} value={model.id}>{model.name} · {model.pricing?.label || 'Check pricing'}</option>)}</select>{selectedModel?.pricing && <p className="text-sm text-muted"><strong>{selectedModel.pricing.label}</strong> · {selectedModel.pricing.detail}</p>}<p className="text-sm text-muted">A listed model is not proof that your key can call it or that quota is available. Model choices stay on this provider and are not changed automatically.</p></div>}
            <div className="ai-actions"><button type="button" className="btn btn-secondary btn-sm" disabled={busy || connection?.provider !== provider} onClick={checkConnection}>{busy ? <Spinner size={14} /> : <RefreshCw size={14} />} Synchronize model list</button>{connection?.provider === provider && connection.model && <button type="button" className="btn btn-secondary btn-sm" disabled={busy || editingKey || ai.health?.connection?.provider !== provider || (provider === 'anthropic' && workspaceId.trim() !== (connection.workspaceId || '')) || (provider === 'cloudflare' && accountId.trim() !== (connection.cloudflareAccountId || ''))} onClick={testModel}>{busy && <Spinner size={14} />} Optional generation check</button>}{connection?.provider === provider && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={disconnect}>Disconnect provider</button>}</div>
            {connection?.provider === provider && <p className="text-sm text-muted">The optional generation check sends a short request and consumes provider quota. {connection.testedAt ? `Last successful generation: ${new Date(connection.testedAt).toLocaleString()}.` : 'Generation has not been verified.'}</p>}
          </details>
        </form>
        {busy && <LoadingStatus label={busyLabel || 'Updating hosted provider…'} />}
      </>}
      {loadFailed && !loading && <button className="btn btn-secondary btn-sm" onClick={() => setLoadAttempt(value => value + 1)}>Retry saved connections</button>}
      {shownError && <p role="alert" className="ai-notice">{shownError}</p>}{shownNotice && shownNotice !== shownError && <p role="status" className="ai-notice">{shownNotice}</p>}
    </div>
  </div>
}
