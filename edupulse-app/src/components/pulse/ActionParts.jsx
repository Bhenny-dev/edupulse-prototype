import { Check } from 'lucide-react'

/** What a confirmed card saved, with where to see it. */
export function Done({ children, actions }) {
  return <div className="pulse-action-done" role="status"><Check size={14} aria-hidden="true" /><div>{children}{actions && <div className="ai-actions">{actions}</div>}</div></div>
}
