import { useEffect, useState } from 'react'
import { Boxes, Cpu, KeyRound, PencilLine, RefreshCw, Trash2, Zap } from 'lucide-react'
import CoursewareActions from '../courseware/CoursewareActions'
import { LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import { aiRequest } from '../../lib/aiClient'
import { isCloudflareAccount, isKeyReady, keyInput, keyName, keyProvider, keyRef, nextKeyLabel } from '../../lib/savedKeys'

const date = value => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
const target = key => ({ provider: key.provider, ...(key.id ? { connectionId: key.id } : {}) })

/** One inline form: under a saved key, or the one that adds a key. Escape closes it. */
export function KeyForm({ label, submit, icon, ready = true, danger = false, place, busy, onSubmit, onClose, children }) {
  return <form className="ai-key-panel" aria-label={label} onSubmit={event => { event.preventDefault(); onSubmit() }} onKeyDown={event => { if (event.key === 'Escape' && onClose && !busy) { event.stopPropagation(); onClose() } }}>
    <fieldset disabled={Boolean(busy)}>
      {children}
      <div className="ai-actions">
        <button className={`btn btn-sm ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={!ready}>{busy?.at === place ? <Spinner size={14} /> : icon} {submit}</button>
        {onClose && <button type="button" className="btn btn-secondary btn-sm" data-first={danger || undefined} onClick={onClose}>Cancel</button>}
      </div>
    </fieldset>
  </form>
}

const SHARED_LIMITS = { anthropic: 'Keys of one Claude Console organization share its credit and limits.', gemini: 'Keys of the same Google project share one daily limit.' }
/** The name and the account are the user's own words, because a provider does not say which account a key belongs to. */
export function KeyDetails({ provider, name, onName, account, onAccount }) {
  return <>
    <label className="form-label" htmlFor="key-name">Name this key</label>
    <input id="key-name" className="form-input" value={name} onChange={event => onName(event.target.value)} maxLength={60} autoComplete="off" />
    <label className="form-label" htmlFor="key-account">Account it belongs to (optional)</label>
    <input id="key-account" className="form-input" value={account} onChange={event => onAccount(event.target.value)} maxLength={120} autoComplete="off" aria-describedby="key-account-note" />
    <p id="key-account-note" className="text-sm text-muted">For your own reference, such as the email of the provider account. {SHARED_LIMITS[provider]}</p>
  </>
}

function ClaudeWorkspace({ value, onChange, canLoad, load }) {
  const [workspaces, setWorkspaces] = useState([])
  return <>
    <label className="form-label" htmlFor="claude-workspace">Claude workspace (optional)</label>
    <input id="claude-workspace" className="form-input" value={value} onChange={event => onChange(event.target.value)} list="claude-workspaces" autoComplete="off" spellCheck={false} maxLength={107} aria-describedby="claude-workspace-note" />
    <datalist id="claude-workspaces">{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</datalist>
    <p id="claude-workspace-note" className="text-sm text-muted">Leave blank for a key scoped to one workspace. Other keys need the workspace ID from <a href="https://platform.claude.com/settings/workspaces" target="_blank" rel="noreferrer">Claude Console</a>. This selects where API usage is billed and data is handled.</p>
    <button type="button" className="btn btn-secondary btn-sm" disabled={!canLoad} onClick={async () => setWorkspaces(await load() || [])}>Load Claude workspaces</button>
    {workspaces.length > 0 && <>
      <label className="form-label" htmlFor="claude-workspace-choice">Available Claude workspaces</label>
      <select id="claude-workspace-choice" className="form-input" value={workspaces.some(workspace => workspace.id === value) ? value : ''} onChange={event => onChange(event.target.value)}><option value="">Choose a workspace</option>{workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select>
    </>}
  </>
}
function CloudflareAccount({ value, onChange }) {
  return <>
    <label className="form-label" htmlFor="cloudflare-account-id">Cloudflare account ID</label>
    <input id="cloudflare-account-id" className="form-input" value={value} onChange={event => onChange(event.target.value)} placeholder="32-character account ID" autoComplete="off" spellCheck={false} maxLength={32} pattern="[a-fA-F0-9]{32}" aria-describedby="cloudflare-account-note" />
    <p id="cloudflare-account-note" className="text-sm text-muted">Workers AI needs an account ID and an API token with Workers AI access. Find the ID in <a href="https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/" target="_blank" rel="noreferrer">Cloudflare account details</a>. Cloudflare includes 10,000 free neurons per day; some models require a paid plan.</p>
  </>
}

/** A new key, with the workspace or account ID that some providers need beside it. */
export function KeyFields({ provider, fields, onChange, loadWorkspaces }) {
  return <>
    <label className="form-label" htmlFor="provider-key">Provider API key</label>
    <input id="provider-key" className="form-input" type="password" autoComplete="off" spellCheck={false} value={fields.apiKey} onChange={event => onChange({ ...fields, apiKey: event.target.value })} placeholder="Paste your provider key" maxLength={1024} />
    {provider === 'anthropic' && <ClaudeWorkspace value={fields.workspaceId} onChange={workspaceId => onChange({ ...fields, workspaceId })} canLoad={Boolean(fields.apiKey.trim())} load={() => loadWorkspaces({ apiKey: fields.apiKey.trim() })} />}
    {provider === 'cloudflare' && <CloudflareAccount value={fields.cloudflareAccountId} onChange={cloudflareAccountId => onChange({ ...fields, cloudflareAccountId })} />}
  </>
}

function Rename({ row, keys, commands, form }) {
  const [name, setName] = useState(() => row.label || nextKeyLabel(row.provider, keys.map(key => key.label))), [account, setAccount] = useState(row.accountName || '')
  return <KeyForm {...form} label={`Rename ${keyName(row)}`} submit="Save" ready={Boolean(name.trim())} onSubmit={() => commands.change(row, 'Saving the name…', { operation: 'describe', connectionId: row.id, label: name.trim(), accountName: account.trim() }, `“${name.trim()}” saved.`)}>
    <KeyDetails provider={row.provider} name={name} onName={setName} account={account} onAccount={setAccount} />
  </KeyForm>
}

function ChangeModel({ row, models, commands, form }) {
  const [choice, setChoice] = useState(''), [own, setOwn] = useState({ list: [], loading: false, error: '' })
  const list = models.length ? models : own.list, model = choice || row.model || '', selected = list.find(item => item.id === model)
  // The page already has the models of the key in use. Another key's saved list is read here, and does not put it in use.
  useEffect(() => {
    if (models.length || !row.id) return
    const controller = new AbortController()
    setOwn({ list: [], loading: true, error: '' })
    aiRequest('providers', 'GET', undefined, controller.signal, { query: { connection: row.id } })
      .then(result => setOwn({ list: result.models || [], loading: false, error: '' }))
      .catch(failure => { if (!controller.signal.aborted) setOwn({ list: [], loading: false, error: failure.message }) })
    return () => controller.abort()
  }, [models.length, row.id])
  return <KeyForm {...form} label={`Change the model of ${keyName(row)}`} submit="Save model" ready={Boolean(selected) && model !== row.model} onSubmit={() => commands.change(row, 'Saving the selected model…', { ...target(row), model }, `“${keyName(row)}” now uses ${selected.name}.`)}>
    <label className="form-label" htmlFor="provider-model">Model</label>
    <select id="provider-model" className="form-input" value={model} onChange={event => setChoice(event.target.value)}>
      {!row.model && <option value="" disabled>Choose a model</option>}
      {row.model && !list.some(item => item.id === row.model) && <option value={row.model}>{row.modelName || row.model}{list.length ? ' · no longer listed' : ''}</option>}
      {list.map(item => <option key={item.id} value={item.id}>{item.name} · {item.pricing?.label || 'Check pricing'}</option>)}
    </select>
    {own.loading && <LoadingStatus label="Loading the models of this key…" />}
    {own.error && <p role="alert" className="ai-notice">{own.error}</p>}
    {selected?.pricing && <p className="text-sm text-muted"><strong>{selected.pricing.label}</strong> · {selected.pricing.detail}</p>}
    {list.length > 0 && <p className="text-sm text-muted">{list.length} available text {list.length === 1 ? 'model' : 'models'}{row.catalogSyncedAt ? `, last synchronized ${date(row.catalogSyncedAt)}` : ''}. A listed model is not proof that your key can call it or that quota is available. Model choices stay on this provider and are not changed automatically.</p>}
    {row.active && <div><button type="button" className="btn btn-secondary btn-sm" onClick={() => commands.synchronize(row)}><RefreshCw size={14} aria-hidden="true" /> Synchronize model list</button></div>}
  </KeyForm>
}

function ReplaceKey({ row, commands, form }) {
  const [fields, setFields] = useState({ apiKey: '', workspaceId: '', cloudflareAccountId: row.cloudflareAccountId || '' })
  return <KeyForm {...form} label={`Replace the key of ${keyName(row)}`} submit="Replace key" ready={isKeyReady(row.provider, fields)} onSubmit={() => commands.change(row, 'Checking the new key…', { ...target(row), ...keyInput(row.provider, fields) }, `“${keyName(row)}” has its new key.`)}>
    <KeyFields provider={row.provider} fields={fields} onChange={setFields} loadWorkspaces={body => commands.workspaces(keyRef(row), body)} />
    <p className="text-sm text-muted">The saved key stays in place until the provider accepts the new one. Its name and history stay.</p>
  </KeyForm>
}

function ChangeWorkspace({ row, commands, form }) {
  const [workspaceId, setWorkspaceId] = useState(row.workspaceId || '')
  return <KeyForm {...form} label={`Change the workspace of ${keyName(row)}`} submit="Save workspace" ready={workspaceId.trim() !== (row.workspaceId || '')} onSubmit={() => commands.change(row, 'Saving the workspace…', { ...target(row), workspaceId: workspaceId.trim() }, `“${keyName(row)}” saved.`)}>
    <ClaudeWorkspace value={workspaceId} onChange={setWorkspaceId} canLoad load={() => commands.workspaces(keyRef(row), row.id ? { connectionId: row.id } : {})} />
  </KeyForm>
}

function ChangeAccount({ row, commands, form }) {
  const [accountId, setAccountId] = useState(row.cloudflareAccountId || '')
  return <KeyForm {...form} label={`Change the account ID of ${keyName(row)}`} submit="Save account ID" ready={isCloudflareAccount(accountId) && accountId.trim() !== row.cloudflareAccountId} onSubmit={() => commands.change(row, 'Saving the account ID…', { ...target(row), cloudflareAccountId: accountId.trim() }, `“${keyName(row)}” saved.`)}>
    <CloudflareAccount value={accountId} onChange={setAccountId} />
  </KeyForm>
}

function Disconnect({ row, commands, form }) {
  return <KeyForm {...form} danger label={`Disconnect ${keyName(row)}`} submit="Disconnect" onSubmit={() => commands.disconnect(row)}>
    <p>Disconnect “{keyName(row)}”? EduPulse deletes this saved key. Your drafts stay.</p>
  </KeyForm>
}

/** What a key can do: a saved key that cannot be read keeps only its name, and this server's own key is only checked. */
const actionsFor = row => {
  const own = row.source !== 'server', readable = !row.unreadable
  return [
    own && row.id && { id: 'rename', label: 'Rename', icon: PencilLine, Panel: Rename },
    own && readable && { id: 'model', label: 'Change model', icon: Cpu, Panel: ChangeModel },
    own && { id: 'replace', label: 'Replace key', icon: KeyRound, Panel: ReplaceKey },
    own && readable && row.provider === 'anthropic' && { id: 'workspace', label: 'Change workspace', icon: Boxes, Panel: ChangeWorkspace },
    own && readable && row.provider === 'cloudflare' && { id: 'account', label: 'Change account ID', icon: Boxes, Panel: ChangeAccount },
    row.active && readable && row.model && { id: 'check', label: 'Check now', icon: Zap },
    own && { id: 'disconnect', label: 'Disconnect', icon: Trash2, Panel: Disconnect },
  ].filter(Boolean)
}
const NO_MODELS = []
const connected = row => !row.id ? row.source === 'server' ? 'Set on this EduPulse server' : 'Saved for this browser session'
  : row.connectedAt ? `Connected ${date(row.connectedAt)}${row.method === 'sign-in' ? ' by signing in' : row.method === 'key' ? ' with an API key' : ''}` : 'Connected before key history was added'

/** The account's saved keys. One panel or menu is open at a time, and a reload reopens it. An alert that already gives a key's last problem replaces that line. */
export default function SavedKeys({ keys, models, busy, open, onOpen, onClose, menu, onMenu, commands, feedback, alert }) {
  return <ul className="ai-key-list" role="list">{keys.map(row => {
    const ref = keyRef(row), name = keyName(row), actions = actionsFor(row), worked = row.lastSuccessAt || row.testedAt
    const Panel = actions.find(action => action.Panel && open === `${action.id}:${ref}`)?.Panel
    return <li key={ref} className={`ai-key${row.active ? ' is-active' : ''}`} aria-label={name} data-key={ref}>
      <div className="ai-key-text">
        <div className="ai-key-name"><strong>{name}</strong>{row.active && <span className="badge badge-published">In use</span>}</div>
        <p>{keyProvider(row.provider)}{!row.unreadable && ` · ${row.modelName || row.model || 'No model chosen'}`}</p>
        {row.accountName && <p>Account: {row.accountName}</p>}
        <p>{row.keyHint && `Key •••• ${row.keyHint} · `}{connected(row)}</p>
        {row.unreadable ? <p className="ai-key-problem">This key can no longer be read. Replace it or disconnect it.</p> : <p>{worked ? `Last worked ${date(worked)}` : 'No successful generation recorded'}</p>}
        {row.lastError && !(alert?.at === ref && alert.text.endsWith(row.lastError.message)) && <p className="ai-key-problem">Last problem {date(row.lastError.at)}: {row.lastError.message}</p>}
      </div>
      <div className="ai-key-actions">
        {!row.active && !row.unreadable && <button type="button" className="btn btn-secondary btn-sm" aria-label={`Use this key: ${name}`} disabled={Boolean(busy)} onClick={() => commands.change(row, 'Switching the key…', { operation: 'use', connectionId: row.id }, `“${name}” is now in use.`)}>Use this key</button>}
        <CoursewareActions label={`Actions for ${name}`} disabled={Boolean(busy)} open={menu === ref} onOpenChange={value => onMenu(current => (typeof value === 'function' ? value(current === ref) : value) ? ref : current === ref ? null : current)}
          actions={actions.map(({ id, label, icon }) => ({ label, icon, onSelect: () => id === 'check' ? commands.check(row) : onOpen(`${id}:${ref}`) }))} />
      </div>
      {Panel && <Panel row={row} keys={keys} models={row.active ? models : NO_MODELS} commands={commands} form={{ place: ref, busy, onClose: () => onClose(ref) }} />}
      {feedback(ref)}
    </li>
  })}</ul>
}
