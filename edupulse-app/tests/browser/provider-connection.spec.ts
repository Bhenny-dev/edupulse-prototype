import { test, expect, type Page } from '@playwright/test'
import { connectKey, keyAction, openKeyForm, providerFixture, savedKey } from './provider-fixture.js'

async function openSettings(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  await page.goto('/#/settings?tab=ai-provider')
}
const connectionCard = (page: Page) => page.locator('[data-pulse-target="AI connection"]')
const pipelineCard = (page: Page) => page.locator('[data-pulse-target="AI pipeline status"]')
async function openBrowse(page: Page) {
  const browse = page.locator('.ai-provider-browse')
  if (!(await browse.evaluate((element: HTMLDetailsElement) => element.open))) await browse.locator('summary').click()
  return page.getByRole('group', { name: 'AI providers', exact: true })
}
async function chooseFromCards(page: Page, name: string) {
  const button = (await openBrowse(page)).getByRole('button', { name, exact: true })
  await button.evaluate((element: HTMLElement) => element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
  await button.click()
}
/** Opens "Change model" of a saved key and returns its model field. */
async function modelField(page: Page, name: string) {
  await keyAction(page, name, 'Change model')
  return savedKey(page, name).getByLabel('Model', { exact: true })
}

test('two Claude keys keep their names and accounts, switch in one click, and disconnect one at a time', async ({ page }) => {
  test.setTimeout(90_000)
  const fixture = await providerFixture(page)
  await openSettings(page)
  const card = connectionCard(page), form = await openKeyForm(page)
  await form.getByLabel('AI provider', { exact: true }).selectOption('anthropic')
  await expect(form.getByLabel('Name this key', { exact: true })).toHaveValue('Claude key 1')
  await expect(form).toContainText('Keys of one Claude Console organization share its credit and limits.')
  await connectKey(page, 'anthropic', 'synthetic-claude-key-1a2b')
  const first = savedKey(page, 'Claude key 1'), second = savedKey(page, 'Claude key 2')
  await expect(first).toContainText('In use')
  await expect(first).toContainText('Claude · Claude (synthetic fixture)')
  await expect(first).toContainText('Key •••• 1a2b')
  await expect(first).toContainText('with an API key')
  await expect(first).toContainText('No successful generation recorded')
  await connectKey(page, 'anthropic', 'synthetic-claude-key-3c4d', { account: 'Synthetic College Console' })
  await expect(second).toContainText('In use')
  await expect(second).toContainText('Account: Synthetic College Console')
  await expect(first).not.toContainText('In use')
  await expect(card.getByRole('listitem').first()).toHaveAccessibleName('Claude key 2')
  // The menu stands beside the name of its key, also on a phone.
  expect(await first.evaluate(row => {
    const [name, menu] = [row.querySelector('strong')!, row.querySelector('[aria-haspopup="menu"]')!].map(element => element.getBoundingClientRect())
    return Math.abs(menu!.top + menu!.height / 2 - name!.top - name!.height / 2)
  })).toBeLessThan(20)

  await first.getByRole('button', { name: 'Use this key: Claude key 1', exact: true }).click()
  await expect(first).toContainText('In use')
  await expect(second).not.toContainText('In use')
  await expect(card.getByRole('listitem').first()).toHaveAccessibleName('Claude key 1')
  await expect(page.getByRole('status').filter({ hasText: '“Claude key 1” is now in use.' })).toBeVisible()
  await expect(first.getByRole('button', { name: 'Actions for Claude key 1', exact: true })).toBeFocused()
  expect(fixture.commands.at(-1)).toEqual({ operation: 'use', connectionId: fixture.keys[0]!.id })

  await keyAction(page, 'Claude key 2', 'Rename')
  const name = second.getByLabel('Name this key', { exact: true })
  await expect(name).toBeFocused()
  await name.fill('College key')
  await second.getByRole('button', { name: 'Save', exact: true }).click()
  const renamed = savedKey(page, 'College key')
  await expect(renamed).toContainText('Account: Synthetic College Console')
  await expect(second).toHaveCount(0)

  await keyAction(page, 'Claude key 1', 'Disconnect')
  await expect(first).toContainText('Disconnect “Claude key 1”? EduPulse deletes this saved key. Your drafts stay.')
  await expect(first.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused()
  await first.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(first).toContainText('In use')
  await expect(first.getByRole('button', { name: 'Actions for Claude key 1', exact: true })).toBeFocused()
  await keyAction(page, 'Claude key 1', 'Disconnect')
  await first.getByRole('button', { name: 'Disconnect', exact: true }).click()
  await expect(first).toHaveCount(0)
  await expect(card).toContainText('No key in use. Choose a saved key.')
  await expect(renamed).not.toContainText('In use')
  await expect(card.getByRole('button', { name: 'Add a key', exact: true })).toBeFocused()

  await page.reload()
  await expect(renamed).toContainText('Key •••• 3c4d')
  await expect(card).toContainText('No key in use. Choose a saved key.')
  await renamed.getByRole('button', { name: 'Use this key: College key', exact: true }).click()
  await expect(renamed).toContainText('In use')
  await page.reload()
  await expect(renamed).toContainText('In use')
  expect(await page.content()).not.toContain('synthetic-claude-key')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(fixture.generationChecks()).toBe(0)
})

test('pasting a key and choosing a provider send nothing until Connect', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.save('openai')
  await openSettings(page)
  await openKeyForm(page)
  await chooseFromCards(page, 'Choose Gemini')
  const form = await openKeyForm(page), key = form.getByLabel('Provider API key', { exact: true })
  await expect(form.getByLabel('AI provider', { exact: true })).toHaveValue('gemini')
  await expect(key).toBeFocused()
  await key.evaluate((input: HTMLInputElement, value: string) => {
    const clipboard = new DataTransfer()
    clipboard.setData('text', value)
    if (input.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }))) document.execCommand('insertText', false, value)
  }, 'synthetic-gemini-key-5e6f')
  await expect(key).toHaveValue('synthetic-gemini-key-5e6f')
  await form.getByLabel('Name this key', { exact: true }).fill('Trial key')
  await expect(savedKey(page, 'OpenAI key 1')).toContainText('In use')
  await form.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(savedKey(page, 'Trial key')).toContainText('In use')
  await expect(pipelineCard(page)).toContainText('Model listed · generation not tested')
  expect(fixture.commands).toEqual([{ provider: 'gemini', apiKey: 'synthetic-gemini-key-5e6f', label: 'Trial key' }])
  expect(fixture.generationChecks()).toBe(0)
})

test('Check now follows a key that works and then fails, and a refused replacement keeps the saved key', async ({ page }) => {
  const healthRequests: string[] = []
  page.on('request', request => {
    if (new URL(request.url()).searchParams.get('action') === 'health') healthRequests.push(request.method())
  })
  const fixture = await providerFixture(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  expect(healthRequests).toHaveLength(0)
  await page.goto('/#/settings?tab=ai-provider')
  await expect.poll(() => healthRequests.length).toBeGreaterThan(0)
  await connectKey(page, 'openai', 'synthetic-openai-key-7a8b')
  const key = savedKey(page, 'OpenAI key 1'), pipeline = pipelineCard(page)
  await expect(pipeline.getByText('Model listed · generation not tested', { exact: true })).toBeVisible()
  await keyAction(page, 'OpenAI key 1', 'Check now')
  await expect(page.getByRole('status').filter({ hasText: 'Generation verified. “OpenAI key 1” answered a test request.' })).toBeVisible()
  await expect(key).toContainText('Last worked')
  await expect(pipeline.getByText('Generation verified', { exact: true })).toBeVisible()
  fixture.failNextTest()
  await keyAction(page, 'OpenAI key 1', 'Check now')
  await expect(page.getByRole('alert')).toContainText('OpenAI key 1: The selected model (gpt-6.1-terra) is unavailable for this account')
  await expect(key).toContainText('In use')
  await expect(pipeline.getByText('Model listed · generation not tested', { exact: true })).toBeVisible()
  // The alert gives the reason now, and the row keeps it for later.
  await expect(key.getByText('is unavailable for this account')).toHaveCount(1)
  await page.reload()
  await expect(key).toContainText('Last problem')

  const model = await modelField(page, 'OpenAI key 1'), save = key.getByRole('button', { name: 'Save model', exact: true })
  await expect(model).toHaveValue('gpt-6.1-terra')
  await expect(save).toBeDisabled()
  await model.selectOption('gpt-6-luna')
  await save.click()
  await expect(key).toContainText('OpenAI · gpt-6-luna')
  await expect(key).not.toContainText('Last problem')
  await expect(pipeline).toContainText('gpt-6-luna')
  await modelField(page, 'OpenAI key 1')
  await key.getByRole('button', { name: 'Synchronize model list', exact: true }).click()
  await expect(key.getByRole('status').filter({ hasText: 'The provider model list is synchronized.' })).toBeVisible()
  await expect(model).toHaveValue('gpt-6-luna')

  await key.getByRole('button', { name: 'Cancel', exact: true }).click()
  await keyAction(page, 'OpenAI key 1', 'Replace key')
  const replacement = key.getByLabel('Provider API key', { exact: true }), replace = key.getByRole('button', { name: 'Replace key', exact: true })
  await expect(key).toContainText('The saved key stays in place until the provider accepts the new one.')
  await replacement.fill('synthetic-rejected-key')
  await replace.click()
  await expect(key.getByRole('alert')).toContainText('rejected')
  await expect(replacement).toHaveValue('synthetic-rejected-key')
  await expect(key).toContainText('Key •••• 7a8b')
  await replacement.fill('synthetic-openai-key-9c0d')
  await replace.click()
  await expect(key).toContainText('Key •••• 9c0d')
  await expect(replacement).toHaveCount(0)
  expect(fixture.keys).toHaveLength(1)
  expect(fixture.generationChecks()).toBe(2)
})

test('a key that is not in use keeps its place while its model changes', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.save('openai', { label: 'Spare key' })
  fixture.save('anthropic')
  await openSettings(page)
  const spare = savedKey(page, 'Spare key')
  await spare.getByRole('button', { name: 'Actions for Spare key', exact: true }).click()
  await expect(page.getByRole('menuitem')).toHaveText(['Rename', 'Change model', 'Replace key', 'Disconnect'])
  await page.getByRole('menuitem', { name: 'Change model', exact: true }).click()
  const model = spare.getByLabel('Model', { exact: true })
  await expect(model).toHaveValue('gpt-6.1-terra')
  await expect(spare.getByRole('button', { name: 'Synchronize model list', exact: true })).toHaveCount(0)
  await model.selectOption('gpt-6-luna')
  await spare.getByRole('button', { name: 'Save model', exact: true }).click()
  await expect(spare).toContainText('OpenAI · gpt-6-luna')
  await expect(spare).not.toContainText('In use')
  await expect(savedKey(page, 'Claude key 1')).toContainText('In use')
})

test('a reload brings back the open form, panel or menu without what was typed', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.save('anthropic')
  await openSettings(page)
  const form = await openKeyForm(page), key = savedKey(page, 'Claude key 1')
  await form.getByLabel('AI provider', { exact: true }).selectOption('groq')
  await form.getByLabel('Provider API key', { exact: true }).fill('typed-secret-value')
  await form.getByLabel('Name this key', { exact: true }).fill('Typed name')
  await page.reload()
  await expect(form.getByLabel('AI provider', { exact: true })).toHaveValue('groq')
  await expect(form.getByLabel('Provider API key', { exact: true })).toHaveValue('')
  await expect(form.getByLabel('Name this key', { exact: true })).toHaveValue('Groq key 1')
  await form.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(connectionCard(page).getByRole('button', { name: 'Add a key', exact: true })).toBeFocused()

  await keyAction(page, 'Claude key 1', 'Rename')
  await key.getByLabel('Name this key', { exact: true }).fill('Typed name')
  await page.reload()
  await expect(key.getByLabel('Name this key', { exact: true })).toHaveValue('Claude key 1')
  await key.getByLabel('Name this key', { exact: true }).press('Escape')
  await expect(key.getByLabel('Name this key', { exact: true })).toHaveCount(0)
  const actions = key.getByRole('button', { name: 'Actions for Claude key 1', exact: true })
  await expect(actions).toBeFocused()
  await actions.click()
  await expect(page.getByRole('menuitem', { name: 'Check now', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('menuitem', { name: 'Check now', exact: true })).toBeVisible()
  expect(fixture.commands).toEqual([])
  expect(fixture.generationChecks()).toBe(0)
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))).not.toMatch(/typed/i)
})

test('older, unreadable and already removed keys say what they are', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.save('anthropic', { label: null, method: null, connectedAt: null, apiKey: 'synthetic-claude-key-1a2b' })
  fixture.save('gemini', { label: 'Lost key', active: false, unreadable: true, model: '', keyHint: null })
  await openSettings(page)
  const older = savedKey(page, 'Claude •••• 1a2b'), lost = savedKey(page, 'Lost key')
  await expect(older).toContainText('Connected before key history was added')
  await expect(older).toContainText('In use')
  await expect(lost).toContainText('This key can no longer be read. Replace it or disconnect it.')
  await expect(lost.getByRole('button', { name: /^Use this key/ })).toHaveCount(0)
  // Another tab disconnects it before this one does.
  fixture.keys.splice(1, 1)
  await keyAction(page, 'Lost key', 'Disconnect')
  await lost.getByRole('button', { name: 'Disconnect', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('This saved key is no longer available.')
  await expect(lost).toHaveCount(0)
  await expect(older).toContainText('In use')
})

test('a Claude workspace is chosen by name, in the form and later from the key', async ({ page }) => {
  const fixture = await providerFixture(page)
  await openSettings(page)
  const form = await openKeyForm(page), key = savedKey(page, 'Claude key 1')
  await form.getByLabel('AI provider', { exact: true }).selectOption('anthropic')
  await expect(form.getByRole('button', { name: 'Load Claude workspaces', exact: true })).toBeDisabled()
  await form.getByLabel('Provider API key', { exact: true }).fill('synthetic-claude-key-1a2b')
  await form.getByRole('button', { name: 'Load Claude workspaces', exact: true }).click()
  await expect(form.getByLabel('Available Claude workspaces', { exact: true })).toHaveValue('')
  await form.getByLabel('Available Claude workspaces', { exact: true }).selectOption({ label: 'Teaching' })
  await expect(form.getByLabel('Claude workspace (optional)', { exact: true })).toHaveValue('wrkspc_teaching')
  await form.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(key).toContainText('In use')
  await keyAction(page, 'Claude key 1', 'Change workspace')
  await expect(key.getByLabel('Claude workspace (optional)', { exact: true })).toHaveValue('wrkspc_teaching')
  await key.getByLabel('Claude workspace (optional)', { exact: true }).fill('wrkspc_default')
  await key.getByRole('button', { name: 'Save workspace', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: '“Claude key 1” saved.' })).toBeVisible()
  expect(fixture.commands).toEqual([
    { provider: 'anthropic', apiKey: 'synthetic-claude-key-1a2b', workspaceId: 'wrkspc_teaching' },
    { provider: 'anthropic', connectionId: fixture.keys[0]!.id, workspaceId: 'wrkspc_default' },
  ])
})

test('the card stays still under a pointer that rests on its lower edge', async ({ page }) => {
  await providerFixture(page)
  await openSettings(page)
  await expect(page.getByLabel('AI provider', { exact: true })).toBeVisible()
  const card = connectionCard(page)
  await card.evaluate(element => window.scrollBy({ top: element.getBoundingClientRect().bottom - innerHeight / 2, behavior: 'instant' }))
  // Measured without the pointer on it: a card that rises on hover would then leave the pointer, drop and rise again.
  await page.mouse.move(1, 1)
  await expect(card).toHaveCSS('transform', 'none')
  // The page itself slides in when it opens.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter(item => item.effect?.getTiming().iterations !== Infinity).map(item => item.finished)))
  const box = (await card.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 1)
  const positions = await card.evaluate(element => new Promise<number>(resolve => {
    const tops = new Set<number>(), until = performance.now() + 1_000
    const look = () => { tops.add(element.getBoundingClientRect().top); if (performance.now() < until) requestAnimationFrame(look); else resolve(tops.size) }
    look()
  }))
  expect(positions).toBe(1)
})

test('compact provider logos choose a provider without connecting it, on a page without the settings library', async ({ page }) => {
  await providerFixture(page)
  await openSettings(page)
  const choices = await openBrowse(page), provider = page.getByLabel('AI provider', { exact: true })
  await expect(choices.getByRole('button')).toHaveCount(15)
  await expect(provider.locator('option')).toHaveCount(14)
  await expect(choices.locator('img')).toHaveCount(7)
  for (const logo of await choices.locator('img').all()) expect(await logo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true)
  await expect(choices.locator('p')).toHaveCount(0)
  await expect(choices.getByRole('button', { name: 'Connect ChatGPT plan', exact: true })).toBeDisabled()
  await expect(provider).toHaveValue('gemini')
  await expect(choices).toContainText('Free on select models')
  await expect(choices).toContainText('No included Free credits')
  await expect(choices).toContainText('One-time trial; evaluation only')
  await expect(choices).toContainText('Free preview; testing only')
  for (const [name, value] of [['Choose Groq', 'groq'], ['Choose Hugging Face Inference', 'huggingface'], ['Choose Cerebras', 'cerebras'], ['Choose Public AI', 'publicai'], ['Choose NVIDIA NIM', 'nvidia'], ['Choose Gemini', 'gemini']] as const) {
    await chooseFromCards(page, name)
    await expect(provider).toHaveValue(value)
  }
  await connectKey(page, 'gemini', 'synthetic-gemini-key-5e6f')
  await expect(savedKey(page, 'Gemini key 1')).toContainText('In use')
  await expect(provider).toHaveCount(0)
  await page.reload()
  await expect(savedKey(page, 'Gemini key 1')).toContainText('Gemini · Gemini 3.8 Flash')
  await expect(page.getByRole('heading', { name: 'Knowledge library', exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Choose documents to upload')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

type ProviderCase = { card: string; provider: string; name: string; link?: string; notes: string[]; cloudflareAccountId?: string; options: string[]; detail: string }
const PROVIDER_CASES: ProviderCase[][] = [
  [
    { card: 'Choose Gemini', provider: 'gemini', name: 'Gemini', notes: ['Google may use prompts and responses sent through its Free tier'], options: ['Gemini 3.8 Flash · Free tier*'], detail: 'may be used to improve Google products' },
    { card: 'Choose DeepSeek', provider: 'deepseek', name: 'DeepSeek', link: 'https://platform.deepseek.com/api_keys', notes: ['DeepSeek runs with thinking turned off'], options: ['DeepSeek Flash (synthetic fixture) · API pricing'], detail: 'Synthetic provider pricing hint.' },
    { card: 'Choose Hermes', provider: 'hermes', name: 'Hermes', link: 'https://portal.nousresearch.com', notes: ['Hermes connects with a Nous Portal API key', 'does not send a generation request during setup'], options: ['Open model (synthetic fixture) · Free', 'Zero model (synthetic fixture) · $0 model price', 'Hermes (synthetic fixture) · Portal pricing'], detail: 'account limits still apply' },
  ],
  [
    { card: 'Choose SambaNova', provider: 'sambanova', name: 'SambaNova', notes: ['previews for evaluation and experimentation, not production use'], options: ['Gemma 4 31B (synthetic fixture) · Free preview · 20 requests/day*', 'gpt-oss 120B (synthetic fixture) · Free preview · 20 requests/day*'], detail: 'not for production use' },
    { card: 'Choose Cloudflare Workers AI', provider: 'cloudflare', name: 'Cloudflare', cloudflareAccountId: '0123456789abcdef0123456789abcdef', notes: ['Workers AI needs an account ID'], options: ['Gemma 4 26B (synthetic fixture) · Daily free allocation*', 'GLM 5.3 (synthetic fixture) · Paid plan required'], detail: 'daily allocation hint' },
    { card: 'Choose Cohere', provider: 'cohere', name: 'Cohere', notes: ['not production delivery'], options: ['Command A+ (synthetic fixture) · Free trial · evaluation only*'], detail: '1 available text model' },
  ],
  [
    { card: 'Choose Cerebras', provider: 'cerebras', name: 'Cerebras', link: 'https://cloud.cerebras.ai/', notes: ['one-time $5 promotional credit', 'does not renew', 'not production use'], options: ['Qwen 3.8 27B (synthetic fixture) · One-time $5 trial credits*'], detail: 'evaluation only; no recurring free tier' },
    { card: 'Choose Public AI', provider: 'publicai', name: 'Public AI', link: 'https://platform.publicai.co/settings/api-keys', notes: ['one-time $2 starter balance', 'no data-processing agreements'], options: ['Apertus 1.5 8B (synthetic fixture) · Paid $0.1/$0.2 per 1M tokens*'], detail: 'privacy and provider terms apply' },
    { card: 'Choose NVIDIA NIM', provider: 'nvidia', name: 'NVIDIA', notes: ['not licensed for production use', 'Use synthetic data only'], options: ['Nemotron 3.5 Bolt E4B (synthetic fixture) · Free preview · developer testing only*'], detail: 'not licensed for production' },
  ],
  [
    { card: 'Choose Groq', provider: 'groq', name: 'Groq', notes: [], options: ['GPT OSS 120B (synthetic fixture) · Free plan limits*'], detail: 'Groq’s Free plan has per-model request and token caps' },
    { card: 'Choose Hugging Face Inference', provider: 'huggingface', name: 'Hugging Face', notes: ['Free accounts have no included monthly Inference Providers credits', 'default routing can choose a paid route'], options: ['Qwen free route (synthetic fixture) · Potential $0 route*', 'Qwen paid route (synthetic fixture) · Paid route · usage billed*'], detail: 'Hugging Face Free accounts have no included monthly Inference Providers credits' },
  ],
]
for (const cases of PROVIDER_CASES) test(`${cases.map(item => item.name).join(', ')}: key page, limits and model prices`, async ({ page }) => {
  test.setTimeout(90_000)
  await providerFixture(page)
  await openSettings(page)
  const card = connectionCard(page)
  for (const { card: button, provider, name, link, notes, cloudflareAccountId, options, detail } of cases) {
    const form = await openKeyForm(page), key = savedKey(page, `${name} key 1`)
    await chooseFromCards(page, button)
    await expect(form.getByLabel('AI provider', { exact: true })).toHaveValue(provider)
    if (link) await expect(form.getByRole('link', { name: /^Get a key from/ })).toHaveAttribute('href', link)
    for (const note of notes) await expect(form).toContainText(note)
    if (cloudflareAccountId) {
      await form.getByLabel('Provider API key', { exact: true }).fill('synthetic-key-without-account')
      await expect(form.getByRole('button', { name: 'Connect', exact: true })).toBeDisabled()
    }
    await connectKey(page, provider, `synthetic-${provider}-key-1a2b`, { cloudflareAccountId })
    await expect(key).toContainText('In use')
    // The provider's limits stay readable for the key in use, after the form has closed.
    for (const note of notes) if (!cloudflareAccountId) await expect(card).toContainText(note)
    const model = await modelField(page, `${name} key 1`)
    await expect(model.locator('option')).toHaveText(options)
    await expect(key).toContainText(detail)
    await key.getByRole('button', { name: 'Cancel', exact: true }).click()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('a Cloudflare key keeps its account ID and asks for it again with a new key', async ({ page }) => {
  const fixture = await providerFixture(page), account = '0123456789abcdef0123456789abcdef'
  await openSettings(page)
  await connectKey(page, 'cloudflare', 'synthetic-cloudflare-token-1a2b', { cloudflareAccountId: account })
  const key = savedKey(page, 'Cloudflare key 1'), accountId = key.getByLabel('Cloudflare account ID', { exact: true })
  await keyAction(page, 'Cloudflare key 1', 'Check now')
  await expect(page.getByRole('status').filter({ hasText: 'Generation verified' })).toBeVisible()
  await page.reload()
  await keyAction(page, 'Cloudflare key 1', 'Change account ID')
  await expect(accountId).toHaveValue(account)
  await key.getByRole('button', { name: 'Cancel', exact: true }).click()
  await keyAction(page, 'Cloudflare key 1', 'Replace key')
  await expect(accountId).toHaveValue(account)
  await key.getByLabel('Provider API key', { exact: true }).fill('synthetic-cloudflare-token-3c4d')
  await key.getByRole('button', { name: 'Replace key', exact: true }).click()
  await expect(key).toContainText('Key •••• 3c4d')
  expect(fixture.commands.at(-1)).toEqual({ provider: 'cloudflare', connectionId: fixture.keys[0]!.id, apiKey: 'synthetic-cloudflare-token-3c4d', cloudflareAccountId: account })
})

test('Pulse model picker names Public AI and shows that starter-credit models are paid', async ({ page }, testInfo) => {
  const fixture = await providerFixture(page)
  fixture.authorize('publicai')
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  const dock = page.getByRole('button', { name: 'Open Pulse assistant', exact: true })
  if (testInfo.project.name === 'mobile') await dock.tap()
  else await dock.click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('button', { name: /^AI provider and model:/ }).click()
  const menu = panel.getByRole('dialog', { name: 'AI provider and model', exact: true })
  const models = menu.getByRole('region', { name: 'Models for Public AI', exact: true })
  await expect(models).toContainText('Not tested')
  await expect(models.getByRole('button', { name: /Apertus 1\.5 8B.*Paid/ })).toBeVisible()
})

test('Pulse model picker names NVIDIA NIM and marks its models as developer testing only', async ({ page }, testInfo) => {
  const fixture = await providerFixture(page)
  fixture.authorize('nvidia')
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  const dock = page.getByRole('button', { name: 'Open Pulse assistant', exact: true })
  if (testInfo.project.name === 'mobile') await dock.tap()
  else await dock.click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('button', { name: /^AI provider and model:/ }).click()
  const menu = panel.getByRole('dialog', { name: 'AI provider and model', exact: true })
  const models = menu.getByRole('region', { name: 'Models for NVIDIA NIM', exact: true })
  await expect(models).toContainText('Not tested')
  await expect(models.getByRole('button', { name: /Nemotron 3\.5 Bolt E4B.*Free preview · developer testing only/ })).toBeVisible()
})

test('Pulse model picker shows the Cerebras provider and one-time trial label', async ({ page }, testInfo) => {
  const fixture = await providerFixture(page)
  fixture.authorize('cerebras')
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  const dock = page.getByRole('button', { name: 'Open Pulse assistant', exact: true })
  if (testInfo.project.name === 'mobile') await dock.tap()
  else await dock.click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('button', { name: /^AI provider and model:/ }).click()
  const menu = panel.getByRole('dialog', { name: 'AI provider and model', exact: true })
  const models = menu.getByRole('region', { name: 'Models for Cerebras', exact: true })
  await expect(models).toContainText('Not tested')
  await expect(models.getByRole('button', { name: /Qwen 3\.8 27B.*One-time \$5 trial credits/ })).toBeVisible()
})

test('Pulse model picker shows the Cohere provider and evaluation-only model label', async ({ page }, testInfo) => {
  const fixture = await providerFixture(page)
  fixture.authorize('cohere')
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  const dock = page.getByRole('button', { name: 'Open Pulse assistant', exact: true })
  await expect.poll(() => dock.evaluate(element => {
    const rect = element.getBoundingClientRect()
    return rect.left >= 0 && rect.top >= 0 && rect.right <= document.documentElement.clientWidth && rect.bottom <= document.documentElement.clientHeight
  })).toBe(true)
  if (testInfo.project.name === 'mobile') await dock.tap()
  else await dock.click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('button', { name: /^AI provider and model:/ }).click()
  const menu = panel.getByRole('dialog', { name: 'AI provider and model', exact: true })
  const models = menu.getByRole('region', { name: 'Models for Cohere', exact: true })
  await expect(models).toContainText('Not tested')
  await expect(models.getByRole('button', { name: /Command A\+.*Free trial · evaluation only/ })).toBeVisible()
})

test('provider account authorization leaves for the fixed OpenRouter consent host with PKCE', async ({ page }) => {
  await page.route('https://openrouter.ai/**', route => route.fulfill({ contentType: 'text/html', body: '<h1>Synthetic external consent boundary</h1>' }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  await page.goto('/#/settings?tab=ai-provider')
  await chooseFromCards(page, 'Connect with OpenRouter')
  await expect(page).toHaveURL(/^https:\/\/openrouter.ai\/auth\?/)
  const url = new URL(page.url())
  expect(url.searchParams.get('code_challenge_method')).toBe('S256')
  expect(url.searchParams.get('state')?.length).toBeGreaterThan(32)
  expect(new URL(url.searchParams.get('callback_url')!).pathname).toBe('/auth/provider/openrouter')
  expect(url.searchParams.has('apiKey')).toBe(false)
})

for (const callback of ['dedicated', 'legacy', 'state-marked']) test(`provider ${callback} callback completes once, removes authorization parameters and restores account settings`, async ({ page }) => {
  const fixture = await providerFixture(page)
  let exchanges = 0
  await page.route('**/api/ai?action=provider-oauth', async route => {
    exchanges++
    expect(route.request().postDataJSON().operation).toBe('complete')
    await route.fulfill({ json: fixture.authorize() })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  if (callback === 'state-marked') await page.evaluate(() => sessionStorage.setItem('edupulse-provider-authorization', JSON.stringify({ state: 'synthetic-callback-state-12345678901234567890', expires: Date.now() + 600000 })))
  await page.goto(`${callback === 'dedicated' ? '/auth/provider/openrouter' : '/'}?${callback === 'legacy' ? 'provider_callback=openrouter&' : ''}code=synthetic-code&state=synthetic-callback-state-12345678901234567890`)
  await expect(page).toHaveURL(/#\/settings\?tab=ai-provider/)
  await expect(savedKey(page, 'OpenRouter key 1')).toContainText('by signing in')
  await expect(savedKey(page, 'OpenRouter key 1')).toContainText('In use')
  await expect(page.getByText('OpenRouter authorized and saved.', { exact: false })).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  expect(exchanges).toBe(1)
})

test('authorized OpenRouter credential survives a catalog outage and refresh finishes setup', async ({ page }) => {
  const fixture = await providerFixture(page)
  await page.route('**/api/ai?action=provider-oauth', route => route.fulfill({ json: fixture.authorize('openrouter', true) }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  await page.goto('/auth/provider/openrouter?code=synthetic-code&state=synthetic-callback-state-12345678901234567890')
  await expect(savedKey(page, 'OpenRouter key 1')).toContainText('In use')
  await expect(page.getByRole('alert')).toContainText('The provider is unavailable. The saved connection and last-known model list are retained.')
  fixture.recover()
  const model = await modelField(page, 'OpenRouter key 1')
  await page.getByRole('button', { name: 'Synchronize model list', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'The provider model list is synchronized.' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(model).toHaveValue('openrouter/free')
})

test('a provider return without an EduPulse session gives a visible recovery message and clears authorization parameters', async ({ page }) => {
  await providerFixture(page)
  await page.goto('/auth/provider/openrouter?code=synthetic-code&state=synthetic-callback-state-12345678901234567890')
  await expect(page.getByRole('alert')).toContainText('Sign in to EduPulse, then reconnect OpenRouter')
  expect(new URL(page.url()).search).toBe('')
})

test('a failed provider exchange stays visible for a signed-in account with no prior connection', async ({ page }) => {
  await providerFixture(page)
  await page.route('**/api/ai?action=provider-oauth', route => route.fulfill({ status: 400, json: { error: { code: 'OAUTH_EXCHANGE_FAILED', message: 'Authorization could not finish. Start Connect with OpenRouter again.' } } }))
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('edupulse_user') || 'null')?.role)).toBe('instructor')
  await page.goto('/auth/provider/openrouter?code=synthetic-code&state=synthetic-callback-state-12345678901234567890')
  await expect(page.getByRole('alert')).toContainText('Authorization could not finish')
  await expect(page.getByLabel('AI provider', { exact: true })).toHaveValue('openrouter')
  await chooseFromCards(page, 'Choose Claude API')
  await expect(page.getByRole('alert')).toHaveCount(0)
})
