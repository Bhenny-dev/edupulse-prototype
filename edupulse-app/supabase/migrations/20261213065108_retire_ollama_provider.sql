-- EduPulse generation now uses hosted provider connections. Remove saved Ollama
-- credentials before tightening the accepted provider set.
DELETE FROM public.edupulse_provider_connections WHERE provider = 'ollama';

ALTER TABLE public.edupulse_provider_connections
  DROP CONSTRAINT IF EXISTS edupulse_provider_connections_provider_check;

ALTER TABLE public.edupulse_provider_connections
  ADD CONSTRAINT edupulse_provider_connections_provider_check
  CHECK (provider IN ('gemini','openai','groq','anthropic','openrouter','huggingface','deepseek','hermes'));

-- Retire the historical vector search endpoints. Stored vectors remain available
-- as historical source data, but no application RPC may retrieve them.
DROP FUNCTION IF EXISTS public.edupulse_match_chunks(extensions.vector, integer, double precision);
DROP FUNCTION IF EXISTS public.edupulse_hybrid_chunks(extensions.vector, text[], integer, text, uuid[]);

-- Rename the retrieval metadata without discarding historical values.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'edupulse_ai_documents' AND column_name = 'embedding_model'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'edupulse_ai_documents' AND column_name = 'search_method'
  ) THEN
    ALTER TABLE public.edupulse_ai_documents RENAME COLUMN embedding_model TO search_method;
  END IF;
END $$;

ALTER TABLE public.edupulse_ai_documents
  ALTER COLUMN search_method SET DEFAULT 'postgres-keyword-v1',
  DROP CONSTRAINT IF EXISTS edupulse_ai_documents_embedding_model_check,
  DROP CONSTRAINT IF EXISTS edupulse_ai_documents_search_method_check,
  ADD CONSTRAINT edupulse_ai_documents_search_method_check
    CHECK (search_method IN ('all-minilm', 'all-minilm-l6-v2-int8', 'keyword-v1', 'postgres-keyword-v1'));

ALTER TABLE public.edupulse_ai_chunks
  ALTER COLUMN embedding DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.edupulse_ingest_document_v2(doc jsonb, chunks jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE doc_id uuid; chunk jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  IF jsonb_typeof(doc) <> 'object' OR jsonb_typeof(chunks) <> 'array' OR jsonb_array_length(chunks) NOT BETWEEN 1 AND 250 OR octet_length(chunks::text) > 6000000 THEN
    RAISE EXCEPTION 'Invalid document' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  SELECT id INTO doc_id FROM public.edupulse_ai_documents WHERE owner_id = auth.uid() AND content_hash = doc->>'content_hash';
  IF doc_id IS NOT NULL THEN RETURN doc_id; END IF;
  IF (SELECT count(*) FROM public.edupulse_ai_documents WHERE owner_id = auth.uid()) >= 50 THEN RAISE EXCEPTION 'Document quota exceeded' USING ERRCODE = '53400'; END IF;
  INSERT INTO public.edupulse_ai_documents(title, content_hash, search_method, source_type, file_name, char_count, page_count, quality)
  VALUES (doc->>'title', doc->>'content_hash', coalesce(doc->>'search_method', 'postgres-keyword-v1'), coalesce(doc->>'source_type', 'text'), doc->>'file_name',
    coalesce((doc->>'char_count')::int, 0), (doc->>'page_count')::int, coalesce(doc->'quality', '{}'::jsonb))
  RETURNING id INTO doc_id;
  FOR chunk IN SELECT * FROM jsonb_array_elements(chunks) LOOP
    INSERT INTO public.edupulse_ai_chunks(document_id, text, embedding, chunk_index, page, section, flagged)
    VALUES (doc_id, chunk->>'text', NULL, coalesce((chunk->>'chunk_index')::int, 0),
      (chunk->>'page')::int, chunk->>'section', coalesce((chunk->>'flagged')::boolean, false));
  END LOOP;
  RETURN doc_id;
END;
$$;
