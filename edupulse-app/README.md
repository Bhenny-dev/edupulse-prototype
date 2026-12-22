# EduPulse 0.4.0

React/Vite academic workflow prototype with an agentic RAG assistant (Pulse): LangChain/LangGraph named agents, hosted AI generation, PostgreSQL full-text retrieval and deterministic lexical ranking, sandboxed extraction of searchable documents, and accurate drag-and-drop guidance. No AI model runs on the device.

```powershell
npm ci
npm run dev
```

Open http://127.0.0.1:5173 and choose a preview persona for local testing. Hosted sign-in requires a Supabase account with a trusted `app_metadata.role` of `admin`, `instructor`, or `student`. Only `riverabenlor461@gmail.com` may hold the admin role and switch between the three views. Switching views retains that admin account and its own AI connection; it does not impersonate another account.

Every signed-in account connects its own OpenAI or other provider key in Settings → AI & Knowledge. The hosted server never lends a shared provider key to another user. The key is encrypted in an account-bound, HttpOnly cookie for up to seven days. `AI_CONNECTION_SECRET` must be set on the hosted API. OpenAI API keys are separate from ChatGPT subscriptions.

The instructor and student prototype login IDs are `edupulse.instructor@example.com` and `edupulse.student@example.com`; these are login identifiers, not working mailboxes. Provision them with `node --env-file=.env.local scripts/provision-roles.mjs --apply` after adding a server-only `SUPABASE_SECRET_KEY` locally. The script creates random passwords, verifies both email/password logins, and prints the credentials once. Never put a Supabase secret key in a `VITE_` variable. The admin uses Google sign-in; enable the Google provider in Supabase and configure its OAuth client before that button becomes active.

In Settings → AI & Knowledge, drop real PDF, DOCX, PPTX, HTML, TXT, Markdown or CSV files, review the extracted text and index it. Ask Pulse questions, compare two documents, or ask for references; drag Pulse onto any field, card or section for focused guidance. Courseware drafts show an automatic outline-coverage check and stay drafts until an instructor reviews them.

| Command | Purpose |
| --- | --- |
| `npm run verify` | Documentation, lint, typechecks, tests, build and deployment checks |
| `npm run test:browser` | Desktop and mobile browser workflows (`npx playwright install chromium` once). Each run uses a temporary synthetic app store unless `PW_DATA_DIR` is explicitly set. |
| `npm run eval:rag` | Retrieval, abstention, verifier and agent evaluation on a synthetic academic workflow corpus; no AI model inference |
| `npm run build && npm run snapshots` | Regenerates the documentation snapshots from the production build |

Educational generation uses a connected hosted provider: Gemini, Groq, OpenRouter, Hugging Face, OpenAI, Anthropic, DeepSeek or Hermes. No Ollama runtime, browser model, local OCR, local embedding model or local reranker is used. Searchable documents are extracted by deterministic parsers; image attachments and PDFs without selectable text need a searchable copy. Without a connected provider, system search and keyword retrieval replies remain available.

Apply every migration in `supabase/migrations` (v0.4.0 adds `20261001090000_agentic_rag.sql`) before using the hosted private library.

Documentation: [System Manual](../feature-documentation/system-manual/README.md) · [System Walkthrough](../feature-documentation/system-walkthrough/README.md) · [Backend System](../feature-documentation/backend-system/README.md) · [v0.4.0 release record](../feature-documentation/versions/v0.4.0/README.md) · [results and discussion](../feature-documentation/session-generated/2026-10-02-agentic-rag/results-and-discussion.md) · [runbook](../feature-documentation/versions/v0.4.0/operations/runbook.md) · [feature history](../feature-documentation/README.md) · [execution plan](../feature-documentation/WORKPLAN.md).
