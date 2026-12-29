import { z } from 'zod'
import { config } from './config.js'
import { ApiError, type Identity } from './contracts.js'
import { localDb, userDb } from './database.js'
import { connectionSchema, readConnection, sealProviderState, unsealProviderState, type Connection, type ProviderName } from './connections.js'

type Stored = { provider: ProviderName; ciphertext: string | null; active: boolean; connection_id?: string | null }
/** One saved key. A record that can no longer be decrypted keeps its place, so the other keys stay usable. */
export type SavedProvider = { id: string; provider: ProviderName; active: boolean } & ({ connection: Connection; unreadable?: false } | { connection?: undefined; unreadable: true })
const failure = () => new ApiError(503, 'CONNECTION_STORAGE_UNAVAILABLE', 'Saved AI connections could not be loaded. Retry when the account connection is restored; do not reconnect yet.')
export const unreadableKey = () => new ApiError(409, 'KEY_UNREADABLE', 'The saved key in use can no longer be read. Replace it or use another saved key.')
const persistent = (identity: Identity) => Boolean(identity.token || identity.local)
export async function saveProvider(identity: Identity, connection: Connection, activate = true, importOnly = false): Promise<Connection> {
  if (connection.owner !== identity.id) throw new ApiError(403, 'FORBIDDEN', 'A provider connection belongs only to its account.')
  if (!persistent(identity)) return connection
  // EduPulse retention has no artificial seven-day expiry. Provider revocation,
  // key expiry and explicit Disconnect still take effect at the provider/store.
  const saved = { ...connection, expires: Number.MAX_SAFE_INTEGER }
  const ciphertext = sealProviderState({ purpose: 'account-provider-v1', connection: saved })
  if (config().database === 'local') {
    const db = await localDb()
    await db.transaction(async tx => {
      if (importOnly && (await tx.query('SELECT 1 FROM ep_provider_connections WHERE owner_id=$1 LIMIT 1', [identity.id])).rows.length) return
      if (activate) await tx.query('UPDATE ep_provider_connections SET active=false WHERE owner_id=$1 AND active', [identity.id])
      if (activate) await tx.query('DELETE FROM ep_provider_connections WHERE owner_id=$1 AND provider=$2 AND ciphertext IS NULL', [identity.id, saved.provider])
      if (activate) await tx.query(`INSERT INTO ep_provider_connections(owner_id,provider,ciphertext,connection_id,active) VALUES($1,$2,$3,$4,true) ON CONFLICT(owner_id,provider,connection_id) DO UPDATE SET ciphertext=excluded.ciphertext,active=true,last_error=NULL,updated_at=now()`, [identity.id, saved.provider, ciphertext, saved.id])
      else await tx.query('UPDATE ep_provider_connections SET ciphertext=$3,updated_at=now() WHERE owner_id=$1 AND provider=$2 AND connection_id=$4 AND ciphertext IS NOT NULL', [identity.id, saved.provider, ciphertext, saved.id])
    })
  } else {
    const { error } = await userDb(identity).rpc(importOnly ? 'edupulse_import_provider' : 'edupulse_save_provider', { provider_name: saved.provider, protected_value: ciphertext, saved_id: saved.id, ...(!importOnly ? { activate } : {}) })
    if (error) throw failure()
  }
  return saved
}
/** Saves a key in place of its provider's earlier one. The new key is stored first, so a failure never leaves the account without a key. */
export async function replaceProvider(identity: Identity, connection: Connection): Promise<Connection> {
  const earlier = (await listProviders(identity)).filter(row => row.provider === connection.provider && row.id !== connection.id)
  const saved = await saveProvider(identity, connection)
  for (const row of earlier) await removeProviderKey(identity, row.id).catch(() => undefined)
  return saved
}
/** The key in use comes first within its provider, then the latest change. */
async function storedProviders(identity: Identity, inUseOnly = false): Promise<Stored[]> {
  if (!persistent(identity)) return []
  if (config().database === 'local') return (await (await localDb()).query<Stored>('SELECT provider,ciphertext,active,connection_id FROM ep_provider_connections WHERE owner_id=$1 AND (active OR NOT $2) ORDER BY provider,active DESC,updated_at DESC', [identity.id, inUseOnly])).rows
  const rows = userDb(identity).from('edupulse_provider_connections').select('provider,ciphertext,active,connection_id').eq('owner_id', identity.id)
  const { data, error } = await (inUseOnly ? rows.eq('active', true) : rows).order('provider').order('active', { ascending: false }).order('updated_at', { ascending: false })
  if (error) throw failure()
  return data || []
}
function decodeProviders(identity: Identity, rows: Stored[]): SavedProvider[] {
  return rows.filter((row): row is Stored & { ciphertext: string } => row.ciphertext !== null).map(row => {
    const saved = { id: row.connection_id || '', provider: row.provider, active: row.active }
    try {
      const envelope = z.object({ purpose: z.literal('account-provider-v1'), connection: connectionSchema }).strict().parse(unsealProviderState(row.ciphertext, 500000))
      if (envelope.connection.owner !== identity.id || envelope.connection.provider !== row.provider) throw new Error('Saved for another account or provider')
      return { ...saved, connection: envelope.connection }
    } catch (error) {
      // Without the server's own secret no key can be read, and none is damaged.
      if (error instanceof ApiError) throw error
      return { ...saved, unreadable: true }
    }
  })
}
/** Every saved key of the account, including one that can no longer be read. */
export async function listProviders(identity: Identity) {
  return decodeProviders(identity, await storedProviders(identity))
}
export async function loadProviders(identity: Identity) {
  return (await listProviders(identity)).filter(row => !row.unreadable)
}
/** The key in use. Only its record is read, because every saved key can hold a long model list. */
export async function resolveProvider(request: Request, identity: Identity): Promise<SavedProvider | undefined> {
  const legacy = readConnection(request, identity)
  const fromCookie = legacy && { id: legacy.id, provider: legacy.provider, active: true, connection: legacy }
  if (!persistent(identity)) return fromCookie
  const inUse = async () => decodeProviders(identity, await storedProviders(identity, true))[0]
  const saved = await inUse()
  if (saved || !legacy) return saved
  // The import does nothing once the account has any row. A disconnect marker counts, so
  // another device's old cookie cannot bring back a key the account has removed.
  await saveProvider(identity, legacy, true, true)
  return inUse()
}
export async function removeProvider(identity: Identity, provider?: ProviderName) {
  if (!persistent(identity)) return
  if (config().database === 'local') {
    const db = await localDb()
    await db.transaction(async tx => {
      const names = provider ? [provider] : (await tx.query<{ provider: string }>('SELECT DISTINCT provider FROM ep_provider_connections WHERE owner_id=$1', [identity.id])).rows.map(row => row.provider)
      for (const name of names) {
        await tx.query('DELETE FROM ep_provider_connections WHERE owner_id=$1 AND provider=$2', [identity.id, name])
        await tx.query('INSERT INTO ep_provider_connections(owner_id,provider,connected_at) VALUES($1,$2,NULL)', [identity.id, name])
      }
    })
  } else {
    const { error } = await userDb(identity).rpc('edupulse_disconnect_provider', { provider_name: provider || null })
    if (error) throw failure()
  }
}
/** Disconnects one saved key. No other key is put in use, and a provider's last key leaves its marker. */
export async function removeProviderKey(identity: Identity, id: string) {
  if (!persistent(identity)) return
  if (config().database === 'local') {
    const db = await localDb()
    await db.transaction(async tx => {
      const removed = (await tx.query<{ provider: string }>('DELETE FROM ep_provider_connections WHERE owner_id=$1 AND connection_id=$2 AND ciphertext IS NOT NULL RETURNING provider', [identity.id, id])).rows[0]
      if (removed) await tx.query('INSERT INTO ep_provider_connections(owner_id,provider,connected_at) SELECT $1,$2,NULL WHERE NOT EXISTS(SELECT 1 FROM ep_provider_connections WHERE owner_id=$1 AND provider=$2)', [identity.id, removed.provider])
    })
  } else {
    const { error } = await userDb(identity).rpc('edupulse_disconnect_provider_key', { saved_id: id })
    if (error) throw failure()
  }
}
