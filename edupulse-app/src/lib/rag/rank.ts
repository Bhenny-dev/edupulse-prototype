import type { Evidence } from './types.js'
import { bibliographicShare, jaccard, terms } from './text.js'

export const RANKING = { rrfK: 60, keep: 6, perDocument: 3, duplicate: 0.6 }
/** Teaching drafts: the least a reference passage must share with the topic, and how many passages the Writer reads. */
export const TEACHING_EVIDENCE = { relevance: 0.2, passages: 6 }

/** Reciprocal rank fusion over any number of ranked lists of evidence ids. */
export function reciprocalRankFusion(lists: string[][], k = RANKING.rrfK) {
  const scores = new Map<string, number>()
  for (const list of lists) list.forEach((id, index) => scores.set(id, (scores.get(id) || 0) + 1 / (k + index + 1)))
  return scores
}

/** Merges Researcher results: identical passages found by several sub-queries are fused, not repeated. */
export function mergeCandidates(groups: Evidence[][]): Evidence[] {
  const fused = reciprocalRankFusion(groups.map(group => [...group].sort((a, b) => (b.relevance ?? b.rrf) - (a.relevance ?? a.rrf)).map(e => e.id)))
  const byId = new Map<string, Evidence>()
  for (const evidence of groups.flat()) {
    const existing = byId.get(evidence.id)
    if (!existing || (evidence.relevance ?? -Infinity) > (existing.relevance ?? -Infinity)) byId.set(evidence.id, evidence)
  }
  return [...byId.values()].map(e => ({ ...e, rrf: fused.get(e.id) || e.rrf })).sort((a, b) => b.rrf - a.rrf)
}

/** Deterministic lexical relevance over distinct terms. */
export function lexicalRelevance(query: string, text: string) {
  const q = new Set(terms(query)), t = new Set(terms(text))
  if (!q.size) return 0
  let hit = 0
  for (const term of q) if (t.has(term)) hit++
  return hit / q.size
}

/**
 * How well a reference passage matches what is being taught. A long list of outcomes must not hide a
 * passage that is plainly about the topic, so naming the topic counts by itself: both words of a short
 * topic, half of a longer one (three words at most), and a one-word topic more than in passing.
 */
export function sourceRelevance(topics: string[], outcomes: string, text: string) {
  const words = terms(text), present = new Set(words)
  const named = topics.map(topic => {
    const wanted = new Set(terms(topic)), found = [...wanted].filter(term => present.has(term)).length
    const needed = wanted.size <= 2 ? wanted.size : Math.min(3, Math.ceil(wanted.size / 2))
    if (!wanted.size || found < needed || words.filter(word => wanted.has(word)).length < 2) return 0
    return Math.max(TEACHING_EVIDENCE.relevance, found / wanted.size)
  })
  return Math.max(lexicalRelevance(`${topics.join('; ')} ${outcomes}`, text), ...named)
}

/** Contents pages, indexes and reading lists repeat every topic word but explain nothing. */
const listing = (text: string) => {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean)
  const entries = lines.filter(line => /(?:\.\s?){4,}\s*\d*$/.test(line) || /[A-Za-z)]\s+\d{1,4}(?:\s*[,–-]\s*\d{1,4})*$/.test(line)).length
  return lines.length >= 4 && entries / lines.length >= 0.6 || bibliographicShare(text) >= 0.5
}

/**
 * Orders the passages of the course's own references (BM25). A word that few passages contain counts for
 * more than one every passage repeats, topic words count for more than outcome words, and the scores of
 * different references are comparable because they are weighed together. 1 is the best passage.
 */
export function passageScores(topics: string[], outcomes: string, texts: string[]) {
  const documents = texts.map(terms), average = documents.reduce((sum, words) => sum + words.length, 0) / (documents.length || 1) || 1
  const containing = new Map<string, number>()
  for (const words of documents) for (const word of new Set(words)) containing.set(word, (containing.get(word) || 0) + 1)
  const weights = new Map([...terms(outcomes).map(word => [word, 0.5] as const), ...topics.flatMap(terms).map(word => [word, 1] as const)])
  const scores = documents.map((words, index) => {
    const counts = new Map<string, number>()
    for (const word of words) if (weights.has(word)) counts.set(word, (counts.get(word) || 0) + 1)
    let score = 0
    for (const [word, count] of counts) {
      const rarity = Math.log(1 + (documents.length - containing.get(word)! + 0.5) / (containing.get(word)! + 0.5))
      score += weights.get(word)! * rarity * count * 2.2 / (count + 1.2 * (0.25 + 0.75 * words.length / average))
    }
    return listing(texts[index]!) ? score * 0.2 : score
  })
  const best = Math.max(...scores, 0)
  return scores.map(score => best ? Number((score / best).toFixed(4)) : 0)
}

/**
 * Ranker agent policy: order by lexical relevance (or fused rank),
 * remove near-duplicates and cap
 * passages per document so corroboration can draw on several sources.
 */
export function selectEvidence(candidates: Evidence[], keep = RANKING.keep, requiredDocumentIds: string[] = [], perDocumentLimit = RANKING.perDocument) {
  const eligible = [...candidates]
    .sort((a, b) => (['attachment','account'].includes(a.origin) ? -1 : 0) - (['attachment','account'].includes(b.origin) ? -1 : 0) || (b.relevance ?? -99) - (a.relevance ?? -99) || b.rrf - a.rrf)
  // An explicit two-document comparison needs evidence from both selected
  // documents even when a broad comparison question scores one side poorly.
  const required = [...new Set(requiredDocumentIds)].slice(0, keep).flatMap(id => {
    const best = candidates.filter(c => c.documentId === id).sort((a, b) => (b.relevance ?? -99) - (a.relevance ?? -99) || b.rrf - a.rrf)[0]
    return best ? [best] : []
  })
  const ordered = [...required, ...eligible.filter(c => !required.some(r => r.id === c.id))]
  const selected: Evidence[] = [], perDocument = new Map<string, number>()
  let duplicates = 0
  const belowFloor = 0
  for (const candidate of ordered) {
    const key = candidate.documentId || candidate.title
    if ((perDocument.get(key) || 0) >= perDocumentLimit) continue
    // Near-duplicates are dropped within a document only: the same statement in
    // another document is corroboration, not redundancy.
    if (selected.some(s => (s.documentId || s.title) === key && jaccard(s.text, candidate.text) > RANKING.duplicate)) { duplicates++; continue }
    selected.push(candidate); perDocument.set(key, (perDocument.get(key) || 0) + 1)
    if (selected.length >= keep) break
  }
  const top = Math.max(...eligible.filter(c => c.relevance !== null).map(c => c.relevance!), -Infinity)
  return { selected, duplicates, belowFloor, documents: perDocument.size, topRelevance: Number.isFinite(top) ? top : null }
}
