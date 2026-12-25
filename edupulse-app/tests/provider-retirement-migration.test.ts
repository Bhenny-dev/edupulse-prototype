import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('provider and local-model retirement preserves old sources while switching new indexing to keywords', async () => {
  const db = new PGlite()
  try {
    // Treat old vector values as opaque stored data here. This migration test
    // checks retirement and retention, not pgvector's separate implementation.
    await db.exec(`CREATE SCHEMA extensions; CREATE DOMAIN extensions.vector AS text;
    CREATE TABLE public.edupulse_provider_connections (
      owner_id uuid NOT NULL,
      provider text NOT NULL CHECK (provider IN ('ollama','gemini','openai','groq','anthropic','openrouter','huggingface','deepseek','hermes')),
      ciphertext text,
      connection_id text,
      active boolean NOT NULL DEFAULT false
    );`)
    await db.exec(`CREATE TABLE public.edupulse_ai_documents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id uuid NOT NULL,
      title text NOT NULL,
      content_hash text NOT NULL,
      embedding_model text NOT NULL DEFAULT 'all-minilm-l6-v2-int8' CHECK (embedding_model IN ('all-minilm','all-minilm-l6-v2-int8'))
    );
    CREATE TABLE public.edupulse_ai_chunks (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      document_id uuid NOT NULL REFERENCES public.edupulse_ai_documents(id),
      text text NOT NULL,
      embedding extensions.vector NOT NULL
    );
    CREATE FUNCTION public.edupulse_match_chunks(extensions.vector, integer, double precision)
      RETURNS TABLE(id uuid) LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.edupulse_hybrid_chunks(extensions.vector, text[], integer, text, uuid[])
      RETURNS TABLE(text text) LANGUAGE sql AS $$ SELECT ''::text $$;`)
    await db.query('INSERT INTO public.edupulse_provider_connections(owner_id, provider, ciphertext) VALUES ($1, $2, $3), ($4, $5, $6)', [
      '11111111-1111-4111-8111-111111111111', 'ollama', 'old-encrypted-credential',
      '22222222-2222-4222-8222-222222222222', 'openai', 'retained-encrypted-credential',
    ])
    const oldDocument = (await db.query<{ id: string }>(`INSERT INTO public.edupulse_ai_documents(owner_id,title,content_hash) VALUES ($1,'Old source','${'c'.repeat(64)}') RETURNING id`, ['11111111-1111-4111-8111-111111111111'])).rows[0]!
    await db.query('INSERT INTO public.edupulse_ai_chunks(document_id,text,embedding) VALUES ($1,$2,$3::extensions.vector)', [oldDocument.id, 'Retained searchable source with its old vector data.', JSON.stringify([1, ...Array(383).fill(0)])])
    await db.exec(await readFile('supabase/migrations/20261213065108_retire_ollama_provider.sql', 'utf8'))
    await db.exec(await readFile('supabase/migrations/20261223090000_sambanova_cloudflare_cohere_providers.sql', 'utf8'))

    assert.deepEqual((await db.query<{ provider: string; ciphertext: string }>('SELECT provider, ciphertext FROM public.edupulse_provider_connections')).rows, [
      { provider: 'openai', ciphertext: 'retained-encrypted-credential' },
    ])
    await assert.rejects(
      db.query('INSERT INTO public.edupulse_provider_connections(owner_id, provider) VALUES ($1, $2)', ['33333333-3333-4333-8333-333333333333', 'ollama']),
      'the updated provider constraint rejects new Ollama rows',
    )
    const retiredSearch = await db.query<{ proname: string }>("SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('edupulse_match_chunks','edupulse_hybrid_chunks')")
    assert.deepEqual(retiredSearch.rows, [], 'legacy vector retrieval RPCs are removed while stored vectors remain')
    await db.query('INSERT INTO public.edupulse_provider_connections(owner_id, provider) VALUES ($1, $2)', ['33333333-3333-4333-8333-333333333333', 'gemini'])
    await db.query('INSERT INTO public.edupulse_provider_connections(owner_id, provider) VALUES ($1, $2), ($3, $4), ($5, $6)', [
      '44444444-4444-4444-8444-444444444444', 'sambanova', '55555555-5555-4555-8555-555555555555', 'cloudflare', '66666666-6666-4666-8666-666666666666', 'cohere',
    ])
    const document = (await db.query<{ id: string; search_method: string }>(`INSERT INTO public.edupulse_ai_documents(owner_id,title,content_hash) VALUES ($1,'New document','${'a'.repeat(64)}') RETURNING id,search_method`, ['11111111-1111-4111-8111-111111111111'])).rows[0]!
    assert.equal(document.search_method, 'postgres-keyword-v1')
    const oldSource = (await db.query<{ search_method: string }>('SELECT search_method FROM public.edupulse_ai_documents WHERE id=$1', [oldDocument.id])).rows[0]!
    assert.equal(oldSource.search_method, 'all-minilm-l6-v2-int8', 'renaming metadata preserves existing source records')
    await db.query('INSERT INTO public.edupulse_ai_chunks(document_id,text,embedding) VALUES ($1,$2,NULL)', [document.id, 'Indexed through keyword search'])
    const columns = await db.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='edupulse_ai_documents' AND column_name='embedding_model'")
    assert.equal(columns.rows.length, 0, 'new schema no longer exposes an embedding model field')
    const vectorData = await db.query<{ embedding: string }>('SELECT embedding::text FROM public.edupulse_ai_chunks WHERE document_id=$1', [oldDocument.id])
    assert.ok(vectorData.rows[0]?.embedding, 'retained legacy vector data is not deleted by the migration')
  } finally {
    await db.close()
  }
})
