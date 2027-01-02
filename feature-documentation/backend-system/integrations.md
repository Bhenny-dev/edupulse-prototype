# Open-source integrations considered

On 2026-10-04 we scanned GitHub for projects that could make the RAG pipeline and the agents more accurate or better governed, or save build time. Each candidate was measured against the specification:
* free, with no paid service (NFR-AI-01/02);
* runs where EduPulse runs: hosted text-generation providers, the browser UI, and deterministic server-side document extraction; no on-device AI inference;
* a permissive license and active maintenance;
* no excluded features: no plagiarism, integrity or AI-authorship scoring, and no at-risk prediction (NFR-AI-08);
* no user-facing retrieval tuning (NFR-USE-03).

Star counts and dates are from the GitHub API on the day of the scan.

## Adopted

| Project | What we use | Why |
| --- | --- | --- |
| [OpenTelemetry GenAI semantic conventions](https://github.com/open-telemetry/semantic-conventions-genai) (Apache-2.0, updated 2026-10-04) | Agent run records use `gen_ai.operation.name` = `invoke_agent` and `gen_ai.agent.name` (FR-AGENT-05) | A standard naming, with no dependency. A tracing tool such as Langfuse, Phoenix or Opik can later read EduPulse agent runs without a schema change. The conventions are still at *Development* stability, so EduPulse records only the stable core fields. |
| [deepset/prompt-injections](https://huggingface.co/datasets/deepset/prompt-injections) (Apache-2.0, 662 labelled rows) | Evaluation data for the document injection scanner (FR-RAG-03, FR-AGENT-06) | A public benchmark replaces guesswork. New patterns were designed on the training split, and the held-out test split showed recall rising from 3.3% to 18.3% (English rows: 4.3% to 23.9%). Precision stayed at 1.0, with no false flags in 155 paragraphs of real course documents. Details are in [session-generated/2026-10-04-agent-governance](../session-generated/2026-10-04-agent-governance/README.md). |
| [mozilla/pdf.js](https://github.com/mozilla/pdf.js) 6.4.299 (Apache-2.0; PDF.js and its JBIG2, JPEG 2000 and colour-profile decoders) | Deterministic extraction of selectable PDF text and rendering originals/previews | The application does not run OCR or load a recognition model. Image-only and textless PDFs are refused with guidance to provide a searchable copy. |
| [langchain-ai/langgraphjs](https://github.com/langchain-ai/langgraphjs) (MIT, 3.3k stars) and [langchainjs](https://github.com/langchain-ai/langchainjs) (MIT, 18k stars) | Already the agent framework | The Guardian is a new LangGraph node in the existing graph. No new framework was needed. |

## Deferred, with a path to adoption

| Project | Facts | Why not now | When to adopt |
| --- | --- | --- | --- |
| [langfuse/langfuse](https://github.com/langfuse/langfuse) | TypeScript, 35k stars, MIT core plus enterprise files, updated 2026-10-03 | Needs its own server stack (Postgres, ClickHouse, Redis), which is too heavy for an 8 GB development machine and a serverless deployment. The cloud tier would send prompts outside the institution. | When the college can self-host it. EduPulse’s OpenTelemetry-named records map directly. |
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | TypeScript, MIT, 25.7k stars, updated 2026-10-04 | Red-teaming needs a grader model and a large dependency tree. The Guardian is deterministic, so its labelled cases are tested directly in `npm test`. | For red-team sweeps, use an explicitly configured hosted grader in an optional `npx promptfoo` job; EduPulse no longer supports local Ollama generation. |
| [traceloop/openllmetry-js](https://github.com/traceloop/openllmetry-js) | TypeScript, Apache-2.0 | Exports OpenTelemetry spans to a collector, but EduPulse has no collector yet. | Together with Langfuse or Phoenix. |
| [huggingface/transformers.js](https://github.com/huggingface/transformers.js) with a prompt-injection classifier | JavaScript, Apache-2.0 | A DeBERTa classifier is roughly 200 MB or more, and slower than the pattern scanner on every passage. Indirect injection in documents is already neutralised before generation. | If measured false negatives in real uploads justify the cost. |

## Rejected

| Project | Reason |
| --- | --- |
| [protectai/llm-guard](https://github.com/protectai/llm-guard) | Archived (last push July 2026), and Python |
| [protectai/rebuff](https://github.com/protectai/rebuff) | Archived (last push August 2024) |
| [NVIDIA-NeMo/Guardrails](https://github.com/NVIDIA-NeMo/Guardrails), [guardrails-ai/guardrails](https://github.com/guardrails-ai/guardrails) | Python services: a second runtime beside Node.js, for rules EduPulse states more transparently in code |
| [data-privacy-stack/presidio](https://github.com/data-privacy-stack/presidio) | Python. PII detection is not a stated requirement, and redaction would also remove legitimate contact details from the product guide. |
| [arcjet/arcjet-js](https://github.com/arcjet/arcjet-js) | A cloud service: prompts would leave the system, contrary to NFR-AI-02 |
| [vibrantlabsai/ragas](https://github.com/vibrantlabsai/ragas), [confident-ai/deepeval](https://github.com/confident-ai/deepeval), [Arize-ai/phoenix](https://github.com/Arize-ai/phoenix) | Python. EduPulse already evaluates retrieval, abstention and verification with `npm run eval:rag` on real documents (FR-RAG-14). |

## Structure corrections made during the scan

* **One agent registry.** The agent list had been hard-coded in three places: the health API, the AI settings chips and the answer timeline colours. All three now read `src/lib/rag/registry.ts`, which also holds each agent’s job title, task and goal.
* **Appropriate use in code, not only in the prompt.** The Writer’s system prompt already asked the model not to answer students’ active assessment items. That depended on a model obeying an instruction. The Guardian now enforces it before any model runs.
* **The specification records the October 4 correction** ([REQUIREMENTS.md](../../edupulse-app/docs/REQUIREMENTS.md), section 1.8b). The system admin role was added without a requirement, and NFR-SEC-06/08 still ruled out its audit console.


## Page readers and explicit teaching attachments - 16 November 2026

The shared PageModal reuses ModalLayer for portal depth, keyboard handling and focus return. Role-specific readers keep existing fresh record lookup and bounded view IDs. TeachingAttachments now handles explicit file selection/save for owned draft readers, independent per-file download progress and visible failures. CourseTopicWeeks reuses uploadTeachingFile (4 MB, subject-scoped upload token, immutable Storage path, account-version check) and WorkspaceContext.commit; it rechecks the saved item, content and week, preserves the existing body/questions and returns checked content to Draft. A retry of a lost/conflicting workspace save reuses its in-memory upload receipt rather than uploading bytes again. Prepared syllabus authoring may save private drafts before activation; the server's approval/check/publication guards remain unchanged. No API contract, schema migration, Storage/RLS grant, enrollment or score is changed.
## Claude requests - 29 December 2026

`server/providers.ts` sends each Claude request with plain `fetch` to `https://api.anthropic.com/v1/messages`. There is no Anthropic package. The key is an API key from Claude Console, saved like every other provider key. A Claude subscription cannot be used here.

| Setting | Value | Why |
| --- | --- | --- |
| `max_tokens` | The visible answer plus 4,096: 5,696 for chat, 9,096 for structured drafts | Claude's thinking counts in the same limit |
| `output_config.effort` | `low` | A live drafting request has 98 seconds. An older model that refuses this setting is asked once more without it. |
| Not sent | `temperature`, `top_p`, `top_k`, `thinking`, a started answer | Current models refuse them, or need no value |

`server/anthropic.ts` turns a failure into one of the codes below. Model discovery uses the same function. Only fixed text leaves the server, because Claude's own message can contain account details. The one cause that has no code of its own is a spend limit the owner set, so that one is recognized by the start of its text.

| Claude's answer | Code (status) | What a drafting run does |
| --- | --- | --- |
| Stopped at `max_tokens` or at the context window | `INCOMPLETE_RESPONSE` (502) | Asks again for less |
| `refusal`, also when some text came with it | `RESPONSE_BLOCKED` (502) | Skips this topic and goes on |
| No text | `EMPTY_RESPONSE` (502) | Asks once more |
| Status 429 | `PROVIDER_QUOTA` (429) with a waiting time | Waits, then goes on |
| Status 529, or `overloaded_error` | `PROVIDER_UNAVAILABLE` (503) with a waiting time | Waits, then goes on |
| No credit, or a spend limit | `PROVIDER_CREDITS` (402) | Stops; saved drafts stay |
| Rejected key, model or workspace | `PROVIDER_AUTH`, `MODEL_NOT_AVAILABLE`, `PROVIDER_WORKSPACE_REQUIRED` (400) | Stops; saved drafts stay |

EduPulse never changes the model or the provider by itself after a failure. `tests/anthropic.test.ts` and `tests/topic-generation.test.ts` check these rules with synthetic replies. A real Claude request is not proven yet (G28, T28.4 and T28.5).

### Check a real key on this computer

Run `npm run ai:prove` in `edupulse-app`. It drafts one topic with your key, saves the teaching material and the assessment, reads them again and checks their sources. It uses the app's own client and API code and the time limit of the live site.

The key goes into `edupulse-app/.env.local`, which Git ignores. Add these lines yourself:

```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=your key
ANTHROPIC_MODEL=claude-sonnet-5-6
```

**This spends credit.** A run normally sends 3 requests, about $0.20 on Claude Sonnet 5.6. It sends more when the app refuses a draft and asks again. Nothing real is sent or changed: the course TEST101 and its reference are written for this check, and everything is saved in a new folder, `.data/ai-proof-<time>`. The live database is not used, whatever `.env.local` says. You can delete the folder afterwards.

| Exit code | What it prints |
| --- | --- |
| 0 | PASS, with the provider, model, requests, slowest request, tokens, estimated cost and how many sections and questions have a source |
| 1 | The step that failed and its error code from the table above, or `CHECK_FAILED` with the rule that was not met |
| 2 | No key or no model. Nothing was sent. |

A run passes when all of these are true:

- Both items were saved as drafts and record the provider and model that wrote them.
- At least half of the teaching material's sections have a passage from the reference.
- All 10 questions are there, and each has a passage from the saved teaching material.

The key and the raw answers are never printed. The code is `scripts/lib/prove-generation.ts`, and `tests/prove-generation.test.ts` checks it with a stand-in for Claude, which needs no key and costs nothing.

## Short outages of a provider - 30 December 2026

A server error (5xx) of a provider, or a connection to it that fails, returns `PROVIDER_UNAVAILABLE` with `retryAfterSeconds`: the time the provider names, else 15 (`OUTAGE_SECONDS` in `server/transport.ts`). A drafting run waits that long, and twice as long the second time. After that it keeps what is ready, marks the topic **Saved in part** and does not start the next one.

## Gemini requests - 30 December 2026

`server/gemini.ts` sends every request to a Gemini key with `fetch` and follows no redirect. The key travels in the `x-goog-api-key` header.

- Structured work (drafts, edits, practice) asks for `responseMimeType: application/json`. Without it, a lesson that quotes its source often came back as invalid JSON.
- `maxOutputTokens` is the answer's budget plus 4,096, because Google counts the thinking in the same limit.
- `thinkingLevel` is `low` for 3.8 Flash and `minimal` for 3.6 Flash and 3.5 Flash-Lite. Other models keep their own default. If Google refuses the setting, the request is sent once more without it.
- Parts that Google marks as thoughts are left out.

| Google's answer | Code (status) | What a run does |
|---|---|---|
| `MAX_TOKENS` | `INCOMPLETE_RESPONSE` (502) | Asks for less at a time |
| `SAFETY`, `RECITATION`, `BLOCKLIST`, `PROHIBITED_CONTENT`, `SPII`, or a blocked prompt | `RESPONSE_BLOCKED` (502) | Skips this topic and goes on |
| No text | `EMPTY_RESPONSE` (502) | Asks for less at a time |
| 429 for the day | `PROVIDER_DAILY_LIMIT` (429) | Stops; the same button continues later or with another key |
| 429 with `limit: 0` | `MODEL_NOT_AVAILABLE` (400) | Stops |
| Any other 429 | `PROVIDER_QUOTA` (429) with the seconds Google names, 5 to 60 | Waits, at most twice |

Google counts requests per project, and the day ends at midnight in California: 4:00 PM in the Philippines, or 3:00 PM during daylight saving time there.

Every refused writing attempt leaves a `courseware_validation_failed` line in the server log with its number and reason, never the text.

## Saved keys, 29 December 2026

An account can keep up to 10 keys of each provider and has one key in use. `server/providerStore.ts` reads and writes them, and `server/domains/providerKeys.ts` runs the commands below. The table is described in [supabase.md](supabase.md#several-keys-per-provider-29-december-2026).

| Request to `/api/ai?action=providers` | What it does |
| --- | --- |
| `GET` | Asks the provider for the models of the key in use, then lists every saved key |
| `GET` with `&saved=true` | Lists every saved key and the saved models of the key in use, without asking the provider. The key lists in the chat and in **Generate drafts** open with it |
| `GET` with `&connection=<id>` | Gives the saved model list of one key, also when it is not in use |
| `POST {operation:'use', connectionId}` | Puts that key in use |
| `POST {operation:'describe', connectionId, label, accountName}` | Renames it |
| `POST {provider, apiKey, label?, accountName?}` | Checks a new key, adds it and puts it in use. A key that is already saved keeps its model, name and history |
| `POST {provider, connectionId, apiKey}` | Replaces the secret of a saved key. If the provider refuses the new one, nothing changes |
| `POST {provider, connectionId, model}` | Changes the model of a saved key |
| `POST {provider}` or `{provider, model}` | Sent by pages opened before this release. Uses that provider's key in use, or else the one that worked last |
| `DELETE` with `&connection=<id>` | Disconnects one key. `&provider=<name>` disconnects every key of a provider |

The provider is asked only when a new secret must be checked or the saved model list cannot answer. Switching keys therefore costs no request.

Each saved key is listed with its ID, provider, model, name, account, how and when it was connected, its last four characters, its last success, its last problem and whether it can still be read. The key itself never leaves the server.

- **Use.** After a chat answer, a draft, a Pulse action, a practice set or a generation check, `recordUse` notes the success or the problem on the key's own row. It writes a success at most once a minute and never rewrites the encrypted record.
- **Verified.** A key counts as verified from its last success. That ends when its secret, model or workspace changes, when a problem with the key is noted, or when a newer model list no longer holds the model. A limit (`PROVIDER_QUOTA`) or an outage (`PROVIDER_UNAVAILABLE`) does not end it.
- **Failure.** A failing key stays in use, and its error starts with its name: "Claude key 2: …". EduPulse never switches to another key or model by itself. The chat, its drafting card and **Generate drafts** offer **Switch key**, which sends `{operation:'use'}` for the key that the person picks.
- **Slow requests.** A request that was still running cannot overwrite a later change or bring back a disconnected key.
- **Guests.** A guest's only key stays in its protected cookie, without a name or history. A signed-in account's key is not put in a cookie.

| Error | Meaning |
| --- | --- |
| `KEY_NOT_FOUND` (404) | The key was disconnected. The list needs a refresh. |
| `KEY_LIMIT` (409) | This provider already has 10 saved keys. |
| `KEY_UNREADABLE` (409) | The saved record can no longer be decrypted. Replace the key, or use another one. |

`tests/provider-store.test.ts` checks these rules with synthetic keys and a synthetic Claude service.

## Changes to written items keep a source, 30 December 2026

`POST /api/ai?action=operator` can change named questions or sections and give each one its source. Two optional fields ask for it. Without them the route works as before.

| Field | Content |
|---|---|
| `change` | `command` (`rewrite` or `add`), `list` (`questions` or `sections`), `targets` as positions from 0, and optionally `insertAt`, `count` and `part: 'explanation'`. One request rewrites at most 12 questions or 6 sections, or adds at most 3 sections. New questions come from the assessment writer instead. |
| `grounding` | For questions, up to 18,000 characters of the covered teaching text with their locations. For sections, the syllabus references with the topic and its outcomes; the server finds the passages. |

- The model quotes its source for every item. EduPulse looks the quotation up in the grounding text, removes it from the item and returns it in `passages`.
- A changed question without an exact quotation that supports it is asked for once more. Then the request ends with `SOURCE_MISMATCH` (422) and nothing changes.
- A question that should be harder but keeps its right answer is asked for once more too. The first valid change is kept, so the second request can only improve it; if the answer stays the same, a note says so.
- A changed section without a quotation is kept, and the reply notes "Section 2 has no source passage. Check it yourself."
- A change of the explanation alone returns no passage. The app keeps the passage the question already had.
- With `grounding`, the request may hold 48,000 characters of context and the reply 8,000 tokens.

`tests/grounded-changes.test.ts` checks these rules with synthetic replies.
