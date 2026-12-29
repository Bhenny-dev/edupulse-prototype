import type { z } from 'zod'
import type { Identity } from '../contracts.js'
import { connectionCookie, createConnection, discoverModels, publicConnection, type connectionCommand, type connectionInput, type Connection } from '../connections.js'
import { activateProviderKey, keepsKeys, keyLimit, keyNotFound, KEYS_PER_PROVIDER, listProviders, providerState, saveProvider, unreadableKey, updateProviderKey, type SavedProvider } from '../providerStore.js'
import { nextKeyLabel } from '../../src/lib/savedKeys.js'

type Command = z.infer<typeof connectionCommand>
/** What describes the connection itself, without the name and the address of the saved key. */
const connectionFields = ({ connectionId: _id, label: _label, accountName: _account, ...input }: Exclude<Command, { operation: string }>): z.infer<typeof connectionInput> => input

/** Saves a checked key with its name and puts it in use. A name that cannot be saved never costs the key. */
export async function addProviderKey(identity: Identity, connection: Connection, details: { label?: string; accountName?: string; method: 'key' | 'sign-in' }, rows: SavedProvider[]) {
  const same = rows.find(row => row.id === connection.id), others = rows.filter(row => row.provider === connection.provider && row !== same)
  await saveProvider(identity, connection)
  await updateProviderKey(identity, connection.id, {
    label: details.label || same?.label || nextKeyLabel(connection.provider, others.map(row => row.label)),
    method: same?.method || details.method, ...(details.accountName ? { account_name: details.accountName } : {}),
  }).catch(() => undefined)
}

/** Changes a saved key in place. The provider is asked only when the saved model list cannot answer. */
async function changeKey(identity: Identity, row: SavedProvider, input: z.infer<typeof connectionInput>) {
  const saved = row.connection
  if (!saved && !input.apiKey) throw unreadableKey(row)
  const model = input.model || saved?.model
  const moved = (input.workspaceId ?? saved?.workspaceId ?? '') !== (saved?.workspaceId ?? '') || Boolean(input.cloudflareAccountId && input.cloudflareAccountId !== saved?.cloudflareAccountId)
  const list = input.apiKey || moved ? undefined : saved?.catalog
  // A model that the provider has withdrawn stays until the account chooses another one.
  if (list?.length && model === saved?.model) return
  const connection = saved && model && list?.some(item => item.id === model) ? { ...saved, model, testedAt: undefined } : (await createConnection(input, identity, saved, row.id)).connection
  // An update only: a key that was disconnected while the provider answered does not come back.
  if (!await updateProviderKey(identity, row.id, { connection, last_error: null }, { deliberate: true })) throw keyNotFound()
}

/** The saved model list of one key, also when it is not in use. The provider is asked only when no list was kept. */
export async function keyModels(identity: Identity, id: string) {
  const row = (await listProviders(identity)).find(item => item.id === id)
  if (!row) throw keyNotFound()
  if (!row.connection) throw unreadableKey(row)
  const { provider, apiKey, workspaceId, cloudflareAccountId, catalog } = row.connection
  return catalog || discoverModels(provider, apiKey, undefined, undefined, workspaceId, cloudflareAccountId)
}

/** Runs one command on the saved keys and answers with what is saved now. A guest's only key lives in its cookie. */
export async function providerCommand(identity: Identity, command: Command, guestKey?: Connection) {
  if (!keepsKeys(identity)) {
    if ('operation' in command || command.connectionId) throw keyNotFound()
    const { connection, models } = await createConnection(connectionFields(command), identity, guestKey)
    return { body: { connection: publicConnection(connection), models }, cookie: connectionCookie(connection) }
  }
  const rows = await listProviders(identity)
  const named = rows.find(row => row.id === command.connectionId)
  if (command.connectionId && (!named || ('provider' in command && command.provider !== named.provider))) throw keyNotFound()
  if ('operation' in command && command.operation === 'describe') {
    if (!await updateProviderKey(identity, command.connectionId, { label: command.label, account_name: command.accountName || null })) throw keyNotFound()
  } else if (!('operation' in command) && command.apiKey && !named) {
    const input = connectionFields(command)
    const same = rows.find(row => row.provider === input.provider && row.connection?.apiKey === input.apiKey)
    if (!same && rows.filter(row => row.provider === input.provider).length >= KEYS_PER_PROVIDER) throw keyLimit()
    // The same key again is a change to the saved one, so it keeps its model, workspace and history.
    const { connection } = same ? await createConnection({ ...input, apiKey: undefined }, identity, same.connection) : await createConnection(input, identity)
    await addProviderKey(identity, connection, { label: command.label, accountName: command.accountName, method: 'key' }, rows)
  } else {
    const input = 'operation' in command ? { provider: named!.provider } : connectionFields(command)
    // A tab from before keys had names asks for a provider: its key in use, else the one that worked last.
    const row = named || rows.find(item => item.provider === input.provider && !item.unreadable)
    if (!row) await createConnection(input, identity)
    else {
      await changeKey(identity, row, input)
      if (!row.active && ('operation' in command || !named)) await activateProviderKey(identity, row.id)
    }
  }
  return { body: await providerState(identity), cookie: undefined }
}
