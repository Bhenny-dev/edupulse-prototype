/** Short provider names for saved AI keys. Settings cards and pricing notes keep their longer names. */
const KEY_PROVIDERS: Record<string, string> = {
  gemini: 'Gemini', openai: 'OpenAI', groq: 'Groq', anthropic: 'Claude', openrouter: 'OpenRouter', huggingface: 'Hugging Face', deepseek: 'DeepSeek',
  hermes: 'Hermes', sambanova: 'SambaNova', cloudflare: 'Cloudflare', cohere: 'Cohere', cerebras: 'Cerebras', publicai: 'Public AI', nvidia: 'NVIDIA',
}
export const keyProvider = (provider: string) => KEY_PROVIDERS[provider] || provider

/** "Claude key 2": the provider's name and the first number that no saved key uses. */
export function nextKeyLabel(provider: string, labels: (string | null | undefined)[]) {
  let number = 1
  while (labels.includes(`${keyProvider(provider)} key ${number}`)) number++
  return `${keyProvider(provider)} key ${number}`
}

/** What a saved key is called in lists and errors. A key without a label shows its provider and last four characters. */
export const keyName = (key: { provider: string; label?: string | null; keyHint?: string | null }) =>
  key.label || `${keyProvider(key.provider)}${key.keyHint ? ` •••• ${key.keyHint}` : ''}`

/** Names one saved key on the page. A guest's only key and this server's own key have no id. */
export const keyRef = (key: { id?: string }) => key.id || 'session'

type ListedKey = { id?: string; provider: string; active?: boolean; label?: string | null; keyHint?: string | null }
/** The keys of one `providers` reply. A guest's only key and this server's own key are in use without a place in the account's list. */
export const listedKeys = <Key extends ListedKey>({ connection, connections = [] }: { connection?: Key | null; connections?: Key[] }): Key[] =>
  connection && !connections.some(key => key.active) ? [{ ...connection, active: true }, ...connections] : [...connections]
/** The key in use, then the others by provider and name. */
export const inOrder = (a: ListedKey, b: ListedKey) =>
  Number(Boolean(b.active)) - Number(Boolean(a.active)) || keyProvider(a.provider).localeCompare(keyProvider(b.provider)) || keyName(a).localeCompare(keyName(b), undefined, { numeric: true })

type KeyFields = { apiKey: string; workspaceId: string; cloudflareAccountId: string }
export const isCloudflareAccount = (value: string) => /^[a-f0-9]{32}$/i.test(value.trim())
/** Whether a typed key can be sent: Cloudflare also needs its account ID. */
export const isKeyReady = (provider: string, fields: KeyFields) => Boolean(fields.apiKey.trim()) && (provider !== 'cloudflare' || isCloudflareAccount(fields.cloudflareAccountId))
/** The typed key as the server takes it, with the workspace or account ID of the providers that have one. */
export const keyInput = (provider: string, { apiKey, workspaceId, cloudflareAccountId }: KeyFields) => ({
  apiKey: apiKey.trim(),
  ...(provider === 'anthropic' && workspaceId.trim() ? { workspaceId: workspaceId.trim() } : {}),
  ...(provider === 'cloudflare' ? { cloudflareAccountId: cloudflareAccountId.trim() } : {}),
})
