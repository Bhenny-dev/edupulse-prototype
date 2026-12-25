-- Add Cerebras Shared Inference as an explicitly labelled one-time evaluation trial.
-- Keep every existing hosted connection provider in the same account-scoped constraint.
ALTER TABLE public.edupulse_provider_connections
  DROP CONSTRAINT IF EXISTS edupulse_provider_connections_provider_check;

ALTER TABLE public.edupulse_provider_connections
  ADD CONSTRAINT edupulse_provider_connections_provider_check
  CHECK (provider IN (
    'gemini', 'openai', 'groq', 'anthropic', 'openrouter', 'huggingface',
    'deepseek', 'hermes', 'sambanova', 'cloudflare', 'cohere', 'cerebras'
  ));
