/** Pulse hands a dropped file to the approved syllabus intake in the same account and role view. */
type Listener = (file: File) => void
const waiting = new Map<string, File>(), listeners = new Map<string, Set<Listener>>()

export function approvedUploadScope(user?: { id?: string; accountId?: string; role?: string } | null) {
  return user?.id && user.role === 'instructor' ? JSON.stringify([user.accountId || user.id, user.id, user.role]) : null
}

export function handOffUpload(target: string, file: File) {
  const open = listeners.get(target)
  if (open?.size) open.forEach(listener => listener(file))
  else waiting.set(target, file)
}

/** The page takes a waiting file when it mounts and receives later ones while it is open. */
export function receiveUploads(target: string, listener: Listener) {
  const file = waiting.get(target)
  waiting.delete(target)
  if (file) listener(file)
  const set = listeners.get(target) || new Set<Listener>()
  set.add(listener); listeners.set(target, set)
  return () => {
    set.delete(listener)
    if (!set.size) listeners.delete(target)
  }
}
