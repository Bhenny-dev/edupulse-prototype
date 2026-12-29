import { ApiError } from './contracts.js'
import { retrySeconds } from './openaiErrors.js'

/** What Claude's error reply says about its cause. */
type Failure = { message: string; type?: string; code?: string; retryAfter?: string | null }

/** Only fixed, public guidance escapes this boundary; provider messages can contain private data. */
export function anthropicRequestError(status: number, { message, type, code, retryAfter }: Failure): ApiError | undefined {
  if ((status === 400 || status === 404) && /anthropic-workspace-id|workspace.{0,80}(?:not found|not scoped|not accessible|required)/i.test(message)) return new ApiError(400, 'PROVIDER_WORKSPACE_REQUIRED', 'Choose your Claude workspace in Settings → AI & Knowledge: under “Claude workspace” when you add a key, or with “Change workspace” in a saved key’s menu, then “Check now”. You can load workspace names or paste the ID from Claude Console. A key scoped to one workspace can leave this blank.')
  if (status === 400 && /credit balance.{0,60}(?:too low|insufficient)|insufficient.{0,40}credits|billing.{0,40}(?:required|not enabled)/i.test(message)) return new ApiError(402, 'PROVIDER_CREDITS', 'Your Anthropic API account has no available credits. Check Plans & Billing in Claude Console. Claude and Claude Code subscriptions use a separate balance.')
  // Anthropic's own monthly limit has a code. A limit the owner set in Claude Console has only this text.
  if (code === 'enforced_spend_limit_reached' || (status === 400 && /^You have reached your specified/i.test(message))) return new ApiError(402, 'PROVIDER_CREDITS', 'Your Claude account has reached its spend limit. Saved drafts are kept. Raise the limit in Claude Console, wait until it resets, or use another key.')
  const seconds = retrySeconds(retryAfter) || 30
  if (status === 429) return new ApiError(429, 'PROVIDER_QUOTA', `Claude temporarily rate-limited this request. Wait at least ${seconds} seconds before retrying. Your saved connection is retained.`, seconds)
  if (status === 529 || type === 'overloaded_error') return new ApiError(503, 'PROVIDER_UNAVAILABLE', 'Claude is temporarily overloaded. Wait a moment, then try again. Your saved connection is retained.', seconds)
  return undefined
}
