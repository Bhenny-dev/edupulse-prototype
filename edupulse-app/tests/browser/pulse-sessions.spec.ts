import { test, expect, type Page } from '@playwright/test'
import { academicUI } from '../academic-ui-fixture'
import { providerFixture } from './provider-fixture'

type Thread = { id: string; title: string; archived: boolean; updated_at: string }
const WEEK3 = '11111111-1111-4111-8111-111111111111', NETWORKS = '22222222-2222-4222-8222-222222222222'

type Provider = Awaited<ReturnType<typeof providerFixture>>
async function sessionUI(page: Page, saveKeys = (provider: Provider) => { provider.authorize('gemini'); provider.authorize('openai') }) {
  const provider = await providerFixture(page, { identity: { mode: 'authenticated', role: 'instructor' }, database: { ready: false, kind: 'supabase', message: 'Synthetic UI fixture' } })
  saveKeys(provider)
  await academicUI(page, async () => ({ json: {} }))
  const now = Date.now()
  let threads: Thread[] = [
    { id: WEEK3, title: 'Week 3 quiz plan', archived: false, updated_at: new Date(now - 2 * 3600e3).toISOString() },
    { id: NETWORKS, title: 'Networking references', archived: false, updated_at: new Date(now - 3 * 86400e3).toISOString() },
  ]
  const commands: Record<string, unknown>[] = [], chats: Record<string, unknown>[] = []
  const historyReads: URL[] = []
  let releaseChat: (() => void) | null = null, holdChat = false
  const [{ lookupAnswer }, { chatInput }] = await Promise.all([import('../../server/systemLookup'), import('../../server/contracts')])
  await page.route('**/api/ai?*', async route => {
    const url = new URL(route.request().url()), action = url.searchParams.get('action')
    if (action === 'conversations') {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON(); commands.push(body)
        if (body.operation === 'rename') threads = threads.map(thread => thread.id === body.id ? { ...thread, title: body.title } : thread)
        if (body.operation === 'archive') threads = threads.map(thread => thread.id === body.id ? { ...thread, archived: body.archived } : thread)
        if (body.operation === 'delete') threads = threads.filter(thread => thread.id !== body.id)
        if (body.operation === 'create') threads = [{ id: body.id, title: body.title, archived: false, updated_at: new Date().toISOString() }, ...threads]
        return route.fulfill({ json: { saved: true } })
      }
      const id = url.searchParams.get('id')
      historyReads.push(url)
      return route.fulfill({ json: { threads, memories: [], automaticMemory: true, mode: 'cloud', ...(id ? { messages: [{ id: `${id}-1`, role: 'user', text: 'Plan the week 3 quiz', attachments: [] }, { id: `${id}-2`, role: 'assistant', text: 'Here is a week 3 quiz plan.', attachments: [] }] } : {}) } })
    }
    if (action === 'operator') return route.fulfill({ json: { plan: { tool: 'chat' } } })
    if (action === 'chat' || action === 'system-chat') {
      const body = route.request().postDataJSON(); chats.push({ action, ...body })
      if (holdChat) await new Promise<void>(resolve => { releaseChat = resolve })
      const input = chatInput.parse(body)
      const web = { id: 'web:https://openalex.org/W123', documentId: 'https://openalex.org/W123', title: 'Donald Trump', url: 'https://openalex.org/W123', text: 'Donald John Trump is an American politician and businessman.', page: null, section: 'OpenAlex indexed abstract', flagged: false, origin: 'web', method: 'web-search', rrf: 1, relevance: null, query: 'donald trump' }
      const answer = /internet/i.test(input.message) ? await lookupAnswer({ ...input, message: 'donald trump' }, [web as never], AbortSignal.timeout(5000), 'web', undefined, undefined, true) : await lookupAnswer(input, [], AbortSignal.timeout(5000), 'system')
      return route.fulfill({ json: answer }).catch(() => {})
    }
    return route.fallback()
  })
  await page.goto('/#/dashboard')
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible()
  expect(historyReads).toHaveLength(0)
  await page.getByRole('button', { name: 'Open Pulse assistant', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Pulse', exact: true })
  await expect(dialog.getByRole('button', { name: 'Conversation history', exact: true })).toBeVisible()
  return { dialog, provider, commands, chats, historyReads, hold: () => { holdChat = true }, release: () => { holdChat = false; releaseChat?.() } }
}

test('the session dropdown searches and opens chats, and the options rename, archive and delete the open one', async ({ page }) => {
  const { dialog, commands, historyReads } = await sessionUI(page)
  const heading = dialog.locator('.pulse-session-name')
  await expect(heading).toHaveText('New chat')
  await dialog.getByRole('button', { name: 'Conversation history', exact: true }).click()
  const sessions = dialog.getByRole('dialog', { name: 'Conversation history', exact: true })
  await expect(sessions.getByRole('searchbox', { name: 'Search recent chats', exact: true })).toBeFocused()
  await expect(sessions.getByRole('button', { name: /Week 3 quiz plan\s*2h/ })).toBeVisible()
  await expect(sessions.getByRole('button', { name: /Networking references\s*3d/ })).toBeVisible()
  expect(historyReads).toHaveLength(1)
  await sessions.getByRole('searchbox', { name: 'Search recent chats', exact: true }).fill('network')
  await expect(sessions.getByRole('button', { name: /Week 3 quiz plan/ })).toHaveCount(0)
  await sessions.getByRole('searchbox', { name: 'Search recent chats', exact: true }).fill('')
  await sessions.getByRole('button', { name: /Week 3 quiz plan/ }).click()
  await expect(sessions).toHaveCount(0)
  await expect(heading).toHaveText('Week 3 quiz plan')
  await expect(dialog).toContainText('Here is a week 3 quiz plan.')

  await dialog.getByRole('button', { name: 'Edit this message', exact: true }).click()
  await expect(dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true })).toHaveValue('Plan the week 3 quiz')
  await dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('')

  await dialog.getByRole('button', { name: 'Pulse options', exact: true }).click()
  await dialog.getByRole('button', { name: 'Rename conversation', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Conversation name', exact: true }).fill('Quiz plan for week 3')
  await dialog.getByRole('textbox', { name: 'Conversation name', exact: true }).press('Enter')
  await expect(heading).toHaveText('Quiz plan for week 3')
  await expect(dialog.getByRole('status').filter({ hasText: 'Conversation renamed.' })).toBeVisible()
  expect(commands).toContainEqual({ operation: 'rename', id: WEEK3, title: 'Quiz plan for week 3' })

  await dialog.getByRole('button', { name: 'Pulse options', exact: true }).click()
  await dialog.getByRole('button', { name: 'Archive conversation', exact: true }).click()
  expect(commands).toContainEqual({ operation: 'archive', id: WEEK3, archived: true })
  await expect(heading).toHaveText('New chat')
  await dialog.getByRole('button', { name: 'Conversation history', exact: true }).click()
  await expect(sessions.getByRole('button', { name: /Quiz plan for week 3\s*Archived/ })).toBeVisible()
  await sessions.getByRole('button', { name: /Quiz plan for week 3/ }).click()
  await expect(heading).toHaveText('Quiz plan for week 3 · Archived')

  await dialog.getByRole('button', { name: 'Pulse options', exact: true }).click()
  await dialog.getByRole('button', { name: 'Delete conversation', exact: true }).click()
  await expect(dialog.getByRole('group', { name: 'Delete conversation', exact: true })).toContainText('cannot be undone')
  await dialog.getByRole('button', { name: 'Delete permanently', exact: true }).click()
  expect(commands).toContainEqual({ operation: 'delete', id: WEEK3 })
  await expect(heading).toHaveText('New chat')
  await expect(dialog).not.toContainText('Here is a week 3 quiz plan.')
})

test('the model button lists the saved keys, and one click switches the key or its model', async ({ page }) => {
  const { dialog, provider } = await sessionUI(page)
  await dialog.getByRole('button', { name: 'AI provider and model: OpenAI key 1 · gpt-6.1-terra · not tested', exact: true }).click()
  const menu = dialog.getByRole('dialog', { name: 'AI provider and model', exact: true })
  const keys = menu.getByRole('list', { name: 'Saved keys', exact: true })
  await expect(keys.getByRole('button')).toHaveCount(2)
  await expect(keys.getByRole('button', { name: /^OpenAI key 1 OpenAI · gpt-6\.1-terra In use · Not tested/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(menu.getByRole('region', { name: 'Models for OpenAI', exact: true })).toContainText('Not tested')
  await expect(menu.getByRole('region', { name: 'Models for OpenAI', exact: true }).getByRole('button', { name: /gpt-6\.1-terra.*API pricing/ })).toBeVisible()
  await expect(menu.getByRole('region', { name: 'Models for OpenAI', exact: true }).getByRole('button', { name: /gpt-6\.1-terra/ })).toHaveAttribute('aria-pressed', 'true')
  const posted = page.waitForRequest(request => request.url().includes('action=providers') && request.method() === 'POST')
  await menu.getByRole('button', { name: /gpt-6-luna/ }).click()
  expect((await posted).postDataJSON()).toEqual({ provider: 'openai', connectionId: provider.keys[1]!.id, model: 'gpt-6-luna' })
  await expect(menu).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /^AI provider and model: OpenAI key 1 · gpt-6-luna/ })).toBeFocused()
  await dialog.getByRole('button', { name: /^AI provider and model:/ }).click()
  await keys.getByRole('button', { name: /^Gemini key 1/ }).click()
  await expect(menu).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /^AI provider and model: Gemini key 1/ })).toBeFocused()
  expect(provider.commands.at(-1)).toEqual({ operation: 'use', connectionId: provider.keys[0]!.id })
  await dialog.getByRole('button', { name: /^AI provider and model:/ }).click()
  await expect(menu.getByRole('region', { name: 'Models for Google Gemini', exact: true })).toContainText('Not tested')
  await expect(menu.getByRole('region', { name: 'Models for Google Gemini', exact: true }).getByRole('button', { name: /Gemini 3\.8 Flash.*Free tier/ })).toBeVisible()
  await menu.getByRole('button', { name: 'Add or manage keys', exact: true }).click()
  await expect(page).toHaveURL(/settings\?tab=ai-provider/)
})

test('the saved keys open and switch at once, also while the provider in use does not answer', async ({ page }) => {
  const { dialog, provider } = await sessionUI(page, keys => { keys.save('anthropic', { active: false }); keys.save('anthropic', { active: false, unreadable: true }); keys.authorize('openai') })
  let answer = () => {}, lists = 0
  const silent = new Promise<void>(resolve => { answer = resolve })
  await page.route(url => url.searchParams.get('action') === 'providers' && !url.searchParams.has('saved'), async route => {
    if (route.request().method() !== 'GET') return route.fallback()
    const connections = provider.keys.map(key => ({ ...key })), name = `Current model ${++lists}`
    await silent
    return route.fulfill({ json: { connection: connections.find(key => key.active), connections, models: [{ id: name, name }] } }).catch(() => {})
  })
  const chip = dialog.getByRole('button', { name: /^AI provider and model:/ })
  await chip.click()
  const keys = dialog.getByRole('list', { name: 'Saved keys', exact: true })
  await expect(keys.getByRole('button', { name: /^Claude key 2 .*This key can no longer be read/ })).toBeDisabled()
  await keys.getByRole('button', { name: /^Claude key 1/ }).click()
  await expect(chip).toHaveAccessibleName(/^AI provider and model: Claude key 1 · /)
  expect(provider.commands).toEqual([{ operation: 'use', connectionId: provider.keys[0]!.id }])
  await chip.click()
  await expect(keys.getByRole('button', { name: /^Claude key 1/ })).toHaveAttribute('aria-pressed', 'true')
  // Both providers answer now. The first answer is about the former key and changes nothing.
  answer()
  await expect(dialog.getByRole('region', { name: /^Models for Claude/ })).toContainText('Current model 2')
  await expect(keys.getByRole('button', { name: /^Claude key 1/ })).toHaveAttribute('aria-pressed', 'true')
})

test('a key that fails is named in the chat, and "Switch key" puts another one in use', async ({ page }) => {
  const limit = 'Your Claude account has reached its spend limit. Saved drafts are kept. Raise the limit in Claude Console, wait until it resets, or use another key.'
  const { dialog, provider, chats } = await sessionUI(page, keys => { keys.save('anthropic', { lastError: { code: 'PROVIDER_CREDITS', message: limit, at: '2026-12-29T02:40:00.000Z' } }); keys.save('anthropic', { accountName: 'Second account', active: false }) })
  await page.route('**/api/ai?action=chat', route => provider.keys[0]!.active ? route.fulfill({ status: 402, json: { error: { code: 'PROVIDER_CREDITS', message: `Claude key 1: ${limit}` } } }) : route.fallback())
  const composer = dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true }), question = 'Write a short summary about loops in Python'
  await composer.fill(question)
  await dialog.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText(`Claude key 1: ${limit}`)
  await dialog.getByRole('button', { name: 'Switch key', exact: true }).click()
  const keys = dialog.getByRole('list', { name: 'Saved keys', exact: true })
  await expect(keys.getByRole('button', { name: /^Claude key 1 .*In use · Last request failed/ })).toHaveAttribute('aria-pressed', 'true')
  const second = keys.getByRole('button', { name: /^Claude key 2 .* · Second account Not tested/ })
  await expect(second).toHaveAttribute('aria-pressed', 'false')
  // The second click of a double-click on "Switch key" can land on a key.
  await second.dispatchEvent('click', { detail: 2 })
  expect(provider.commands).toEqual([])
  await second.click()
  await expect(dialog.getByRole('status').filter({ hasText: '“Claude key 2” is now in use. Send your question again.' })).toBeVisible()
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: /^AI provider and model: Claude key 2 · / })).toBeVisible()
  expect(provider.commands).toEqual([{ operation: 'use', connectionId: provider.keys[1]!.id }])
  await expect(composer).toBeFocused()
  await expect(composer).toHaveValue(question)
  expect(chats).toEqual([])
  await composer.press('Enter')
  await expect.poll(() => chats.map(chat => chat.message)).toEqual([question])
  await expect(dialog.getByRole('button', { name: 'Switch key', exact: true })).toHaveCount(0)
})

test('without a key in use the chat offers the saved ones, and an unrelated error does not', async ({ page }) => {
  const { dialog, provider } = await sessionUI(page, keys => { keys.save('anthropic', { active: false }) })
  let failure = { code: 'MODEL_UNAVAILABLE', message: 'Connect a hosted provider in AI settings before generating content.' }
  await page.route('**/api/ai?action=chat', route => route.fulfill({ status: 503, json: { error: failure } }))
  const send = async () => { await dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Write a short summary about loops in Python'); await dialog.getByRole('button', { name: 'Send', exact: true }).click() }
  await send()
  await dialog.getByRole('button', { name: 'Choose a saved key', exact: true }).click()
  await dialog.getByRole('list', { name: 'Saved keys', exact: true }).getByRole('button', { name: /^Claude key 1/ }).click()
  await expect(dialog.getByRole('button', { name: /^AI provider and model: Claude key 1 · / })).toBeVisible()
  expect(provider.commands).toEqual([{ operation: 'use', connectionId: provider.keys[0]!.id }])
  failure = { code: 'RATE_LIMIT', message: 'Please wait for the current request to finish, then retry.' }
  await send()
  await expect(dialog.getByRole('alert')).toHaveText(failure.message)
  await expect(dialog.getByRole('button', { name: 'Switch key', exact: true })).toHaveCount(0)
})

test('a model-access failure in Pulse opens the AI settings', async ({ page }) => {
  const { dialog } = await sessionUI(page)
  await page.route('**/api/ai?action=system-chat', route => route.fulfill({ status: 400, json: { error: { code: 'MODEL_NOT_AVAILABLE', message: 'The selected model (synthetic-model) is unavailable for this account or API route. Choose another one with “Change model” in AI settings, then use “Check now”.' } } }))
  await dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('Search the internet for Donald Trump')
  await dialog.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog.getByRole('alert').filter({ hasText: 'is unavailable for this account or API route' })).toBeVisible()
  await dialog.getByRole('button', { name: 'AI settings', exact: true }).click()
  await expect(page).toHaveURL(/settings\?tab=ai-provider/)
})

test('an Internet search goes straight to the web and answers without a "not found in the system" preamble', async ({ page }) => {
  const fixture = await sessionUI(page), { dialog } = fixture
  fixture.hold()
  await dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('search for donald trump on the internet')
  await dialog.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog.getByRole('status').filter({ hasText: 'Searching the Internet for “donald trump”' })).toBeVisible()
  fixture.release()
  await expect(dialog).toContainText('Donald John Trump is an American politician')
  await expect(dialog).toContainText('Internet search · No AI credits used')
  await expect(dialog).not.toContainText(/did not find|Internet suggestions|No matching/)
  expect(fixture.chats).toHaveLength(1)
  expect(fixture.chats[0]).toMatchObject({ action: 'system-chat', allowWeb: true, message: 'search for donald trump on the internet' })
})

test('a record search with no match ends at the pages this role can open instead of a dead end', async ({ page }) => {
  const { dialog } = await sessionUI(page)
  await dialog.getByRole('textbox', { name: 'Ask Pulse', exact: true }).fill('find Zed Quinonez in my class lists')
  await dialog.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(dialog).toContainText('No matching accessible system content was found')
  await expect(dialog).not.toContainText('No matching student, course, courseware or library title')
  await dialog.getByRole('button', { name: 'Open Student Monitoring → Students', exact: true }).click()
  await expect(page).toHaveURL(/student-monitoring\?tab=students/)
})

test('the attach menu offers supported files and no on-device picture reader', async ({ page }) => {
  const { dialog } = await sessionUI(page)
  await dialog.getByRole('button', { name: 'Attach reference', exact: true }).click()
  await expect(dialog.getByRole('menuitem', { name: /Upload files/ })).toBeVisible()
  await expect(dialog.getByRole('menuitem', { name: /Upload a picture/ })).toHaveCount(0)
  const chooser = page.waitForEvent('filechooser')
  await dialog.getByRole('menuitem', { name: /Upload files/ }).click()
  const picker = await chooser
  expect(await picker.element().getAttribute('accept')).not.toContain('image/png')
  expect(await picker.element().getAttribute('accept')).not.toContain('.png')
  expect(picker.isMultiple()).toBe(true)
  await expect(dialog.getByRole('menu', { name: 'Attach', exact: true })).toHaveCount(0)
})
