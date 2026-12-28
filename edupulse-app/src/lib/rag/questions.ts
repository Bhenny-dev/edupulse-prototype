import { jaccard, numbers, terms } from './text.js'

type Choice = string | { text: string }
type AnyQuestion = { text: string; options?: readonly Choice[]; correctIndex?: number; explanation?: string }

/** A question without its case and punctuation, so the same wording is recognised wherever it was written. */
export const questionStem = (text: unknown) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const answerOf = (question: AnyQuestion) => {
  const choice = question.options?.[question.correctIndex ?? -1]
  return questionStem((typeof choice === 'string' ? choice : choice?.text) || question.explanation)
}
/** The same question again: identical wording, or a rewording that keeps the numbers and the answer. */
export const sameQuestion = (a: AnyQuestion, b: AnyQuestion) => questionStem(a.text) === questionStem(b.text) ||
  terms(a.text).length >= 4 && jaccard(a.text, b.text) >= 0.85 && numbers(a.text).join() === numbers(b.text).join() && answerOf(a) === answerOf(b)

const NAMES_A_POSITION = /\b(?:options?|choices?|answers?|letters?)\s*\(?[a-d1-4]\)?(?![a-z0-9])|\b(?:first|second|third|fourth|last)\s+(?:option|choice|answer)\b|\b(?:all|none|both|neither|either)\s+(?:of\s+)?(?:the\s+)?(?:above|these)\b|\bboth\s+\(?[a-d]\)?\s+and\s+\(?[a-d]\b/i
/**
 * Models tend to put the right answer in the same place. Choices are reordered from the wording of the
 * question itself, so the order is stable and no position gives the answer away. A question that refers
 * to its choices by letter or position keeps the order it was written in.
 */
export function mixChoices<T extends { text: string; options: string[]; correctIndex?: number; explanation: string }>(question: T): T {
  if (question.options.length < 3 || question.correctIndex === undefined || NAMES_A_POSITION.test([question.text, ...question.options, question.explanation].join('\n'))) return question
  let seed = 2166136261
  for (const char of question.text) seed = Math.imul(seed ^ char.codePointAt(0)!, 16777619)
  const order = question.options.map((_, index) => index)
  for (let i = order.length - 1; i > 0; i--) {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + i
    const j = ((seed ^ (seed >>> 13)) >>> 0) % (i + 1)
    ;[order[i], order[j]] = [order[j]!, order[i]!]
  }
  return { ...question, options: order.map(index => question.options[index]!), correctIndex: order.indexOf(question.correctIndex) }
}
