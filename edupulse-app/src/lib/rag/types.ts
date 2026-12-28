export type Task = 'answer' | 'summarize' | 'compare' | 'draft' | 'references' | 'general'
export type AgentName = 'Guardian' | 'Planner' | 'Researcher' | 'Ranker' | 'Comparator' | 'Writer' | 'Verifier' | 'Corrector' | 'Librarian'

export type Evidence = {
  id: string; documentId: string | null; title: string; text: string
  page: number | null; section: string | null; flagged: boolean
  origin: 'private' | 'account' | 'public-guide' | 'attachment' | 'web'
  method: 'keyword' | 'provided' | 'web-search'
  destination?: { path: string; label: string }
  url?: string
  citation?: number
  retained?: { id:string; sha256:string; readAt:string; reference:import('./syllabusReferences').SyllabusReference; truncated:boolean }
  image?: { url: string; creditsUrl: string }
  rrf: number; relevance: number | null; query: string
}
export type CitedEvidence = Evidence & { citation: number }

export type Plan = { task: Task; queries: string[]; needsEvidence: boolean; needsWeb: boolean; sourceOnly: boolean; rationale: string; topic: string; revision: boolean }
export type WebResearch = { evidence: Evidence[]; warning?: string }
export type WebSearch = (query: string, signal: AbortSignal) => Promise<WebResearch>

export type ClaimStatus = 'supported' | 'partial' | 'unsupported' | 'miscited' | 'uncited' | 'general'
export type Claim = { text: string; citations: number[]; status: ClaimStatus; support: number; bestSource: number | null; corroboratedBy: number }
export type Verification = {
  claims: Claim[]; method: 'lexical'
  groundedness: number | null; citationAccuracy: number | null
  supported: number; unsupported: number; corroborated: number; invalidCitations: number[]
}

export type AlignmentPair = { left: string; right: string; score: number }
export type Comparison = { leftTitle: string; rightTitle: string; shared: AlignmentPair[]; related: AlignmentPair[]; onlyLeft: string[]; onlyRight: string[]; coverage: number; method: 'lexical' }

export type Reference = { title: string; authors: string[]; year: number | null; venue: string; url: string; source: 'Open Library' | 'OpenAlex'; identifier: string; relevance: number | null; summary: string }

/** One agent action. `metrics` carries the counts the goal checks in registry.ts use (never prompt or document text). */
export type AgentStep = { agent: AgentName; node: string; action: string; detail: string; ms: number; status: 'done' | 'skipped' | 'fallback' | 'revised' | 'declined'; metrics?: Record<string, number> }

export type Generate = (system: string, prompt: string, signal: AbortSignal, json?: boolean) => Promise<string>
/** What a passage must be about: the topics being taught and, less strongly, their learning outcomes. */
export type SourceFocus = { topics: string[]; outcomes: string }
export type AgentDeps = {
  /** Time this run may take. Work already accepted is returned instead of starting a revision that cannot finish. */
  timeBudgetMs?: number
  search: (query: string, options: { focus: string; documentIds?: string[] }, signal: AbortSignal) => Promise<{ evidence: Evidence[]; warning?: string }>
  references?: (topic: string, signal: AbortSignal) => Promise<{ references: Reference[]; warning?: string }>
  webSearch?: WebSearch
  sourceEvidence?: (references:import('./syllabusReferences').SyllabusReference[],focus:SourceFocus,signal:AbortSignal)=>Promise<{evidence:Evidence[];warning?:string}>
  generate?: Generate
  provider: string
  model?: string | null
}
