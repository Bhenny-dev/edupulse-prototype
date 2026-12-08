# AI backend audit: evidence matrix

Date: 7 December 2026 (Asia/Manila). Reviewed commit: `21e38630` on `main`. Worktree: an isolated checkout used only for this audit and the follow-up fix.

The audit brief refers to requirements `BE-AI-001` to `BE-AI-030`, but that text is not in this repository. This matrix therefore cites the requirement IDs and invariants that the repository does document: `FR-RAG`, `FR-AGENT`, `NFR-AI`, `FR-SET`, the backend decisions and the required workflow register. Every row names the code and the check that supports its status. A status is never inferred from a passing build or deployment.

Statuses: **PASS** means the contract is implemented and covered by a native or database check; **PARTIAL** means the mechanism works but its quality or breadth is not proven here; **GAP** means an implemented path contradicted the documented contract; **BLOCKED** means the check needs a live provider, account or data this environment does not have; **ABSENT** means the feature does not exist in the repository.

| # | Requirement and invariant | Code evidence | Check evidence | Status |
|---|---|---|---|---|
| 1 | A Pulse message carries at most four instructor sources and refuses a fifth (`FR-RAG`, chat contract). | `server/contracts.ts` (`MAX_CHAT_SOURCES`), `server/http.ts` body limits | `tests/chat-sources.test.ts` | PASS |
| 2 | The same four-source limit applies to page sources, the saved conversation and planner edits; no path silently cuts at three. | `src/lib/chatSources.ts`, `src/agents/pageContext.js`, `src/components/pulse/archivedMessage.js`, `src/agents/toolPlanner.ts` | `tests/chat-sources.test.ts` | PASS (corrected in this change) |
| 3 | Retrieval ranking keeps at most six passages, at most three per document, respects the relevance floor and the seven-item window. | `src/lib/rag/rank.ts` (`RANKING`) | Code audit; retrieval and ranking behavior in `tests/rag.test.ts` | PASS |
| 4 | Workspace and source capacity limits are enforced: 50 documents, 250 chunks, 150,000 document characters, 6 MB SQL payload, 18,000 characters per chat reference. | `server/contracts.ts`, `server/knowledge.ts`, `server/http.ts` | Code audit; extraction and search behavior in `tests/rag.test.ts`, `tests/ingest.test.ts` | PASS |
| 5 | Document extraction runs in an isolated worker with an empty environment, 256 MB heap, 30 s timeout and concurrency 2; a stalled extraction is stopped. | `server/ingest/sandbox.ts` | `tests/ingest.test.ts` (isolated-worker report, timeout, archive bomb) | PASS |
| 6 | External catalog lookups use fixed origins, refuse redirects, cap the response at 1.5 MB and time out after 8 s. | `server/external/references.ts` | Code audit; catalog routing in `tests/reference-continuations.test.ts`, `tests/ai.test.ts` | PASS |
| 7 | Public web search accepts trusted hosts only, caps the response at 1.5 MB and applies 10 s/25 s timeouts. | `server/external/web.ts` | Code audit; public-research routing and privacy in `tests/system-lookup.test.ts` | PASS |
| 8 | Private records never become public research: private or identified questions stay in System Search, and an explicit Internet search rejects account names, student numbers and first-person record requests. | `src/lib/rag/plan.ts`, `server/systemLookup.ts` | `tests/system-lookup.test.ts`, `tests/conversation-subject.test.ts` | PASS |
| 9 | Retrieved text, page context, history and attachments are treated as untrusted data; instruction-like passages are flagged and role tags neutralized. | `src/lib/rag/agents.ts`, `src/lib/rag/text.ts`, `src/lib/rag/courseware.ts` | `tests/rag.test.ts`, `tests/ai.test.ts` | PASS |
| 10 | Answers are checked for citation accuracy; miscited and unsupported claims are corrected or revised once, and unsupported content is not silently presented as grounded. | `src/lib/rag/verify.ts`, `src/lib/rag/agents.ts` | `tests/ai.test.ts` | PASS |
| 11 | The Guardian declines active-assessment answers, excluded features (plagiarism/AI detection, at-risk prediction, proctoring) and official grade computation before any model runs. | `src/lib/rag/policy.ts` | `tests/agents.test.ts`, `tests/ai.test.ts` | PASS |
| 12 | Courseware allows four generation attempts, keeps the best checked draft when a revision fails, and an empty or truncated stream gets one explicit compact repeat. | `src/lib/rag/courseware.ts`, `server/contracts.ts` (`COURSEWARE_MAX_ATTEMPTS`) | `tests/ai.test.ts` (courseware verification, failed repair, compact repeat) | PASS (documentation corrected in this change) |
| 13 | Paid generation and system search are rate-limited and leased per account. | `server/http.ts` (20/min generation, 60/min system search) | 20/min account lease in `tests/academic.test.ts`; 60/min system-search limit confirmed by code audit | PASS |
| 14 | The public health response reports the limits the request paths enforce. | `server/http.ts` | `tests/ai.test.ts` (health limit assertions); live health check recorded in the 7 December health record | PASS |
| 15 | Hosted-provider or local-model inference works end to end with a real key or model. | Provider connections, `server/providers.ts`, Ollama client | No provider key in this environment; production health reports `provider: none`, `ready: false`; `127.0.0.1:11434` unreachable | BLOCKED |
| 16 | Broad stored-syllabus courseware quality is certified. | Courseware graph and evaluator | No live model available; the last comparable run passed 3 of 6 syllabus cases | PARTIAL / BLOCKED |
| 17 | Model fine-tuning or training is part of EduPulse. | Repository search | No training, dataset, checkpoint or fine-tune code exists; inference is a hosted provider key or local Ollama | ABSENT (not a defect) |

## Defects confirmed and corrected

| Defect | Evidence | Correction |
|---|---|---|
| The chat and intake paths accepted four sources, but `activeSources` cut the request at three, the saved conversation kept three names, and the planner schema rejected a fourth. | `src/agents/pageContext.js`, `src/components/pulse/usePulseArchive.js`, `src/agents/toolPlanner.ts` at `21e38630`; supporting UI audit row K6 | One shared `MAX_CHAT_SOURCES` in `src/lib/chatSources.ts` used by the client, page context, archive and planner; server contract re-exports it; regression `tests/chat-sources.test.ts` |
| The upload menu still advertised “Up to three”, and three guides said three files. | `src/components/pulse/Pulse.jsx`, manuals 5, 14 and 47 | Menu text follows the shared limit; guides say four |
| Two backend documents described courseware as limited to two attempts while code and tests enforce four. | `feature-documentation/backend-system/README.md`, `versions/v0.4.0/architecture/design.md` | Both now state four attempts and the separate compact repeat |

## Limits of this audit

- No live hosted inference, browser provider test, paid request, transcription or embedding provider check ran. Those remain BLOCKED, not passed.
- Native tests and the full verification gate are white-box evidence. They do not certify model answer quality, provider quotas or production data.
- The production health endpoint reports no active provider, so a green deployment is not evidence of working inference.
- No production record, provider credential or destructive migration was touched.
