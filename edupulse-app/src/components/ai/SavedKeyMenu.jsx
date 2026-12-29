import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useAI } from '../../context/AIContext'
import { keyName, keyProvider, keyRef } from '../../lib/savedKeys'
import { LoadingStatus, Spinner } from '../ui/LoadingFeedback'
import useSavedKeys from './useSavedKeys'
import './ai.css'

const condition = key => key.unreadable ? 'This key can no longer be read' : key.lastError ? 'Last request failed' : key.testedAt ? 'Tested' : 'Not tested'

/**
 * The saved keys as one-click choices. `saved` comes from useSavedKeys. The list can open under a resting pointer,
 * so the second click of a double-click on "Switch key" chooses nothing.
 */
export default function SavedKeyMenu({ saved: { keys, loading, busy, error }, onUse }) {
  return <>
    {keys.length > 0 && <ul className="ai-key-choices" role="list" aria-label="Saved keys">{keys.map(key => {
      const switching = busy === keyRef(key), state = condition(key)
      return <li key={keyRef(key)}><button type="button" className="ai-key-choice" aria-pressed={Boolean(key.active)} aria-busy={switching} disabled={key.unreadable || Boolean(busy)} onClick={event => { if (event.detail < 2) onUse(key) }}>
        <span><strong>{keyName(key)}</strong>
          <small>{keyProvider(key.provider)}{!key.unreadable && ` · ${key.modelName || key.model || 'No model chosen'}`}{key.accountName && ` · ${key.accountName}`}</small>
          <small>{key.active && 'In use · '}{switching ? 'Switching…' : <span className={key.unreadable || key.lastError ? 'ai-key-problem' : undefined}>{state}</span>}</small></span>
        {switching ? <Spinner /> : key.active && <Check size={16} aria-hidden="true" />}
      </button></li>
    })}</ul>}
    {loading && !keys.length && <LoadingStatus label="Loading your saved keys…" />}
    {!loading && !error && !keys.length && <p className="ai-key-note">No AI key is saved for this account yet.</p>}
    {!loading && keys.length > 0 && !keys.some(key => key.active) && <p className="ai-key-note">No key in use. Choose a saved key.</p>}
    {error && <p className="ai-key-note" role="alert">{error}</p>}
  </>
}

/** Offered where a key failed or none is in use: puts another saved key in use right there, or opens the AI settings. */
export function SwitchKey({ onSwitched }) {
  const ai = useAI(), navigate = useNavigate()
  const [open, setOpen] = useState(false), list = useRef(null), saved = useSavedKeys(open)
  // On a small screen the keys can open below the visible part of a dialog or a card.
  useEffect(() => { if (open && !saved.loading) list.current?.scrollIntoView({ block: 'nearest' }) }, [open, saved.loading])
  const use = async key => {
    if (key.active) setOpen(false)
    else if (await saved.use(key)) onSwitched(key)
  }
  return <div className="ai-switch-key">
    <div className="ai-actions">
      <button type="button" className="btn btn-secondary btn-sm" aria-expanded={open} onClick={() => setOpen(value => !value)}>{ai.health?.connection ? 'Switch key' : 'Choose a saved key'}</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/settings?tab=ai-provider')}>AI settings</button>
    </div>
    {open && <div ref={list} className="ai-switch-key-list">
      <SavedKeyMenu saved={saved} onUse={use} />
      {!saved.loading && saved.keys.length > 0 && saved.keys.every(key => key.active || key.unreadable) && <p className="ai-key-note">No other saved key can be used. Add one in AI settings.</p>}
    </div>}
  </div>
}
