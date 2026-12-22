const CACHE_NAMES = ['webllm/model', 'webllm/wasm', 'webllm/config', 'tvmjs-cos-hash-meta'] as const
const DATABASE_NAMES = ['webllm/model', 'webllm/wasm', 'webllm/config', 'tvmjs-cos-hash-meta'] as const

type SessionStorageLike = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>
export type LegacyModelStorage = {
  localStorage?: Pick<Storage, 'removeItem'>
  sessionStorage?: SessionStorageLike
  deleteCache?: (name: string) => Promise<unknown>
  deleteDatabase?: (name: string) => Promise<unknown>
  deleteOpfsModels?: () => Promise<unknown>
}

function removeOldModelViewHints(storage?: SessionStorageLike) {
  if (!storage) return
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index)
    if (!key?.startsWith('edupulse-view-v1:')) continue
    const raw = storage.getItem(key)
    if (!raw) continue
    try {
      const saved = JSON.parse(raw)
      if (saved?.version !== 1 || !Array.isArray(saved.entries)) continue
      const entries = saved.entries.filter((entry: unknown) => !Array.isArray(entry) || entry[0] !== 'ai-local-model')
      if (entries.length !== saved.entries.length) storage.setItem(key, JSON.stringify({ ...saved, entries }))
    } catch { /* Malformed view hints are already ignored by the workspace view reader. */ }
  }
}

/** Remove only the browser storage namespaces previously used by WebLLM. */
export async function clearLegacyLocalModelData(storage: LegacyModelStorage) {
  storage.localStorage?.removeItem('edupulse-inference')
  storage.localStorage?.removeItem('edupulse-browser-model')
  removeOldModelViewHints(storage.sessionStorage)
  await Promise.allSettled([
    ...CACHE_NAMES.map(name => storage.deleteCache?.(name)),
    ...DATABASE_NAMES.map(name => storage.deleteDatabase?.(name)),
    storage.deleteOpfsModels?.(),
  ].filter((task): task is Promise<unknown> => Boolean(task)))
}

let cleanup: Promise<void> | undefined
export function clearLegacyLocalModelDataOnce() {
  if (cleanup) return cleanup
  const storage: LegacyModelStorage = {
    localStorage: typeof localStorage === 'undefined' ? undefined : localStorage,
    sessionStorage: typeof sessionStorage === 'undefined' ? undefined : sessionStorage,
    deleteCache: typeof caches === 'undefined' ? undefined : name => caches.delete(name),
    deleteDatabase: typeof indexedDB === 'undefined' ? undefined : name => new Promise(resolve => {
      try {
        const request = indexedDB.deleteDatabase(name)
        request.onsuccess = () => resolve(true)
        request.onerror = () => resolve(false)
        request.onblocked = () => resolve(false)
      } catch { resolve(false) }
    }),
    deleteOpfsModels: async () => {
      const manager = typeof navigator === 'undefined' ? undefined : navigator.storage as StorageManager & { getDirectory?: () => Promise<FileSystemDirectoryHandle> }
      if (!manager?.getDirectory) return false
      try {
        const root = await manager.getDirectory()
        await root.removeEntry('tvmjs-opfs-store', { recursive: true })
        return true
      } catch { return false }
    },
  }
  cleanup = clearLegacyLocalModelData(storage)
  return cleanup
}
