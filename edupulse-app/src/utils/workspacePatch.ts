import { jsonValue } from './jsonValue'

type Json = Record<string, unknown>
export type WorkspacePatch = { set: Json, items: Json, remove: string[] }
const LISTS = ['syllabi', 'registrations', 'intake', 'acknowledgments', 'enrollmentOverrides']
const same = (a: unknown, b: unknown) => a === b || jsonValue(a) === jsonValue(b)

/** What changed since the last copy the server confirmed, or null when only the complete document can express it. */
export function workspacePatch(base: Json | null | undefined, next: Json): WorkspacePatch | null {
  if (!base) return null
  const present = (data: Json) => Object.keys(data).filter(key => data[key] !== undefined && key !== 'content')
  if (present(next).some(key => !LISTS.includes(key)) || present(base).some(key => next[key] === undefined)) return null
  const before = (base.content || {}) as Json, after = (next.content || {}) as Json
  return {
    set: Object.fromEntries(present(next).filter(key => !same(next[key], base[key])).map(key => [key, next[key]])),
    items: Object.fromEntries(Object.entries(after).filter(([key, item]) => !same(item, before[key]))),
    remove: Object.keys(before).filter(key => !(key in after)),
  }
}

export const emptyPatch = (patch: WorkspacePatch) => !Object.keys(patch.set).length && !Object.keys(patch.items).length && !patch.remove.length
