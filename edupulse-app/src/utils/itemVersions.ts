import { itemPassage, type DraftPassage } from '../lib/rag/draftPassages'
import { assertOpenWeeks, type FinishedWeeks } from './finishedWeeks'
import { jsonValue } from './jsonValue'
import type { Entry, Item, Workspace } from './classItems'

/** An earlier state of one item, kept beside its content. Students never receive it: a delivery holds only `content`. */
export type ItemVersion = { id: string; savedAt: string; note: string; title: string; content: Item['content'] }
export const VERSIONS_PER_ITEM = 3
export const VERSION_BYTES = 600_000

/** Where an item stands and how it is delivered. A new or restored text never changes these. */
const SETTINGS = ['courseItemId', 'courseTopicId', 'outlineSectionId', 'teachingOrder', 'overallAssessment', 'overallSubmission', 'afterMaterialId', 'coverage', 'customCoverage',
  'assessmentPolicy', 'attachments', 'originalAttachments', 'submissionBin', 'submissionOnly', 'advancedReading']
/** The text of `next` with the settings the item has now. */
export function keepSettings(now: Item['content'], next: Item['content']): Item['content'] {
  const text = Object.entries(next).filter(([key]) => !SETTINGS.includes(key)), settings = Object.entries(now).filter(([key]) => SETTINGS.includes(key))
  return Object.fromEntries([...text, ...settings])
}

/** Working notes of the writer. A version keeps only who wrote it and the passage of each item. */
const NOTES = ['trace', 'sources', 'coverage', 'parts', 'verification', 'answerKey']
function versionContent(content: Item['content']): Item['content'] {
  if (!content.ai) return content
  const ai = Object.fromEntries(Object.entries(content.ai).filter(([key]) => !NOTES.includes(key)))
  // A passage can take its saved reference from `ai.sources`, which is left out, so it is written into the passage first.
  if (content.ai.passages) ai.passages = [...(content.questions || []), ...(content.sections || [])].map(item => itemPassage(item, content)).filter((passage): passage is DraftPassage => Boolean(passage))
  return { ...content, ai }
}

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length
/** Three versions an item and 600,000 bytes a workspace: the oldest go first, but never the newest one of the item just changed. */
export function trimVersions<W extends Workspace>(workspace: W, keep: string): W {
  const all = Object.entries(workspace.content).flatMap(([id, item]) => ((item.versions || []) as ItemVersion[]).map((version, index) => ({ id, index, version, size: bytes(version) })))
  const dropped = new Set(all.filter(entry => entry.index >= VERSIONS_PER_ITEM))
  let total = all.reduce((sum, entry) => dropped.has(entry) ? sum : sum + entry.size, 0)
  for (const entry of [...all].sort((a, b) => a.version.savedAt.localeCompare(b.version.savedAt) || b.index - a.index)) {
    if (total <= VERSION_BYTES) break
    if (dropped.has(entry) || entry.id === keep && !entry.index) continue
    dropped.add(entry); total -= entry.size
  }
  if (!dropped.size) return workspace
  const content = { ...workspace.content }
  for (const id of new Set([...dropped].map(entry => entry.id))) {
    const { versions: _versions, ...item } = content[id], left = all.filter(entry => entry.id === id && !dropped.has(entry)).map(entry => entry.version)
    content[id] = left.length ? { ...item, versions: left } : item
  }
  return { ...workspace, content }
}

/** Puts the current text of an item first in its earlier versions. Call it in the save that replaces that text. */
export function withVersion<W extends Workspace>(workspace: W, id: string, note: string, now = new Date()): W {
  const item = workspace.content[id]
  const version: ItemVersion = { id: crypto.randomUUID(), savedAt: now.toISOString(), note: note.slice(0, 200), title: item.title, content: versionContent(item.content) }
  return trimVersions({ ...workspace, content: { ...workspace.content, [id]: { ...item, versions: [version, ...(item.versions || [])] } } }, id)
}

/** Brings an earlier text back as a draft and keeps the text it replaces. The item keeps its place, files, dates and limits. */
export function restoreVersion<W extends Workspace>(workspace: W, { entry, versionId, finished, now = new Date() }: { entry: Entry; versionId: string; finished?: FinishedWeeks; now?: Date }): W {
  assertOpenWeeks(finished, [entry.week])
  const current = workspace.content[entry.id], version = (current?.versions as ItemVersion[] | undefined)?.find(item => item.id === versionId)
  if (!version || current.status !== entry.status || current.week !== entry.week || jsonValue(current.content) !== jsonValue(entry.content)) throw new Error('This content changed. Reopen the current copy before editing.')
  const others = { ...workspace, content: { ...workspace.content, [entry.id]: { ...current, versions: current.versions.filter((item: ItemVersion) => item !== version) } } }
  const kept = withVersion(others, entry.id, 'Replaced by an earlier version', now), item = kept.content[entry.id]
  return { ...kept, content: { ...kept.content, [entry.id]: { ...item, status: 'draft', title: version.title, content: keepSettings(current.content, version.content) } } }
}
