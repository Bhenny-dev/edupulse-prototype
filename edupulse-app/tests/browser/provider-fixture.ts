import type { Page } from '@playwright/test'
type SavedConnection = { provider: string; model: string; source: string; expiresAt: string | null; catalogCount?: number; catalogSyncedAt?: string; cloudflareAccountId?: string; testedAt?: string }
type FixtureModel = { id: string; name: string; pricing: { kind: string; label: string; detail: string } }
type FixtureOptions = { models?: Record<string, FixtureModel[]> }
export async function providerFixture(page: Page, baselineOverride?: Record<string, unknown>, options?: FixtureOptions) {
  const baseline = baselineOverride || await (await page.request.get('/api/ai?action=health')).json()
  let connection: SavedConnection | null = null
  const saved = new Map<string, SavedConnection>()
  const catalogCache = new Map<string, FixtureModel[]>()
  const catalogSyncedAt = '2026-12-25T07:00:00.000Z'
  const summaries = () => [...saved.values()].map(item => ({ ...item, active: item.provider === connection?.provider }))
  let failTest = false, catalogUnavailable = false, generationChecks = 0
  const models = [{ id: 'gpt-6.1-terra', name: 'gpt-6.1-terra', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }, { id: 'gpt-6-luna', name: 'gpt-6-luna', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }]
  const baseModelsFor = (provider?: string) => provider === 'nvidia' ? [{ id: 'nvidia/nemotron-3.5-bolt-e4b', name: 'Nemotron 3.5 Bolt E4B (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Free preview · developer testing only*', detail: 'Synthetic NVIDIA preview: free access for prototyping and testing; not licensed for production. Use synthetic data only.' } }] : provider === 'publicai' ? [{ id: 'swiss-ai/apertus-v1.5-8b', name: 'Apertus 1.5 8B (synthetic fixture)', pricing: { kind: 'credits', label: 'Paid $0.1/$0.2 per 1M tokens*', detail: 'Synthetic Public AI rate and one-time $2 starter credit. No recurring credit; privacy and provider terms apply.' } }] : provider === 'anthropic' ? [{ id: 'claude-synthetic', name: 'Claude (synthetic fixture)', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }] : provider === 'gemini' ? [{ id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', pricing: { kind: 'free-tier', label: 'Free tier*', detail: 'Google lists standard text input and output at $0 on eligible Free-tier projects. Free-tier prompts and responses may be used to improve Google products; check school data policy before sending protected course or student data. Account access and quotas vary.' } }] : provider === 'groq' ? [{ id: 'openai/gpt-oss-120b', name: 'GPT OSS 120B (synthetic fixture)', pricing: { kind: 'plan', label: 'Free plan limits*', detail: 'Groq’s Free plan has per-model request and token caps. The exact limits and model access depend on your organization and can change; check the Groq Console limits page.' } }] : provider === 'cohere' ? [{ id: 'command-a-plus-05-2026', name: 'Command A+ (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Free trial · evaluation only*', detail: 'Cohere trial keys are free but limited; the Chat API currently allows 20 requests per minute and 1,000 calls per month. Cohere positions trial keys for evaluation and proof-of-concept work, not production delivery. Use a paid production key for live service; exact model access and limits can vary.' } }] : provider === 'cerebras' ? [{ id: 'qwen-3.8-27b', name: 'Qwen 3.8 27B (synthetic fixture)', pricing: { kind: 'credits', label: 'One-time $5 trial credits*', detail: 'Synthetic trial hint: one-time $5 credit after a valid payment method, expires after 30 days, evaluation only; no recurring free tier.' } }] : provider === 'huggingface' ? [
    { id: 'Qwen/Free-route-synthetic', name: 'Qwen free route (synthetic fixture)', pricing: { kind: 'zero-price', label: 'Potential $0 route*', detail: 'Synthetic fixture: one live route is listed free, but default routing can choose a paid provider. Hugging Face Free accounts have no included monthly Inference Providers credits; account access can vary.' } },
    { id: 'Qwen/Paid-route-synthetic', name: 'Qwen paid route (synthetic fixture)', pricing: { kind: 'paid', label: 'Paid route · usage billed*', detail: 'Synthetic Hugging Face paid route; Free accounts have no included monthly credits. Paid usage requires purchased credits or an eligible paid plan.' } },
  ] : provider === 'deepseek' ? [{ id: 'deepseek-flash', name: 'DeepSeek Flash (synthetic fixture)', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }] : provider === 'sambanova' ? [
    { id: 'gemma-4-31B-it', name: 'Gemma 4 31B (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Free preview · 20 requests/day*', detail: 'Synthetic SambaNova preview, free daily request limit; not for production use.' } },
    { id: 'gpt-oss-120b', name: 'gpt-oss 120B (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Free preview · 20 requests/day*', detail: 'Synthetic SambaNova preview, free daily request limit; not for production use.' } },
  ] : provider === 'cloudflare' ? [
    { id: '@cf/google/gemma-4-26b-a4b-it', name: 'Gemma 4 26B (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Daily free allocation*', detail: 'Synthetic Cloudflare daily allocation hint; limits apply.' } },
    { id: '@cf/zai-org/glm-5.3', name: 'GLM 5.3 (synthetic fixture)', pricing: { kind: 'paid', label: 'Paid plan required', detail: 'Synthetic Cloudflare paid-plan hint.' } },
  ] : provider === 'hermes' ? [
    { id: 'open/model:free', name: 'Open model (synthetic fixture)', pricing: { kind: 'free', label: 'Free', detail: 'Synthetic Portal route; account limits still apply.' } },
    { id: 'zero/model', name: 'Zero model (synthetic fixture)', pricing: { kind: 'zero-price', label: '$0 model price', detail: 'Synthetic Portal price hint; account limits still apply.' } },
    { id: 'nousresearch/hermes-synthetic', name: 'Hermes (synthetic fixture)', pricing: { kind: 'unknown', label: 'Portal pricing', detail: 'Synthetic provider pricing hint.' } },
  ] : provider === 'openrouter' ? [
    { id: 'openrouter/free', name: 'Free Models Router', pricing: { kind: 'free', label: 'Free · capped*', detail: 'Synthetic fixture: OpenRouter free router. Rate limits and live route availability apply.' } },
    { id: 'open/model:free', name: 'Open model (synthetic fixture)', pricing: { kind: 'free', label: 'Free · capped*', detail: 'Synthetic fixture: OpenRouter free model variant. Rate limits and live route availability apply.' } },
  ] : models
  const modelsFor = (provider?: string) => (provider && options?.models?.[provider]) || baseModelsFor(provider)
  await page.route('**/api/ai?*', async route => {
    const action = new URL(route.request().url()).searchParams.get('action')
    if (action === 'health') return route.fulfill({ json: { ...baseline, ready: Boolean(connection?.model), provider: connection?.provider || 'none', model: connection?.model || null, connection, message: connection?.testedAt ? 'The selected model answered a generation request. Provider limits can still change.' : connection?.model ? 'The selected model appears in the last synchronized provider catalog. Generation capability and current quota have not been tested.' : connection ? 'A public model catalog is available, but the saved key has not been verified.' : 'Connect a provider to use generation.' } })
    if (action === 'provider-test') {
      generationChecks++
      if (failTest) {
        if (connection) delete connection.testedAt
        return route.fulfill({ status: 400, json: { error: { code: 'MODEL_NOT_AVAILABLE', message: `The selected model (${connection?.model}) is unavailable for this account or API route. Use Synchronize model list, choose another model, then use Optional generation check.` } } })
      }
      if (connection) connection.testedAt = '2026-10-24T12:00:00.000Z'
      return route.fulfill({ json: { tested: true, connection } })
    }
    if (action !== 'providers') return route.fallback()
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON()
      const previous = saved.get(input.provider)
      if (input.apiKey === 'synthetic-rejected-key') return route.fulfill({ status: 400, json: { error: { code: 'PROVIDER_AUTH', message: 'The provider rejected this key or model permission.' } } })
      catalogCache.set(input.provider, modelsFor(input.provider))
      connection = { provider: input.provider, model: input.model || previous?.model || modelsFor(input.provider)[0].id, source: 'personal', expiresAt: null, catalogCount: modelsFor(input.provider).length, catalogSyncedAt, ...(input.provider === 'cloudflare' ? { cloudflareAccountId: input.cloudflareAccountId || previous?.cloudflareAccountId || '0123456789abcdef0123456789abcdef' } : {}), ...(!input.apiKey && (!input.model || input.model === previous?.model) ? { testedAt: previous?.testedAt } : {}) }
      saved.set(connection.provider, connection)
      catalogUnavailable = false
    } else if (route.request().method() === 'DELETE') {
      const query = new URL(route.request().url()).searchParams
      if (query.get('sessionOnly') !== 'true') {
        const provider = query.get('provider') || connection?.provider
        if (provider) saved.delete(provider)
        if (provider === connection?.provider) connection = null
      }
    }
    const models = connection ? catalogUnavailable ? catalogCache.get(connection.provider) || [] : modelsFor(connection.provider) : []
    return route.fulfill({ json: { connection, connections: summaries(), models, ...(catalogUnavailable ? { warning: 'The provider is unavailable. The saved connection and last-known model list are retained.' } : {}) } })
  })
  return { failNextTest(value = true) { failTest = value }, generationChecks: () => generationChecks, authorize(provider = 'openrouter', outage = false) { const catalog = modelsFor(provider); catalogCache.set(provider, catalog); catalogUnavailable = outage; connection = { provider, model: catalog[0].id, source: 'personal', expiresAt: null, catalogCount: catalog.length, catalogSyncedAt }; saved.set(provider, connection); return { connection, models: catalog, ...(outage ? { warning: 'The provider is unavailable. The saved connection and last-known model list are retained.' } : {}) } }
  }
}
