# Supabase configuration

## Hosted provider access migrations ? 25 December 2026

The clean review worktree at pushed `main` commit `961a9f2a` (`edupulse-prototype` repository) was used for the linked database review. `supabase db push --linked --dry-run` reported exactly these four migrations, matching the four migration files added by the reviewed commit:

- `20261223090000_sambanova_cloudflare_cohere_providers.sql`
- `20261224100000_cerebras_provider.sql`
- `20261224110000_publicai_provider.sql`
- `20261224120000_nvidia_nim_provider.sql`

After confirming the review worktree was clean and the pending list matched the committed files exactly, `supabase db push --linked --yes` applied all four successfully. These schema-only changes expand the provider constraint; they did not write provider credentials or academic records. Provider account eligibility and live generation remain unverified by synthetic browser fixtures. The matching Vercel production deployment and Ready check are recorded separately in [`vercel.md`](vercel.md).

## On-device inference retirement — 12 December 2026

EduPulse no longer runs OCR, embedding or semantic-reranking models. Searchable document text is extracted deterministically, and active private-source search uses PostgreSQL full-text/keyword matching. Older migrations, nullable embedding columns, the vector extension and historical rows remain documented for compatibility; this application does not produce, refresh or query those vectors. The forward `20261213065108_retire_ollama_provider.sql` migration retires saved Ollama credentials/provider values and legacy vector-search RPCs, not retained source/vector records. It was applied after the full linked dry-run list matched the single migration in pushed commit `bf5fe664`.

## Private teaching attachments - 14 November 2026

Migration `20261114100000_private_teaching_files.sql` adds the private `edupulse-teaching-files` Storage bucket with a 4,000,000-byte object limit and no MIME whitelist. Existing workspace JSON stores only attachment name/path/size/MIME references; binary payloads are uploaded separately. The ordinary 3 MB workspace and 750 KB approved-syllabus attachment limits are not raised.

`POST /api/ai?action=teaching-files` validates the actual signed-in account and any effective instructor support subject before upload signing. It requires an accessible unsuspended syllabus and an exact current Dean load for that subject/course. Paths are server-created `<subject-uuid>/<random-uuid>/<sanitized-name>`. The actual account JWT creates a non-upsert signed-upload token, and the browser sends the original bytes through `uploadToSignedUrl`. A second session-version check rejects a late result after an account change. No service-role key or saved signed URL is exposed to the browser.

Storage INSERT permits the current instructor's own first path folder or a verified current Admin. SELECT permits the owner instructor/Admin, or a current RLS-visible active publication that contains the exact attachment path and whose instructor matches that first folder. The publication policy supplies the student release/current enrollment/course boundaries. An unrelated instructor cannot publish a guessed path to expose someone else's private file. A fresh 60-second download URL is signed only after Storage SELECT authority succeeds, with an attachment filename; there is no public-bucket URL or executable embedded-file preview.

No Storage UPDATE or DELETE policy is added. Original objects cannot be replaced behind a released publication version, and unattached objects remain private. Removing or withdrawing the publication removes the learner's fresh-signing authority; an already issued signed URL retains its short remaining lifetime. Suspension/account role changes remain checked by the existing live role helper. The new migration does not modify assessment scores, memberships, provider credentials or business records.

Native database tests exercise private bucket configuration, own-folder insertion, cross-instructor denial, future release, enrolled release, membership suspension, mismatched publication ownership and immutable object policy. The release validation records hosted application and signed-transfer checks separately; no claim of a hosted migration or transfer is made solely from a local test. [User guide](../system-manual/44-instructor-course-workspace/README.md#add-teaching-content).

## Private Pulse history and memory — 25 October 2026

Migration `20261024163740_pulse_conversations.sql` adds `edupulse_pulse_threads`, `edupulse_pulse_messages`, `edupulse_pulse_memories`, and `edupulse_pulse_preferences`. All use owner RLS with `(select auth.uid())`; anonymous grants are revoked. Messages are immutable (select/insert/delete only), idempotent by UUID, ordered by a database sequence, and linked to the owner/thread with a composite foreign key. Source-derived memories use a matching owner/message foreign key and cascade when the message or account is deleted.

Follow-up migration `20261024213422_pulse_history_privileges.sql` explicitly revokes Supabase default table privileges before granting only the supported operations. Hosted validation exposed that an additive GRANT alone left UPDATE available; the correction was applied and immutable transcript checks then passed.

Indexes cover owner/thread ordering and full-text transcript search. `edupulse_recall_pulse` is security-invoker, restricts the caller and optionally excludes the active thread, ranks bounded topic matches and returns at most five excerpts. A security-invoker trigger serializes account capacity checks: 100 threads, 500 messages per thread, 100 memories. The local PGlite counterpart uses matching owner filters and limits. Latest-chat reads return at most 100 messages; stored older messages remain available to recall. History does not bypass academic role/course RLS. A full 500-message thread returns `CONVERSATION_FULL`; the client retains the unsaved batch and starts a continuation thread. Account-wide capacity errors remain visible until old history is deleted.

The migration was applied through the explicitly linked CLI after local PostgreSQL RLS, quota, provenance and immutability tests passed. The connector still rejects advisor access for this project; this is not an advisor pass. See the [agent-tools release validation](../versions/2026-10-25-pulse-agent-tools/validation/results.md) for hosted verification.

## October 24 compatible academic projection

The owner accepted the written role scope in [ADR-001](decisions/001-role-and-approval-boundaries.md). Four additive migrations introduce `edupulse_courses`, `edupulse_enrollments`, `edupulse_publications`, `edupulse_attempts`, `edupulse_material_access`, private assessment keys and shared AI request leases. The migrations were applied to the existing EduPulse project through the explicitly linked CLI after local SQL/RLS regression tests; the connector lacked permission for this project.

The owner-scoped JSONB workspace and its revision check remain the authoring source. A narrow trigger projects instructor/admin-owned confirmed data; normal saves project their confirmed contents. Dashboard entry, reload and manual refresh only read the projection; they never replay legacy synchronization writes. There is no mass backfill or replacement of historical evidence. Active approved syllabi and a previously saved checked draft with unchanged content/type/week/syllabus are required for publication. Unpublishing revokes student publication access; attempts/material-open evidence remains retained. The original workspace still supports export, and the authenticated view can **Export authorized records** as JSON.

Database RLS allows instructors to read owned courses/results, students to read their matching-email enrollments and active published material plus their own attempts, Dean to read college academic records, and Associate Dean to read course/delivery/roster data without scores. This project represents one institution/college; no cross-project or tenant-sharing policy is inferred. Academic role checks read current trusted `auth.users.raw_app_meta_data`, so deletion or role reassignment cannot preserve academic privileges through an old JWT. Editable user metadata does not grant access.

Published assessment content strips correct answers and explanations. Keys are in `edupulse_private.assessment_keys` with no authenticated table read. A private, bounded grading command checks actual identity, enrollment, publication state and source version, accepts only objective responses, computes raw points, and saves one attempt per student/publication/version. A repeated submission returns the same saved attempt. No institutional grade formula is calculated. Material-open commands are similarly scoped and idempotent.

Public academic tables grant SELECT only; writes go through the compatible workspace projection or the narrow command. The private definer functions have an empty search path, explicit identity/resource checks and restricted EXECUTE. Raw insert/update attempts are denied. `tests/academic.test.ts` covers direct Data API-equivalent RLS, answer-key secrecy, stale-role revocation, publication guards, duplicate submission and shared leases. Six real temporary accounts were also used against cloud Auth/API/database; their records are synthetic, not institutional evidence.

Authenticated hosted AI requests use an atomic account lease: one active operation, 20 starts/minute, 130-second lease expiry, and token-matched release. A failed shared limiter fails closed; guests/local preview retain the existing per-instance safeguards. This is a per-account guard, not a global paid-provider spend guarantee.

The shared-record API currently bounds each table response to 1,000 authorized rows; this is a limited pilot view, not an institution-scale analytics claim. The Supabase security advisor reported no errors after migration, with one pre-existing warning: leaked-password protection is disabled. Enabling that Auth setting is separate from the RLS/code changes and may depend on project plan. [Supabase password protection documentation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

**Project:** EduPulse System (`xyziepdkdvvuhgkymooo`) · **Verified live:** 2026-10-04 through the Supabase connector and hosted application.

## Migrations applied

| Version | Name | Adds |
| --- | --- | --- |
| 20260913112259 | `connected_ai` | Private AI library: `edupulse_ai_documents`, `edupulse_ai_chunks`, pgvector, owner policies, ingest and match functions |
| 20260915042129 | `persistent_workspace` | `edupulse_workspaces` with revision-checked saves (`edupulse_save_workspace`) |
| 20260915100411 | `workspace_policy_initplan` | Rewrites workspace policies so `auth.uid()` is evaluated once per query |
| 20261001090000 | `agentic_rag` | 384-d MiniLM embeddings, generated full-text column `fts` with a GIN index, `edupulse_ingest_document_v2` (pages, sections, extraction metadata) and `edupulse_hybrid_chunks` (vector + keyword search for the Researchers) |
| 20261004054136 | `system_admin_audit_roles` | Five distinct roles, academic workspace access, admin-only account and audit overview, activity audit table |
| 20261004073000 | `agent_runs_tracking` | Agent run records: `edupulse_agent_runs`, the gated `edupulse_admin_agent_activity` and the helper `edupulse_private.is_system_admin()` |
| 20261024064532 | `academic_projection` | Courses, confirmed enrollments, sanitized publications, private assessment keys, attempts/material opens, current-role RLS and bounded commands |
| 20261024065254 | `request_leases` | Atomic authenticated AI concurrency/rate leases across hosted instances |
| 20261024071459 | `academic_record_labels` | Retained student email labels for authorized result views |
| 20261024073036 | `academic_lint_cleanup` | Remove a redundant grading loop variable; linked SQL lint passes |
| 20261213065108 | `retire_ollama_provider` | Delete saved Ollama provider rows, constrain hosted-provider values, remove historical vector-search RPCs and make new ingestion keyword-only while retaining legacy vector records |

The SQL files are in `edupulse-app/supabase/migrations/`. Apply new ones in order with `supabase db push` or the SQL Editor, then run both advisors.

## Tables (schema `public`)

| Table | Row-level security | Policies | Notes |
| --- | --- | --- | --- |
| `edupulse_ai_documents` | enabled | `documents_owner` (ALL, `authenticated`, own rows only) | Unique per owner/content hash. `search_method` records current PostgreSQL keyword indexing; old model labels are retained as historical metadata. |
| `edupulse_ai_chunks` | enabled | `chunks_owner` (ALL, `authenticated`, own rows only) | `embedding vector(384)` is legacy nullable data; current ingestion stores no vectors. Generated `fts` supports PostgreSQL full-text/keyword retrieval. |
| `edupulse_workspaces` | enabled | `workspace_read`, `workspace_insert`, `workspace_update` (`authenticated`) | One row per owner; there is no delete policy |
| `edupulse_audit_events` | enabled | `audit_self_insert` (`authenticated`) | Signed-in users can append their own activity; only the system admin overview can read it |
| `edupulse_agent_runs` | enabled | `agent_runs_self_insert` (`authenticated`, own rows under the assigned role) | One row per Pulse or courseware run by a signed-in account: workflow, task, outcome, rule, provider, model, duration, counts and per-agent goal results (OpenTelemetry names). No prompt, answer or document text. No one can read rows directly; only the admin function aggregates them. |

The document and workspace tables held 0 rows at the earlier verification, which is also why the performance advisor reported the search indexes as unused. Audit rows appear as people use the updated application.

## Indexes

| Index | Type | Used for |
| --- | --- | --- |
| `edupulse_chunks_vector_idx` | HNSW, `vector_cosine_ops` | Legacy index retained for compatibility; the application does not run vector search |
| `edupulse_chunks_fts_idx` | GIN on `fts` | Keyword (full-text) search |
| `edupulse_chunks_document_idx` | B-tree on `document_id` | Scoping a search to selected documents; cascading deletes |
| `edupulse_ai_documents_owner_id_content_hash_key` | B-tree, unique | Duplicate upload detection |

## Database functions

| Function | Security | `search_path` | `anon` can run | `authenticated` can run |
| --- | --- | --- | --- | --- |
| `edupulse_hybrid_chunks` | INVOKER | empty | no | yes |
| `edupulse_ingest_document_v2` | INVOKER | empty | no | yes |
| `edupulse_ingest_document` (v0.1, kept for compatibility) | INVOKER | empty | no | yes |
| `edupulse_match_chunks` (v0.1) | INVOKER | empty | no | yes |
| `edupulse_save_workspace` | INVOKER | empty | no | yes |
| `edupulse_admin_overview` | INVOKER wrapper around a gated private function | empty | no | yes, but only the verified Google system admin receives data |
| `edupulse_admin_agent_activity` | INVOKER wrapper around a gated private function | empty | no | yes, but only the verified Google system admin receives data: totals, results per agent, declines by rule and the 30 latest runs by role (never by person) |

AI functions and academic read wrappers run with the caller's rights, so row-level security decides which rows each account can read. The baseline academic command RPCs listed below use SECURITY DEFINER with explicit live-role, ownership and enrollment checks and restricted execute grants. The admin overview uses a private elevated function that checks the live Auth identity, one of the two designated addresses, confirmation/ban status, a linked Google identity and the live admin role before returning a limited account roster and audit records. It does not return either admin's email.

## Extensions in use

`vector` 0.8.2 (pgvector, schema `extensions`), `pgcrypto` 1.3, `uuid-ossp` 1.1, `pg_stat_statements` 1.11, `supabase_vault` 0.3.1.

## Advisors (2026-10-04)

* **Security:** leaked-password protection is disabled in the Auth project settings. The new admin migration introduced no other advisor findings.
* **Performance:** the audit actor foreign key has its own index. Existing informational unused-index notices remain for the empty document search tables.

## Authentication and keys

* Users sign in with Supabase Auth: email and password for provisioned Dean, Associate Dean, Instructor and Student accounts; Google for the system admin. The five roles (`admin`, `dean`, `associate_dean`, `instructor`, `student`) are read from `app_metadata.role`, which users cannot edit themselves.
* An account with no role, or any other value, is refused (`403 ROLE_NOT_ASSIGNED`), both by the API and at sign-in.
* `admin` is accepted only for the two explicitly designated accounts with a linked Google identity. Either account can switch among all five views while retaining admin identity and a persistent Admin control. Other accounts cannot switch views.
* The initial 2026-10-04 setup created one email account per academic role (Dean, Associate Dean, Instructor, Student), each using a role-named login ID and a password the owner chose. Each was verified by signing in to the live API under its own role. The login IDs and passwords are held by the owner and are never stored in this repository. `edupulse-app/scripts/provision-roles.mjs` only creates new accounts with random passwords; it does not reset existing ones.
* The browser uses the **publishable** key (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). The AI API verifies the user's JWT and queries the database **as that user**, so row-level security applies. The `admin-accounts` Edge Function uses server-only admin credentials after verifying the caller's live Google admin identity to create email users and change their roles. No secret key is sent to the browser.
* The system console probes Supabase identity, Google provider configuration, the admin audit query and the Pulse API. EduPulse activity events record success or failure for instrumented app actions. Supabase Auth audit database storage is enabled for Auth events, though native Auth rows may arrive with a delay. Client-recorded events are operational signals rather than a tamper-proof security log.

## Workspace save repair, 7 November 2026

Migration `20261107050829_safe_workspace_roster_refresh` replaces only the existing private roster-refresh function. A signed hosted canary reproduced HTTP 503/`WORKSPACE_UNAVAILABLE`; direct RPCs using both publishable and owner-authorized legacy compatibility keys returned SQLSTATE `21000`, "UPDATE requires a WHERE clause". The `authenticator` role preloads `safeupdate`, while earlier Management-API seed transactions did not run through that connection configuration. The offending block-summary update had no outer condition.

The replacement computes ordered block summaries and updates matched course IDs only when the stored summary differs. It preserves shared imported assignment behavior, instructor-selected enrollments, empty-block cleanup, role checks and existing private execution restrictions. No safety extension is disabled, and no new elevated endpoint or grant is introduced. A regression checks reassignment, withdrawn students, stale summaries, unchanged-row avoidance and denied direct authenticated execution.

After application, the production API passed checked-save, publication, enrolled-material access, private-key exclusion, scored submission, retry idempotency and role isolation with six synthetic Auth accounts. Cleanup removes their notices/events first and students before instructors, respecting retained foreign keys; all six accounts and synthetic activity were deleted. The follow-up aggregate read still reports 288 real enrollments, 96 instructor items, 2,286 official profiles and zero publications, attempts or opens. The owner explicitly authorized the temporary legacy-key audit because CLI modern-secret output was redacted. No production credential was replaced. [Validation](../versions/2026-11-07-it-course-seed/validation/results.md#hosted-role-check-status) separates this signed test from UI fixtures and actual student work.

## Dashboard pages to capture for the report

The connector cannot take screenshots of the Supabase dashboard. If the report needs them, capture these pages manually:

1. *Database → Migrations* (the versions above).
2. *Database → Tables* with RLS shown as enabled.
3. *Authentication → Policies* for the four tables.
4. *Database → Functions* (academic invoker functions and the gated admin overview).
5. *Authentication → Audit Logs* (database storage enabled).
6. *Advisors → Security Advisor* (leaked-password protection setting).

The fourth migration, `20261024073036_academic_lint_cleanup.sql`, removes a redundant outer loop variable found by the hosted PL/pgSQL linter. It preserves scoring and permissions.

## Applied baseline workflow migrations (28 October 2026)

Applied `20261028130000_baseline_workflows.sql`, `20261028130100_assessment_workflows.sql`, `20261028130200_delivery_notices.sql` and `20261028130300_offline_review_requests.sql`, in order, to EduPulse System (`xyziepdkdvvuhgkymooo`) on 28 October 2026 before the matching code push. Linked migration history confirms all four versions. Live catalog checks confirm RLS on all four new tables, no anonymous reads or direct authenticated writes, empty function search paths and inaccessible private helpers. The security advisor reports six intentionally authenticated, role-checked SECURITY DEFINER RPCs and the existing leaked-password-protection warning. These elevated commands enforce live account roles, ownership and enrollment internally; their execute grants are deliberate. No advisor ERROR was reported. Record counts remained unchanged: two workspaces, three courses and zero publications, enrollments, attempts or access rows. No real-data conversion or automatic promotion of earlier private intake is performed. See [workflow contracts](README.md#baseline-workflows-28-october-2026), [ADR-002](decisions/002-feature-preservation-baseline.md) and the [release validation](../versions/2026-10-28-baseline-workflows/validation/results.md).

The first baseline migration also backfills the new read-model metadata from existing saved syllabi. No instructor resave is needed for the saved station, outline and reference links to appear. Private import history is not automatically promoted to shared intake; workspace revisions, approval files and assessment marks are preserved.

The 28 October performance advisor reports three `auth_rls_initplan` WARN findings on the course, enrollment and publication read policies, with no ERROR. Repeated Auth-function evaluation remains a documented scaling optimization.


## Component actions and workspace controls, 28 October 2026

Selected-field and section proposals are clipped against the captured editor baseline before preview and application, then use the existing validated workspace save path. No database schema, API action, RLS policy, provider credential or deployment configuration changes are required. File drops use the existing bounded reader; a drop only attaches. The healthy workspace strip is removed; recovery remains visible on save/conflict errors and backup is in Settings Data & Privacy. See [the local implementation record](../versions/2026-10-28-component-actions/README.md) for scope and validation limits.

## Backend content harness, 29 October 2026

This local change retains the existing database schema, owner RLS, workspace revision protocol and hosted request budget. No migration, credential setup, environment change or deployment was performed. Live generation/save validation uses an isolated local database; it does not certify hosted sessions. See the [audit and validation record](../versions/2026-10-29-backend-harness/validation/results.md).


## Official student directory, 2 November 2026

The additive `20261102074226_student_directory` migration stores official identity and grouping independently from course enrollment. `GET /api/ai?action=students` returns 50 authorized profiles per page, with bounded name/student-number search and exact year, department and program filters. Authenticated instructors and academic management can read the directory; students can read only their own profile. Anonymous reads and direct authenticated writes are denied. Trusted administrative provisioning creates confirmed student Auth accounts and matching directory rows; service keys stay outside the browser and repository.

Instructors use **Student Monitoring → Students → Choose students**, then confirm a course/block roster through the existing revision-checked workspace save. An account alone grants no published-material access. Enrollment matches the verified account email; syllabus approval, publication review, release timing and course ownership checks remain in force. Profile display metadata is not authorization data. See [the manual](../system-manual/16-student-directory/README.md) and [release validation](../versions/2026-11-02-student-directory/validation/results.md).

## Dashboard and Pulse completion, 3 November 2026

The pending account dashboards use the original role components with authorized academic records and the owner workspace. Sample/orphaned courseware is excluded from instructor counts; released activities and unanswered assessments with future deadlines populate student upcoming work. Empty records remain empty.

Named dashboard requests retain their target role. Either designated, Google-verified admin can switch views; a conversational correction uses preceding navigation history and does not invoke a model. AcademicSession is keyed by account and assigned base role. Its records are masked and reloaded when the selected view changes, so the surrounding owner chat survives. A real account or assigned-role change still resets the session. Backend identity, RLS, course ownership and confirmation remain authoritative.

The direct Anthropic Messages adapter returns bounded error categories for API credits, model access, context size and output limits. Anthropic HTTP 400 credit-balance errors no longer become a generic text/JSON incompatibility warning. Private provider bodies and saved keys are not returned. No database migration, provider credential replacement or billing change is included. See [the completion release](../versions/2026-11-03-claude-completion/README.md) and [Manual 17](../system-manual/17-pulse-navigation-and-provider-recovery/README.md).

Claude workspace selection uses the existing encrypted account-bound connection cookie and fixed Anthropic endpoints. Workspace discovery is read-only and never selects a billing workspace automatically; no database migration, shared provider secret or environment change is required. See the [completion release](../versions/2026-11-03-claude-completion/README.md).

## Account provider storage, 7 November 2026

Migration `20261107073514_account_provider_connections.sql` adds `edupulse_provider_connections`: owner FK, provider, authenticated ciphertext, connection revision, active flag and timestamp. Owner RLS applies to all authenticated operations; anon has no privileges. The invoker RPC serializes per-account selection, preserves inactive providers and uses a unique active-provider index. Disconnect clears ciphertext and retains only a non-secret inactive marker; revision-matched verification cannot recreate a disconnected key. The existing server encryption secret must remain stable. A synthetic hosted transaction confirmed owner isolation/selection/disconnect and rolled back all test records. No student, enrollment, publication, attempt or score table is changed. [ADR-004](decisions/004-account-provider-retention.md) gives the contract.

Follow-up migration `20261107084843_atomic_provider_cookie_import.sql` adds invoker import/disconnect RPCs using the same per-account advisory lock as selection. Import checks for connection history inside the transaction; a request that began before a disconnect cannot overwrite its marker. Local storage uses the equivalent transaction boundary.

### Several keys per provider, 29 December 2026

Migration `20261230090000_multiple_provider_connections.sql` makes each row one saved key, so an account can keep up to 10 keys of one provider. One key stays in use per account.

Migration `20270102090000_student_timetable_conflicts.sql` adds the trigger `protect_student_timetable` beside `protect_instructor_timetable` on the class records. No student and no full section name has two classes at the same time in one term. A clash saved before the rule stays until it is corrected and does not stop an unrelated save. The trigger `zz_edupulse_class_lists` copies an instructor's own roster change to the class records, so the rule and the Dean read the current students.

| Part | After the migration |
| --- | --- |
| Row | Its own `id` is the primary key, and `connection_id` names the key. New columns: `label`, `account_name`, `method` (`key` or `sign-in`), `connected_at`, `last_success_at` and `last_error`. |
| Indexes | `edupulse_provider_key` covers owner, provider and `connection_id`. `edupulse_provider_marker` allows one disconnect marker per provider. `edupulse_provider_active` is unchanged. |
| Record size | 40 to 500,000 characters instead of 6,000, because the record holds the provider's model list. |
| `edupulse_save_provider` | Same name and arguments. It adds a key, or updates the one with the same `connection_id`, and puts it in use. An 11th key of a provider is refused with `22023`. |
| `edupulse_disconnect_provider` | Same name and argument. It deletes every key of the provider and leaves one marker. |
| `edupulse_use_provider_key` | New. Puts one saved key in use. An unknown key is refused with `P0002`. |
| `edupulse_disconnect_provider_key` | New. Deletes one key, puts no other key in use, and leaves the marker when it was the provider's last key. |

All functions run as the caller, share the account lock and refuse signed-out callers. Encryption, row-level security, table grants, the provider list, `edupulse_import_provider` and `AI_CONNECTION_SECRET` are unchanged. Keys saved before the migration stay as they were and have no connection date.

The migration was applied to production on 29 December 2026, directly before deployment `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. In another environment, apply the migration first and deploy the application right after it. The earlier application still works in between, but each model change there saves one more key. `tests/provider-migration.test.ts` checks the limits, account isolation, disconnecting and a second run.

## 24 December 2026 Cerebras, Public AI and NVIDIA NIM provider connections

Migrations `20261224100000_cerebras_provider.sql`, `20261224110000_publicai_provider.sql` and `20261224120000_nvidia_nim_provider.sql` extend the existing provider constraint for the three hosted API connections. All preserve existing active and inactive account rows, encryption, RLS and credential columns. Public AI and NVIDIA keys remain in the existing encrypted payload. `tests/provider-migration.test.ts` applies the migrations in order, reapplies the last migration and verifies that the providers save while unknown IDs remain rejected. No academic records or authorization boundaries change.

## 25 December 2026 recent agent run status

Migration `20261225130000_account_recent_agent_run.sql` adds the `(actor_id, occurred_at DESC, id DESC)` index and the `edupulse_my_recent_agent_run` authenticated RPC. The function returns only the caller's newest privacy-safe run projection (workflow, outcome, agent names/status/goal/timing and timestamp). It does not grant direct table reads and cannot return prompts, answers, source excerpts, keys or another account's run. This supports account-local Settings status while preserving the existing admin-only aggregate RPC. The migration changes no academic data or provider credential rows. Synthetic caller-isolation and direct-read denial coverage is in `tests/agent-status.test.ts`.

## 23 December 2026 provider connection models

Migration `20261223090000_sambanova_cloudflare_cohere_providers.sql` expands the provider check to accept SambaNova, Cloudflare and Cohere while preserving existing active and inactive connection rows. No credential columns or RLS rules change. The Cloudflare account ID is validated and stored inside the existing AES-GCM encrypted connection payload; it is not an API token and is never used as a caller-controlled host. `tests/provider-retirement-migration.test.ts` applies the migration after the local-model retirement migration, confirms the new provider IDs are accepted and confirms Ollama remains rejected. No academic tables or records are changed.

## Instructor membership decisions ? 7 November 2026

The owner-authorized **Student Monitoring → Students** workflow saves additions, block changes and removals through the existing owner workspace revision check. `enrollmentOverrides` records per-course/email removal or block decisions. Migration `20261107131810_instructor_roster_overrides.sql` adds private workspace/enrollment triggers so confirmed removals survive both projection and direct institutional imports. It changes neither official profiles nor retained attempts. The capacity guard serializes with the existing institutional-import lock and enforces 35 members per course block. The follow-up validation migration bounds and validates decisions before any workspace projection, including direct workspace RPC callers. Private trigger functions have fixed empty search paths and no direct authenticated/anonymous execution grants. No raw enrollment-write privilege is introduced.

Academic cache invalidation contains no records or credentials. Server identity/RLS still supplies each read; student scope, management read-only score boundaries and instructor course ownership are retained. The automatic scheduler never repeats business commands. See [Manual 21](../system-manual/21-automatic-records-and-course-rosters/README.md) and the [release evidence](../versions/2026-11-07-automatic-records-and-course-rosters/validation/results.md).

## Conditional workspace read, 8 November 2026

The workspace read can name the revision a client already holds. The server then selects only `revision,updated_at` from `edupulse_workspaces` (under the same owner RLS as a full read) and answers `unchanged` without the JSONB document when they match. No migration, policy or grant changes, and the revision-checked save is untouched. A stale or missing `known` simply returns the document. The shortcut is only for the signed-in owner's own workspace: when the system admin has selected an account, the workspace is always read in full through the audited `edupulse_support_action` function, never from the admin's own row.

## Account support and shared agent handoffs (8 November 2026)

Migration `20261108055904_pulse_support_context.sql` adds `edupulse_support_events`, `edupulse_agent_memory`, a private live-owner/account validator, and the public **security invoker** RPC `edupulse_support_action`. Every operation rechecks the actual admin's live role, designated address and Google identity and the subject's current role, confirmation, active directory state and ban status. Search uses bound parameters and paginated literal matching, not dynamic SQL.

`X-EduPulse-Subject` is a selection hint, not authorization. The application still authenticates the real admin Bearer token. Only explicit academic/workspace/context paths adopt a selected subject. The RPC temporarily installs claims from the stored account, runs ordinary RLS reads and existing business functions, and restores claims on success and exception. It is deliberately not a security-definer data gateway. Auth sessions, passwords, refresh tokens and private provider credentials are never minted or transferred. Enter, leave and academic/workspace changes record the real actor and subject. The browser uses a separate support workspace journal and invalidates stale responses when selection changes. Ordinary navigation audits retain the real admin actor.

Student **open** in support mode verifies the same released publication but does not insert a material-access event. Assessment starts, submissions and appeals are denied in support mode; the frontend offers read-only questions. Other confirmed changes retain their existing role and ownership rules. The selected account cannot silently elevate permissions or expose Associate Dean scores. Account credential/profile changes require returning to the real admin account.

Agent memory contains a concise completed reply/outcome, executed agent/stage status labels and source IDs/titles/links, never hidden reasoning. Owner/thread foreign keys and RLS isolate it; a subject ID further isolates account support contexts. All agents share the existing LangGraph run state and receive relevant saved handoffs as untrusted, possibly stale data, not authority. Automatic memory disables read/write; deleting the conversation cascades; recall uses at most three recent handoffs from 30 days, and writes prune recent history per thread/subject. Private user preferences and transcript recall use their existing account-owned tables. Nothing creates a shared pool of private student data.

`authorizedAccountContext` loads accessible academic records and relevant workspace syllabus status as cited evidence. Account read failures are explicit and never become invented zeroes. Ordinary academic reads use stable primary-key pagination in 500-row pages, failing rather than silently reporting partial data at the capacity boundary. Public factual questions can browse without a keyword; explicit source-only scope and no-web instructions still apply. Private account identifiers and rosters are not sent to public search. Memory and account context remain separate from model/provider authorization.

The native support/delivery test and rolled-back hosted canary verify draft hiding, actual publication notices, student RLS, private answer keys, persisted student access/attempts, instructor readback, support audit attribution and claim restoration. Hosted memory rows persist for the owner and stay hidden from the selected learner. No real enrollment, grade, approval, release or student attempt was altered by the canary. The application plugin did not have access to this project; linked Supabase CLI validation was used. Security advisors remain at the same seven pre-existing warnings.


Named-person questions first check registered profiles under existing directory permissions. Replies include only accessible name, student number, year, department and program, with bounded matching lists; they do not publish account credentials or search the Internet using retrieved private record content. Course-context replies include the recorded instructor name. A public-person question with no authorized directory match can continue to public research without claiming an EduPulse account exists.

Explicit source-only requests skip live account/directory enrichment, preserving the user-selected evidence boundary. Reusable preferences remain untrusted conversation context and cannot authorize an operation.

Hosted server generation calls the shared `prepareChatContext` and `contextualDeps` helpers after principal/subject verification. The retired browser preflight and `chat-memory` client-report routes are no longer exposed; server-side conversation recall and handoff persistence remain owner/thread/subject scoped and cannot change academic records or approve an action. Account evidence keeps its source origin and is not labelled as an uploaded library document or assigned an invented reranker score.

## System Search, 9 November 2026

`server/systemLookup.ts` handles simple `system-chat` and `chat` requests before optional hosted generation. Role policy runs first. It reuses authorized academic, workspace and directory helpers; no service-role client, new schema or grant is added. The admin keeps their own private library while selected-account academic reads retain the existing invoker RPC and RLS.

`server/rag/keyword.ts` uses the existing chunk full-text index and parent-document RLS through the authenticated client. Local PGlite queries bind owner and selected document IDs. Candidates are bounded to 100 and reranked with deterministic keyword/edit matching; neither model inference nor generation runs during lookup. Directory queries progressively try the supplied name, useful tokens and short prefixes, return at most eight sufficiently close profiles, and state candidate truncation. Numeric identifiers stay exact. Failures do not mean zero records.

Directory and private-keyword fetches compose caller cancellation with the existing per-read deadline. Simple requests have a bounded 60-per-minute in-process read budget and a 25-second signal; this is not a new durable distributed rate-limit claim. Completed server replies retain existing scoped handoffs and agent-run logging. Lookup does not publish materials, record student activity or change enrollment. Generation and detailed reasoning keep provider behavior and confirmation.

The inference graph searches authorized system content before its optional public-research stage. Explicit broader/current web requests can use native provider research; provider citations are retained only from trusted HTTPS academic, government, research and selected reference domains. When provider search is unavailable, the keyless fallback retrieves readable scholarly abstracts through OpenAlex. It never queries Wikipedia or Wikimedia, fetches public images, or sends retrieved private content. If no trusted source text is available, Pulse reports that it found no findings. Public results remain suggestions distinct from authorized account records.

When both searches miss a general public explanation, the connected hosted model remains available; a no-provider session retains the deterministic missing-result reply. Private failures, name uncertainty and source-only misses do not authorize invented facts. The Node HTTP adapter retains and forwards the hosted operator deadline through its request controller until cleanup, preserving cancellation across asynchronous Request handling. Native socket tests cover dispatched work and incomplete body intake.

## Named staff test accounts, 9 November 2026

Nine confirmed named Auth accounts supplement the retained role-only logins: Ginard S. Guaki (Dean), Myriell Nginsayan (Associate Dean), Marielle Angela Fianza-Buya and six recovered staff members (Instructors). Their app-only surname login IDs are listed in [Manual 25](../system-manual/25-staff-test-accounts/README.md). Roles use trusted `app_metadata.role`; display names use `user_metadata.full_name`. No qualification, course load or ownership is inferred from prototype sample data.

`node scripts/provision-staff.mjs` is a read-only preflight by default. Supply the exact EduPulse `SUPABASE_URL` and a revealed `SUPABASE_SECRET_KEY` beginning `sb_secret_`. `--apply --credentials-file <absolute-private-path-outside-repository>` creates missing accounts only. The journal is opened exclusively with restrictive permissions, flushed before requests, and retained on ambiguous failures. Reruns never reset existing passwords; name/role/confirmation conflicts stop before writes. Existing workspaces, legacy staff identities and student records are preserved.

The CLI API-key listing can provide a redacted secret that receives HTTP 401. Authorized tooling must retrieve the actual existing value using the [Management API key endpoint with `reveal=true`](https://supabase.com/docs/reference/api/v1-get-project-api-key), requiring secret-read access. Keep the value in process memory or private environment configuration. Do not log raw key-list responses or substitute a legacy key. This operation used the existing modern secret without rotation. See the [hosted validation](../versions/2026-11-09-named-staff/validation/results.md).

## Outline-driven courseware save contract (9 November 2026)

No schema or RLS change is required. The AI endpoint returns one validated planned part identified by `stepKey`; it does not mutate workspace records. The existing revision-checked workspace commit receives the complete assembled week once, rejects stale syllabus/drafts and preserves manual, checked and published content. Admin support retains owner-bound credentials/library retrieval and effective-subject authoring authorization. Student publication, access, attempts and score rules remain unchanged. The native API/database test proves failed later generation does not increment the saved revision and completed content survives a new read; it does not claim a hosted paid-model run. See [validation](../versions/2026-11-09-outline-driven-courseware/validation/results.md).

Original-file citations use the existing document and immutable source-archive RLS. Indexed citation reads constrain the document to the authenticated library owner, including when academic context comes from a verified Admin support view. Opening a source rechecks access to the retained snapshot or the authorized teaching-file path. No storage policy or migration is required.

## Manual cache refresh (9 November 2026)

No database or RLS migration is introduced. Initial identity reads and local confirmed-mutation readbacks still use the existing authorized API. Focus, reconnect and timers do not replace client snapshots; other-tab invalidation is only a notice. Manual refresh retains revision checks and never replays a business command. New account/support identities cannot inherit the prior view cache. [Validation](../versions/2026-11-09-cached-workspaces/validation/results.md) distinguishes controlled browser evidence from hosted database results.

## Oversight presentation and coverage (9 November 2026)

No migration, RPC, RLS or write operation changes. The combined view consumes the same authorized course, enrollment and publication projection; course identity remains the database ID rather than a deduplicated course code. Client teaching-week coverage counts released publications only within planned teaching rows. Native aggregation tests cover duplicate codes, inactive/future publications and unplanned weeks. Browser role tests retain Dean read-only performance, Dean-only offline correction review and Associate Dean score/access exclusion. [Validation](../versions/2026-11-09-combined-oversight/validation/results.md) does not claim a new hosted account canary.

## Private retained source archive, 9 November 2026

Applied `20261109100000_retained_syllabus_sources.sql` and `20261109101500_source_archive_grants.sql` to the linked EduPulse project. The new `edupulse_source_archives` table stores original base64 bytes, extraction, bibliographic association, final URL, SHA-256, saved time and truncation warnings. Owner/reference/hash uniqueness deduplicates unchanged copies; author/year/edition metadata changes create a new citation association. Owner/reference/time indexing serves manifest reads without transferring document text or bytes. Local development has the equivalent isolated PGlite store.

RLS requires `auth.uid() = owner_id` and trusted instructor/admin app metadata. Authenticated privileges are explicitly limited to SELECT, INSERT and DELETE: UPDATE and TRUNCATE defaults are revoked; anon has no privileges. There is no update policy. A per-owner transaction lock in the insert trigger enforces 200 versions, with 2 MB originals and 150,000 searchable characters per version. No existing student, enrollment, publication, grade or workspace table is changed. The application uses its existing publishable-key/user-JWT client; no service-role credential is added.

The hosted SQL canary inserted a synthetic source through authenticated RLS, verified owner access, other-account and student denial, update/truncate/anon denial, then rolled back. It left no source or learner activity behind. CLI security advisors reported no source-archive finding. Native tests independently cover PDF read/hash/version reuse, scoped HTTP access and immutable database policies. [Validation](../versions/2026-11-09-retained-syllabus-sources/validation/results.md) distinguishes these checks from controlled UI captures.

## Learner publication metadata guard

`20261110033603_protect_learner_publication_metadata.sql` enforces the learner DTO at insert/update and cleans earlier rows without recomputing source versions. The private trigger is security-invoker, has an empty search path and no direct authenticated/anonymous execute grant. Teacher review metadata remains in the original workspace; private assessment keys and learner attempts are unchanged. The hosted project applied this migration before seeded releases. See [validation](../versions/2026-11-10-learner-publication-metadata/validation/results.md).

## Timed assessment roster labels

`20261111093735_assessment_student_labels.sql` restores missing attempt email labels using authoritative account IDs. The private insert trigger has an empty search path, no public/anonymous/authenticated execute privilege and no new table-write grant. Only display metadata is backfilled; answers, scores, marking state, publication versions and pipeline provenance remain intact. Existing student/instructor/Dean/Associate Dean RLS continues to govern reads. See [radar validation](../versions/2026-11-11-assessment-radar/validation/results.md).

## Two designated Google admins, 11 November 2026

Migration `20261111114904_second_google_admin.sql` replaces the single-address private gate with the two owner-designated addresses and routes the private admin overview/support lookup through it. A live assigned admin role, confirmed email, non-banned account and linked Google identity are all required. Existing invoker wrappers, resource RLS, support audit attribution and prohibition on student activity in support mode remain intact. No new table, public elevated function or write grant is added. Admin emails remain masked in the account overview.

The institutional admin was pre-registered through Auth with no password and no email notification, using the owner's explicit one-account compatibility-key authorization. It remains unable to use privileged RPCs until Google links its verified identity on first sign-in. This registration does not alter the matching registered learner's separate account, submissions or enrollment. The two protected accounts use distinct UUIDs; caches, provider credentials and navigation hints stay bound to those UUIDs.

## Instructor syllabus sharing · 12 November 2026

Applied migration `20261111201348_instructor_syllabus_sharing`. The participant table is RLS-enabled with SELECT only for actual sender/recipient instructors or admins; recipient-hidden rows remain visible only to their sender. Direct writes are denied. A public SECURITY INVOKER wrapper calls the private delivery command, which verifies the live role, owned saved workspace revision and exact confirmed/unbanned instructor recipient. The snapshot whitelists syllabus fields and public bibliography/weekly links, excluding approved bytes, private source copies, history and courseware. Limits are 100 outgoing shares and 250 KB per snapshot. Lists transfer summaries, fetch snapshots on authorized open and reject more than 1,000 visible rows explicitly.

The existing audited support gateway handles target-RLS list/open/command operations and restores the actual actor's claims. `scripts/check-syllabus-sharing.sql` passed on the linked database and rolled back synthetic Auth users, workspace, deliveries and audits. Native checks cover stale revisions, wrong owners/roles, recipient hiding, sender withdrawal and safe fields. Workspace deletion reuses the projector's withdrawal behavior and retains attempts. These checks do not claim a signed-in production HTTP flow or email delivery.

## Combined instructor monitoring · 12 November 2026

Applied `20261111222305_instructor_monitoring_progress.sql` and `20261112025514_instructor_monitoring_session_policy.sql`. Enrollment suspension and bounded roster-year overrides flow through the existing revision-checked workspace projector and serialized import guard. A set-based guard requires saved suspension before membership removal. Student publication/course policies and action functions require active membership. Retained attempts, accounts and progress survive membership removal.

Material progress is keyed by publication, student and source version. The invoker wrapper calls a private sequential/idempotent command that verifies the real student, current released material, enrollment, explicit open and server-derived section bounds. Direct writes are denied. Reads retain owner/self/Dean RLS, and selected-account support cannot fabricate student activity. Assessment-session student labels are backfilled from account IDs; historical provenance remains unknown rather than invented. One SELECT policy preserves student-self, owning instructor/admin and Dean session reads without overlapping permissive policies.

The hosted rollback canary passed after both migrations; separate checks found zero remaining canary users/courses. Warning-level advisors across all categories changed from 13 to 11 with no new finding keys or errors. Existing warnings remain. See [release validation](../versions/2026-11-12-instructor-monitoring/validation/results.md) for application, browser and visual-review evidence and its limits.

## Student assigned-course labels · 12 November 2026

Migration `20261112035656_student_assigned_course_metadata.sql` adds a bounded student-self whitelist for assigned course labels, including units and curriculum period. It uses a private empty-search-path helper with a real student-role check and account/enrollment join, plus an invoker public wrapper. Direct draft/courseware policies are unchanged. The existing selected-subject support gateway reuses this lookup. Owner-authorized population uses revision saves and academic import RPCs, with aggregate audit attribution and private before-state backups. [Validation](../versions/2026-11-12-curriculum-population/validation/results.md).


## Weekly block delivery windows - 16 November 2026

Migration `20261115220621_block_week_delivery_schedule.sql` adds private RLS-controlled `edupulse_delivery_schedules` keyed by projected course and block, with instructor/syllabus IDs, monotonic revision and bounded weekly UTC windows. `edupulse_delivery_schedule` checks the live assigned Instructor/Admin, current owned syllabus/load, exact outline weeks, required valid date/start, optional later same-day close and prior revision. Local inputs convert using Asia/Manila. Direct authenticated DML is denied; SELECT retains owner, Dean/Coordinator and enrolled-self boundaries. Explicit saves alone produce the delivery event.

A publication's `delivery_mode` defaults to `legacy`; only explicit new/revised delivery opts into `block_schedule`. The workspace guard requires a matching current load/week schedule; the projection stores this metadata outside the assessment-content version hash. Existing rows are not rescheduled or republished. `edupulse_student_publications` returns authorized title/version metadata with null content outside that student's block window. The regular API and audited selected-subject support read use this DTO. Fresh explicit `read-publication` does not record learner activity. Publication/file RLS and definer open/read/start/submit/new-practice commands enforce the same window. Own scores, review/appeal/history and existing self-practice remain retained. No service-role client, automatic data reset or scripted student activity is introduced. Saved revisions and block modal hints restore without replaying commands.


### 17 November 2026: reviewed teaching-load forms

`20261117073840_teaching_load_document_intake.sql` removes the superseded CIT-only Dean directory filter, adds department labels, extends assignment keys with an explicit academic year, adds the private document-import helper behind the existing public management command, and preserves year/source metadata through load edits. Past/next-term loads do not create current institutional enrollments. Existing role checks, transaction locking, account suspension, catalog, roster and private content policies remain. The API bounds reviewed imports to 500 entries with source/page/row, numeric and term validation. No service-role credential is introduced in the client.

The owner-authorized maintenance separately restored 1,869 preserved non-CIT students (2,286 active in total), removed 129 loads and 4,029 derived memberships, and retained 60 catalog and 417 roster records. A private before-state backup, rolled-back rehearsal and preservation fingerprints precede the commit. Placeholder accounts stay retired and passwords are unchanged. PDF inspection creates no live assignments; the operator must explicitly review and confirm them.

`20261117083004_teaching_load_source_context.sql` separately retains the original source title when the reviewer maps a different catalog title. `20261117094641_active_teaching_load_accounts.sql` excludes infinitely banned instructor placeholders, reflects finite bans in directory status, and checks current bans in the shared manual/CSV/document assignment function. Existing function privileges and role checks remain unchanged.

### Independent class handovers

`20261117104340_instructor_load_continuity.sql` adds private RLS-protected teaching checkpoints, load links, copy mappings, temporary transaction/owner authorization rows and inherited-file grants. No direct authenticated DML is granted to those tables. Actual load changes alone capture/continue a bounded teaching package; migration application creates no teaching load or learner activity. Same-course/block/term copies retain source history and lineage, while exact syllabus bindings prevent one block from selecting another teaching basis. Future standard workspace projection uses the new owner-derived IDs normally.

Course term metadata is additive; historical evidence gains nullable provenance columns. The existing management RPC keeps its role and transaction lock, with an expected-instructor guard on UI removals. Banned accounts have no academic role. Normal saves lock before workspace rows, retain revision checks and cannot restore unassigned registrations. Private file read grants require current assignment or student enrollment/release/window authorization. Historical-label guards distinguish trusted internal replication from new learner actions, preserving Admin/test provenance. No public bucket, paid limit increase, source-row deletion or grade rewrite is introduced.

The additive `20261117113517_handover_file_inspection.sql` qualifies the inspection function's `path` argument against the new inherited-file relation. This preserves Dean/Coordinator access to the actual private file without a PL/pgSQL column/argument ambiguity. The inherited-file and actual read-only course scan are covered in the full database handover check.

### 18 November: semester catalog and course-only assignments

`20261118010055_semester_course_catalog.sql` adds `course_terms` within the existing institutional relation. It derives semester entries from recorded master curriculum/loads, preserving original rows. Catalog commands accept code/title/units and a required selected-term context, retain compare-and-swap versions and suspend-before-remove, and reject completed periods. `20261118011308_instructor_course_assignment_classes.sql` adds parent course assignments and instructor-confirmed child classes. Manual and reviewed PDF/grid assignments create no blocks or memberships. Original PDF source rows remain separate retained facts. The class-list RPC checks current ownership, term, workspace revision, active official student identifiers and 35-person capacity. A private transaction/actor/parent context permits this confirmed class and existing teaching continuation only; no direct client write permission is granted.

Registrations and overrides carry explicit academic year/semester. Projections and roster reconciliation respect that scope; explicit class lists are never repopulated from everyone in a home block. Student label DTOs include verified instructor and term units, even before an approved teaching basis exists, without exposing draft source/content. The existing support gateway reuses the same scoped operation and actor attribution.

`20261118014224_completed_semester_history.sql` protects completed operational workspace records and projected courses, memberships, publications, scores, opens, reading, sessions and schedules. Current saves preserve those rows. Current/next authority is the owner-confirmed AY 2026–2027 policy, mirrored in `loadTerms`/`teachingLoad`; rollover is an explicit coordinated configuration change. These migrations grant no service credential to the browser and generate no teaching or student activity.


### Department home-block metadata - 18 November 2026

Migration 20261118024239_student_home_block_metadata adds a parameterless authenticated Student-self RPC with a private empty-search-path implementation. It joins the caller?s active official directory identity to its home roster, returns code/year/program/department and aggregate block size, and exposes no peer identity, draft content or enrollment grant. Staff callers are denied. The existing selected-subject support read reuses this helper. Academic read retains the typed homeBlock DTO across the client boundary, so student Dashboard can render it with no course enrollment.

A separately backed-up and rehearsed owner-authorized allocation fills missing home placements for 2,286 active students across six departments and 23 programs. It retains 416 valid placements, moves one existing placement, adds 1,869 missing roster rows and corrects 30 confirmed first-year values. New roster metadata records the allocation source/date. Password/access fingerprints and all original teaching/learner data fingerprints remain unchanged. The maintenance is not a seed and does not create any course/load/assessment/activity.

### Topic discussions and submissions

Migration 20261123231913_classroom_topic_work adds private comment and submission tables, the role-checked topic-work RPC and the private edupulse-student-work bucket. Access follows current instructor ownership, active block membership and the courseware release. A private reply inherits the parent thread audience. Submitted work is unique per learner and publication. Submission commands validate the published version and confirm stored file references before saving the receipt. Storage policies issue read access to the student and assigned instructor for confirmed files only. Support sessions have no access to the topic-work API.

Work can include written text, an HTTPS or HTTP link and up to 30 attachments of 4 MB each. Original student files remain immutable. The API uses the signed-in caller's credentials for signed file transfers. Discussion and submission data load only for the opened course item.

## 25 November 2026: classroom support parity

Migration `20261125013623_admin_classroom_support.sql` extends the existing `SECURITY INVOKER` support gateway. After checking the live Google Admin and selected account, `academic.read` adds the subject's `classCodes`, `classJoins` and `announcements` through the existing classroom readers. Instructor support receives the same assigned-class codes as the actual instructor. Student support retains its existing student-scoped read projection.

The API routes instructor support `class-code` and `announcement` commands to audited `classroom.command`. The gateway dispatches only those operations under the verified instructor context, retaining assignment, term and existing classroom validation. Successful writes record the actual Admin/subject pair; errors roll back and both paths restore actor claims. Reload uses reads only. Student joins retain their separate sign-in boundary; code viewing does not create enrollment or learner activity. `tests/class-codes.test.ts` covers native reads, persistent replacement/posting, isolation, denied subjects and actor restoration; `tests/classroom-commands.test.ts` checks API routing with the actor token.


## Management-loaded classes, 25 November 2026

Migration `20261125075102_management_loaded_classes.sql` removes implicit block creation from `class_code_command` and guards `register_instructor_class` against an absent instructor/course/block/term assignment. Existing management `block.add` creates its block before any class-list registration; existing roster additions, automatic codes, student joins and support audit attribution retain their prior checks. No direct grants or RLS bypass are added. The native class-code fixture applies the migration and checks management creation, rejected instructor creation, enrollment, unique codes, replacement, disable, handover, student schedules and Admin attribution.

Invitation URLs contain only the active public class code in the SPA fragment. They use the existing authenticated `class-join` command; no new token, anonymous enrollment or provider operation is introduced. The browser waits for live session and academic reads, restricts automatic joins to an own student account and suppresses automatic enrollment on reload. No command payload is persisted as view state. Direct course intake uses the existing revision-checked workspace save and retained-file validation. [Manual 54](../system-manual/54-management-loaded-classes/README.md).

On Home, **Join Class** uses the existing student class-code RPC. Migration `20261202034227_admin_student_class_join.sql` also routes lookup and confirmation for **Admin · Student** through the audited support gateway. The verified subject must be an active student. The existing RPC checks code validity, class capacity, term and prior membership. The audit retains the Admin actor and student subject. The URL holds only the dialog reference. Typed codes and unconfirmed lookups clear on reload.


## Atomic loaded classes and invitation codes, 25 November 2026

Migration `20261125084915_automatic_loaded_class_codes.sql` removes silent code-issuance failure and adds a deferred load trigger. It runs after all statements in a management loading transaction: existing/imported sections win; a course still missing a section receives its initial available letter. The class and unique code commit with the load, or the transaction rolls back. No instructor class-creation path is restored. Explicitly disabled codes remain disabled on ordinary updates. Future codes retain the existing semester join checks; completed records are not initialized.

The maintenance backfill uses the same initializer, with a narrowly guarded no-JWT postgres allowance for inserting empty `automatic-loaded-class` children. It cannot replay a handover or create student activity. It carries the parent's teaching-basis reference, preserves actual schedules and never creates empty schedule slots or fabricated rosters. Native tests exercise an existing parent-only load, explicit batch sections, code-failure rollback and unchanged join/audit rules. [Manual 55](../system-manual/55-class-code-invitations/README.md).

## Persistent academic population, 25 November 2026

Apply migrations 20261125103432, 20261125111555, 20261125112525, 20261125122500 and 20261125123200. The first creates RLS-protected, browser-revoked edupulse_private.population_batches for generated-row provenance. The second bounds roster projection: validate a current course/block once per registered class, use a private transaction-scoped proof only inside nested projection triggers, then delete it. Direct roster writes retain the complete identity, exclusion, year/block, course and 35-member checks. The third materializes distinct course/block scopes during imported-enrollment refresh so an unchanged assignment basis is evaluated once per scope rather than once per student. Native tests preserve exclusions and archive revocation and confirm no proof rows or browser privileges survive.

The operational script scripts/populate-academic-data.ts reads a private pre-population snapshot, plans active registered identities, and applies per-course class batches and per-owner revision-checked teaching saves. It preserves existing originals and results, keeps completed terms, and records every completed phase in private batch manifests. Newly authored retained PDFs carry no invented institutional signatures. Owner-directed interactive approval is recorded privately; it is not verified offline signatory approval. Learner activity uses normal start, submit, reading, practice and instructor-grade commands. Rollback rehearsals, resumable receipts and post-write aggregates are recorded in the [release validation](../versions/2026-11-25-academic-population/validation/results.md).

The workspace trigger collection migration materializes NEW/OLD syllabus and content JSON locally within each existing trigger invocation, preserving revision and authorization checks. The workspace-save RPC alone has a bounded 45-second database statement budget for dense roster/publication projection; no role-wide timeout changes. Native delivery regression checks preserve answer-key secrecy, checked-before-publish, idempotent notices and rejection of an unreviewed edit.


## Source-load correction, 25 November 2026

No new schema migration is needed. `scripts/retire-seeded-class-sections.ts` is an explicit privileged maintenance tool, not a browser command. Start with an ignored current snapshot and retained pre-population baseline; review its dry plan, run `--check-transaction`, then `--apply` with an explicit instructor UUID. It refuses non-attributed extras, changed reviewed rows, missing confirmed sections and inactive management actors. Native continuity capture remains enabled; historical teaching and learning rows are retained. Private batch provenance stores the source SHA and selected/retained load keys. Independent snapshots verify untouched workspaces, other loads and restrictions. Re-running an applied correction requires fresh review rather than silently ignoring its receipt. [Evidence](../versions/2026-11-25-source-load-correction/validation/results.md).


## Class Stream announcement placement

Migration `20261127021533_class_stream_announcement_placement.sql` adds `topic_id` and `placement` to the private announcement table. Existing posts use `within` and keep their class or week placement. The announcement command accepts `before` or `within`. A topic target must match an active course outline for the authenticated instructor, term and selected week, with the assigned block's teaching syllabus where set. Class and membership reads carry both fields under existing permissions. The public wrapper and audited support gateway use the same authorization path.

The teaching plan stays in `courseOutline`. The first week edit or move saves the pre-edit outline as `extractedCourseOutline` for the original syllabus reader. The workspace revision check covers both fields. Removed topic placements fall back to the saved calendar week. The migration preserves enrollments, publication timing, scores and learner attempts.

## Scroll-based material reading

Migration `20261128000000_automatic_material_reading_progress.sql` adds nullable `scroll_percent` to the existing versioned progress table and a student-scoped RPC. Older rows retain their section ratio. Concurrent or duplicate progress requests retain the greatest saved percentage and first completion timestamp. The public invoker routes to the checked private function and existing RLS controls reads. Load handover already copies the complete record, including scroll progress and activity attribution.

## Admin management paging

Migration `20261128102811_page_management_admin_support.sql` adds `academic.read.page` to the existing invoker support gateway. An explicit resource allowlist defines stable row order, and each call verifies the selected staff role before reading. The route uses the existing directory and faculty functions and retains the established scope of Dean-only activity records.

## Admin student demonstration answer review

Migration `20261130110000_admin_demonstration_answer_review.sql` was applied and listed in the linked migration history before deployment. Production deployment `dpl_FvVikaX79xkqcYwbbVYXtn5BYkmU` is READY. The migration adds only `feedback` to the existing Admin demonstration gateway. The function verifies the live Admin, current selected student, saved attempt, `is_test`, and matching `admin_actor_id`; it authorizes the exact publication version and writes the support/audit record under Admin claims. It temporarily switches to the selected student's claims only to read that student's own attempt and call the existing version-bound feedback RPC, restoring claims on every path. No key table grant or unlabelled feedback route is added. See [release validation](../versions/2026-11-30-source-provenance-admin-review/validation/results.md).

### Staff delivery participation

Apply `20261201090000_staff_delivery_progress.sql` before deploying the course delivery table. Its public invoker calls a private aggregate with a live management-role check. The Admin gateway calls the same aggregate after verifying the selected management account. Raw attempts and opens retain their existing RLS policies.


## Instructor class syllabus originals

Migration `20261201120000_local_syllabus_originals` stores checksum-verified institutional PDFs in the private schema and links them to specific instructor workspaces and syllabus records. The class workspace contains a filename, source academic year and checksum. Its existing uploaded file and class outline are independent of the local reference. File bytes are read on demand using the current instructor authorization or the server-verified Admin support subject. The RPC requires a live workspace syllabus and a matching private link and checksum. Reload restores only the reader reference.

The teaching population command requires an active class syllabus whose approved file matches a verified local source and the requested teaching term. It skips classes without eligible sources and leaves the separate class, roster and announcement phases available. Historical PDF links preserve their printed academic year. The scoped data repair hides unchanged generated materials and assessments for unsupported courses by matching prior batch content. Existing workspace records, activity items, learner submissions and scores remain stored.


## Atomic workbook course-load confirmation

Migration `20261202020054_atomic_workbook_course_load_import.sql` lets the management command commit catalog additions and selected workbook assignments in one transaction. A rejected class or stale load rolls back the batch. The command retains source sheet and row, checks timetable conflicts, and refreshes enrollments once after the selected assignments. The private receipt is keyed by the database-verified actor and request ID and is returned on an unchanged retry. Receipt rows are unavailable to browser roles.


### Custom practice sessions

Migration `20261202062938_custom_practice_sessions.sql` adds practice context, session grouping and submitted feedback to the existing practice tables. The database rechecks every material version against the student’s course and delivery window. Grading compares submitted answers with private AI-generated keys and persists the score and explanations in practice attempts. Regeneration verifies the same selections and session owner. Official attempts and scores use their existing tables.

Migration `20261202075741_cited_course_practice.sql` validates the configured item count, stores per-item passage evidence with the private practice key, and reveals evidence on the saved attempt. The API matches quotes against the selected teaching text or isolated file extraction before saving. The student publication projection supplies eligible material IDs for scheduled or closed assessment comparisons while retaining its existing question and attachment boundaries.

Migration `20261203143123_label_seeded_practice.sql` adds one sample marker per student and course. Sample sessions remain readable through the existing owner scope and cannot receive new submissions or retries. The linked maintenance seeder checks active registered membership and both delivery windows. It uses embedded teaching passages explicitly linked to an instructor's assessment and records two example results via the normal grading RPC before marking the set as seeded. It writes practice records only. See the [seed runbook](../versions/2026-12-03-practice-seed/README.md).

## Hosted generation provider retirement - 12 December 2026

Migration `20261213065108_retire_ollama_provider.sql` removes saved `ollama` provider rows (including their encrypted credentials), replaces the provider check constraint with the hosted-provider allowlist and makes new source ingestion keyword-only by accepting `search_method` and nullable vectors. Existing source vector data is retained; no new vectors are produced or queried. Account ownership, provider encryption, hosted connections and course data remain. `tests/provider-retirement-migration.test.ts` verifies provider retirement, old-vector preservation and new keyword-only rows in isolated PGlite. The linked dry run on the clean worktree at `bf5fe664` listed only this migration; it is applied and verified in the linked migration history.

## 26 December 2026 account-status migration and first-load reset review

Migration 20261225130000_account_recent_agent_run.sql was reviewed from a clean detached worktree at pushed commit 09b9ff065da534aeb5336b018595fdaecb2b8986. The linked dry-run listed exactly this migration, matching the sole pending SQL file in the reviewed commit. supabase db push --linked --yes applied it and linked migration history confirmed it. It adds the caller-scoped recent agent-run projection and index; it does not alter academic rows, provider credentials or account identities. See the provider release validation at ../versions/2026-12-23-provider-free-access/validation/results.md.

The separate one-time course-start reset did not complete. Its protected-state digest check found a changed row in auth.users and stopped before creating the restricted recovery table or truncating academic tables. A read-only follow-up found 91 course rows, 546 publications and 8,815 assessment attempts, with no recovery table. No academic rows or storage objects were deleted. Do not regenerate the reset SQL digest until the changed account state and a revised owner-approved scope have been reviewed; see DEC-20261226-003 and the first-course-load validation at ../versions/2026-12-25-first-course-load/validation/results.md.
