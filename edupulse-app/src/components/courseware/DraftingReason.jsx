import { SwitchKey } from '../ai/SavedKeyMenu'

/** One line on why drafting is not offered here. Without a key in use, the saved keys and the AI settings stand below it. */
export default function DraftingReason({ reason }) {
  return <div className="drafting-reason"><p className="text-sm text-muted">{reason.text}</p>{reason.action === 'keys' && <SwitchKey onSwitched={() => {}} />}</div>
}
