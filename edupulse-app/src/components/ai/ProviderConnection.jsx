import { useEffect, useMemo, useRef, useState } from 'react'
import { Cloud, Cpu, Network, Plug, Plus, Sparkles, Zap } from 'lucide-react'
import { LoadingStatus, SkeletonContent } from '../ui/LoadingFeedback'
import { aiRequest } from '../../lib/aiClient'
import { useAI } from '../../context/AIContext'
import { useAuth } from '../../context/AuthContext'
import { useWorkspaceViewState } from '../../context/WorkspaceContext'
import { recordAudit } from '../../lib/audit'
import { rememberProviderAuthorization } from '../../lib/providerOAuth'
import { isKeyReady, keyInput, keyName, keyProvider, keyRef, nextKeyLabel } from '../../lib/savedKeys'
import SavedKeys, { KeyDetails, KeyFields, KeyForm } from './SavedKeys'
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
  { id: 'anthropic', name: 'Claude API · provider pricing', link: 'https://platform.claude.com/keys/api-keys' },
  { id: 'deepseek', name: 'DeepSeek · API pricing', link: 'https://platform.deepseek.com/api_keys' },
  { id: 'hermes', name: 'Hermes (Nous Portal) · plan pricing', link: 'https://portal.nousresearch.com' },
]
const cards = [
  { name: 'ChatGPT plan', note: 'Hosted sign-in approval required', logo: openaiLogo, mono: true, approval: 'ChatGPT plan sign-in requires OpenAI approval for this hosted app.' },
  { id: 'openai', name: 'OpenAI API', note: 'Paid API usage', logo: openaiLogo, mono: true },
  { id: 'anthropic', name: 'Claude', full: 'Claude API', note: 'Paid API usage', logo: claudeLogo },
  { id: 'gemini', name: 'Gemini', note: 'Free tier on eligible models', logo: geminiLogo },
  { id: 'openrouter', name: 'OpenRouter', note: 'Free and paid model routes', logo: openrouterLogo, mono: true, signIn: true },
  { id: 'cohere', name: 'Cohere', note: 'Evaluation trial only', icon: Sparkles },
  { id: 'cerebras', name: 'Cerebras', note: 'One-time trial; evaluation only', icon: Cpu },
  { id: 'publicai', name: 'Public AI', note: '$2 starter credit; one-time', icon: Cpu },
  { id: 'nvidia', name: 'NVIDIA NIM', note: 'Free preview; testing only', icon: Cpu },
  { id: 'groq', name: 'Groq', note: 'Free on select models', icon: Zap },
  { id: 'huggingface', name: 'Hugging Face', full: 'Hugging Face Inference', note: 'No included Free credits', icon: Network },
  { id: 'deepseek', name: 'DeepSeek', note: 'Paid API usage', logo: deepseekLogo },
  { id: 'hermes', name: 'Hermes', note: 'Free variants and priced models', logo: hermesLogo, mono: true },
  { id: 'sambanova', name: 'SambaNova', note: 'Free preview; evaluation only', icon: Cpu },
  { id: 'cloudflare', name: 'Cloudflare AI', full: 'Cloudflare Workers AI', note: '10,000 free neurons per day', icon: Cloud },
]
/** Limits and data terms of a provider. The form shows them before a key is added, and the page keeps them for the key in use. */
const notes = {
  deepseek: 'DeepSeek runs with thinking turned off, so structured drafts come back complete. Its key is checked when the models load.',
  gemini: 'Google may use prompts and responses sent through its Free tier to improve its products. Check your school’s data policy before sending protected course or student information; paid-tier data terms differ.',
  huggingface: 'Hugging Face Free accounts have no included monthly Inference Providers credits. Some models may have live routes listed at $0, but account access can vary and default routing can choose a paid route. Check the selected model’s route before generating. Paid usage requires purchased credits or an eligible paid plan; custom provider keys are billed by that provider.',
  cohere: 'Cohere trial keys are free for evaluation and proof-of-concept work, not production delivery. The Chat trial currently allows 20 requests per minute and 1,000 calls per month. Use a paid production key for live course delivery; limits and model access can change.',
  cerebras: 'Cerebras offers a one-time $5 promotional credit after adding a valid payment method. It expires after 30 days, does not renew, and API access pauses when it runs out unless you separately buy credits. This trial is for development, evaluation, and experimentation, not production use.',
  publicai: 'New Public AI accounts receive a one-time $2 starter balance for models billed at the listed per-token rates; it does not renew. Its API docs do not list structured JSON mode, so EduPulse asks for JSON in the prompt and validates the response. Public AI says requests may be routed to independent model providers, no data-processing agreements are available, and sensitive data should not be sent. Check school policy before sending course or student data.',
  nvidia: 'NVIDIA Developer Program access is free for prototyping, research, development and testing. It is not licensed for production use or services serving real end users; production requires NVIDIA AI Enterprise. Model listings do not confirm account access or rate limits. Use synthetic data only; do not send real course or student data.',
  hermes: 'Hermes connects with a Nous Portal API key. The Portal lists its own model catalogue and Hermes models come first when it offers them. Its public model list cannot validate a key; EduPulse does not send a generation request during setup.',
  sambanova: 'SambaNova’s current Free Tier lists gpt-oss-120b and gemma-4-31B-it at 20 requests per day per model when no payment method is linked. All SambaCloud models are previews for evaluation and experimentation, not production use; quotas and availability can change.',
}
const EMPTY_FIELDS = { apiKey: '', workspaceId: '', cloudflareAccountId: '' }

/** Adds one key. Nothing is sent before "Connect": pasting a key or choosing a provider only fills the form. */
function AddKey({ provider, keys, user, busy, onProvider, onSignIn, onClose, connect, loadWorkspaces, children }) {
  const [fields, setFields] = useState(EMPTY_FIELDS), [name, setName] = useState(null), [account, setAccount] = useState('')
  const selected = providers.find(item => item.id === provider), label = name?.trim(), accountName = account.trim()
  // A key typed for one provider is never kept for another one.
  const choose = (value, fromCard) => { setFields(EMPTY_FIELDS); onProvider(value, fromCard) }
  return <KeyForm label="Add a key" submit="Connect" icon={<Plug size={14} aria-hidden="true" />} ready={isKeyReady(provider, fields)} place="add" busy={busy} onClose={onClose}
    onSubmit={() => connect({ provider, ...keyInput(provider, fields), ...(label ? { label } : {}), ...(accountName ? { accountName } : {}) })}>
    <h4>Add a key</h4>
    <label className="form-label" htmlFor="ai-provider">AI provider</label>
    <select id="ai-provider" className="form-input" value={provider} onChange={event => choose(event.target.value)}>{providers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
    <details className="ai-provider-browse"><summary>Browse providers and access plans</summary><div className="ai-connection-options" role="group" aria-label="AI providers">
      {cards.map(({ id, name: title, full = title, note, logo, mono, icon: Icon, approval, signIn }) => <div key={title}>
        {logo ? <img className={`ai-provider-logo${mono ? ' ai-provider-logo-mono' : ''}`} src={logo} alt="" width="36" height="36" /> : <span className="ai-provider-logo ai-provider-logo-mono" aria-hidden="true"><Icon size={28} /></span>}
        <strong>{title}</strong><small>{note}</small>
        {approval ? <button type="button" className="btn btn-secondary btn-sm" disabled aria-label={`Connect ${full}`} title={approval}>Connect</button>
          : signIn ? <button type="button" className="btn btn-secondary btn-sm" disabled={!user} aria-label={`Connect with ${full}`} onClick={onSignIn}>Connect</button>
          : <button type="button" className="btn btn-secondary btn-sm" aria-label={`Choose ${full}`} onClick={() => choose(id, true)}>Choose</button>}
      </div>)}
    </div></details>
    <KeyFields provider={provider} fields={fields} onChange={setFields} loadWorkspaces={loadWorkspaces} />
    <p className="text-sm text-muted"><a href={selected.link} target="_blank" rel="noreferrer">Get a key from {selected.name}</a>. Provider quotas and charges apply. {user?.authenticated ? 'Your keys are encrypted on the server and private to your account. This page shows only their last four characters. Signing out keeps them; “Disconnect” deletes one.' : 'Preview access keeps a key for this browser session.'}</p>
    <KeyDetails provider={provider} name={name ?? nextKeyLabel(provider, keys.map(key => key.label))} onName={setName} account={account} onAccount={setAccount} />
    {notes[provider] && <p className="text-sm text-muted">{notes[provider]}</p>}
    {children}
  </KeyForm>
}

// The key in use, then the others by provider and name.
const inOrder = (a, b) => Number(b.active) - Number(a.active) || keyProvider(a.provider).localeCompare(keyProvider(b.provider)) || keyName(a).localeCompare(keyName(b), undefined, { numeric: true })
const statusOf = key => key.unreadable ? 'Key cannot be read' : !key.model ? 'No model chosen' : key.provider === 'hermes' && !key.testedAt ? 'Catalog loaded · key unverified' : 'Connected · model listed'

export default function ProviderConnection() {
  const ai = useAI(), { user } = useAuth()
  const [saved, setSaved] = useState(null), [loadFailed, setLoadFailed] = useState(false), [loadAttempt, setLoadAttempt] = useState(0)
  const [busy, setBusy] = useState(null), [message, setMessage] = useState(null)
  // A reload brings back which form, panel or menu was open, never what was typed in it.
  const [open, setOpen] = useWorkspaceViewState('ai-key-open', null), [menu, setMenu] = useWorkspaceViewState('ai-key-menu', null)
  const card = useRef(null), life = useRef(null), latest = useRef(null), focusNext = useRef(null)
  latest.current = saved
  const keys = useMemo(() => [...saved?.keys || []].sort(inOrder), [saved]), used = keys.find(key => key.active)

  const keep = ({ connection = null, connections = [], models = [] }) => setSaved({
    // A guest's only key and this server's own key are in use without a place in the account's list.
    keys: connection && !connections.some(key => key.active) ? [{ ...connection, active: true }, ...connections] : connections,
    models, modelsOf: connection ? keyRef(connection) : null,
  })
  useEffect(() => {
    const controller = new AbortController()
    life.current = controller
    return () => controller.abort()
  }, [])
  useEffect(() => { setSaved(null) }, [user?.id])
  useEffect(() => {
    const controller = new AbortController()
    setLoadFailed(false)
    aiRequest('providers', 'GET', undefined, controller.signal).then(result => {
      if (controller.signal.aborted) return
      keep(result)
      if (result.warning) setMessage({ at: 'list', error: true, text: result.warning })
    }).catch(failure => { if (!controller.signal.aborted) { setLoadFailed(true); setMessage({ at: 'list', error: true, text: failure.message }) } })
    return () => controller.abort()
  }, [ai.connectionRevision, user?.id, loadAttempt])
  // The status check also names the key in use, so a switch in the chat or another tab shows here.
  useEffect(() => {
    if (!ai.health || !latest.current) return
    const current = ai.health.connection
    if (current && !latest.current.keys.some(key => keyRef(key) === keyRef(current))) setLoadAttempt(value => value + 1)
    else setSaved(before => ({ ...before, keys: before.keys.map(key => current && keyRef(key) === keyRef(current) ? { ...current, active: true } : { ...key, active: false }) }))
  }, [ai.health])

  const field = () => card.current?.querySelector('.ai-key-panel :is(input, select, [data-first])')
  const buttonOf = at => card.current?.querySelector(`[data-key="${at}"] .cw-more, [data-add-key]`) || field()
  // Focus goes into a form that the user opened, and back to a button when the control that had it is gone.
  useEffect(() => {
    const next = focusNext.current
    if (busy || !next) return
    focusNext.current = null
    if (next.opened || !document.activeElement || document.activeElement === document.body) next.find()?.focus()
  })
  useEffect(() => { if (message) card.current?.querySelector('[data-message]')?.scrollIntoView({ block: 'nearest' }) }, [message])
  const clear = () => { setMessage(null); ai.clearConnectionNotice() }
  const show = (value, find = field) => { clear(); focusNext.current = { find, opened: true }; setOpen(value) }
  const close = at => { clear(); focusNext.current = { find: () => buttonOf(at) }; setOpen(null) }

  /** Runs one command. Its progress and its answer show where it was started; `gone` marks a place that disappears with success. */
  async function run(label, at, work, { audit = '', stay = false, gone = false } = {}) {
    const { signal } = life.current, record = outcome => { if (audit) void recordAudit(user, 'ai_connection', outcome, audit) }
    clear(); setBusy({ label, at })
    try {
      const text = await work(signal)
      if (signal.aborted) return
      record('success')
      if (!stay) setOpen(value => value?.startsWith(`${at}:`) || value?.endsWith(`:${at}`) ? null : value)
      focusNext.current = { find: () => stay ? field() : buttonOf(at) }
      setMessage({ at: gone ? 'list' : at, text })
    } catch (failure) {
      if (signal.aborted) return
      record('failure')
      // Another tab disconnected this key, so the list is read again and says so.
      const missing = failure.code === 'KEY_NOT_FOUND'
      if (missing) await aiRequest('providers', 'GET', undefined, signal).then(keep, () => {})
      focusNext.current = { find: () => field() || buttonOf(at) }
      setMessage({ at: missing ? 'list' : at, error: true, text: failure.message })
    }
    setBusy(null)
    void ai.refresh().catch(() => {})
  }
  const commands = {
    change: (key, label, body, notice) => run(label, keyRef(key), async signal => { keep(await aiRequest('providers', 'POST', body, signal)); return notice }, { audit: key.provider }),
    check: key => run('Testing selected model…', keyRef(key), async signal => {
      const { connection, checkedAt } = await aiRequest('provider-test', 'POST', {}, signal)
      setSaved(before => ({ ...before, keys: before.keys.map(item => keyRef(item) === keyRef(key) ? { ...item, testedAt: connection?.testedAt, lastSuccessAt: checkedAt, lastError: null } : item) }))
      return `Generation verified. “${keyName(key)}” answered a test request. Provider limits can still change.`
    }),
    synchronize: key => run('Synchronizing the saved model list…', keyRef(key), async signal => {
      const result = await aiRequest('providers', 'GET', undefined, signal)
      keep(result)
      if (result.warning) throw new Error(result.warning)
      return 'The provider model list is synchronized. Generation access and quota remain account-specific.'
    }, { stay: true }),
    async workspaces(at, body) {
      let list
      await run('Loading Claude workspaces…', at, async signal => {
        ({ workspaces: list } = await aiRequest('provider-workspaces', 'POST', body, signal))
        return list.length ? 'Choose the workspace for this key. No workspace was selected automatically.' : 'No workspaces were returned. Use the workspace ID from Claude Console if this key needs one.'
      }, { stay: true })
      return list
    },
    disconnect: key => run('Disconnecting the key…', keyRef(key), async signal => {
      keep(await aiRequest('providers', 'DELETE', undefined, signal, { query: key.id ? { connection: key.id } : { provider: key.provider } }))
      return `“${keyName(key)}” disconnected.`
    }, { audit: 'Disconnected', gone: true }),
  }
  const connect = body => run('Checking the key and loading its models…', 'add', async signal => {
    const result = await aiRequest('providers', 'POST', body, signal)
    keep(result)
    return `“${keyName(result.connection)}” is saved and in use. A listed model does not confirm generation access or quota; “Check now” in its menu sends one short request.`
  }, { audit: body.provider, gone: true })
  async function authorizeOpenRouter() {
    clear(); setOpen(null); setBusy({ label: 'Opening OpenRouter authorization…', at: 'list' })
    try {
      const result = await aiRequest('provider-oauth', 'POST', { operation: 'start', provider: 'openrouter' })
      rememberProviderAuthorization(result.authorizationUrl); window.location.assign(result.authorizationUrl)
    } catch (failure) { setMessage({ at: 'list', error: true, text: failure.message }); setBusy(null) }
  }
  const feedback = at => <>
    {busy?.at === at && <LoadingStatus label={busy.label} />}
    {message?.at === at && <p data-message role={message.error ? 'alert' : 'status'} className="ai-notice">{message.text}</p>}
  </>

  const adding = open?.startsWith('add:') ? open.slice(4) : '', first = ai.authorizationProvider || used?.provider || 'gemini'
  const formOpen = Boolean(saved) && (Boolean(adding) || !keys.length)
  return <div ref={card} className="card mb-24" data-pulse-target="AI connection"><div className="card-header"><h3><Cpu size={18} /> Pulse AI connection</h3><span className={`badge ${used?.model ? 'badge-published' : 'badge-draft'}`}>{busy ? busy.label : used ? statusOf(used) : loadFailed ? 'Saved keys unavailable' : !saved ? 'Loading saved keys' : keys.length ? 'No key in use' : 'No key saved yet'}</span></div>
    <div className="card-body" aria-busy={!saved && !loadFailed || Boolean(busy)}>
      <p>Choose a hosted AI provider for Pulse.{user?.authenticated && ' Your keys belong only to your account. Switching the admin view keeps the same account and keys.'}</p>
      <section className="ai-keys" aria-labelledby="saved-keys"><h4 id="saved-keys">Saved keys</h4>
        {feedback('list')}
        {ai.connectionNotice && ai.connectionNotice !== message?.text && <p role={ai.connectionFailed ? 'alert' : 'status'} className="ai-notice">{ai.connectionNotice}</p>}
        {!saved && !loadFailed && <SkeletonContent label="Loading saved AI connections…" rows={3} />}
        {loadFailed && <button type="button" className="btn btn-secondary btn-sm" onClick={() => { clear(); setLoadAttempt(value => value + 1) }}>Retry saved connections</button>}
        {saved && !used && <p>{keys.length ? 'No key in use. Choose a saved key.' : 'No key is saved yet. Add one to use generation.'}</p>}
        {keys.length > 0 && <SavedKeys keys={keys} models={used && saved.modelsOf === keyRef(used) ? saved.models : []} busy={busy} open={open} onOpen={show} onClose={close} menu={menu} onMenu={setMenu} commands={commands} feedback={feedback} alert={message?.error ? message : null} />}
        {used && !formOpen && <p className="text-sm text-muted">{notes[used.provider]} “Check now” in the menu of the key in use sends one short request and uses provider quota.</p>}
        {keys.length > 0 && !adding && <button type="button" className="btn btn-secondary btn-sm" data-add-key disabled={Boolean(busy)} onClick={() => show(`add:${first}`)}><Plus size={14} aria-hidden="true" /> Add a key</button>}
      </section>
      {formOpen && <AddKey provider={adding || first} keys={keys} user={user} busy={busy} onProvider={(value, fromCard) => fromCard ? show(`add:${value}`, () => card.current?.querySelector('#provider-key')) : (clear(), setOpen(`add:${value}`))} onSignIn={authorizeOpenRouter} onClose={keys.length ? () => close('add') : undefined} connect={connect} loadWorkspaces={body => commands.workspaces('add', body)}>{feedback('add')}</AddKey>}
      <details className="ai-connection-help"><summary>Connection details</summary><p>API usage has its own credits and permissions. ChatGPT and Claude subscriptions do not supply API keys. ChatGPT plan sign-in requires approval for this hosted app. <a href="https://developers.openai.com/siwc/token-sharing-open-source" target="_blank" rel="noreferrer">ChatGPT connection requirements</a></p></details>
    </div>
  </div>
}
