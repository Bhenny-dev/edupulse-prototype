import { z } from 'zod'
import { config } from './config.js'
import { ApiError, type Identity } from './contracts.js'
import { localDb, userDb } from './database.js'
import { connectionSchema, publicConnection, readConnection, sealProviderState, unsealProviderState, type Connection, type ProviderName } from './connections.js'
import { keyName } from '../src/lib/savedKeys.js'

export const KEYS_PER_PROVIDER = 10
type KeyMethod = 'key' | 'sign-in'
type KeyProblem = { code: string; message: string; at: string }
type Stored = { provider: ProviderName; ciphertext: string | null; active: boolean; connection_id?: string | null; label?: string | null; account_name?: string | null; method?: KeyMethod | null; connected_at?: string | null; last_success_at?: string | null; last_error?: KeyProblem | null; updated_at?: string }
/** One saved key. A record that can no longer be decrypted keeps its place, so the other keys stay usable. */
export type SavedProvider = {
  id: string; provider: ProviderName; active: boolean; label: string | null; accountName: string | null; method: KeyMethod | null
  connectedAt: string | null; lastSuccessAt: string | null; lastError: KeyProblem | null
  /** The last change of the key or its model. A use is recorded only while this is still the same. */
  changedAt?: string
} & ({ connection: Connection; unreadable?: false } | { connection?: undefined; unreadable: true })
type KeyChange = Partial<Pick<Stored, 'label' | 'account_name' | 'method' | 'last_success_at' | 'last_error'>> & { connection?: Connection }

const failure = () => new ApiError(503, 'CONNECTION_STORAGE_UNAVAILABLE', 'Saved AI connections could not be loaded. Retry when the account connection is restored; do not reconnect yet.')
export const keyNotFound = () => new ApiError(404, 'KEY_NOT_FOUND', 'This saved key is no longer available. Refresh the list.')
export const keyLimit = () => new ApiError(409, 'KEY_LIMIT', `You already saved ${KEYS_PER_PROVIDER} keys for this provider. Disconnect one first.`)
export const unreadableKey = (row: SavedProvider) => new ApiError(409, 'KEY_UNREADABLE', `The saved key “${keyName(row)}” can no longer be read. Replace it or use another saved key.`)
const storageError = (error: { code?: string }) => error.code === 'P0002' ? keyNotFound() : error.code === '22023' ? keyLimit() : failure()
/** Signed-in accounts and the local workspace keep their keys in the database. A guest's only key lives in its cookie. */
export const keepsKeys = (identity: Identity) => Boolean(identity.token || identity.local)
// EduPulse retention has no artificial seven-day expiry. Provider revocation,
// key expiry and explicit Disconnect still take effect at the provider/store.
const sealed = (connection: Connection) => sealProviderState({ purpose: 'account-provider-v1', connection: { ...connection, expires: Number.MAX_SAFE_INTEGER } })
const ownKey = (identity: Identity, connection: Connection) => { if (connection.owner !== identity.id) throw new ApiError(403, 'FORBIDDEN', 'A provider connection belongs only to its account.') }

/** Adds a key, or saves it again under its own id, and puts it in use. An import does nothing once the account has any row. */
export async function saveProvider(identity: Identity, connection: Connection, importOnly = false): Promise<void> {
  ownKey(identity, connection)
  if (!keepsKeys(identity)) return
  const ciphertext = sealed(connection), { provider, id } = connection
  if (config().database === 'local') {
    const db = await localDb()
    await db.transaction(async tx => {
      if (importOnly && (await tx.query('SELECT 1 FROM ep_provider_connections WHERE owner_id=$1 LIMIT 1', [identity.id])).rows.length) return
      const others = await tx.query('SELECT 1 FROM ep_provider_connections WHERE owner_id=$1 AND provider=$2 AND ciphertext IS NOT NULL AND connection_id<>$3', [identity.id, provider, id])
      if (others.rows.length >= KEYS_PER_PROVIDER) throw keyLimit()
      await tx.query('UPDATE ep_provider_connections SET active=false WHERE owner_id=$1 AND active', [identity.id])
      await tx.query('DELETE FROM ep_provider_connections WHERE owner_id=$1 AND provider=$2 AND ciphertext IS NULL', [identity.id, provider])
      await tx.query(`INSERT INTO ep_provider_connections(owner_id,provider,ciphertext,connection_id,active) VALUES($1,$2,$3,$4,true) ON CONFLICT(owner_id,provider,connection_id) DO UPDATE SET ciphertext=excluded.ciphertext,active=true,last_error=NULL,updated_at=now()`, [identity.id, provider, ciphertext, id])
    })
  } else {
    const { error } = await userDb(identity).rpc(importOnly ? 'edupulse_import_provider' : 'edupulse_save_provider', { provider_name: provider, protected_value: ciphertext, saved_id: id })
    if (error) throw storageError(error)
  }
}

/**
 * Changes one saved key where it is, and says whether it was still there. It never brings back a
 * disconnected key. `seen` keeps a slow request from overwriting a change made in the meantime.
 */
export async function updateProviderKey(identity: Identity, id: string, { connection, ...details }: KeyChange, { seen, deliberate = false }: { seen?: string; deliberate?: boolean } = {}): Promise<boolean> {
  if (!keepsKeys(identity)) return false
  if (connection) ownKey(identity, connection)
  const values: Record<string, unknown> = { ...details, ...(connection ? { ciphertext: sealed(connection) } : {}), ...(deliberate ? { updated_at: new Date().toISOString() } : {}) }
  if (config().database === 'local') {
    const names = Object.keys(values)
    const changed = await (await localDb()).query(`UPDATE ep_provider_connections SET ${names.map((name, index) => `${name}=$${index + 4}`).join(',')} WHERE owner_id=$1 AND connection_id=$2 AND ciphertext IS NOT NULL AND ($3::timestamptz IS NULL OR updated_at=$3::timestamptz) RETURNING id`, [identity.id, id, seen ?? null, ...Object.values(values)])
    return changed.rows.length > 0
  }
  const row = userDb(identity).from('edupulse_provider_connections').update(values).eq('owner_id', identity.id).eq('connection_id', id).not('ciphertext', 'is', null)
  const { data, error } = await (seen ? row.eq('updated_at', seen) : row).select('id')
  if (error) throw failure()
  return Boolean(data?.length)
}

/** Puts one saved key in use, and no other. */
export async function activateProviderKey(identity: Identity, id: string) {
  if (config().database === 'local') {
    const db = await localDb()
    await db.transaction(async tx => {
      if (!(await tx.query('SELECT 1 FROM ep_provider_connections WHERE owner_id=$1 AND connection_id=$2 AND ciphertext IS NOT NULL', [identity.id, id])).rows.length) throw keyNotFound()
      await tx.query('UPDATE ep_provider_connections SET active=false WHERE owner_id=$1 AND active', [identity.id])
      await tx.query('UPDATE ep_provider_connections SET active=true WHERE owner_id=$1 AND connection_id=$2 AND ciphertext IS NOT NULL', [identity.id, id])
    })
  } else {
    const { error } = await userDb(identity).rpc('edupulse_use_provider_key', { saved_id: id })
    if (error) throw storageError(error)
  }
}

// A limit or an outage says nothing about the key, so an earlier success still counts.
const PASSING = new Set(['PROVIDER_QUOTA', 'PROVIDER_DAILY_LIMIT', 'PROVIDER_UNAVAILABLE'])
/** A problem with the key, its account or its model. A cut-off reply says nothing about any of them. */
export const isKeyProblem = (code: string) => /^(?:PROVIDER|MODEL)_/.test(code)
/**
 * Remembers that a saved key worked, or why it did not. The key stays in use either way, its
 * encrypted record is not rewritten, and a note that cannot be saved never costs the finished result.
 */
export async function recordUse(identity: Identity, key: SavedProvider, problem?: { code: string; message: string }, at = Date.now()) {
  const recent = !key.lastError && Boolean(key.connection?.testedAt) && at - key.connection!.testedAt! < 60000
  if (problem ? !isKeyProblem(problem.code) : recent) return
  // An outage says nothing new about the key, so it does not hide a reason that is still open.
  if (problem?.code === 'PROVIDER_UNAVAILABLE' && key.lastError && !PASSING.has(key.lastError.code)) return
  const when = new Date(at).toISOString()
  await updateProviderKey(identity, key.id, problem ? { last_error: { code: problem.code, message: problem.message.slice(0, 400), at: when } } : { last_success_at: when, last_error: null }, { seen: key.changedAt }).catch(() => undefined)
}

/** The key in use comes first within its provider, then the one that worked last, then the latest change. */
async function storedProviders(identity: Identity, inUseOnly = false): Promise<Stored[]> {
  if (!keepsKeys(identity)) return []
  if (config().database === 'local') return (await (await localDb()).query<{ row: Stored }>('SELECT to_jsonb(k) AS row FROM ep_provider_connections k WHERE owner_id=$1 AND (active OR NOT $2) ORDER BY provider,active DESC,last_success_at DESC NULLS LAST,updated_at DESC', [identity.id, inUseOnly])).rows.map(({ row }) => row)
  const rows = userDb(identity).from('edupulse_provider_connections').select('provider,ciphertext,active,connection_id,label,account_name,method,connected_at,last_success_at,last_error,updated_at').eq('owner_id', identity.id)
  const { data, error } = await (inUseOnly ? rows.eq('active', true) : rows).order('provider').order('active', { ascending: false }).order('last_success_at', { ascending: false, nullsFirst: false }).order('updated_at', { ascending: false })
  if (error) throw failure()
  return data || []
}

/** When this key last answered with this model. A later change, a later problem or a later list without the model ends it. */
function verifiedAt(row: Stored, { testedAt = 0, model, catalog, catalogSyncedAt = 0 }: Connection) {
  const success = Date.parse(row.last_success_at || ''), problem = row.last_error
  const at = Math.max(testedAt, success >= Date.parse(row.updated_at || '') ? success : 0)
  const withdrawn = catalog && !catalog.some(item => item.id === model) ? catalogSyncedAt : 0
  return at > withdrawn && !(problem && !PASSING.has(problem.code) && Date.parse(problem.at) >= at) ? at : undefined
}
function decodeProviders(identity: Identity, rows: Stored[]): SavedProvider[] {
  return rows.filter((row): row is Stored & { ciphertext: string } => row.ciphertext !== null).map(row => {
    const saved = { id: row.connection_id || '', provider: row.provider, active: row.active, label: row.label || null, accountName: row.account_name || null, method: row.method || null, connectedAt: row.connected_at || null, lastSuccessAt: row.last_success_at || null, lastError: row.last_error || null, changedAt: row.updated_at }
    try {
      const { connection } = z.object({ purpose: z.literal('account-provider-v1'), connection: connectionSchema }).strict().parse(unsealProviderState(row.ciphertext, 500000))
      if (connection.owner !== identity.id || connection.provider !== row.provider) throw new Error('Saved for another account or provider')
      // A key saved before this history existed keeps its last success inside its own record.
      return { ...saved, lastSuccessAt: saved.lastSuccessAt || (connection.testedAt ? new Date(connection.testedAt).toISOString() : null), connection: { ...connection, testedAt: verifiedAt(row, connection) } }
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
  if (!keepsKeys(identity)) return legacy && { id: legacy.id, provider: legacy.provider, active: true, label: null, accountName: null, method: null, connectedAt: null, lastSuccessAt: null, lastError: null, connection: legacy }
  const inUse = async () => decodeProviders(identity, await storedProviders(identity, true))[0]
  const saved = await inUse()
  if (saved || !legacy) return saved
  // The import does nothing once the account has any row. A disconnect marker counts, so
  // another device's old cookie cannot bring back a key the account has removed.
  await saveProvider(identity, legacy, true)
  return inUse()
}

/** What the account sees of a saved key. The key never leaves the server; its last four characters tell two keys apart. */
export const publicKey = (row: SavedProvider) => ({
  ...publicConnection(row.connection), id: row.id, provider: row.provider, active: row.active, label: row.label, accountName: row.accountName, method: row.method,
  modelName: row.connection?.catalog?.find(model => model.id === row.connection?.model)?.name || null,
  keyHint: row.connection?.apiKey?.slice(-4) || null, connectedAt: row.connectedAt, lastSuccessAt: row.lastSuccessAt, lastError: row.lastError, unreadable: Boolean(row.unreadable),
})
/** The account's saved keys, and the one in use with its saved model list. */
export async function providerState(identity: Identity) {
  const rows = await listProviders(identity), inUse = rows.find(row => row.active)
  return { connection: inUse?.connection ? publicKey(inUse) : null, models: inUse?.connection?.catalog || [], connections: rows.map(publicKey) }
}

export async function removeProvider(identity: Identity, provider?: ProviderName) {
  if (!keepsKeys(identity)) return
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
  if (!keepsKeys(identity)) return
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
