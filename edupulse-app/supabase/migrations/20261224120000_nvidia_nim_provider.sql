-- Add NVIDIA NIM as a hosted, evaluation-only provider connection. Existing rows,
-- encryption, account ownership and row-level security remain unchanged.
ALTER TABLE public.edupulse_provider_connections
  DROP CONSTRAINT IF EXISTS edupulse_provider_connections_provider_check;

ALTER TABLE public.edupulse_provider_connections
  ADD CONSTRAINT edupulse_provider_connections_provider_check
  CHECK (provider IN (
    'gemini', 'openai', 'groq', 'anthropic', 'openrouter', 'huggingface',
    'deepseek', 'hermes', 'sambanova', 'cloudflare', 'cohere', 'cerebras', 'publicai', 'nvidia'
  ));
