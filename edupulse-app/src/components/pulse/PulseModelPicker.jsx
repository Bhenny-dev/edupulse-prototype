import { Spinner } from '../ui/LoadingFeedback'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Plus, Sparkles } from 'lucide-react'
import { useAI } from '../../context/AIContext'
import SavedKeyMenu from '../ai/SavedKeyMenu'
import useSavedKeys from '../ai/useSavedKeys'

const NAMES = { gemini: 'Google Gemini', groq: 'Groq', openrouter: 'OpenRouter', cohere: 'Cohere', cerebras: 'Cerebras', publicai: 'Public AI', nvidia: 'NVIDIA NIM', huggingface: 'Hugging Face', openai: 'OpenAI', anthropic: 'Claude (Anthropic)', deepseek: 'DeepSeek', hermes: 'Hermes (Nous Portal)', sambanova: 'SambaNova', cloudflare: 'Cloudflare Workers AI' }
const providerName = provider => NAMES[provider] || provider

/**
 * Switch the saved key or its model from the chat panel. It uses the same saved keys and
 * server checks as Settings; adding, naming and testing a key stays in Settings.
 */
export default function PulseModelPicker({ open, disabled, onToggle, onClose, onManage, onChanged }) {
  const ai = useAI(), saved = useSavedKeys(open, true), chip = useRef(null)
  const [filter, setFilter] = useState('')
  useEffect(() => { if (open) setFilter('') }, [open])
  const { connection: active, busy } = saved
  const models = useMemo(() => {
    const wanted = filter.trim().toLowerCase()
    return saved.models.filter(model => !wanted || `${model.name} ${model.id}`.toLowerCase().includes(wanted)).slice(0, 60)
  }, [saved.models, filter])
  // The menu closes with the choice, so the keyboard continues from the button that names it.
  const close = () => { onClose(); chip.current?.focus() }
  const pick = async (current, change) => {
    if (current) close()
    else if (await change()) { close(); onChanged() }
  }
  return <div className="pulse-model" data-pulse-popover="model">
    <button ref={chip} type="button" className="pulse-model-chip" aria-haspopup="dialog" aria-expanded={open} aria-label={`AI provider and model: ${ai.label}`} title="Change the AI key or model" disabled={disabled} onClick={onToggle}>
      <Sparkles size={13} aria-hidden="true" /><span>{ai.label}</span><ChevronDown size={13} aria-hidden="true" />
    </button>
    {open && <div className="pulse-popover pulse-model-menu" role="dialog" aria-label="AI provider and model">
      <strong>AI provider and model</strong>
      <section aria-label="Your saved keys"><small>Saved keys</small>
        <SavedKeyMenu saved={saved} onUse={key => void pick(key.active, () => saved.use(key))} />
      </section>
      {active && saved.models.length > 0 && <section aria-label={`Models for ${providerName(active.provider)}`}><small>Models · {providerName(active.provider)}</small>
        <p className="pulse-popover-note pulse-model-access" role="status"><strong>{active.testedAt ? 'Test passed' : 'Not tested'}</strong> · A catalogue listing does not prove access for your key or available quota. “Check now” in AI settings sends one real request and can use provider quota or credits.</p>
        {saved.models.length > 8 && <input className="pulse-popover-filter" type="search" value={filter} placeholder="Filter models" aria-label="Filter models" onChange={event => setFilter(event.target.value)} />}
        <ul>{models.map(model => { const current = model.id === active.model; return <li key={model.id}><button aria-busy={busy === model.id} type="button" className="pulse-popover-item" aria-pressed={current} disabled={Boolean(busy)} onClick={() => void pick(current, () => saved.choose(active, model.id))}>
          <span>{model.name || model.id}</span><small className={`pulse-model-cost is-${model.pricing?.kind || 'unknown'}`} title={model.pricing?.detail || 'Check provider pricing and limits.'}>{model.pricing?.label || 'Check pricing'}</small>{busy === model.id && <Spinner />}{busy === model.id ? <small>Selecting...</small> : current && <Check size={14} aria-label="Active" />}
        </button></li> })}</ul>
        {!models.length && <p className="pulse-popover-note">No model matches that filter.</p>}
      </section>}
      <button type="button" className="pulse-popover-item pulse-popover-link" onClick={onManage}><Plus size={14} aria-hidden="true" /><span>Add or manage keys</span></button>
    </div>}
  </div>
}
