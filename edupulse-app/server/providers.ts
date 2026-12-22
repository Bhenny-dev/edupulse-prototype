import { ChatGoogleGenerativeAI } from '@langchain/google-genai'
import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import { config } from './config.js'
import { ApiError } from './contracts.js'
import { discoverModels, isFreeOpenRouterModel, NOUS_API, providerError, serverConnection, type Connection } from './connections.js'
import { openRouterOutput, openRouterReasoning, reasoningAllowance } from './reasoning.js'
import { anthropicRequestError } from './anthropic.js'
import { openaiRequestError } from './openaiErrors.js'

// OpenAI-compatible chat endpoints. Fixed URLs: clients never choose where keys are sent.
const OPENAI_COMPATIBLE: Record<string, string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  huggingface: 'https://router.huggingface.co/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/chat/completions',
  hermes: `${NOUS_API}/chat/completions`,
}

export async function providerHealth(connection?: Connection) {
  if (connection) {
    try {
      const models = await discoverModels(connection.provider, connection.apiKey, undefined, undefined, connection.workspaceId)
      const ready = models.some(m => m.id === connection.model || m.id === `${connection.model}:latest`)
      return { provider: connection.provider, model: connection.model, ready, message: ready ? connection.testedAt ? 'The selected hosted model answered a generation request. Provider limits can still change; retest if a prompt fails.' : 'Credential saved and model listed. Generation has not been tested. Use Test selected model to check inference access and quota.' : connection.model ? 'The selected model is no longer available. Choose another model in Settings.' : 'Credential saved. Choose a model or use Refresh models to finish setup.' }
    } catch (error) { return { provider: connection.provider, model: connection.model, ready: false, message: error instanceof ApiError ? error.message : 'The provider could not be reached. Check the connection in Settings.' } }
  }
  const c = config()
  if (c.provider === 'retrieval') return { provider: 'retrieval', model: null, ready: false, message: 'Keyword source search is available. No generation provider is configured.' }
  if (c.provider === 'gemini') {
    if (!process.env.GEMINI_API_KEY) return { provider: 'gemini', model: c.geminiModel, ready: false, message: 'GEMINI_API_KEY is missing on the server.' }
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.geminiModel)}`, { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY }, signal: AbortSignal.timeout(5000) })
      return { provider: 'gemini', model: c.geminiModel, ready: response.ok, message: response.ok ? 'Provider connection verified; generation is subject to account quota.' : `Provider check failed (${response.status}).` }
    } catch { return { provider: 'gemini', model: c.geminiModel, ready: false, message: 'Hosted provider could not be reached.' } }
  }
  return { provider: c.provider, model: null, ready: false, message: 'Unsupported AI_PROVIDER. Choose a connected hosted provider or retrieval.' }
}

export async function invokeModel(system: string, prompt: string, signal: AbortSignal, json = false, connection = serverConnection(), testBudget?: number): Promise<string> {
  if (!connection) throw new ApiError(503, 'MODEL_UNAVAILABLE', 'Connect a hosted provider in AI settings before generating content.')
  if (!connection.model) throw new ApiError(400, 'MODEL_SELECTION_REQUIRED', 'Your credential is saved. Choose an available model in AI & Knowledge before sending a prompt.')
  if (OPENAI_COMPATIBLE[connection.provider] || connection.provider === 'anthropic') {
    const anthropic = connection.provider === 'anthropic'
    const responses = connection.provider === 'openai' && !/^(?:gpt-(?:3\.5|4(?:\.|o|-|$))|chatgpt-4o)/.test(connection.model)
    const endpoint = anthropic ? 'https://api.anthropic.com/v1/messages' : responses ? 'https://api.openai.com/v1/responses' : OPENAI_COMPATIBLE[connection.provider]!
    const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(anthropic ? { 'x-api-key': connection.apiKey!, 'anthropic-version': '2023-06-01' } : { Authorization: `Bearer ${connection.apiKey}` }), ...(connection.provider === 'openrouter' ? { 'X-Title': 'EduPulse' } : {}) }
    if (anthropic && connection.workspaceId) headers['anthropic-workspace-id'] = connection.workspaceId
    // Budgets are for the visible answer. A reasoning model's thinking comes out of the same limit, so
    // it gets an allowance on top (server/reasoning.ts). Anthropic and legacy OpenAI chat models only
    // reason when asked, and EduPulse does not ask them to.
    const visible = testBudget || (json ? 5000 : 1600), allowance = reasoningAllowance(visible)
    const reasoning = connection.provider === 'openrouter' ? await openRouterReasoning(connection.model, signal) : undefined
    // DeepSeek thinks by default and its limit covers the thinking, so structured work runs with thinking
    // off and a low temperature. Its JSON mode needs the word "json" in the request. The Portal reasons
    // only for some models and takes no reasoning field here, so those get the allowance as extra headroom.
    const deepseek = connection.provider === 'deepseek'
    const instructions = deepseek && json && !/json/i.test(`${system}\n${prompt}`) ? `${system}\nAnswer with a single valid JSON object.` : system
    const body = anthropic
      ? { model: connection.model, system, messages: [{ role: 'user', content: prompt }], max_tokens: visible }
      : responses ? { model: connection.model, instructions: system, input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }], max_output_tokens: visible + allowance, store: false, ...(json ? { text: { format: { type: 'json_object' } } } : {}) }
      : { model: connection.model, messages: [{ role: 'system', content: instructions }, { role: 'user', content: prompt }], ...(reasoning ? openRouterOutput(reasoning, visible) : { max_tokens: connection.provider === 'hermes' ? visible + allowance : visible }), ...(json ? { response_format: { type: 'json_object' } } : {}), ...(deepseek ? { thinking: { type: 'disabled' }, ...(json ? { temperature: 0.2 } : {}) } : {}) }
    const send = async (payload: object) => {
      let response: Response
      try { response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(payload), signal, redirect: 'error' }) }
      catch (error) { throw transportFailure(error, signal, connection.provider) }
      if (!response.ok) throw await modelResponseError(response, connection.model, connection.provider)
      return response.json()
    }
    let result = await send(body)
    // DeepSeek's JSON mode can answer with an empty reply; its documentation asks callers to try once more.
    if (deepseek && json && result.choices?.[0]?.finish_reason !== 'length' && !result.choices?.[0]?.message?.content?.trim()) result = await send(body)
    if ((responses || reasoning === 'on' || reasoning === 'mandatory') && thinkingUsedLimit(result, allowance)) {
      // On OpenRouter, ask once more with thinking off, so the whole limit goes to the answer. A model
      // that must think cannot do that, and OpenAI reasoning models are not retried at the owner's cost.
      if (responses || reasoning === 'mandatory') throw reasoningLimit()
      try { result = await send({ ...body, max_tokens: visible, reasoning: { effort: 'none' } }) }
      catch (error) { throw error instanceof ApiError && error.code === 'MODEL_INCOMPATIBLE' ? reasoningLimit() : error }
    }
    if (result.status === 'incomplete' || result.choices?.[0]?.finish_reason === 'length' || result.stop_reason === 'max_tokens') throw new ApiError(502, 'INCOMPLETE_RESPONSE', 'The model reached its output limit before completing the response. Nothing was applied; request a smaller section or choose another model.')
    const text = anthropic ? result.content?.filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('\n') : responses ? responsesText(result) : result.choices?.[0]?.message?.content
    if (typeof text !== 'string' || !text.trim()) throw new ApiError(502, 'EMPTY_RESPONSE', 'The model returned no text. Choose a text model or try again.')
    return text.trim()
  }
  // Gemini 2.5 and later think by default, and the thinking counts toward maxOutputTokens.
  const answer = testBudget || (json ? 5000 : 2000)
  const model = connection.provider === 'gemini' && connection.apiKey
      ? new ChatGoogleGenerativeAI({ apiKey: connection.apiKey, model: connection.model, temperature: 0.1, maxOutputTokens: answer + reasoningAllowance(answer), maxRetries: 0 })
      : null
  if (!model) throw new ApiError(503, 'MODEL_UNAVAILABLE', 'Generation is unavailable. Connect a supported hosted provider in AI settings.')
  let result
  try { result = await model.invoke([new SystemMessage(system), new HumanMessage(prompt)], { signal }) }
  catch (error) { throw transportFailure(error, signal, connection.provider) }
  const text = typeof result.content === 'string' ? result.content : result.content.filter(b => b.type === 'text').map(b => 'text' in b ? b.text : '').join('\n')
  if (!text.trim()) throw new ApiError(502, 'EMPTY_RESPONSE', 'The model returned an empty response. Try again.')
  return text.trim()
}

type Reply = {
  status?: string; incomplete_details?: { reason?: string }
  output?: { type: string; content?: { type: string; text?: string }[] }[]
  choices?: { finish_reason?: string; message?: { content?: string | null } }[]
  usage?: { completion_tokens_details?: { reasoning_tokens?: number }; output_tokens_details?: { reasoning_tokens?: number } }
}
const responsesText = (result: Reply) => (result.output || []).filter(item => item.type === 'message').flatMap(item => item.content || []).filter(part => part.type === 'output_text').map(part => part.text || '').join('\n')

/** True when a reply stopped at its output limit because of the thinking before it: no answer text, or
 *  more reasoning tokens than the allowance, which an effort level (unlike a token cap) can overrun. */
function thinkingUsedLimit(result: Reply, allowance: number) {
  const choice = result.choices?.[0]
  if (choice) return choice.finish_reason === 'length' && (!choice.message?.content?.trim() || (result.usage?.completion_tokens_details?.reasoning_tokens ?? 0) > allowance)
  return result.status === 'incomplete' && result.incomplete_details?.reason === 'max_output_tokens' && (!responsesText(result).trim() || (result.usage?.output_tokens_details?.reasoning_tokens ?? 0) > allowance)
}
const reasoningLimit = () => new ApiError(502, 'INCOMPLETE_RESPONSE', 'The model spent its output limit on hidden reasoning before it wrote an answer. Nothing was applied. Try again, ask for a smaller part, or choose a model that answers without long reasoning.')

/** Return only bounded, actionable categories; provider bodies can contain private account details. */
/**
 * OpenRouter names the limit behind a 402 in error.metadata.limit_source. A free model costs nothing, so only the
 * account (a balance below zero) or the key (its own credit limit) can refuse it; say which, and what to change.
 */
export function openRouterPaymentError(limitSource: string, model: string): ApiError {
  if (limitSource === 'openrouter_in_flight_budget') return new ApiError(429, 'PROVIDER_QUOTA', 'OpenRouter is still settling recent requests on this account. Wait a few seconds and send again.')
  if (limitSource === 'openrouter_key_limit') return new ApiError(402, 'PROVIDER_KEY_LIMIT', 'This OpenRouter key has used up the credit limit set on it, and OpenRouter then refuses every request on the key, free models included. In OpenRouter, open Settings → API Keys and raise or remove the limit on the key EduPulse uses, or use Reconnect in AI settings to make a new key.')
  if (!isFreeOpenRouterModel(model)) return new ApiError(402, 'PROVIDER_CREDITS', `${model} is a paid OpenRouter model and this account has no credits for it. Choose a model marked Free in the model menu, or add OpenRouter credits.`)
  const why = limitSource === 'openrouter_credits' ? 'the account balance is below zero' : 'the account balance is below zero or this key’s credit limit is used up'
  return new ApiError(402, 'PROVIDER_CREDITS', `OpenRouter refused this free model because ${why}. Free models need no credits, but OpenRouter blocks them until the balance is back to zero or above. Check Credits and API Keys in your OpenRouter settings, or choose another connection.`)
}

export async function modelResponseError(response: Response, model: string, provider: Connection['provider']): Promise<ApiError> {
  let code = '', message = '', type = '', limitSource = ''
  try {
    const body = JSON.parse((await response.text()).slice(0, 8192))
    if (typeof body.error?.code === 'string') code = body.error.code
    if (typeof body.error?.message === 'string') message = body.error.message
    if (typeof body.error?.type === 'string') type = body.error.type
    if (typeof body.error?.metadata?.limit_source === 'string') limitSource = body.error.metadata.limit_source
  } catch { /* Non-JSON provider errors still have an HTTP category. */ }
  if (provider === 'openrouter' && (response.status === 402 || limitSource === 'openrouter_in_flight_budget')) return openRouterPaymentError(limitSource, model)
  // Anthropic reports an empty API balance as invalid_request_error (HTTP 400),
  // not as a model-format error. Classify it without returning the private body.
  const anthropicError = provider === 'anthropic' ? anthropicRequestError(response.status, message) : undefined
  if (anthropicError) return anthropicError
  const openaiError = provider === 'openai' ? openaiRequestError(response.status, code, type, response.headers.get('retry-after')) : undefined
  if (openaiError) return openaiError
  if (response.status === 400 && /(?:prompt|input|context).{0,60}(?:too long|exceeds|maximum context)/i.test(message)) return new ApiError(400, 'PROMPT_TOO_LONG', 'This request is larger than the selected model can read. Use fewer attachments or ask for one section at a time.')
  if (response.status === 400 && /\bmax_tokens\b.{0,80}(?:maximum|greater|less|exceed|allowed)/i.test(message)) return new ApiError(400, 'MODEL_TOKEN_LIMIT', 'The provider rejected this model\'s response limit. Choose a model with a larger output allowance in AI settings and retry.')
  if (response.status === 404 || code === 'model_not_found') return new ApiError(400, 'MODEL_NOT_AVAILABLE', `The selected model (${model}) is unavailable for this account or API route. Refresh models, choose another model and use Test selected model.`)
  if (code === 'insufficient_quota') return new ApiError(429, 'PROVIDER_CREDITS', 'The provider account has no available API credits or quota. Check API billing or choose another connection; a consumer chat subscription is separate.')
  if (response.status === 400 || (provider === 'deepseek' && response.status === 422)) return new ApiError(400, 'MODEL_INCOMPATIBLE', 'The provider could not accept this request for the selected model. Refresh models in AI settings and retry, or choose another model.')
  return providerError(response.status)
}

/** Keep provider transport failures distinct from programming errors and aborts. */
export function transportFailure(error: unknown, signal: AbortSignal, _provider: Connection['provider']): unknown {
  signal.throwIfAborted()
  if (error instanceof TypeError && /fetch failed/i.test(error.message)) return new ApiError(502, 'PROVIDER_UNAVAILABLE', 'The model provider could not be reached. Check the connection, then try again.')
  return error
}
