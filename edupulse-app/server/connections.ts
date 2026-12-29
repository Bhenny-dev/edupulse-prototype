import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import { ApiError, type Identity } from './contracts.js'
import { config } from './config.js'
import { rememberReasoning } from './reasoning.js'
import { anthropicRequestError } from './anthropic.js'
import { openaiRequestError } from './openaiErrors.js'
import { currentModels, preferredModel } from './modelLifecycle.js'
import { OUTAGE_SECONDS } from './transport.js'

export const providerNames = ['gemini', 'openai', 'groq', 'anthropic', 'openrouter', 'huggingface', 'deepseek', 'hermes', 'sambanova', 'cloudflare', 'cohere', 'cerebras', 'publicai', 'nvidia'] as const
export type ProviderName = typeof providerNames[number]
/** Hermes connects through the Nous Portal API, an OpenAI-compatible endpoint that takes a Portal API key. */
export const NOUS_API = 'https://inference-api.nousresearch.com/v1'
export type Connection = { provider: ProviderName; model: string; apiKey?: string; workspaceId?: string; cloudflareAccountId?: string; owner: string; expires: number; id: string; testedAt?: number; catalog?: ModelPreset[]; catalogSyncedAt?: number }
export type ModelPricing = { kind: 'free' | 'free-tier' | 'zero-price' | 'credits' | 'plan' | 'paid' | 'unknown'; label: string; detail: string; inputPerMillion?: number; outputPerMillion?: number }
export type ModelPreset = { id: string; name: string; pricing: ModelPricing }
const modelPresetSchema = z.object({ id: z.string().min(1).max(200), name: z.string().min(1).max(200), pricing: z.object({ kind: z.enum(['free', 'free-tier', 'zero-price', 'credits', 'plan', 'paid', 'unknown']), label: z.string().max(120), detail: z.string().max(1200), inputPerMillion: z.number().finite().optional(), outputPerMillion: z.number().finite().optional() }).strict() }).strict()
type ListedModel = { id: string; model_id?: string; name?: string; display_name?: string; displayName?: string; active?: boolean; is_deprecated?: boolean; endpoints?: string[]; supported_endpoints?: string[]; model_type?: string; shutdown_date?: string | null; expiration_date?: string | null; task?: string; architecture?: { output_modalities?: string[] }; pricing?: { prompt?: string; completion?: string; input?: number | string; output?: number | string }; providers?: { is_free?: boolean; status?: string; pricing?: { input?: number | string; output?: number | string } }[]; supportedGenerationMethods?: string[] }
const workspaceId = z.string().regex(/^wrkspc_[a-zA-Z0-9]{1,100}$/, 'Use the workspace ID from Claude Console (wrkspc_…).')
const cloudflareAccountId = z.string().regex(/^[a-f0-9]{32}$/i, 'Use the 32-character account ID from Cloudflare Workers AI.')
export const connectionInput = z.object({ provider: z.enum(providerNames), apiKey: z.string().trim().min(8).max(1024).optional(), model: z.string().min(1).max(200).optional(), workspaceId: z.union([workspaceId, z.literal('')]).optional(), cloudflareAccountId: z.union([cloudflareAccountId, z.literal('')]).optional() }).strict()
export const connectionSchema = connectionInput.extend({ model: z.string().max(200), workspaceId: workspaceId.optional(), cloudflareAccountId: cloudflareAccountId.optional(), owner: z.string(), expires: z.number(), id: z.string(), testedAt: z.number().optional(), catalog: z.array(modelPresetSchema).max(500).optional(), catalogSyncedAt: z.number().optional() })
const savedId = z.string().min(1).max(100)
const keyDetails = { label: z.string().trim().min(1).max(60), accountName: z.string().trim().max(120) }
/** What can be asked of the saved keys. connectionInput stays as it is, because it also describes the encrypted record. */
export const connectionCommand = z.union([
  z.object({ operation: z.literal('use'), connectionId: savedId }).strict(),
  z.object({ operation: z.literal('describe'), connectionId: savedId, ...keyDetails }).strict(),
  connectionInput.extend({ connectionId: savedId.optional(), label: keyDetails.label.optional(), accountName: keyDetails.accountName.optional() }).strict(),
])
export const workspaceListInput = z.object({ apiKey: z.string().trim().min(8).max(1024).optional(), connectionId: savedId.optional() }).strict()
const TTL = 7 * 24 * 60 * 60
const cookieName = () => config().hosted ? '__Host-edupulse-ai' : 'edupulse-ai'

function encryptionKey(): Buffer {
  const configured = process.env.AI_CONNECTION_SECRET
  if (configured && /^[a-f0-9]{64}$/i.test(configured)) return Buffer.from(configured, 'hex')
  if (config().hosted) throw new ApiError(503, 'CONNECTION_STORAGE_UNAVAILABLE', 'Provider connections are temporarily unavailable. The server connection secret needs configuration.')
  const path = `${config().localPath}.connection-secret`
  mkdirSync(dirname(path), { recursive: true })
  try { writeFileSync(path, randomBytes(32), { flag: 'wx', mode: 0o600 }) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error }
  const key = readFileSync(path)
  if (key.length !== 32) throw new ApiError(503, 'CONNECTION_STORAGE_UNAVAILABLE', 'The local connection secret is invalid.')
  return key
}

export function sealProviderState(data: unknown): string {
  const nonce = randomBytes(12), cipher = createCipheriv('aes-256-gcm', encryptionKey(), nonce)
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()])
  return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString('base64url')
}
export function unsealProviderState(value: string, maxLength = 3500): unknown {
  if (value.length > maxLength) throw new Error('Invalid protected state')
  const bytes = Buffer.from(value, 'base64url'), decipher = createDecipheriv('aes-256-gcm', encryptionKey(), bytes.subarray(0, 12))
  decipher.setAuthTag(bytes.subarray(12, 28))
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'))
}
export function connectionCookie(connection: Connection | null): string {
  // The authenticated account store holds the last-known catalog. Keep the
  // short-lived legacy cookie small and credential-only.
  const { catalog: _catalog, catalogSyncedAt: _catalogSyncedAt, ...cookieConnection } = connection || {} as Connection
  const value = connection ? sealProviderState(cookieConnection) : ''
  return `${cookieName()}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${connection ? TTL : 0}${config().hosted ? '; Secure' : ''}`
}

export function readConnection(request: Request, identity: Identity): Connection | undefined {
  const value = request.headers.get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith(`${cookieName()}=`))?.slice(cookieName().length + 1)
  if (!value) return undefined
  try {
    const data = connectionSchema.parse(unsealProviderState(value))
    if (data.owner !== identity.id || data.expires <= Date.now()) return undefined
    return data
  } catch { return undefined }
}

export function serverConnection(): Connection | undefined {
  const c = config(), provider = c.provider as ProviderName
  if (!providerNames.includes(provider)) return undefined
const keys: Partial<Record<ProviderName, string | undefined>> = { gemini: process.env.GEMINI_API_KEY, openai: process.env.OPENAI_API_KEY, groq: process.env.GROQ_API_KEY, anthropic: process.env.ANTHROPIC_API_KEY, openrouter: process.env.OPENROUTER_API_KEY, huggingface: process.env.HF_TOKEN, deepseek: process.env.DEEPSEEK_API_KEY, hermes: process.env.NOUS_API_KEY, sambanova: process.env.SAMBANOVA_API_KEY, cloudflare: process.env.CLOUDFLARE_API_TOKEN, cohere: process.env.COHERE_API_KEY, cerebras: process.env.CEREBRAS_API_KEY, publicai: process.env.PUBLICAI_API_KEY, nvidia: process.env.NVIDIA_API_KEY }
const models: Record<ProviderName, string> = { gemini: c.geminiModel, openai: process.env.OPENAI_MODEL || '', groq: process.env.GROQ_MODEL || '', anthropic: process.env.ANTHROPIC_MODEL || '', openrouter: process.env.OPENROUTER_MODEL || '', huggingface: process.env.HF_MODEL || '', deepseek: process.env.DEEPSEEK_MODEL || '', hermes: process.env.NOUS_MODEL || '', sambanova: process.env.SAMBANOVA_MODEL || '', cloudflare: process.env.CLOUDFLARE_MODEL || '', cohere: process.env.COHERE_MODEL || '', cerebras: process.env.CEREBRAS_MODEL || '', publicai: process.env.PUBLICAI_MODEL || '', nvidia: process.env.NVIDIA_MODEL || '' }
  if (!keys[provider]) return undefined
  const configuredAccountId = cloudflareAccountId.safeParse(process.env.CLOUDFLARE_ACCOUNT_ID)
  return { provider, model: models[provider], apiKey: keys[provider], ...(provider === 'cloudflare' && configuredAccountId.success ? { cloudflareAccountId: configuredAccountId.data } : {}), owner: 'server', expires: Number.MAX_SAFE_INTEGER, id: 'server' }
}

/** An OpenRouter model that costs nothing to call: a ":free" variant or the free models router. */
export const isFreeOpenRouterModel = (model: string) => /:free$/i.test(model) || model === 'openrouter/free'

// Among the supported text-generation models exposed by EduPulse, Groq's public Free
// Plan Limits table lists these three. Audio and moderation models are filtered out.
const GROQ_FREE_PLAN_MODELS = new Set(['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'])

const hasZeroPrice = (value: unknown) => typeof value === 'string' && value.trim() !== '' && Number(value) === 0
const hasNonzeroPrice = (value: unknown) => typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) > 0
function modelPricing(provider: ProviderName, id: string, metadata: { pricing?: { prompt?: string; completion?: string; input?: number | string; output?: number | string }; providers?: { is_free?: boolean; status?: string; pricing?: { input?: number | string; output?: number | string } }[] } = {}): ModelPricing {
  if (provider === 'publicai') {
    const input = Number(metadata.pricing?.input), output = Number(metadata.pricing?.output)
    const inputKnown = Number.isFinite(input) && input >= 0, outputKnown = Number.isFinite(output) && output >= 0
    const priced = inputKnown && outputKnown
    const rates = priced ? `Listed price: $${input}/1M input tokens and $${output}/1M output tokens.` : 'The catalog did not provide token rates; check the Public AI model page before use.'
    return { kind: 'credits', label: priced ? `Paid · $${input}/$${output} per 1M tokens*` : 'Paid route · $2 starter credit*', detail: `Public AI bills this model at its listed token rates. New accounts receive a one-time $2 starter balance; it does not renew. ${rates} Requests can be routed to independent model providers. Public AI terms say it has no data-processing agreements and advise against sending sensitive data.`, ...(inputKnown ? { inputPerMillion: input } : {}), ...(outputKnown ? { outputPerMillion: output } : {}) }
  }
  if (provider === 'gemini' && ['gemini-3.5-flash-lite', 'gemini-3.8-flash'].includes(id)) return { kind: 'free-tier', label: 'Free tier*', detail: 'Google lists standard text input and output at $0 on eligible Free-tier projects. Google Search grounding is not available on the Free tier for this model. Free-tier prompts and responses may be used to improve Google products; check school data policy before sending protected course or student data. Account access and quotas vary.' }
  if (provider === 'sambanova') return ['gpt-oss-120b', 'gemma-4-31B-it'].includes(id)
    ? { kind: 'free-tier', label: 'Free preview · 20 requests/day*', detail: 'SambaNova lists this model on its Free Tier when no payment method is linked: 20 requests per day per model and up to 200,000 tokens per day. SambaCloud models are previews for evaluation and experimentation, not production use, and can change or be removed.' }
    : { kind: 'paid', label: 'Preview · developer tier pricing', detail: 'SambaNova’s current Free Tier lists gpt-oss-120b and gemma-4-31B-it. This model is not in that free list. SambaCloud models are previews for evaluation and experimentation, not production use; check account billing and access before generating.' }
  if (provider === 'cloudflare') {
    const paidPlanOnly = new Set(['@cf/moonshotai/kimi-k2.6', '@cf/moonshotai/kimi-k2.7-code', '@cf/zai-org/glm-5.2', '@cf/zai-org/glm-5.3', '@cf/zai-org/glm-5.3-flash', '@cf/deepseek-ai/deepseek-v4-flash-0731', '@cf/deepseek-ai/deepseek-v4.1-flash-1017', '@cf/deepseek-ai/deepseek-v4.1-flash-1214', '@cf/deepseek-ai/deepseek-v4-pro-0813', '@cf/thinkingmachines/inkling-2-small'])
    if (paidPlanOnly.has(id)) return { kind: 'paid', label: 'Paid plan required', detail: 'Cloudflare currently requires a Workers Paid plan or prepaid AI Gateway credits for this model.' }
    return { kind: 'free-tier', label: 'Daily free allocation*', detail: 'Cloudflare Workers Free includes 10,000 neurons per account per day, shared across models. This model is not on Cloudflare’s current paid-only list. Requests stop after the free allocation on Workers Free; Workers Paid bills usage above it. Account access and current limits still apply.' }
  }
  if (provider === 'openrouter') {
    if (isFreeOpenRouterModel(id)) return { kind: 'free', label: 'Free · capped*', detail: 'OpenRouter currently documents a shared limit of 20 requests per minute and 50 free-model requests per day on its Free plan; this daily cap may rise to 1,000 after at least $10 in credits. Provider and account limits still apply and can change.' }
    if (hasZeroPrice(metadata.pricing?.prompt) && hasZeroPrice(metadata.pricing?.completion)) return { kind: 'zero-price', label: '$0 model price', detail: 'OpenRouter lists model-token pricing at $0. Some $0 models can still require a funded account or provider access.' }
    if (metadata.pricing?.prompt !== undefined || metadata.pricing?.completion !== undefined) return { kind: 'paid', label: 'Paid API', detail: 'OpenRouter lists a non-zero model price. Provider/account access and credits still apply.' }
    return { kind: 'unknown', label: 'Check pricing', detail: 'The model list did not include pricing. Check the provider before generating.' }
  }
  if (provider === 'huggingface') return metadata.providers?.some(item => item.is_free && item.status === 'live')
    ? { kind: 'zero-price', label: 'Potential $0 route*', detail: 'The catalogue currently marks at least one live provider route for this model as free. Hugging Face Free accounts have no included monthly Inference Providers credits. A listed $0 route may still depend on provider and account access; default routing can choose a paid provider, so check the selected route before generating. Paid usage requires purchased credits or an eligible paid plan.' }
    : { kind: 'paid', label: 'Paid route · usage billed*', detail: 'This model has routed provider pricing rather than a listed $0 route. Hugging Face Free accounts have no included monthly Inference Providers credits. Paid usage requires purchased credits or an eligible paid plan, and default routing can choose a paid provider.' }
  if (provider === 'groq') return GROQ_FREE_PLAN_MODELS.has(id)
    ? { kind: 'plan', label: 'Free plan limits*', detail: 'Groq currently lists this model in the Free plan limits table. Requests and token caps apply at organization level and can change; check your Groq Console limits. A model listing does not prove that your account has access.' }
    : { kind: 'paid', label: 'Paid API or enterprise access', detail: 'Groq does not currently list this model in its Free plan limits table. It may require Developer plan billing or enterprise access; check the model page and account permissions before generating.' }
  if (provider === 'cohere') return { kind: 'free-tier', label: 'Free trial · evaluation only*', detail: 'Cohere trial keys are free but limited; the Chat API currently allows 20 requests per minute and 1,000 calls per month. Cohere positions trial keys for evaluation and proof-of-concept work, not production delivery. Use a paid production key for live service; exact model access and limits can vary.' }
  if (provider === 'cerebras') return { kind: 'credits', label: 'One-time $5 trial credits*', detail: 'Cerebras currently grants a one-time $5 promotional credit after a valid payment method is added. It expires 30 days after activation and is not a recurring free tier. API access pauses when the credit expires or is exhausted unless you separately purchase credits. Cerebras marks the trial for development, evaluation, and experimentation, not production use.' }
  if (provider === 'nvidia') return { kind: 'free-tier', label: 'Free preview · developer testing only*', detail: 'NVIDIA Developer Program access to hosted NIM API endpoints is free for prototyping, research, development and testing. It is not licensed for production use or services serving real end users; NVIDIA requires an AI Enterprise license for production. Model availability and rate limits vary by account. Use synthetic data only.' }
  if (provider === 'openai' || provider === 'anthropic' || provider === 'deepseek') return { kind: 'paid', label: 'API pricing', detail: 'API calls use provider billing and account limits. A consumer chat subscription does not cover API usage.' }
  if (provider === 'hermes') {
    if (/:free$/i.test(id)) return { kind: 'free', label: 'Free', detail: 'The Nous Portal catalogue marks this as a free variant. Portal account access and rate limits still apply.' }
    if (hasZeroPrice(metadata.pricing?.prompt) && hasZeroPrice(metadata.pricing?.completion)) return { kind: 'zero-price', label: '$0 model price', detail: 'The Nous Portal catalogue lists model-token pricing at $0. Portal plan and usage limits still apply.' }
    if (hasNonzeroPrice(metadata.pricing?.prompt) || hasNonzeroPrice(metadata.pricing?.completion)) return { kind: 'paid', label: 'Paid API', detail: 'The Nous Portal catalogue lists a non-zero model price. Portal plan and usage limits still apply.' }
    return { kind: 'unknown', label: 'Portal pricing', detail: 'Check the Nous Portal plan and usage limits for the selected model.' }
  }
  return { kind: 'unknown', label: 'Check pricing', detail: 'Check the provider plan and model pricing before generating.' }
}

export function providerError(status: number): ApiError {
  if (status === 402) return new ApiError(402, 'PROVIDER_CREDITS', 'This provider account needs API credits. Check provider billing or choose another connection.')
  if (status === 401 || status === 403) return new ApiError(400, 'PROVIDER_AUTH', 'The provider rejected this key or model permission. Check your key and account access.')
  if (status === 429) return new ApiError(429, 'PROVIDER_QUOTA', 'This provider has reached its quota or rate limit. Try later or select another connection.')
  return new ApiError(502, 'PROVIDER_UNAVAILABLE', `The provider could not complete the request (${status}). Check its model availability and try again.`, status >= 500 ? OUTAGE_SECONDS : undefined)
}

export async function discoverModels(provider: ProviderName, apiKey?: string, signal = AbortSignal.timeout(12000), transport: typeof fetch = fetch, workspaceId?: string, accountId?: string): Promise<ModelPreset[]> {
  if (!apiKey) throw new ApiError(400, 'KEY_REQUIRED', 'Enter an API key to load this provider’s models.')
  if (provider === 'cloudflare' && !cloudflareAccountId.safeParse(accountId).success) throw new ApiError(400, 'CLOUDFLARE_ACCOUNT_REQUIRED', 'Enter the 32-character Cloudflare account ID to load Workers AI models.')
  const urls: Partial<Record<ProviderName, string>> = { gemini: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', openai: 'https://api.openai.com/v1/models', groq: 'https://api.groq.com/openai/v1/models', anthropic: 'https://api.anthropic.com/v1/models?limit=1000', openrouter: 'https://openrouter.ai/api/v1/models', huggingface: 'https://router.huggingface.co/v1/models', deepseek: 'https://api.deepseek.com/models', hermes: NOUS_API + '/models', sambanova: 'https://api.sambanova.ai/v1/models', cohere: 'https://api.cohere.com/v1/models?endpoint=chat&page_size=1000', cerebras: 'https://api.cerebras.ai/v1/models', publicai: 'https://api.publicai.co/v1/models', nvidia: 'https://integrate.api.nvidia.com/v1/models' }
  const headers: Record<string, string> = provider === 'gemini' ? { 'x-goog-api-key': apiKey! } : provider === 'anthropic' ? { 'x-api-key': apiKey!, 'anthropic-version': '2023-06-01' } : apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
  if (provider === 'publicai') headers['User-Agent'] = 'EduPulse/1.0'
  if (provider === 'anthropic' && workspaceId) headers['anthropic-workspace-id'] = workspaceId
  let data: { models?: ListedModel[]; data?: ListedModel[]; result?: ListedModel[] } = {}
  const requestCatalog = async (url: string) => {
    let response: Response
    try { response = await transport(url, { headers, signal, redirect: 'error' }) }
    catch (error) {
      signal.throwIfAborted()
      if (error instanceof TypeError && /fetch failed/i.test(error.message)) throw new ApiError(502, 'PROVIDER_UNAVAILABLE', 'The model provider could not be reached. Check the connection, then try again.')
      throw error
    }
    if (!response.ok) {
      if (provider === 'openai') {
        const body = await response.json().catch(() => ({}))
        const classified = openaiRequestError(response.status, typeof body?.error?.code === 'string' ? body.error.code : '', typeof body?.error?.type === 'string' ? body.error.type : '', response.headers.get('retry-after'))
        if (classified) throw classified
      }
      if (provider === 'anthropic') {
        const { message, type, details } = (await response.json().catch(() => null))?.error || {}
        const classified = anthropicRequestError(response.status, { message: String(message || ''), type, code: details?.error_code, retryAfter: response.headers.get('retry-after') })
        if (classified) throw classified
      }
      throw providerError(response.status)
    }
    return response.json()
  }
  const requestCatalogWithRetry = async (url: string) => {
    for (let attempt = 0; ; attempt++) {
      try { return await requestCatalog(url) }
      catch (error) {
        const retryable = error instanceof ApiError && (error.status === 429 || error.status >= 500)
        if (!retryable || attempt >= 1) throw error
        await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)))
        signal.throwIfAborted()
      }
    }
  }
  if (provider === 'cloudflare') {
    const rows: ListedModel[] = []
    for (let page = 1; page <= 5; page++) {
      const url = new URL(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/models/search`)
      url.searchParams.set('task', 'Text Generation'); url.searchParams.set('per_page', '100'); url.searchParams.set('page', String(page)); url.searchParams.set('hide_experimental', 'true'); url.searchParams.set('format', 'openrouter')
      const pageData = await requestCatalogWithRetry(url.toString()) as { data?: ListedModel[]; result?: ListedModel[] }
      const pageRows = Array.isArray(pageData.data) ? pageData.data : Array.isArray(pageData.result) ? pageData.result : []
      rows.push(...pageRows.map(model => ({ ...model, id: model.id || model.model_id || '' })).filter(model => model.id))
      if (pageRows.length < 100) break
    }
    data = { data: rows }
  } else data = await requestCatalogWithRetry(urls[provider]!)
  let models: ModelPreset[] = []
  if (provider === 'gemini') models = (data.models || []).filter((m: ListedModel) => typeof m.name === 'string' && m.supportedGenerationMethods?.includes('generateContent') && !/image|tts|robotics/i.test(m.name)).map((m: ListedModel) => { const id = m.name!.replace(/^models\//, ''); return { id, name: m.displayName || id, pricing: modelPricing(provider, id) } })
  else if (provider === 'cohere') models = (data.models || []).filter((m: ListedModel) => typeof m.name === 'string' && !m.is_deprecated && m.endpoints?.includes('chat')).map((m: ListedModel) => ({ id: m.name!, name: m.name!, pricing: modelPricing(provider, m.name!) }))
  else if (provider === 'openrouter' || provider === 'huggingface' || provider === 'hermes' || provider === 'cloudflare' || provider === 'publicai') {
    if (provider === 'openrouter') rememberReasoning(data.data)
    // The Nous Portal catalogue also lists embedding, image and audio models, batch-only copies (":batch"),
    // moving aliases ("~") and models with an end date. Only models that can answer a chat now are offered.
    const portalChat = (m: ListedModel) => typeof m.id === 'string' && m.architecture?.output_modalities?.every(kind => kind === 'text') !== false && !m.id.endsWith(':batch') && !m.id.startsWith('~') && !(m.expiration_date && Date.parse(m.expiration_date) <= Date.now())
    const catalog = data.data || []
    // OpenRouter documents openrouter/free as a virtual router and may omit it from
    // the ordinary model listing. Keep its explicit free-only route selectable.
    if (provider === 'openrouter' && !catalog.some(model => model.id === 'openrouter/free')) catalog.unshift({ id: 'openrouter/free', name: 'Free Models Router', architecture: { output_modalities: ['text'] }, pricing: { prompt: '0', completion: '0' } })
    models = catalog.filter((m: ListedModel) => typeof m.id === 'string' && (!m.architecture?.output_modalities || m.architecture.output_modalities.includes('text')) && (provider !== 'hermes' || portalChat(m)) && (provider !== 'cloudflare' || (m.id.startsWith('@cf/') && (!m.task || /^(?:text generation|text-generation)$/i.test(m.task))))).map((m: ListedModel) => ({ id: m.id, name: m.name || m.display_name || m.id, pricing: modelPricing(provider, m.id, m) }))
  }
  else if (provider === 'nvidia') models = (data.data || []).filter((m: ListedModel) => typeof m.id === 'string' && !/vlm/i.test(m.model_type || '') && (!m.supported_endpoints || m.supported_endpoints.includes('/v1/chat/completions')) && !/(?:embed|rerank|guard|safety|pii|detector|classifier|image|video|audio|speech|transcri|(?:^|-)vl(?:m)?(?:-|$)|cosmos|nvclip|ising)/i.test(m.id)).map((m: ListedModel) => ({ id: m.id, name: m.name || m.display_name || m.id, pricing: modelPricing(provider, m.id, m) }))
  else models = (data.data || []).filter((m: { id: string; active?: boolean; shutdown_date?: string | null }) => provider === 'anthropic' || (provider === 'openai' ? /^(gpt-|chatgpt-|codex-|o\d)/.test(m.id) && !/audio|realtime|transcri|image|search|instruct|computer-use|robotics/.test(m.id) && !(m.shutdown_date && Date.parse(m.shutdown_date) <= Date.now()) : m.active !== false && !/whisper|tts|guard|orpheus/.test(m.id))).map((m: { id: string; display_name?: string }) => ({ id: m.id, name: m.display_name || m.id, pricing: modelPricing(provider, m.id) }))
  // Confirmed free/free-tier entries come first, except the Hermes family keeps its own supported model first.
  const hermes = (m: ModelPreset) => Number(provider === 'hermes' && /hermes/i.test(m.id))
  const rank: Record<ModelPricing['kind'], number> = { free: 0, 'free-tier': 1, 'zero-price': 2, credits: 3, plan: 4, paid: 5, unknown: 6 }
  const unique = new Map<string, ModelPreset>()
  for (const model of currentModels(provider, models.filter(m => typeof m.id === 'string' && m.id.length <= 200)).sort((a, b) => hermes(b) - hermes(a) || rank[a.pricing.kind] - rank[b.pricing.kind] || a.name.localeCompare(b.name))) {
    if (!unique.has(model.id)) unique.set(model.id, model)
  }
  models = [...unique.values()].slice(0, 500)
  if (!models.length) throw new ApiError(400, 'NO_MODELS', 'No supported text-generation models are available for this connection.')
  return models
}

const newKeyId = () => randomBytes(12).toString('hex')
/** A change to a saved key keeps its id. Only a key that is being added gets a new one. */
export async function createConnection(input: z.infer<typeof connectionInput>, identity: Identity, previous?: Connection, id = !input.apiKey && previous?.provider === input.provider ? previous.id : newKeyId()) {
  // A browser can supply its own key, never extract or borrow the server's hosted key.
  const apiKey = input.apiKey || (previous?.provider === input.provider ? previous.apiKey : undefined)
  if (input.provider !== 'anthropic' && input.workspaceId) throw new ApiError(400, 'INVALID_WORKSPACE', 'Workspace selection is available only for Claude connections.')
  if (input.provider !== 'cloudflare' && input.cloudflareAccountId) throw new ApiError(400, 'INVALID_CLOUDFLARE_ACCOUNT', 'Cloudflare account ID is available only for Workers AI connections.')
  // Never carry a previous key's workspace into a replacement credential.
  const workspaceId = input.provider === 'anthropic' ? (input.workspaceId === undefined && !input.apiKey && previous?.provider === input.provider ? previous.workspaceId : input.workspaceId || undefined) : undefined
  const accountId = input.provider === 'cloudflare' ? (input.cloudflareAccountId || (!input.apiKey && previous?.provider === 'cloudflare' ? previous.cloudflareAccountId : undefined)) || undefined : undefined
  if (input.provider === 'cloudflare' && !accountId) throw new ApiError(400, 'CLOUDFLARE_ACCOUNT_REQUIRED', 'Enter your Cloudflare account ID to load Workers AI models.')
  const models = await discoverModels(input.provider, apiKey, undefined, undefined, workspaceId, accountId)
  const preferred = preferredModel(input.provider, models)
  const model = input.model || (previous?.provider === input.provider && (models.some(m => m.id === previous.model) || !input.apiKey) ? previous.model : preferred) || models[0]!.id
  if (!models.some(m => m.id === model)) throw new ApiError(400, 'MODEL_NOT_AVAILABLE', 'Choose a model returned by the connected provider.')
  const connection: Connection = { provider: input.provider, model, apiKey, ...(workspaceId ? { workspaceId } : {}), ...(accountId ? { cloudflareAccountId: accountId } : {}), owner: identity.id, id, expires: Date.now() + TTL * 1000, catalog: models, catalogSyncedAt: Date.now(), ...(!input.apiKey && previous?.provider === input.provider && previous.model === model && models.some(m => m.id === model) && previous.workspaceId === workspaceId && previous.cloudflareAccountId === accountId && previous.testedAt ? { testedAt: previous.testedAt } : {}) }
  return { connection, models }
}

/** Used only after a provider has issued a credential through a verified code exchange. */
export function unconfiguredAuthorizedConnection(provider: ProviderName, apiKey: string, identity: Identity): Connection {
  return { provider, apiKey, model: '', owner: identity.id, id: newKeyId(), expires: Date.now() + TTL * 1000 }
}

export const publicConnection = (connection?: Connection) => connection ? { provider: connection.provider, model: connection.model, ...(connection.workspaceId ? { workspaceId: connection.workspaceId } : {}), ...(connection.cloudflareAccountId ? { cloudflareAccountId: connection.cloudflareAccountId } : {}), expiresAt: connection.expires === Number.MAX_SAFE_INTEGER ? null : new Date(connection.expires).toISOString(), source: connection.owner === 'server' ? 'server' : 'personal', ...(connection.testedAt ? { testedAt: new Date(connection.testedAt).toISOString() } : {}), ...(connection.catalog ? { catalogCount: connection.catalog.length } : {}), ...(connection.catalogSyncedAt ? { catalogSyncedAt: new Date(connection.catalogSyncedAt).toISOString() } : {}) } : null

/** Read-only discovery; never chooses a billing/data workspace or requires an admin credential. */
export async function discoverWorkspaces(apiKey?: string, signal = AbortSignal.timeout(12000), transport: typeof fetch = fetch) {
  if (!apiKey) throw new ApiError(400, 'KEY_REQUIRED', 'Enter an Anthropic API key or keep your saved Claude credential before loading workspaces.')
  const workspaces: { id: string; name: string }[] = []
  let after: string | undefined
  for (let page = 0; page < 5; page++) {
    const url = new URL('https://api.anthropic.com/v1/organizations/workspaces')
    url.searchParams.set('include_default', 'true'); url.searchParams.set('limit', '1000')
    if (after) url.searchParams.set('after_id', after)
    const response = await transport(url, { headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }, signal, redirect: 'error' })
    if (!response.ok) throw new ApiError(400, 'WORKSPACE_LIST_UNAVAILABLE', 'This key could not list Claude workspaces. If it is scoped to one workspace, leave the workspace blank. Otherwise copy the workspace ID from Claude Console → Settings → Workspaces. Keep your existing key permissions.')
    const data = await response.json() as { data?: { id: string; name: string; archived_at?: string | null }[]; has_more?: boolean; last_id?: string }
    for (const item of data.data || []) if (workspaceId.safeParse(item.id).success && typeof item.name === 'string' && !item.archived_at) workspaces.push({ id: item.id, name: item.name.slice(0, 200) })
    if (!data.has_more) return [...new Map(workspaces.map(w => [w.id, w])).values()].sort((a, b) => a.name.localeCompare(b.name))
    if (!data.last_id || data.last_id === after) break
    after = data.last_id
  }
  throw new ApiError(400, 'WORKSPACE_LIST_UNAVAILABLE', 'The workspace list could not be completed. Copy the intended workspace ID from Claude Console → Settings → Workspaces.')
}
