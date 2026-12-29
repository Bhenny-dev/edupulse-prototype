import { createHash, randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import type { PGlite } from '@electric-sql/pglite'
import { config } from './config.js'
import { ApiError, type Identity } from './contracts.js'
import { chunkDocument, cleanText, evaluateQuality, type Quality, type Stage } from './ingest/prepare.js'

let localPromise: Promise<PGlite> | undefined
export const MAX_DOCUMENTS = 50
export const localSchema = `
CREATE TABLE IF NOT EXISTS ai_documents (
 id text PRIMARY KEY, owner_id text NOT NULL, title text NOT NULL, content_hash text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id, content_hash)
);
CREATE TABLE IF NOT EXISTS ai_chunks (
 id text PRIMARY KEY, document_id text NOT NULL REFERENCES ai_documents(id) ON DELETE CASCADE,
 text text NOT NULL
);
-- Retire vector data from earlier local databases; private source retrieval now uses full-text search.
DROP INDEX IF EXISTS ai_chunks_embedding_idx;
ALTER TABLE ai_chunks DROP COLUMN IF EXISTS embedding;
DROP EXTENSION IF EXISTS vector;
ALTER TABLE ai_documents ADD COLUMN IF NOT EXISTS search_method text NOT NULL DEFAULT 'postgres-keyword-v1';
ALTER TABLE ai_documents DROP COLUMN IF EXISTS embedding_model;
ALTER TABLE ai_documents ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'text';
ALTER TABLE ai_documents ADD COLUMN IF NOT EXISTS file_name text;
ALTER TABLE ai_documents ADD COLUMN IF NOT EXISTS char_count integer NOT NULL DEFAULT 0;
ALTER TABLE ai_documents ADD COLUMN IF NOT EXISTS page_count integer;
ALTER TABLE ai_documents ADD COLUMN IF NOT EXISTS quality jsonb NOT NULL DEFAULT '{}';
ALTER TABLE ai_chunks ADD COLUMN IF NOT EXISTS chunk_index integer NOT NULL DEFAULT 0;
ALTER TABLE ai_chunks ADD COLUMN IF NOT EXISTS page integer;
ALTER TABLE ai_chunks ADD COLUMN IF NOT EXISTS section text;
ALTER TABLE ai_chunks ADD COLUMN IF NOT EXISTS flagged boolean NOT NULL DEFAULT false;
ALTER TABLE ai_chunks ADD COLUMN IF NOT EXISTS tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', text)) STORED;
CREATE INDEX IF NOT EXISTS ai_chunks_document_idx ON ai_chunks(document_id);
CREATE INDEX IF NOT EXISTS ai_documents_owner_idx ON ai_documents(owner_id);
CREATE INDEX IF NOT EXISTS ai_chunks_tsv_idx ON ai_chunks USING gin(tsv);
-- The public product guide now lives in memory; earlier versions seeded it here.
DELETE FROM ai_documents WHERE owner_id = 'public-guide';
CREATE TABLE IF NOT EXISTS ep_workspaces (
 owner_id text PRIMARY KEY, revision integer NOT NULL CHECK(revision > 0),
 data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ep_provider_connections (
 owner_id text NOT NULL, provider text NOT NULL, ciphertext text,
 connection_id text, active boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
-- Same shape as migration 20261230090000: one account can keep several keys of one provider.
-- This also upgrades earlier local tables, which held one key per provider.
ALTER TABLE ep_provider_connections
 ALTER COLUMN ciphertext DROP NOT NULL,
 ADD COLUMN IF NOT EXISTS connection_id text,
 ADD COLUMN IF NOT EXISTS id uuid NOT NULL DEFAULT gen_random_uuid(),
 ADD COLUMN IF NOT EXISTS label text,
 ADD COLUMN IF NOT EXISTS account_name text,
 ADD COLUMN IF NOT EXISTS method text,
 ADD COLUMN IF NOT EXISTS connected_at timestamptz,
 ADD COLUMN IF NOT EXISTS last_success_at timestamptz,
 ADD COLUMN IF NOT EXISTS last_error jsonb;
ALTER TABLE ep_provider_connections
 ALTER COLUMN connected_at SET DEFAULT now(),
 DROP CONSTRAINT IF EXISTS ep_provider_connections_pkey,
 ADD CONSTRAINT ep_provider_connections_pkey PRIMARY KEY (id),
 DROP CONSTRAINT IF EXISTS ep_provider_connections_details_check,
 ADD CONSTRAINT ep_provider_connections_details_check CHECK (
  length(label) BETWEEN 1 AND 60 AND length(account_name) <= 120
  AND method IN ('key','sign-in') AND length(last_error::text) <= 800);
CREATE UNIQUE INDEX IF NOT EXISTS ep_provider_active ON ep_provider_connections(owner_id) WHERE active;
CREATE UNIQUE INDEX IF NOT EXISTS ep_provider_key ON ep_provider_connections(owner_id,provider,connection_id);
CREATE UNIQUE INDEX IF NOT EXISTS ep_provider_marker ON ep_provider_connections(owner_id,provider) WHERE ciphertext IS NULL;

`
export async function localDb() {
  if (config().hosted) throw new ApiError(503, 'LOCAL_STORE_DISABLED', 'Local storage is unavailable on serverless hosting.')
  localPromise ??= (async () => {
    const { PGlite: Pg } = await import('@electric-sql/pglite')
    await mkdir(dirname(config().localPath), { recursive: true })
    const pg = new Pg(config().localPath)
    await pg.exec(localSchema)
    return pg
  })().catch(error => { localPromise = undefined; throw error })
  return localPromise
}

/** Release scripts close PGlite so their process exits after validation. */
export async function closeLocalDb() {
  if (!localPromise) return
  const database = await localPromise
  localPromise = undefined
  await database.close()
}

export function userDb(identity: Identity, signal?: AbortSignal) {
  const c = config()
  if (!c.supabaseUrl || !c.supabaseKey) throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Supabase is not configured on the server.')
  return createClient(c.supabaseUrl, c.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: identity.token ? { Authorization: `Bearer ${identity.token}` } : {},
      fetch: (url, init) => {
        signal?.throwIfAborted()
        const signals = [AbortSignal.timeout(15000)]
        if (signal) signals.push(signal)
        if (init?.signal) signals.push(init.signal)
        return fetch(url, { ...init, signal: AbortSignal.any(signals) })
      },
    },
  })
}

export type IngestInput = { title: string; text: string; sourceType?: string; fileName?: string; course?: string; source?: {id:string;sha256:string;readAt:string;reference:import('./sources/contracts.js').SourceReference;truncated:boolean;url:string} }
export type IngestReport = { id: string; duplicate: boolean; chunks: number; searchMode: 'keyword'; quality: Quality; stages: Stage[]; pages: number; sections: number; flaggedChunks: number }

/** Clean → evaluate → chunk → index for PostgreSQL full-text search. No model runs during indexing. */
export async function ingest(identity: Identity, input: IngestInput, signal: AbortSignal): Promise<IngestReport> {
  const stages: Stage[] = []
  const timed = async <T>(name: string, fn: () => Promise<T> | T, detail: (value: T) => string) => { const started = performance.now(); const value = await fn(); stages.push({ name, ms: Math.round(performance.now() - started), detail: detail(value) }); return value }
  const { text } = await timed('clean', () => cleanText(input.text), r => `${r.text.length.toLocaleString()} characters after normalization.`)
  const pages = [...text.matchAll(/^\[\[(?:Page|Slide) (\d+)\]\]$/gm)].length
  const quality = await timed('evaluate', () => evaluateQuality(text), q => `Quality ${q.score}/100 (${q.grade}).`)
  if (quality.grade === 'unusable' || text.length < 40) throw new ApiError(422, 'NO_READABLE_TEXT', `This text is not usable for retrieval. ${quality.warnings[0] || ''}`.trim())
  const hash = createHash('sha256').update(`${input.title}\n${text}${input.source?'\n'+input.source.id:''}`).digest('hex')
  const documents = await listDocuments(identity)
  const existing = documents.find(d => d.content_hash === hash)
  if (existing) return { id: existing.id, duplicate: true, chunks: 0, searchMode: 'keyword', quality, stages, pages, sections: 0, flaggedChunks: 0 }
  if (documents.length >= MAX_DOCUMENTS) throw new ApiError(429, 'DOCUMENT_LIMIT', 'This knowledge library is limited to 50 documents. Delete unused documents first.')
  const chunks = await timed('chunk', () => chunkDocument(text), c => `${c.length} passages with page/section metadata (900-character window, 120 overlap).`)
  signal.throwIfAborted()
  const sourceType = input.sourceType || 'text', meta = { score: quality.score, grade: quality.grade, warnings: quality.warnings.slice(0, 6), words: quality.metrics.words, injectionFlagged: quality.injection.flagged, ...(input.course ? { course: input.course } : {}), ...(input.source?{source:input.source}:{}) }
  let id: string = randomUUID()
  await timed('index', async () => {
    if (config().database === 'local') {
      const pg = await localDb()
      await pg.transaction(async tx => {
        await tx.query('INSERT INTO ai_documents(id, owner_id, title, content_hash, search_method, source_type, file_name, char_count, page_count, quality) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [id, identity.id, input.title, hash, 'postgres-keyword-v1', sourceType, input.fileName || null, text.length, pages || null, JSON.stringify(meta)])
        for (const chunk of chunks) await tx.query('INSERT INTO ai_chunks(id, document_id, text, chunk_index, page, section, flagged) VALUES ($1,$2,$3,$4,$5,$6,$7)', [randomUUID(), id, chunk.text, chunk.index, chunk.page, chunk.section, chunk.flagged])
      })
    } else {
      const { data, error } = await userDb(identity).rpc('edupulse_ingest_document_v2', {
        doc: { title: input.title, content_hash: hash, search_method: 'postgres-keyword-v1', source_type: sourceType, file_name: input.fileName || null, char_count: text.length, page_count: pages || null, quality: meta },
        chunks: chunks.map(c => ({ text: c.text, chunk_index: c.index, page: c.page, section: c.section?.slice(0, 200) ?? null, flagged: c.flagged })),
      })
      if (error) throw new ApiError(503, 'DATABASE_WRITE_FAILED', 'Private knowledge could not be saved. Check the Supabase migration and connection.')
      id = String(data)
    }
  }, () => `Stored in ${config().database === 'local' ? 'local PGlite' : 'Supabase'} with PostgreSQL full-text search.`)
  return { id, duplicate: false, chunks: chunks.length, searchMode: 'keyword', quality, stages, pages, sections: new Set(chunks.map(c => c.section).filter(Boolean)).size, flaggedChunks: chunks.filter(c => c.flagged).length }
}

export type DocumentRow = { id: string; title: string; content_hash: string; created_at: string; source_type: string; file_name: string | null; char_count: number; page_count: number | null; quality: Record<string, unknown>; chunks: number }
export async function countLibraryDocuments(identity: Identity, signal?: AbortSignal): Promise<number> {
  signal?.throwIfAborted()
  if (config().database === 'local') {
    const { rows } = await (await localDb()).query<{ total: number }>(
      'SELECT count(*)::int AS total FROM ai_documents WHERE owner_id=$1', [identity.id])
    return rows[0]!.total
  }
  const { count, error } = await userDb(identity, signal).from('edupulse_ai_documents')
    .select('id', { count: 'exact', head: true }).eq('owner_id', identity.id)
  if (error || count === null) throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Private knowledge is unavailable. Check the Supabase connection and apply the AI migrations.')
  return count
}

export async function listDocuments(identity: Identity): Promise<DocumentRow[]> {
  if (config().database === 'local') {
    return (await (await localDb()).query<DocumentRow>(`SELECT d.id, d.title, d.content_hash, d.created_at, d.source_type, d.file_name, d.char_count, d.page_count, d.quality, count(c.id)::int AS chunks
      FROM ai_documents d LEFT JOIN ai_chunks c ON c.document_id=d.id WHERE d.owner_id=$1 GROUP BY d.id ORDER BY d.created_at DESC`, [identity.id])).rows
  }
  const { data, error } = await userDb(identity).from('edupulse_ai_documents').select('id,title,content_hash,created_at,source_type,file_name,char_count,page_count,quality,edupulse_ai_chunks(count)').order('created_at', { ascending: false }).limit(MAX_DOCUMENTS)
  if (error) throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Private knowledge is unavailable. Check the Supabase connection and apply the AI migrations.')
  return (data || []).map(({ edupulse_ai_chunks: count, ...row }: Record<string, unknown>) => ({ ...row, chunks: Number((count as { count: number }[] | undefined)?.[0]?.count || 0) }) as DocumentRow)
}

export async function deleteDocument(identity: Identity, id: string) {
  if (config().database === 'local') {
    await (await localDb()).query('DELETE FROM ai_documents WHERE id=$1 AND owner_id=$2', [id, identity.id])
  } else {
    const { error } = await userDb(identity).from('edupulse_ai_documents').delete().eq('id', id)
    if (error) throw new ApiError(503, 'DATABASE_WRITE_FAILED', 'The document could not be deleted.')
  }
}
