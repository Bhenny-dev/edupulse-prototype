/** Splits the readable text of the materials an assessment covers into pieces that each fit one generation request. */
export type TeachingPart = { label: string; text: string; attachment?: { path: string; name: string } }
export type TeachingText = { title: string; parts: TeachingPart[] }
export type TeachingLocation = { start: number; end: number; title: string; section: string; attachment?: { path: string; name: string } }
export type TeachingWindow = { text: string; locations: TeachingLocation[] }

/** The server accepts 18,000 characters of teaching text in one request (server/contracts.ts). */
export const WINDOW_LIMIT = 18_000
const WINDOW_MINIMUM = 4_000, MAX_LOCATIONS = 500
const MARKER = /^\[\[(?:Page|Slide) \d+\]\]/gm

/** Cut text at the best boundary each piece allows: blank line, line, sentence, space, and only then anywhere. */
function pieces(text: string, size: number): string[] {
  const list: string[] = []
  let rest = text.trim()
  while (rest.length > size) {
    const head = rest.slice(0, size)
    const at = [/\n{2,}(?!.*\n{2,})/s, /\n(?!.*\n)/s, /[.!?;:]\s(?!.*[.!?;:]\s)/s, /\s(?!.*\s)/s]
      .map(boundary => { const match = boundary.exec(head); return match ? match.index + match[0].length : 0 }).find(index => index > size / 3) || size
    list.push(rest.slice(0, at).trim())
    rest = rest.slice(at).trim()
  }
  if (rest) list.push(rest)
  return list
}

/**
 * All the text, in order, in as many windows as `wanted` batches can use. Every window names the material and
 * section it continues and repeats the page marker, so a quotation still resolves to its file and page.
 */
export function teachingWindows(materials: TeachingText[], wanted = 1): TeachingWindow[] {
  const total = materials.reduce((sum, { parts }) => sum + parts.reduce((size, part) => size + part.text.length, 0), 0)
  // The names and markers repeated in a window are small next to its text.
  const size = Math.min(WINDOW_LIMIT, Math.max(WINDOW_MINIMUM, Math.ceil(total / Math.max(1, wanted) * 1.1)))
  const windows: TeachingWindow[] = []
  let current: TeachingWindow = { text: '', locations: [] }, named: TeachingText | null = null
  const close = () => { if (current.locations.length) windows.push(current); current = { text: '', locations: [] }; named = null }
  for (const material of materials) {
    const title = (material.title || 'Teaching material').slice(0, 500)
    for (const part of material.parts) {
      const label = part.label.slice(0, 500)
      let open = false, marker = ''
      // A whole section stays together when the next window has room for it.
      if (current.text && part.text.length < size - 1200 && current.text.length + part.text.length + title.length + label.length + 40 > size) close()
      for (const piece of pieces(part.text, size - 1200)) {
        const heading = () => [current.text ? '\n\n' : '', named === material ? '' : `${title}\n\n`, label ? `${label}\n` : ''].join('')
        if (current.text && current.text.length + (open ? 2 : heading().length + marker.length + 1) + piece.length > size || current.locations.length >= MAX_LOCATIONS) { close(); open = false }
        if (open) current.text += '\n\n'
        else {
          current.text += heading(); named = material; open = true
          current.locations.push({ start: current.text.length, end: current.text.length, title, section: label, ...(part.attachment ? { attachment: part.attachment } : {}) })
          if (marker && !/^\[\[(?:Page|Slide) \d+\]\]/.test(piece)) current.text += `${marker}\n`
        }
        current.text += piece
        current.locations.at(-1)!.end = current.text.length
        marker = piece.match(MARKER)?.at(-1) || marker
      }
    }
  }
  close()
  return windows
}

/** Up to `count` windows taken evenly from the whole set, so a short quiz on a long book still samples all of it. */
export function spread<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items
  return Array.from({ length: count }, (_, index) => items[Math.floor((index + 0.5) * items.length / count)]!)
}
