import { WINDOW_LIMIT, type TeachingText, type TeachingWindow } from '../../utils/teachingWindows.js'
import { passageScores } from './rank.js'

type Question = { text?: string; topic?: string; explanation?: string; options?: ({ text?: string } | string)[]; correctIndex?: number; quote?: string }
type Range = { start: number; end: number }

/** The most teaching text one question brings along, and the room its heading takes. */
const PER_QUESTION = 4_000, HEADING = 300, PIECE = 900
const MARKER = /^\[\[(?:Page|Slide) \d+\]\]/gm

/** Moves a cut forward to the next line or sentence, or at least to the next word, without passing `limit`. */
function boundary(text: string, from: number, limit: number) {
  if (from <= 0) return 0
  const ahead = text.slice(from, Math.min(limit, from + 200)), sentence = /\n|[.!?]\s/.exec(ahead) || /\s/.exec(ahead)
  return sentence ? from + sentence.index + sentence[0].length : from
}
function around(text: string, at: number, length: number, size: number): Range {
  const start = boundary(text, Math.max(0, Math.min(at - Math.floor((size - length) / 2), text.length - size)), at)
  return { start, end: Math.max(at + length, Math.min(text.length, start + size)) }
}

/**
 * The part of the covered teaching that these questions are about, small enough for one request: the text around the
 * passage each question already quotes, or the pieces that match a question best when it has none. The locations are
 * the ones a whole material would have, so a new quotation still resolves to its material, section and page.
 */
export function teachingExcerpt(materials: TeachingText[], questions: Question[]): TeachingWindow {
  const parts = materials.flatMap(material => material.parts.map(part => ({ title: (material.title || 'Teaching material').slice(0, 500), label: part.label.slice(0, 500), text: part.text, attachment: part.attachment, ranges: [] as Range[] })))
  const size = Math.min(PER_QUESTION, Math.floor(WINDOW_LIMIT / Math.max(1, questions.length)) - HEADING)
  const pieces = parts.flatMap(part => Array.from({ length: Math.ceil(part.text.length / PIECE) }, (_, index) => ({ part, start: index * PIECE, end: Math.min(part.text.length, (index + 1) * PIECE) })))
  for (const question of questions) {
    const home = question.quote && parts.find(part => part.text.includes(question.quote!))
    if (home) { home.ranges.push(around(home.text, home.text.indexOf(question.quote!), question.quote!.length, size)); continue }
    const option = question.options?.[question.correctIndex ?? -1], answer = [question.explanation, typeof option === 'string' ? option : option?.text].filter(Boolean).join(' ')
    const scores = passageScores([question.topic, question.text].filter((text): text is string => Boolean(text)), answer, pieces.map(piece => piece.part.text.slice(piece.start, piece.end)))
    let room = size
    for (const { piece } of pieces.map((piece, index) => ({ piece, score: scores[index]! })).sort((a, b) => b.score - a.score)) {
      if (room < piece.end - piece.start) break
      piece.part.ranges.push({ start: boundary(piece.part.text, piece.start, piece.end), end: piece.end }); room -= piece.end - piece.start
    }
  }
  const window: TeachingWindow = { text: '', locations: [] }
  for (const part of parts) {
    const merged: Range[] = []
    for (const range of part.ranges.sort((a, b) => a.start - b.start)) {
      const last = merged.at(-1)
      if (last && range.start <= last.end + 40) last.end = Math.max(last.end, range.end)
      else merged.push({ ...range })
    }
    for (const range of merged) {
      const heading = [window.text ? '\n\n' : '', window.locations.at(-1)?.title === part.title ? '' : `${part.title}\n\n`, part.label ? `${part.label}\n` : ''].join('')
      const marker = [...part.text.slice(0, range.start).matchAll(MARKER)].at(-1)?.[0], opening = marker ? `${marker}\n` : ''
      const room = WINDOW_LIMIT - window.text.length - heading.length - opening.length
      if (room < 200) return window
      const start = window.text.length + heading.length, body = opening + part.text.slice(range.start, Math.min(range.end, range.start + room)).trimEnd()
      window.text += heading + body
      window.locations.push({ start, end: start + body.length, title: part.title, section: part.label, ...(part.attachment ? { attachment: part.attachment } : {}) })
    }
  }
  return window
}
