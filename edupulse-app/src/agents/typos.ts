/** Misspelled action words ("registr this class lsit", "uplaod the aproved sylabus") are corrected before the
 *  Operator reads a message, so they reach the same actions as the spelled words. Only this short vocabulary is
 *  corrected, a word that already starts with one of its words is kept, and a short word changes only by a swap
 *  of two letters, so "lost" never becomes "list". */
const VOCABULARY = ['register', 'registration', 'enroll', 'upload', 'import', 'approved', 'syllabus', 'syllabi', 'class', 'list', 'lists', 'roster', 'students', 'student', 'section']

/** Edits between two words, a swap of neighbouring letters counting as one (optimal string alignment). */
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? j ? 0 : i : j))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
  }
  return d[a.length]![b.length]!
}
const swapped = (a: string, b: string) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 2 && distance(a, b) === 1

function correct(word: string) {
  const lower = word.toLowerCase()
  if (lower.length < 4 || VOCABULARY.some(known => lower.startsWith(known))) return word
  const allowed = lower.length >= 8 ? 2 : lower.length >= 5 ? 1 : 0
  const best = VOCABULARY.map(known => ({ known, edits: distance(lower, known) })).filter(({ known, edits }) => edits <= allowed && edits > 0 || swapped(lower, known)).sort((x, y) => x.edits - y.edits)[0]
  return best ? best.known : word
}

export const correctActionWords = (text: string) => text.replace(/[A-Za-z]+/g, correct)
