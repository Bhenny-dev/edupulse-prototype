-- Add hosted inference providers with documented free or evaluation API access.
-- Existing encrypted account connections and active-provider state are preserved.
ALTER TABLE public.edupulse_provider_connections
  DROP CONSTRAINT IF EXISTS edupulse_provider_connections_provider_check;

ALTER TABLE public.edupulse_provider_connections
  ADD CONSTRAINT edupulse_provider_connections_provider_check
  CHECK (provider IN (
    'gemini', 'openai', 'groq', 'anthropic', 'openrouter', 'huggingface',
    'deepseek', 'hermes', 'sambanova', 'cloudflare', 'cohere'
  ));
