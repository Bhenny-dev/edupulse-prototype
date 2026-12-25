export function config() {
  const hosted = Boolean(process.env.VERCEL)
  const database = process.env.AI_STORE || process.env.AI_VECTOR_STORE || (hosted ? 'supabase' : 'local')
  return {
    hosted,
    provider: process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : 'retrieval'),
    // Start new connections with a currently listed free-tier text model; account eligibility still varies.
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    // "local" uses PGlite on disk; "supabase" uses the hosted account-scoped store.
    database,
    // Keep the legacy default path so existing local databases are not orphaned.
    localPath: process.env.AI_DATA_DIR || process.env.AI_LOCAL_DATA_DIR || '.data/ai-pgvector',
    supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
    supabaseKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
    timeoutMs: Math.min(hosted ? 110000 : 600000, Math.max(5000, Number(process.env.AI_TIMEOUT_MS) || (hosted ? 110000 : 300000))),
  }
}
