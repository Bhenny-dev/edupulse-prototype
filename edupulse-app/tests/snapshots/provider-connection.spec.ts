import { test, expect } from './fixtures.js'
import type { Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { connectKey, keyAction, openKeyForm, providerFixture, savedKey } from '../browser/provider-fixture.js'
import { SPEND_LIMIT } from '../instructor-course-fixture.js'

const manual = '../feature-documentation/system-manual'
const connection = (page: Page) => page.locator('[data-pulse-target="AI connection"]')
const shot = (page: Page, name: string, style = '') => connection(page).screenshot({ path: `${manual}/08-ai-connections/${name}.png`, animations: 'disabled', style: `.app-topbar{position:static !important}${style}` })
async function signIn(page: Page) {
  await mkdir(`${manual}/08-ai-connections`, { recursive: true })
  await page.goto('/')
  await page.getByRole('button', { name: 'Instructor', exact: true }).click()
}
async function openSettings(page: Page) {
  await signIn(page)
  await page.goto('/#/settings?tab=ai-provider')
}
async function openBrowse(page: Page) {
  const browse = page.locator('.ai-provider-browse')
  if (!(await browse.evaluate((element: HTMLDetailsElement) => element.open))) await browse.locator('summary').click()
  return browse
}
/** Opens "Change model" of a saved key and returns its model field. */
async function modelField(page: Page, name: string) {
  await keyAction(page, name, 'Change model')
  const field = savedKey(page, name).getByLabel('Model', { exact: true })
  await expect(field).toBeVisible()
  return field
}

test('adding a key: hosted providers, Gemini, dark mode and settings without a library panel', async ({ page }) => {
  await providerFixture(page)
  await openSettings(page)
  const provider = page.getByLabel('AI provider', { exact: true })
  await expect(provider).toHaveValue('gemini')
  await expect(page.getByRole('heading', { name: 'Knowledge library', exact: true })).toHaveCount(0)
  await shot(page, '03-hosted-provider')
  await (await openBrowse(page)).getByRole('button', { name: 'Choose Gemini', exact: true }).click()
  await expect(page.getByLabel('Provider API key', { exact: true })).toBeFocused()
  await page.mouse.move(0, 0)
  await shot(page, '12-gemini-provider')
  await page.evaluate(() => document.documentElement.classList.add('dark-mode'))
  await expect(page.locator('.pulse-dwell-help')).toHaveCount(0)
  await shot(page, '13-provider-cards-dark')
  await page.evaluate(() => document.documentElement.classList.remove('dark-mode'))
  await provider.selectOption('openrouter')
  await openBrowse(page)
  await shot(page, '02-free-provider-options')
})

test('saved keys: two Claude keys with their accounts, one in use, their menu and the question before disconnecting', async ({ page }) => {
  await providerFixture(page)
  await openSettings(page)
  await connectKey(page, 'anthropic', 'synthetic-claude-key-1a2b', { account: 'Synthetic teaching account' })
  await expect(savedKey(page, 'Claude key 1')).toContainText('In use')
  const form = await openKeyForm(page)
  await form.getByLabel('Provider API key', { exact: true }).fill('synthetic-claude-key-3c4d')
  await form.getByLabel('Account it belongs to (optional)', { exact: true }).fill('Synthetic College Console')
  await expect(form.getByLabel('Name this key', { exact: true })).toHaveValue('Claude key 2')
  await shot(page, '24-add-a-key')
  await form.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(savedKey(page, 'Claude key 2')).toContainText('In use')
  await expect(page.locator('[data-pulse-target="AI pipeline status"]')).toContainText('generation not tested')
  await page.mouse.move(0, 0)
  await shot(page, '04-saved-provider-credential')
  await page.getByRole('button', { name: 'Actions for Claude key 2', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Check now', exact: true })).toBeVisible()
  await shot(page, '25-key-menu')
  await page.keyboard.press('Escape')
  await keyAction(page, 'Claude key 1', 'Disconnect')
  await expect(savedKey(page, 'Claude key 1')).toContainText('Your drafts stay.')
  await page.mouse.move(0, 0)
  await shot(page, '26-disconnect-key')
})

test('checking a key: a working model, a model that fails and a refused replacement', async ({ page }) => {
  const fixture = await providerFixture(page)
  await openSettings(page)
  await connectKey(page, 'anthropic', 'synthetic-claude-key-1a2b')
  const key = savedKey(page, 'Claude key 1')
  await expect(key).toContainText('In use')
  await keyAction(page, 'Claude key 1', 'Check now')
  await expect(page.locator('[data-pulse-target="AI pipeline status"]')).toContainText('Generation verified')
  await expect(key).toContainText('Last worked')
  await page.mouse.move(0, 0)
  await shot(page, '06-generation-verified')
  fixture.failNextTest()
  await keyAction(page, 'Claude key 1', 'Check now')
  await expect(key.getByRole('alert')).toContainText('Claude key 1: The selected model')
  await expect(page.locator('[data-pulse-target="AI pipeline status"]')).toContainText('generation not tested')
  await page.mouse.move(0, 0)
  await shot(page, '07-model-access-error')
  await keyAction(page, 'Claude key 1', 'Replace key')
  await key.getByLabel('Provider API key', { exact: true }).fill('synthetic-rejected-key')
  await key.getByRole('button', { name: 'Replace key', exact: true }).click()
  await expect(key.getByRole('alert')).toContainText('rejected')
  await shot(page, '05-provider-replacement-error')
})

test('Pulse model picker shows cost guidance separately from account test status', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.save('anthropic', { accountName: 'Synthetic College Console' })
  fixture.save('gemini', { accountName: 'Synthetic teaching account' })
  await signIn(page)
  await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('button', { name: /^AI provider and model:/ }).click()
  const menu = panel.getByRole('dialog', { name: 'AI provider and model', exact: true })
  const models = menu.getByRole('region', { name: 'Models for Google Gemini', exact: true })
  await expect(menu.getByRole('list', { name: 'Saved keys', exact: true }).getByRole('button', { name: /^Claude key 1/ })).toBeVisible()
  await expect(models).toContainText('Not tested')
  await expect(models.getByRole('button', { name: /Gemini 3\.8 Flash.*Free tier/ })).toBeVisible()
  await mkdir(`${manual}/17-pulse-navigation-and-provider-recovery`, { recursive: true })
  await panel.screenshot({ path: `${manual}/17-pulse-navigation-and-provider-recovery/05-provider-model-picker.png`, animations: 'disabled' })
})

test('a key that fails in the chat is named, and the saved keys open below the message', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.save('anthropic', { accountName: 'Synthetic teaching account', lastError: { code: 'PROVIDER_CREDITS', message: SPEND_LIMIT, at: '2026-12-29T02:40:00.000Z' } })
  fixture.save('anthropic', { accountName: 'Synthetic College Console', active: false })
  await page.route('**/api/ai?action=chat', route => route.fulfill({ status: 402, json: { error: { code: 'PROVIDER_CREDITS', message: `Claude key 1: ${SPEND_LIMIT}` } } }))
  await signIn(page)
  await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
  const panel = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await panel.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Write a short summary about loops in Python')
  await panel.getByRole('button', { name: 'Send', exact: true }).click()
  await panel.getByRole('button', { name: 'Switch key', exact: true }).click()
  await expect(panel.getByRole('list', { name: 'Saved keys', exact: true })).toContainText('Claude key 2')
  await panel.screenshot({ path: `${manual}/17-pulse-navigation-and-provider-recovery/06-switch-key-in-chat.png`, animations: 'disabled' })
})

test('Hermes Portal model prices distinguish free variants from zero-priced routes', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.authorize('hermes')
  await openSettings(page)
  const models = await modelField(page, 'Hermes key 1')
  await expect(models.getByRole('option', { name: /Open model \(synthetic fixture\) · Free/ })).toBeAttached()
  await expect(models.getByRole('option', { name: /Zero model \(synthetic fixture\) · \$0 model price/ })).toBeAttached()
  await models.selectOption('zero/model')
  await expect(connection(page)).toContainText('Synthetic Portal price hint')
  await shot(page, '14-hermes-model-prices')
})

test('OpenRouter free router is available beside free model variants', async ({ page }) => {
  const fixture = await providerFixture(page)
  fixture.authorize('openrouter')
  await openSettings(page)
  const models = await modelField(page, 'OpenRouter key 1')
  await expect(models).toHaveValue('openrouter/free')
  await expect(models.locator('option[value="openrouter/free"]')).toContainText('Free · capped')
  await expect(models.locator('option[value="open/model:free"]')).toContainText('Free · capped')
  await shot(page, '20-openrouter-free-model-router')
})

test('provider captures show SambaNova free-tier limits and the Cloudflare account ID', async ({ page }) => {
  await providerFixture(page)
  await openSettings(page)
  await connectKey(page, 'sambanova', 'synthetic-sambanova-key')
  await expect(await modelField(page, 'SambaNova key 1')).toHaveValue('gemma-4-31B-it')
  await shot(page, '15-sambanova-free-tier')
  await page.keyboard.press('Escape')
  const form = await openKeyForm(page)
  await form.getByLabel('AI provider', { exact: true }).selectOption('cloudflare')
  await form.getByLabel('Provider API key', { exact: true }).fill('synthetic-cloudflare-token')
  await form.getByLabel('Cloudflare account ID', { exact: true }).fill('0123456789abcdef0123456789abcdef')
  await expect(form.getByRole('button', { name: 'Connect', exact: true })).toBeEnabled()
  await shot(page, '16-cloudflare-daily-allocation')
})

for (const [provider, name, model, note, file] of [
  ['cohere', 'Cohere key 1', 'command-a-plus-05-2026', 'not production delivery', '19-cohere-free-trial-evaluation-only'],
  ['cerebras', 'Cerebras key 1', 'qwen-3.8-27b', 'one-time $5 promotional credit', '21-cerebras-one-time-trial'],
  ['publicai', 'Public AI key 1', 'swiss-ai/apertus-v1.5-8b', 'one-time $2 starter balance', '22-publicai-starter-credit'],
  ['nvidia', 'NVIDIA key 1', 'nvidia/nemotron-3.5-bolt-e4b', 'not licensed for production use', '23-nvidia-developer-preview'],
  ['huggingface', 'Hugging Face key 1', 'Qwen/Free-route-synthetic', 'default routing can choose a paid route', '18-huggingface-temporary-route'],
] as const) test(`${name}: the model price and the limits of the account`, async ({ page }) => {
  await providerFixture(page)
  await openSettings(page)
  await connectKey(page, provider, `synthetic-${provider}-key`)
  await expect(await modelField(page, name)).toHaveValue(model)
  await expect(connection(page)).toContainText(note)
  await shot(page, file)
})

test('Groq free-plan pricing distinguishes price from account eligibility', async ({ page }) => {
  await providerFixture(page, undefined, { models: { groq: [
    { id: 'openai/gpt-oss-120b', name: 'GPT OSS 120B (synthetic fixture)', pricing: { kind: 'plan', label: 'Free plan limits*', detail: 'Synthetic fixture: listed in Groq’s Free plan table; organization-level caps apply.' } },
    { id: 'llama-3.3-70b-versatile', name: 'Llama 3.3 70B (synthetic fixture)', pricing: { kind: 'paid', label: 'Paid API or enterprise access', detail: 'Synthetic fixture: not listed in Groq’s Free plan limits table.' } },
  ] } })
  await openSettings(page)
  await connectKey(page, 'groq', 'synthetic-groq-key')
  const models = await modelField(page, 'Groq key 1')
  await expect(models).toHaveValue('openai/gpt-oss-120b')
  await expect(models.locator('option[value="openai/gpt-oss-120b"]')).toContainText('Free plan limits')
  await expect(models.locator('option[value="llama-3.3-70b-versatile"]')).toContainText('Paid API or enterprise access')
  await shot(page, '17-groq-free-plan-access')
})

test('failed authorization remains visible when no key is saved', async ({ page }) => {
  await providerFixture(page)
  await page.route('**/api/ai?action=provider-oauth', route => route.fulfill({ status: 400, json: { error: { code: 'OAUTH_EXCHANGE_FAILED', message: 'Authorization could not finish. Start Connect with OpenRouter again.' } } }))
  await signIn(page)
  await page.goto('/auth/provider/openrouter?code=synthetic-code&state=synthetic-callback-state-12345678901234567890')
  await expect(page.getByRole('alert')).toContainText('Authorization could not finish')
  await expect(page.getByLabel('AI provider', { exact: true })).toHaveValue('openrouter')
  await shot(page, '10-authorization-error')
})

test('OpenRouter callback keeps an authorized key during a catalog outage and recovers with a new list', async ({ page }) => {
  const fixture = await providerFixture(page)
  await page.route('**/api/ai?action=provider-oauth', route => route.fulfill({ json: fixture.authorize('openrouter', true) }))
  await signIn(page)
  await page.goto('/auth/provider/openrouter?code=synthetic-code&state=synthetic-callback-state-12345678901234567890')
  const key = savedKey(page, 'OpenRouter key 1')
  await expect(key).toContainText('by signing in')
  await expect(page.getByRole('alert')).toContainText('last-known model list are retained')
  await shot(page, '08-openrouter-catalog-retry')
  fixture.recover()
  const models = await modelField(page, 'OpenRouter key 1')
  await key.getByRole('button', { name: 'Synchronize model list', exact: true }).click()
  await expect(key.getByRole('status')).toContainText('The provider model list is synchronized.')
  await expect(models).toHaveValue('openrouter/free')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot(page, '09-mobile-provider-connection', '.connected-pulse-dock{visibility:hidden !important}')
})
