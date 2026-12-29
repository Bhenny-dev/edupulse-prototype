import { ApiError } from './contracts.js'
import { OUTAGE_SECONDS, transportFailure } from './transport.js'

type Refusal = { status: number; message?: string; details?: { reason?: string; retryDelay?: string; violations?: { quotaId?: string }[] }[] }
type Reply = { promptFeedback?: { blockReason?: string }; candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }

/** Gemini counts its thinking in the same limit as the answer, so a request gets this much on top. */
const THINKING_ALLOWANCE = 4096
/** The least thinking each model accepts. Any other model keeps its own default. */
const THINKING: Record<string, string> = { 'gemini-3.8-flash': 'low', 'gemini-3.6-flash': 'minimal', 'gemini-3.5-flash-lite': 'minimal' }
const FILTERED = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'])

/** Google counts a day from midnight in California. Returns the next one as a time in the Philippines. */
export function dailyReset(now = new Date()) {
  const hourIn = (timeZone: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone, ...options })
  const california = hourIn('America/Los_Angeles', { hour: 'numeric', hourCycle: 'h23' }), hour = 3_600_000
  let at = (Math.floor(now.getTime() / hour) + 1) * hour
  while (Number(california.format(at)) !== 0) at += hour
  return hourIn('Asia/Manila', { hour: 'numeric', minute: '2-digit' }).format(at).replace(/\s/g, ' ')
}

/** Only fixed, public guidance escapes this boundary; Google's messages can name a private project. */
function geminiResponseError({ status, message = '', details = [] }: Refusal, model: string): ApiError {
  if (/api key (?:is )?not valid|invalid api key/i.test(message) || details.some(detail => detail.reason === 'API_KEY_INVALID')) return new ApiError(400, 'PROVIDER_AUTH', 'Google rejected this API key. Check its Gemini API access in Google AI Studio, then reconnect or choose another provider.')
  if (status === 401 || status === 403) return new ApiError(400, 'PROVIDER_AUTH', 'Google rejected this key or its permission to use the selected model. Check Google AI Studio access and reconnect if needed.')
  if (status === 402) return new ApiError(402, 'PROVIDER_CREDITS', 'The Google AI Studio project needs billing or has no available API credits for this request. Check its provider account and model tier.')
  if (status === 404) return new ApiError(400, 'MODEL_NOT_AVAILABLE', `The selected Gemini model (${model}) is unavailable for this project or API route. Choose another one with “Change model” in AI settings, then use “Check now”.`)
  const seconds = Math.min(60, Math.max(5, Math.ceil(parseFloat(details.find(detail => detail.retryDelay)?.retryDelay || '')) || (status === 429 ? 30 : OUTAGE_SECONDS)))
  if (status === 429) {
    if (/\blimit: 0\b/.test(message)) return new ApiError(400, 'MODEL_NOT_AVAILABLE', `This Google project has no allowance for ${model}. Choose another model with “Change model” in AI settings, for example Gemini 3.5 Flash-Lite, or check billing in Google AI Studio.`)
    if (details.some(detail => detail.violations?.some(violation => violation.quotaId?.includes('PerDay')))) return new ApiError(429, 'PROVIDER_DAILY_LIMIT', `Today’s requests for ${model} are used up for this Google project. They return at ${dailyReset()} Philippine time. Saved drafts are kept. Wait, use another saved key, or choose another model.`)
    return new ApiError(429, 'PROVIDER_QUOTA', `Google temporarily rate-limited this request. Wait at least ${seconds} seconds before retrying. Your saved connection is retained.`, seconds)
  }
  if (status === 413) return new ApiError(413, 'PROMPT_TOO_LONG', 'This request is larger than the selected Gemini model can read. Use fewer attachments or ask for one section at a time.')
  if (status >= 500) return new ApiError(502, 'PROVIDER_UNAVAILABLE', 'Google Gemini is overloaded or could not complete this request. Wait a moment, then try again. Your saved connection is retained.', seconds)
  return new ApiError(400, 'MODEL_INCOMPATIBLE', 'Google could not accept this request for the selected Gemini model. Try again, or choose another model with “Change model” in AI settings.')
}

export async function geminiRequest({ apiKey, model, system, prompt, json, visible, signal }: { apiKey: string; model: string; system: string; prompt: string; json: boolean; visible: number; signal: AbortSignal }) {
  const thinkingLevel = THINKING[model]
  const send = async (thinking: boolean): Promise<Reply> => {
    let response: Response
    try {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, signal, redirect: 'error',
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: prompt }] }],
          // Without the JSON setting a quotation inside a lesson often breaks the reply. Gemini 3 works best at its own temperature.
          generationConfig: { maxOutputTokens: visible + THINKING_ALLOWANCE, ...(json ? { responseMimeType: 'application/json' } : {}), ...(thinking ? { thinkingConfig: { thinkingLevel } } : {}), ...(/^gemini-[12]\./.test(model) ? { temperature: 0.1 } : {}) },
        }),
      })
    } catch (error) { throw transportFailure(error, signal) }
    if (response.ok) return response.json()
    const refusal = (await response.json().catch(() => { signal.throwIfAborted() }))?.error as Refusal | undefined
    if (thinking && response.status === 400 && /thinking/i.test(refusal?.message || '')) return send(false)
    throw geminiResponseError({ message: refusal?.message, details: refusal?.details, status: response.status }, model)
  }
  const reply = await send(Boolean(thinkingLevel)), candidate = reply.candidates?.[0], reason = candidate?.finishReason || ''
  if (reply.promptFeedback?.blockReason || FILTERED.has(reason)) throw new ApiError(502, 'RESPONSE_BLOCKED', 'Google’s filter blocked this answer. Nothing was applied. Try again, or reword the topic or instruction.')
  if (reason === 'MAX_TOKENS') throw new ApiError(502, 'INCOMPLETE_RESPONSE', 'The model reached its output limit before completing the response. Nothing was applied; request a smaller section or choose another model.')
  const text = (candidate?.content?.parts || []).filter(part => !part.thought).map(part => part.text || '').join('').trim()
  if (!text) throw new ApiError(502, 'EMPTY_RESPONSE', 'The model returned an empty response. Try again.')
  return text
}
