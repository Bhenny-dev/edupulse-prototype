import { expect, type Page, type Route } from '@playwright/test'
import { keyName, nextKeyLabel } from '../../src/lib/savedKeys.js'

type FixtureModel = { id: string; name: string; pricing: { kind: string; label: string; detail: string } }
type FixtureOptions = { models?: Record<string, FixtureModel[]> }
/** One saved key as the server describes it (publicKey in server/providerStore.ts). */
type FixtureKey = {
  id: string; provider: string; model: string; modelName: string | null; active: boolean; label: string | null; accountName: string | null; method: 'key' | 'sign-in' | null; keyHint: string | null
  connectedAt: string | null; lastSuccessAt: string | null; lastError: { code: string; message: string; at: string } | null; unreadable: boolean; source: string; expiresAt: string | null
  catalogCount?: number; catalogSyncedAt?: string; workspaceId?: string; cloudflareAccountId?: string; testedAt?: string
}
const CONNECTED = '2026-12-28T01:30:00.000Z', WORKED = '2026-12-29T02:15:00.000Z', FAILED = '2026-12-29T02:40:00.000Z'

export async function providerFixture(page: Page, baselineOverride?: Record<string, unknown>, options?: FixtureOptions) {
  const baseline = baselineOverride || await (await page.request.get('/api/ai?action=health')).json()
  const keys: FixtureKey[] = [], commands: Record<string, unknown>[] = []
  let number = 0, failTest = false, catalogUnavailable = false, generationChecks = 0
  const models = [{ id: 'gpt-6.1-terra', name: 'gpt-6.1-terra', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }, { id: 'gpt-6-luna', name: 'gpt-6-luna', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }]
  const baseModelsFor = (provider: string) => provider === 'nvidia' ? [{ id: 'nvidia/nemotron-3.5-bolt-e4b', name: 'Nemotron 3.5 Bolt E4B (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Free preview · developer testing only*', detail: 'Synthetic NVIDIA preview: free access for prototyping and testing; not licensed for production. Use synthetic data only.' } }] : provider === 'publicai' ? [{ id: 'swiss-ai/apertus-v1.5-8b', name: 'Apertus 1.5 8B (synthetic fixture)', pricing: { kind: 'credits', label: 'Paid $0.1/$0.2 per 1M tokens*', detail: 'Synthetic Public AI rate and one-time $2 starter credit. No recurring credit; privacy and provider terms apply.' } }] : provider === 'anthropic' ? [{ id: 'claude-synthetic', name: 'Claude (synthetic fixture)', pricing: { kind: 'paid', label: 'API pricing', detail: 'Synthetic provider pricing hint.' } }] : provider === 'gemini' ? [{ id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', pricing: { kind: 'free-tier', label: 'Free tier*', detail: 'Google lists standard text input and output at $0 on eligible Free-tier projects. Free-tier prompts and responses may be used to improve Google products; check school data policy before sending protected course or student data. Account access and quotas vary.' } }] : provider === 'groq' ? [{ id: 'openai/gpt-oss-120b', name: 'GPT OSS 120B (synthetic fixture)', pricing: { kind: 'plan', label: 'Free plan limits*', detail: 'Groq’s Free plan has per-model request and token caps. The exact limits and model access depend on your organization and can change; check the Groq Console limits page.' } }] : provider === 'cohere' ? [{ id: 'command-a-plus-05-2026', name: 'Command A+ (synthetic fixture)', pricing: { kind: 'free-tier', label: 'Free trial · evaluation only*', detail: 'Cohere trial keys are free but limited; the Chat API currently allows 20 requests per minute and 1,000 calls per month. Cohere positions trial keys for evaluation and proof-of-concept work, not production delivery. Use a paid production key for live service; exact model access and limits can vary.' } }] : provider === 'cerebras' ? [{ id: 'qwen-3.8-27b', name: 'Qwen 3.8 27B (synthetic fixture)', pricing: { kind: 'credits', label: 'One-time $5 trial credits*', detail: 'Synthetic trial hint: one-time $5 credit after a valid payment method, expires after 30 days, evaluation only; no recurring free tier.' } }] : provider === 'huggingface' ? [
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
  const modelsFor = (provider: string) => options?.models?.[provider] || baseModelsFor(provider)
  const inUse = () => keys.find(key => key.active)
  const activate = (key: FixtureKey) => keys.forEach(item => { item.active = item === key })
  /** A key as the account's saved list shows it. Only its last four characters are kept, as on the server. */
  function save(provider: string, { apiKey = 'synthetic-key-0000', ...details }: Partial<FixtureKey> & { apiKey?: string } = {}) {
    const catalog = modelsFor(provider), model = details.model ?? catalog[0]!.id
    const key: FixtureKey = {
      id: String(++number).padStart(24, '0'), provider, model, modelName: catalog.find(item => item.id === model)?.name || null, active: true, label: nextKeyLabel(provider, keys.map(item => item.label)), accountName: null,
      method: 'key', keyHint: apiKey.slice(-4), connectedAt: CONNECTED, lastSuccessAt: null, lastError: null, unreadable: false, source: 'personal', expiresAt: null, catalogCount: catalog.length, catalogSyncedAt: CONNECTED, ...details,
    }
    keys.push(key)
    if (key.active) activate(key)
    return key
  }
  const choose = (key: FixtureKey, model: string) => { key.model = model; key.modelName = modelsFor(key.provider).find(item => item.id === model)?.name || null; delete key.testedAt; key.lastError = null }
  const state = () => {
    const key = inUse()
    return { connection: key && !key.unreadable ? key : null, connections: keys, models: key && !key.unreadable ? modelsFor(key.provider) : [], ...(catalogUnavailable ? { warning: 'The provider is unavailable. The saved connection and last-known model list are retained.' } : {}) }
  }
  const refuse = (route: Route, status: number, code: string, message: string) => route.fulfill({ status, json: { error: { code, message } } })
  await page.route('**/api/ai?*', async route => {
    const query = new URL(route.request().url()).searchParams, action = query.get('action'), key = inUse()
    if (action === 'health') return key?.unreadable
      ? refuse(route, 409, 'KEY_UNREADABLE', `The saved key “${keyName(key)}” can no longer be read. Replace it or use another saved key.`)
      : route.fulfill({ json: { ...baseline, ready: Boolean(key?.model), provider: key?.provider || 'none', model: key?.model || null, connection: key || null, message: key?.testedAt ? 'The selected model answered a generation request. Provider limits can still change.' : key?.model ? 'The selected model appears in the last synchronized provider catalog. Generation capability and current quota have not been tested.' : key ? 'A public model catalog is available, but the saved key has not been verified.' : 'Connect a provider to use generation.' } })
    if (action === 'provider-test') {
      generationChecks++
      if (!key) return refuse(route, 400, 'CONNECTION_REQUIRED', 'Save a provider connection and select a model before testing.')
      if (failTest) {
        const message = `The selected model (${key.model}) is unavailable for this account or API route. Choose another one with “Change model” in AI settings, then use “Check now”.`
        delete key.testedAt; key.lastError = { code: 'MODEL_NOT_AVAILABLE', message, at: FAILED }
        return refuse(route, 400, 'MODEL_NOT_AVAILABLE', `${keyName(key)}: ${message}`)
      }
      key.testedAt = WORKED; key.lastSuccessAt = WORKED; key.lastError = null
      const { provider, model, source, expiresAt, testedAt } = key
      return route.fulfill({ json: { tested: true, connection: { provider, model, source, expiresAt, testedAt }, checkedAt: WORKED } })
    }
    if (action === 'provider-workspaces') return route.fulfill({ json: { workspaces: [{ id: 'wrkspc_default', name: 'Default' }, { id: 'wrkspc_teaching', name: 'Teaching' }] } })
    if (action !== 'providers') return route.fallback()
    if (route.request().method() === 'POST') {
      const input = route.request().postDataJSON()
      commands.push(input)
      const named = input.connectionId ? keys.find(item => item.id === input.connectionId) : undefined
      if (input.connectionId && !named) return refuse(route, 404, 'KEY_NOT_FOUND', 'This saved key is no longer available. Refresh the list.')
      if (input.apiKey === 'synthetic-rejected-key') return refuse(route, 400, 'PROVIDER_AUTH', 'The provider rejected this key or model permission.')
      if (input.operation === 'use') activate(named!)
      else if (input.operation === 'describe') { named!.label = input.label; named!.accountName = input.accountName || null }
      else if (input.apiKey && !named) save(input.provider, { apiKey: input.apiKey, ...(input.label ? { label: input.label } : {}), ...(input.accountName ? { accountName: input.accountName } : {}), ...(input.workspaceId ? { workspaceId: input.workspaceId } : {}), ...(input.cloudflareAccountId ? { cloudflareAccountId: input.cloudflareAccountId } : {}) })
      else {
        const saved = named || keys.find(item => item.provider === input.provider && item.active) || keys.find(item => item.provider === input.provider)!
        if (input.apiKey) { saved.keyHint = input.apiKey.slice(-4); saved.unreadable = false; delete saved.workspaceId }
        if (input.workspaceId !== undefined) saved.workspaceId = input.workspaceId || undefined
        if (input.cloudflareAccountId) saved.cloudflareAccountId = input.cloudflareAccountId
        if (input.apiKey || input.model && input.model !== saved.model) choose(saved, input.model || saved.model || modelsFor(saved.provider)[0]!.id)
        // A change to a named key leaves the key in use alone. The chat still asks by provider, which switches.
        if (!named) activate(saved)
      }
      catalogUnavailable = false
    } else if (route.request().method() === 'DELETE') {
      const gone = query.get('sessionOnly') === 'true' ? [] : keys.filter(item => query.has('connection') ? item.id === query.get('connection') : item.provider === (query.get('provider') || key?.provider))
      commands.push({ disconnect: query.get('connection') || query.get('provider') })
      if (query.has('connection') && !gone.length) return refuse(route, 404, 'KEY_NOT_FOUND', 'This saved key is no longer available. Refresh the list.')
      for (const item of gone) keys.splice(keys.indexOf(item), 1)
    } else if (query.has('connection')) {
      const wanted = keys.find(item => item.id === query.get('connection'))
      return wanted ? route.fulfill({ json: { models: modelsFor(wanted.provider) } }) : refuse(route, 404, 'KEY_NOT_FOUND', 'This saved key is no longer available. Refresh the list.')
    }
    return route.fulfill({ json: state() })
  })
  return {
    /** The saved keys, to prepare or change them as another tab would. */
    keys, save,
    /** Every change that the page asked for, in order. */
    commands, generationChecks: () => generationChecks,
    failNextTest(value = true) { failTest = value },
    recover() { catalogUnavailable = false },
    authorize(provider = 'openrouter', outage = false) { save(provider, { method: provider === 'openrouter' ? 'sign-in' : 'key' }); catalogUnavailable = outage; return state() },
  }
}

const connectionCard = (page: Page) => page.locator('[data-pulse-target="AI connection"]')
/** The row of one saved key in Settings. */
export const savedKey = (page: Page, name: string) => connectionCard(page).getByRole('listitem', { name, exact: true })
/** Opens "Add a key". Without a saved key the form is already there. */
export async function openKeyForm(page: Page) {
  const form = connectionCard(page).getByRole('form', { name: 'Add a key', exact: true }), button = connectionCard(page).getByRole('button', { name: 'Add a key', exact: true })
  await expect(form.or(button)).toBeVisible()
  if (await button.isVisible()) await button.click()
  return form
}
export async function connectKey(page: Page, provider: string, apiKey: string, { name, account, cloudflareAccountId }: { name?: string; account?: string; cloudflareAccountId?: string } = {}) {
  const form = await openKeyForm(page)
  await form.getByLabel('AI provider', { exact: true }).selectOption(provider)
  await form.getByLabel('Provider API key', { exact: true }).fill(apiKey)
  if (cloudflareAccountId) await form.getByLabel('Cloudflare account ID', { exact: true }).fill(cloudflareAccountId)
  if (name) await form.getByLabel('Name this key', { exact: true }).fill(name)
  if (account) await form.getByLabel('Account it belongs to (optional)', { exact: true }).fill(account)
  await form.getByRole('button', { name: 'Connect', exact: true }).click()
}
/** Chooses one action from the menu of a saved key. */
export async function keyAction(page: Page, name: string, action: string) {
  await page.getByRole('button', { name: `Actions for ${name}`, exact: true }).click()
  await page.getByRole('menuitem', { name: action, exact: true }).click()
}
