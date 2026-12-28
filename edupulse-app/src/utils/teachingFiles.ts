import { aiRequest, aiSessionVersion, extractDocument } from '../lib/aiClient'
import { supabase } from '../lib/supabaseClient'
import type { TeachingPart, TeachingText } from './teachingWindows'
export type TeachingAttachment = { name: string; path: string; size: number; mime: string }
export async function uploadTeachingFile(syllabusId: string, file: File): Promise<TeachingAttachment> {
  return uploadCourseFile('teaching-files', { operation: 'upload', syllabusId }, file)
}
export async function uploadCourseFile(action: 'teaching-files' | 'topic-work', command: Record<string, unknown>, file: File): Promise<TeachingAttachment> {
  if (!file.size || file.size > 4_000_000) throw new Error('Choose a file up to 4 MB.')
  if (!supabase) throw new Error('Sign in to attach files.')
  const scope = aiSessionVersion()
  const upload = await aiRequest<{ bucket: string; path: string; token: string }>(action, 'POST', { ...command, name: file.name, size: file.size })
  if (scope !== aiSessionVersion()) throw new Error('The account view changed. Reopen the course before adding a file.')
  const { error } = await supabase.storage.from(upload.bucket).uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type || 'application/octet-stream', upsert: false })
  if (error) throw new Error('The file upload did not finish. Retry when connected.')
  if (scope !== aiSessionVersion()) throw new Error('The account view changed. The uploaded file was not added to another course.')
  return { name: file.name, path: upload.path, size: file.size, mime: file.type || 'application/octet-stream' }
}
export async function teachingFileUrl(path: string, action: 'teaching-files' | 'topic-work' = 'teaching-files', signal?: AbortSignal) {
  const result = await aiRequest<{ url: string }>(action, 'POST', { operation: 'download', path }, signal)
  return result.url
}
/** The stored file itself, so the viewer can draw the original instead of text taken from it. */
export async function teachingFileBytes(path: string, signal?: AbortSignal) {
  const response = await fetch(await teachingFileUrl(path, 'teaching-files', signal), { signal })
  if (!response.ok) throw new Error('The original file could not be opened. Download it instead.')
  const data = new Uint8Array(await response.arrayBuffer())
  if (data.length > 4_100_000) throw new Error('The original file is too large to show here. Download it instead.')
  return data
}
export async function downloadTeachingFile(file: { path: string; name: string }, action: 'teaching-files' | 'topic-work' = 'teaching-files') {
  const link = document.createElement('a')
  link.href = await teachingFileUrl(file.path, action); link.download = file.name; link.rel = 'noopener noreferrer'
  link.click()
}
export { teachingFileKind, teachingImageType } from './teachingFileKind'

export function canReadTeachingFile(name: string) {
  return /\.(pdf|docx|pptx|xlsx|html?|txt|md|markdown|csv)$/i.test(name)
}

type AssessmentMaterial = { title?: string; content: { title?: string; readableTeaching?: boolean; sections?: { heading?: string; body?: string }[]; attachments?: Partial<TeachingAttachment>[] } }
/** About 80 printed pages: enough for a whole topic, and bounded so a shelf of books cannot start hundreds of requests. */
const READING_LIMIT = 240_000

/** Pages or slides of a file that hold no text of their own (a scan or a picture). */
export function pagesWithoutText(text: string) {
  return text.split(/^(?=\[\[(?:Page|Slide) \d+\]\])/m).flatMap(page => {
    const marker = /^\[\[(?:Page|Slide) (\d+)\]\]/.exec(page)
    return marker && page.slice(marker[0].length).trim().length < 3 ? [Number(marker[1])] : []
  })
}

/** Reads all the text of the authorized materials an explicit assessment generation covers: their files first, then what was written here. */
export async function readAssessmentMaterials(materials: AssessmentMaterial[], signal: AbortSignal) {
  const read: TeachingText[] = [], unavailable: string[] = [], notes: string[] = []
  let left = READING_LIMIT
  const keep = (text: string) => { const kept = text.slice(0, left); left -= kept.length; return kept }
  for (const { content, title } of materials) {
    signal.throwIfAborted()
    const parts: TeachingPart[] = []
    for (const file of content.attachments || []) {
      if (!file.path || !file.name || !canReadTeachingFile(file.name)) continue
      if (left <= 0) { notes.push(`${file.name} was not read: the covered materials are longer than one assessment can use.`); continue }
      try {
        const bytes = await teachingFileBytes(file.path, signal)
        const text = (await extractDocument(new File([new Uint8Array(bytes)], file.name, { type: file.mime }), signal)).text.trim()
        if (!text) { unavailable.push(file.name); continue }
        const empty = pagesWithoutText(text)
        if (empty.length) notes.push(`${file.name}: ${empty.length === 1 ? `page ${empty[0]} has` : `pages ${empty.slice(0, 12).join(', ')}${empty.length > 12 ? ' and others' : ''} have`} no readable text and could not be used.`)
        if (text.length > left) notes.push(`Only the first part of ${file.name} was read: the covered materials are longer than one assessment can use.`)
        parts.push({ label: file.name, text: keep(text), attachment: { path: file.path, name: file.name } })
      } catch (error) {
        signal.throwIfAborted()
        if ([401, 403].includes((error as { status?: number }).status || 0)) throw error
        unavailable.push(file.name)
      }
    }
    if (content.readableTeaching !== false) for (const section of content.sections || []) {
      const text = section.body?.replace(/^\s*\[[^\]]*\]\(https?:\/\/[^)]+\)\s*$/gim, '').trim()
      if (!text || text === 'Open the attached files.' || /^(?:references|sources|bibliography)(?: \(continued\))?$/i.test(section.heading || '')) continue
      const kept = keep(text)
      if (kept) parts.push({ label: section.heading || '', text: kept })
    }
    if (parts.length) read.push({ title: content.title || title || 'Teaching material', parts })
  }
  return { materials: read, unavailable, notes }
}
