import type { Identity } from '../contracts.js'
import { publicKnowledge } from '../knowledge.js'
import { findReferences } from '../external/references.js'
import { keywordSearch } from './keyword.js'
import type { Evidence } from '../../src/lib/rag/types.js'
import { lexicalRelevance, reciprocalRankFusion } from '../../src/lib/rag/rank.js'
import { searchTerms } from '../../src/lib/rag/text.js'

/**
 * Source retrieval is deliberately model-free. Private passages use the
 * account-scoped PostgreSQL full-text index; the public guide uses the same
 * deterministic lexical scoring.
 */
export async function searchSources(identity: Identity, query: string, options: { k?: number; documentIds?: string[] }, signal: AbortSignal): Promise<{ evidence: Evidence[]; warning?: string }> {
  const k = options.k ?? 16
  if (!searchTerms(query).length) return { evidence: [] }
  const warnings: string[] = []
  const privateHits: Evidence[] = []
  const scopes = options.documentIds?.length === 2 ? options.documentIds.map(id => [id]) : [options.documentIds || []]
  for (const ids of scopes) {
    try { privateHits.push(...await keywordSearch(identity, query, ids, signal)) }
    catch (error) {
      signal.throwIfAborted()
      warnings.push(error instanceof Error ? error.message : 'Private source search is unavailable; the public guide was searched.')
    }
  }

  const candidates = new Map<string, Evidence>()
  const privateScored = privateHits.map(evidence => ({ evidence, score: lexicalRelevance(query, `${evidence.title}\n${evidence.text}`) }))
    .filter(row => row.score > 0)
    .sort((a, b) => b.score - a.score)
  for (const { evidence, score } of privateScored) candidates.set(evidence.id, { ...evidence, method: 'keyword', relevance: null, rrf: score, query })

  const guideScored = options.documentIds?.length ? [] : publicKnowledge.map(document => ({ document, score: lexicalRelevance(query, `${document.title}\n${document.text}`) }))
    .filter(row => row.score > 0)
    .sort((a, b) => b.score - a.score)
  for (const { document, score } of guideScored) candidates.set(document.id, {
    id: document.id, documentId: document.id, title: document.title, text: document.text, page: null, section: null,
    flagged: false, origin: 'public-guide', method: 'keyword', rrf: score, relevance: null, query,
  })

  const fused = reciprocalRankFusion([
    privateScored.map(row => row.evidence.id),
    guideScored.map(row => row.document.id),
  ])
  const ranked = [...candidates.values()].map(evidence => ({ ...evidence, rrf: Number((fused.get(evidence.id) || 0).toFixed(5)) }))
    .sort((a, b) => b.rrf - a.rrf)
  const pinned = options.documentIds?.length === 2
    ? options.documentIds.flatMap(id => ranked.find(evidence => evidence.documentId === id) || [])
    : []
  const evidence = [...pinned, ...ranked.filter(row => !pinned.some(item => item.id === row.id))].slice(0, k)
  return { evidence, warning: [...new Set(warnings)].join(' ') || undefined }
}

/** Researcher + keyword matcher: score the merged lexical shortlist against the user's focus. */
export async function research(identity: Identity, queries: string[], focus: string, documentIds: string[] | undefined, signal: AbortSignal) {
  const results = await Promise.all(queries.map(query => searchSources(identity, query, { k: 12, documentIds }, signal)))
  const unique = new Map<string, Evidence>()
  for (const result of results) for (const evidence of result.evidence) unique.set(evidence.id, evidence)
  const scored = [...unique.values()].map(evidence => ({ evidence, score: lexicalRelevance(focus, `${evidence.title}\n${evidence.text}`) }))
  const relevance = new Map(scored.map(row => [row.evidence.id, Number(row.score.toFixed(3))]))
  return { results: results.map(result => ({ evidence: result.evidence.map(evidence => ({ ...evidence, relevance: relevance.get(evidence.id) ?? null })), warning: result.warning })) }
}

export { findReferences }
