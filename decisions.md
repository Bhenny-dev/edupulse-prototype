# EduPulse Decisions and Change Egress Log

This file is the required memory for decisions and downstream effects of EduPulse changes. It complements, and does not replace, the workflow register, approved backend decisions, feature manuals, test coverage, or release records.

## Mandatory workflow

Before inspecting implementation details, planning, editing, or releasing EduPulse work, read this entire file and the affected workflow entries and linked records. Keep changes compatible with accepted decisions unless the user explicitly changes the contract. After any repository edit, update this file in the same change set with the decision, affected surfaces, egress, compatibility, and verification. If an edit introduces no new product or architecture decision, record that explicitly and explain which existing decision it follows. Never remove historical entries; mark replaced decisions as superseded and link to the replacement.

Every entry must consider user-visible behavior, accessibility, data and migration effects, authorization and privacy, related routes and responsive views, compatibility, documentation, tests, deployment, and operational follow-up. Do not claim evidence that was not observed.

## Entry format

```text
### DEC-YYYYMMDD-NNN - Short title

- Date: YYYY-MM-DD
- Status: Accepted | Superseded by DEC-YYYYMMDD-NNN | Rejected
- Scope: Affected feature or subsystem
- Decision: The behavior or implementation contract.
- Reason: Why this choice was made.
- Egress: Downstream effects and regression surfaces.
- Compatibility: Existing behavior and data that remain valid.
- Verification: Tests or checks that prove the decision.
- Affected files: Repository-relative paths or linked workflow records.
```

## Active decisions

### DEC-20261225-001 - Keep a mandatory decision and egress memory

- Date: 2026-12-25
- Status: Accepted
- Scope: Every EduPulse code, schema, configuration, test, documentation, build, and deployment change.
- Decision: Contributors read this file before implementation work and update it in the same change set after edits. A change without a matching entry is incomplete. Existing feature and security contracts remain authoritative in their linked records.
- Reason: Keep decisions, compatibility constraints, and downstream effects available across work sessions and contributors.
- Egress: The repository instructions and automated change checks must require this file. Each entry records the workflow, documentation, test, migration, deployment, and operational surfaces considered.
- Compatibility: This ledger does not replace the workflow register, System Manual, walkthroughs, backend decisions, or per-version validation records.
- Verification: The decision-memory unit tests pass 5/5. `npm run check:decision-log`, `npm run docs:check`, `npm run lint`, and `npm run typecheck` pass. The complete serial native suite passes all 128 files with zero failures, and `npm run verify` completed the production build and deployment checks. The initial 998-case browser run reported 980 passed, 14 skipped and 4 failed; after correcting the stale Gemini model assertion, the complete post-fix desktop/mobile suite passed 984, skipped 14 configured cases and failed 0. Nonfatal GSAP/THREE rendering warnings and a Pulse React list-key warning appeared in logs; no browser tests failed. The owner had removed those folders before the browser rerun; it recreated about 388 MB, and automatic review blocked the authorized cleanup attempt. Production deployment `dpl_uMY6ecSqpH1se7kBrQsmX6mV5MBQ` is Ready for remote-main commit `123217a2`; canonical home and health returned HTTP 200, and the one-hour error-log query returned no entries.
- Affected files: `decisions.md`, `AGENTS.md`, `.githooks/commit-msg`, `.github/workflows/deploy.yml`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/DOCUMENTATION-POLICY.md`, `feature-documentation/README.md`, `edupulse-app/package.json`, `edupulse-app/scripts/check-decision-log.mjs`, `edupulse-app/scripts/lib/decision-log.mjs`, `edupulse-app/scripts/docs-check.mjs`, and `edupulse-app/tests/decision-log.test.mjs`.

### DEC-20261225-002 - Make provider access and cost status explicit

- Date: 2026-12-25
- Status: Accepted
- Scope: Hosted AI provider setup, model selection, and generation.
- Decision: Explain no-cost, limited trial, preview, and paid access separately. A listed model or a no-cost label does not promise account eligibility or live availability; report connection and generation checks as untested until tested. Keep hosted API providers as the only inference path and never silently fall back to a paid model or local model. See the provider access decision for the provider-specific evidence and limits.
- Reason: Make access and likely cost understandable and reduce misleading model listings and avoidable generation failures.
- Egress: Provider cards, model picker, provider status, generated-content flows, provider tests, and provider documentation must agree on access class and failure behavior.
- Compatibility: Existing provider keys and user-selected models remain account-scoped; existing generation requests retain their selected provider and model.
- Verification: Provider lifecycle, migration, status and deep-provider tests pass. The initial full browser run used a stale expected Gemini model label; updating it to match the current Gemini 3.8 Flash fixture restored the provider/model chip scenario. The complete post-fix desktop/mobile browser suite passed 984, skipped 14 configured cases and failed 0. The four provider migrations were applied after a clean-worktree dry run matched exactly the files added by pushed commit 961a9f2a. Commit 123217a2 deployed to Vercel Ready; production health returned HTTP 200 and reports no server-wide provider. Per-account provider credentials, quota and response quality remain untested; browser fixtures are synthetic.
- Affected files: `feature-documentation/backend-system/decisions/005-provider-access-pricing-labels.md`, `edupulse-app/server/connections.ts`, `edupulse-app/server/providers.ts`, `edupulse-app/tests/browser/provider-fixture.ts`, `edupulse-app/tests/browser/pulse-sessions.spec.ts`, and provider UI and tests linked by the workflow register.

### DEC-20261225-003 - Preserve authorization-first reload and data boundaries

- Date: 2026-12-25
- Status: Accepted
- Scope: Route restoration, selected-account support, authenticated reads, draft persistence, and generated AI work.
- Decision: A reload may restore only an opt-in navigation reference. Resolve the current session, support subject, role, and permissions before reading protected content. Do not cache credentials, account DTOs, protected records, command payloads, or unsaved form content as navigation hints. Reload must not replay writes, submissions, publication, material opens, or paid inference.
- Reason: Improve return-to-view speed without weakening authorization or repeating consequential actions.
- Egress: Route-state, role-scoped query identity, stale-response guards, reader and support-view tests, and recovery UI follow this contract.
- Compatibility: Existing dirty-draft journal reconciliation and revision/conflict rules remain in force after authorization settles. See `AGENTS.md` and ADR-002 for the detailed approved behavior.
- Verification: The reload and account-support regressions verify fresh authorization, selected-account restoration, transient retry, changed/revoked permissions, and no replay.
- Affected files: `AGENTS.md`, `feature-documentation/backend-system/decisions/002-feature-preservation-baseline.md`, and the affected reload/support scenarios.

### DEC-20261225-004 - Apply only compatible low-latency patterns

- Date: 2026-12-25
- Status: Accepted
- Scope: Authenticated page loading and large staff views.
- Decision: Adopt request deduplication for identical in-flight safe reads, cancellation or generation guards for obsolete reads, bounded server-side filtering/projection, progressive loading of independent dashboard sections, and visible existing content during refresh where the current feature contract allows it. Cache identity must include the effective account, role/support subject, and query scope. Do not add a broad offline mutation queue, persist protected page data as reload hints, or apply shared stale-while-revalidate caching to private academic data without a separate authorization, privacy, conflict, and migration review.
- Reason: The read-only SOAMS scan covered its weak-network reliability guide, Supabase performance standards, performance SLOs and CMS dashboard. The SOAMS/CMS v6 contract adds bounded batches, stable operation IDs, per-feed scope, leases, and explicit retryable/final states. EduPulse's existing reload and data-boundary contract rules out several generic offline/cache patterns.
- Egress: The audit found EduPulse already scopes its five-minute academic snapshot by actor, subject, role and projection, deduplicates a same-key in-flight read, aborts obsolete reads, and rechecks after authentication. The workspace API's conditional revision read is restricted to an ordinary owner; Admin support takes the audited full-read path. The current workspace UI still uses a full initial read, so there is no claimed reload latency improvement. Preserve these contracts and avoid a duplicate cache layer, public/private shared cache, automatic mutation replay, or retry of paid inference. See [ADR-006](feature-documentation/backend-system/decisions/006-scoped-latency-and-recovery.md).
- Compatibility: No broad cache, sync journal, service-worker, polling, or automatic write replay is introduced by this decision. Manual refresh remains deliberate and existing data remains subject to current server authorization.
- Verification: `tests/workspace-conditional.test.ts`, `tests/browser/admin-reload.spec.ts`, and `tests/browser/layout-reload.spec.ts` cover current conditional-read and restored-scope behavior with local/synthetic fixtures. They do not measure production p95 latency. The external SOAMS and CMS project remains read-only.
- Affected files: `decisions.md`, `feature-documentation/backend-system/decisions/006-scoped-latency-and-recovery.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `edupulse-app/src/context/AcademicContext.jsx`, `edupulse-app/src/context/WorkspaceContext.jsx`, and their listed regression tests.

### DEC-20261225-005 - Record the current second-pass and provider-access change set

- Date: 2026-12-25
- Status: Accepted
- Scope: The current EduPulse working set for the second-pass academic workflows, hosted provider access and recovery, responsive navigation, student notices, documentation captures, migrations and governance.
- Decision: Keep the approved Dean/Program Coordinator -> Instructor -> Student workflow, its source-grounded teaching and assessment sequence, account-scoped restoration, and the existing no-local-inference boundary. Provider catalog labels distinguish eligible free paths, capped plans, temporary credits, evaluation-only previews and paid routes. A model listing is not a live account test; do not silently change providers/models, repeat paid inference, or remove an approved feature because a backend path is incomplete.
- Reason: Integrate the owner's second-pass audit and help users distinguish model access failures from product or source-grounding failures while preserving established role and data boundaries.
- Egress: Provider catalog, model picker, settings, model test, Pulse and courseware recovery, provider migrations, notification and responsive states, workflow guides, captures, and release records must describe the same behavior. Apply migrations only after comparing the complete clean-worktree dry-run list to files in the reviewed pushed commit.
- Compatibility: Keep account-key ownership, permission checks, existing academic records, teaching-first publication order, cited source provenance, reader reload behavior and manual provider choice. No credential, provider balance, real student data or production academic record is changed in this local work.
- Verification: The focused provider evidence is recorded in [the provider model access validation](feature-documentation/versions/2026-12-22-provider-model-access/validation/results.md) and [the free-access validation](feature-documentation/versions/2026-12-23-provider-free-access/validation/results.md). The current working set passes all 128 native test files, 5/5 decision-memory tests, lint, typecheck, docs:check and `npm run verify`. The first 998-case browser run reported 980 passed, 14 skipped and 4 failures: the provider test expected a stale Gemini label, while the delivered-assessment and flat-icon cases failed during a Vite restart/import interruption. After correcting the stale expectation, the complete desktop/mobile browser suite passed 984, skipped 14 configured cases and failed 0. The clean-worktree linked dry-run list matched the four migrations added by pushed commit 961a9f2a, and all four were applied. Pushed commit 123217a2 deployed to Vercel as `dpl_uMY6ecSqpH1se7kBrQsmX6mV5MBQ` with status Ready and the canonical alias assigned; the landing page and health returned HTTP 200, and the one-hour error log scan returned 0 entries.
- Affected files: `edupulse-app/server/connections.ts`, `edupulse-app/server/providers.ts`, `edupulse-app/server/http.ts`, provider UI and tests including `edupulse-app/tests/browser/pulse-sessions.spec.ts`, `edupulse-app/supabase/migrations/20261223090000_sambanova_cloudflare_cohere_providers.sql`, `edupulse-app/supabase/migrations/20261224100000_cerebras_provider.sql`, `edupulse-app/supabase/migrations/20261224110000_publicai_provider.sql`, `edupulse-app/supabase/migrations/20261224120000_nvidia_nim_provider.sql`, `feature-documentation/backend-system/decisions/005-provider-access-pricing-labels.md`, the provider workflow entries and captures, plus the second-pass workflows in the affected manuals and regression scenarios.

### DEC-20261225-006 - Reconcile the saved work with the newer main header contract

- Date: 2026-12-25
- Status: Accepted
- Scope: Shared header, mobile layout, search and walkthrough regression coverage.
- Decision: Resolve the overlap against the fast-forwarded `main` behavior: theme and language stay in Settings, search remains persistent with transient query state, and desktop Pulse keeps its full-height rail. Retain the compatible mobile header bounds and account-menu regression, plus the student alert capture. Do not restore stale top-bar theme or language controls from the pre-fast-forward worktree.
- Reason: The current `main` commit has newer documented behavior for the same controls. Merging the older layout verbatim would contradict that version and the current Settings screenshots.
- Egress: Mobile widths, account-menu taps, Pulse dock collision handling, role restoration, the header/manual screenshots, snapshot manifest and image review all need to match the merged behavior. Existing route and account view restoration still waits for fresh authorization.
- Compatibility: No account, academic, provider or migration contract changes. The account menu remains reload-restorable and usable at 320 px and 390 px.
- Verification: Conflict resolution is complete. Snapshot recapture and visual review, `docs:check` and `npm run verify` pass. The complete desktop/mobile browser run passed 984, skipped 14 configured cases and failed 0. The later full release gate passed and the merged remote-main release was deployed Ready as recorded in DEC-20261226-001. No migration was specific to this header reconciliation.
- Affected files: `edupulse-app/src/components/layout/Layout.jsx`, `edupulse-app/tests/browser/layout-reload.spec.ts`, `edupulse-app/tests/browser/pulse.spec.ts`, `edupulse-app/tests/browser/account-support.spec.ts`, `edupulse-app/tests/snapshots/role-restoration-mobile.spec.ts`, `edupulse-app/tests/snapshots/walkthrough.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/backend-system/decisions/002-feature-preservation-baseline.md`, `feature-documentation/system-walkthrough/02-shared-interface/README.md`, and the corresponding capture artifacts.

### DEC-20261225-007 - Match the pre-approval Course capture to its real workflow

- Date: 2026-12-25
- Status: Accepted
- Scope: Instructor prepared-syllabus Course page and its snapshot documentation.
- Decision: A syllabus awaiting approval stays in the Course draft-review workspace. Only an active approved syllabus for an assigned class enters the authorized class workspace. Capture and assert the fixture's prepared state at the Course page; do not navigate it into active class tabs.
- Reason: The snapshot fixture explicitly sets the syllabus to drafted, while its old assertions expected the active class navigation. This stale test assumption caused the capture suite to wait indefinitely.
- Egress: Manual 21, its Course page capture, the instructor course workflow register row, and the automatic-records snapshot must use the same state and label.
- Compatibility: No application behavior, authorization, persistence, or route contract changes. Active-class behavior remains covered by the instructor course scenarios.
- Verification: The automatic-records snapshot suite passes 3/3. The refreshed Course page image was opened and visually reviewed. `npm run docs:check`, `npm run verify`, and the complete desktop/mobile browser suite passed; the browser suite reported 984 passed, 14 configured skips and 0 failures.
- Affected files: `edupulse-app/tests/snapshots/automatic-records.spec.ts`, `feature-documentation/system-manual/21-automatic-records-and-course-rosters/README.md`, `feature-documentation/system-manual/21-automatic-records-and-course-rosters/07-course-page.png`, and `feature-documentation/WORKFLOW-REGISTER.md`.

### DEC-20261225-008 - Document routes without route-specific walkthrough scenes

- Date: 2026-12-25
- Status: Accepted
- Scope: Documentation route-coverage audit.
- Decision: List every currently unaudited route in `feature-documentation/doc-map.json` with the guide that covers its visible workflow and why the route does not have a dedicated route-specific walkthrough capture.
- Reason: The documentation checker correctly found application routes outside its route-scene map. Existing public, student and instructor guides already cover the affected pages; the map now makes those capture limits explicit for future contributors.
- Egress: Route discovery, walkthrough scene planning and `npm run docs:check` use these explicit exceptions. Add route-specific capture scenes when those pages enter the audited route workflow.
- Compatibility: Documentation-only; no route, role, data or behavior changes. The SOAMS and CMS repositories remain read-only.
- Verification: Documentation check passed after adding the exact-hash review for the mobile Student Home alert image.
- Affected files: `feature-documentation/doc-map.json`, `feature-documentation/capture-runs/image-review.json`, and the existing public, instructor and student guides named in the route entries.

### DEC-20261225-009 - Start the Dean and Program Coordinator pipeline from confirmed loads

- Date: 2026-12-25
- Status: Accepted
- Scope: Dean and Program Coordinator Home course loading, Excel intake, first-load state and role documentation.
- Decision: Home lists only courses with a confirmed instructor load in the selected term. It starts with an empty named table region and zero counts until a reviewed Excel import is confirmed. A confirmed workbook can create a missing course and its instructor assignment together. The full catalog and its filters stay on Course.
- Reason: Course rows, teaching content and assessment work must begin after management has loaded the actual course assignment.
- Egress: Home summary cards, table state, search, Excel import, first-load persistence, reload, desktop and mobile captures, the course-load manual, walkthrough, workflow register, core-flow task and owner-preservation decision must describe the same sequence.
- Compatibility: Preserve Course catalog actions, selected academic term, Dean and Program Coordinator authorization, verified Admin support and reload-safe import confirmation. The empty Home state does not create or remove records by itself.
- Verification: The focused Dean-record and teaching-load browser run passed 26/26 desktop/mobile checks. The targeted capture run `2026-12-25T03-20-51-955Z-19d78f8b` passed 18/18; the four changed Home images were opened and reviewed at their recorded SHA-256 hashes. `npm run verify` passed docs, lint and typecheck, then 7 unrelated filesystem-backed native cases failed with PGlite `ENOSPC` while C: had about 3 MB free. Before release, no production records had been reset. Final npm run verify passed docs, lint, typecheck, all 131 native test files, production build and deployment checks; the full desktop/mobile browser suite passed 992/1,006 with 14 configured skips and 0 failures. Commit 09b9ff065da534aeb5336b018595fdaecb2b8986 is pushed and deployment dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ is Ready; canonical home and AI health returned HTTP 200. The one-time reset was refused before backup or truncation because the protected auth.users digest changed; no academic rows or storage objects were deleted. See DEC-20261226-003.
- Affected files: `edupulse-app/src/components/academic/DeanCourses.jsx`, the Dean-record and teaching-load browser tests, the Home snapshot and role-restoration tests, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`, Manual 46 and 47, the restored-role walkthrough, and the affected Home screenshot/capture review files.


### DEC-20261225-010 - Distinguish provider setup, generation access and agent execution

- Date: 2026-12-25
- Status: Accepted
- Scope: Hosted provider configuration, model catalogs, generation checks and the Agentic RAG status panel.
- Decision: Pasting a provider credential starts its provider-specific validation and compatible text-model discovery, selects a preferred model, and saves the existing account-bound encrypted connection. Setup sends no generation request. A catalog listing does not prove account generation access or quota; only the explicit optional generation check sends a short request and can consume quota. Nous Portal's public catalog remains explicitly key-unverified. Preserve the last successful credential, selected model and encrypted catalog across temporary catalog failures. Route all nine named agents through the existing shared server generation closure and show statuses only from actual sanitized run reports; never infer agent readiness from provider connectivity. Do not silently change the selected provider/model or use a paid or local fallback.
- Reason: Make provider setup low-friction while keeping credential validation, model availability and live inference capability distinct. Give staff truthful visibility into actual agent participation without exposing prompts, replies, source text or credentials.
- Egress: Provider settings, Pulse provider/model selection, provider and pipeline health, every chat/courseware agent, account-scoped agent activity, catalog retention, SQL migration, tests, System Manual 8 and 17, shared walkthrough, backend notes, captures, workflow register and release evidence must match.
- Compatibility: Follows DEC-20261225-002, DEC-20261225-003 and DEC-20261225-004. Existing provider ownership, encryption, explicit model choice, auth gates and no-on-device-inference remain. The new database index/RPC only reads the caller's latest sanitized agent run and does not change academic records.
- Verification: Provider browser suite passed 40/40 with synthetic fixtures; provider snapshots passed 13/13, AI pipeline capture 1/1 and shared walkthrough capture 9/9. The OpenAI quota regression passes 3/3 and confirms the single bounded catalog retry is separate from paid inference. Agent activity and AI health are bound to effective account scope; `tests/agent-run-scope.test.ts` covers owner changes, late health responses and cross-account status hiding. The display says “Latest run” because failed and policy-declined runs also appear. Provider health reads only the retained catalog; `tests/provider-health.test.ts` verifies health polls never call the model provider, including for legacy connections without a saved catalog. Catalog HTTP requests run on Settings open or explicit synchronization rather than each minute status poll. The first full `npm run verify` reached 129 native test files and found one obsolete assertion that counted a catalog retry as an inference retry; that assertion now follows DEC-20261225-004. After the owner cleared the approved generated artifacts, the rerun passed docs:check, lint (existing warnings), typecheck, all 131 native test files, the production build and deployment checks. The full browser suite passed 992/1,006 with 14 configured skips and 0 failures. Clean-worktree dry-run listed exactly 20261225130000_account_recent_agent_run.sql; it was applied and confirmed. Final npm run verify passed docs, lint, typecheck, all 131 native test files, production build and deployment checks; the full desktop/mobile browser suite passed 992/1,006 with 14 configured skips and 0 failures. Commit 09b9ff065da534aeb5336b018595fdaecb2b8986 is pushed and deployment dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ is Ready; canonical home and AI health returned HTTP 200. Anonymous health reports provider none and ready false; browser fixtures are synthetic and do not prove live account access, quota or response quality. The academic reset was refused by its protected digest guard before mutation.
- Affected files: edupulse-app/server/connections.ts, edupulse-app/server/providerStore.ts, edupulse-app/server/providers.ts, edupulse-app/server/http.ts, edupulse-app/src/components/ai/ProviderConnection.jsx, edupulse-app/src/components/ai/AISettings.jsx, edupulse-app/src/components/ai/ai.css, edupulse-app/src/lib/aiClient.ts, edupulse-app/src/lib/agentRunScope.ts, edupulse-app/supabase/migrations/20261225130000_account_recent_agent_run.sql, provider and agent status tests including edupulse-app/tests/openai-quota.test.ts and edupulse-app/tests/agent-run-scope.test.ts, provider snapshots, feature-documentation/WORKFLOW-REGISTER.md, feature-documentation/system-manual/08-ai-connections/README.md, feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery/README.md, feature-documentation/system-walkthrough/02-shared-interface/README.md, feature-documentation/backend-system/README.md, and feature-documentation/backend-system/supabase.md.

### DEC-20261225-011 - Correct the Hugging Face Free account label

- Date: 2026-12-25
- Status: Accepted
- Scope: Hugging Face Inference access hints in provider setup, model route details, documentation and regression coverage.
- Decision: State that Hugging Face Free accounts have no included monthly Inference Providers credits. Preserve **Potential $0 route** only when current catalog metadata marks a live route free, and state that account access can vary and default routing can choose a paid provider. A model catalog entry does not prove generation access.
- Reason: The current official pricing page lists no included monthly credits for Free users. The previous $0.10 credit copy could lead users to expect included funds or select the provider believing their generation requests were covered.
- Egress: Update provider cards and model details, native and browser expectations, synthetic provider fixtures, provider and Pulse manuals, backend pricing docs, workflow register, captures and exact-hash image review. The route remains manually selected and account credentials, providers and fallback behavior are unchanged.
- Compatibility: Follows DEC-20261225-002 and DEC-20261225-010. It changes only access/pricing guidance; it does not alter model discovery, routing, authentication, saved credentials, live generation or database state.
- Verification: The focused provider and agent regression set passed 22/22, including `tests/connections.test.ts`, `tests/openai-quota.test.ts`, `tests/agent-run-scope.test.ts`, `tests/provider-health.test.ts`, and `tests/agent-status.test.ts`. Typecheck passed and lint exited 0 with existing warnings. Targeted capture run `2026-12-25T08-11-31-741Z-44660665` passed 2/2; its five changed provider images were opened and reviewed and their exact hashes were recorded in `feature-documentation/capture-runs/image-review.json`. The subsequent full `npm run verify` passed docs:check, lint, typecheck, all 131 native test files, production build and deployment checks. `check:decision-log` passed after the final image review record. The corrected full desktop/mobile browser suite passed 992/1,006 with 14 configured skips and 0 failures; commit 09b9ff065da534aeb5336b018595fdaecb2b8986 was pushed and deployed Ready as dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ. Synthetic fixtures do not prove live access or route pricing. Synthetic fixtures do not prove live access or route pricing.
- Affected files: `edupulse-app/server/connections.ts`, `edupulse-app/src/components/ai/ProviderConnection.jsx`, `edupulse-app/tests/connections.test.ts`, `edupulse-app/tests/browser/provider-fixture.ts`, `edupulse-app/tests/browser/provider-connection.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/backend-system/decisions/005-provider-access-pricing-labels.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/system-manual/08-ai-connections/README.md`, `feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery/README.md`, and `feature-documentation/versions/2026-12-23-provider-free-access/README.md`.

### DEC-20261226-001 - Keep browser regressions aligned with current settings and empty-load states

- Date: 2026-12-26
- Status: Accepted
- Scope: Provider setup/recovery browser tests, pipeline diagnostics and Dean/Program Coordinator Home restoration checks.
- Decision: Browser tests follow the current disclosure controls: provider cards are inside **Browse providers and access plans**, model synchronization and optional generation checks are inside **Advanced settings and diagnostics**, and the pipeline timestamp is inside the collapsed **Pipeline diagnostics** section. Saving a changed Claude workspace on an existing key sends the current workspace choice. Management Home tests address the **Loaded courses and instructor loads** region. Synthetic Dean and Program Coordinator accounts without confirmed loads assert the empty first-load state; a support fixture with a confirmed assignment still checks its persisted row.
- Reason: The full browser run exposed tests using controls and region names from an older interface. Several Dean restoration checks also expected a seeded load despite the empty-start workflow defined in DEC-20261225-009. The Claude workspace rerun found that the saved-key path reused its prior workspace ID and ignored the selected replacement.
- Egress: Update the provider loading and recovery fixtures, workspace credential payload, role-restoration and Admin-support regression scenarios, and provider recovery/loading captures. Provider selection, credential ownership, generation verification and academic records retain their existing boundaries.
- Compatibility: Preserve the saved provider key while synchronizing its selected workspace, the current provider setup and manual verification boundary, the collapsed diagnostics default, and the empty Dean/Program Coordinator Home until an Excel load is confirmed. Support fixtures with a confirmed course load remain covered.
- Verification: The first complete desktop/mobile browser run reported 23 failing cases among 1,006 tests and 14 configured skips. After correcting current control labels, empty-load expectations, and the saved Claude workspace request, the combined focused browser set passed 26/26 desktop/mobile cases. Capture run `2026-12-26T04-05-27-583Z-19997f74` passed 11/11 selected snapshots; the updated Manual 17/19 images were opened and their current SHA-256 values were recorded in `feature-documentation/capture-runs/image-review.json`. Manual 19 now describes the provider disclosure, advanced actions, and saved-provider switching shown in the refreshed scenes. The first full rerun passed 987/1,006 cases with 14 configured skips and exposed five suite-level regressions recorded in DEC-20261226-002. `npm run verify` now passes docs, lint, typecheck, all 131 native test files, production build and deployment checks; type-only annotations were added to the Pulse navigation test helpers. The corrected full browser release suite passed: 992 passed, 14 configured skips and 0 failures across 1,006 cases. Browser fixtures remain synthetic. Final npm run verify passed docs, lint, typecheck, all 131 native test files, production build and deployment checks; the full desktop/mobile browser suite passed 992/1,006 with 14 configured skips and 0 failures. Commit 09b9ff065da534aeb5336b018595fdaecb2b8986 is pushed and deployment dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ is Ready; canonical home and AI health returned HTTP 200. The production migration was applied after exact clean-worktree comparison. The empty-start reset remains blocked by its protected digest guard as recorded in DEC-20261226-003.
- Affected files: `edupulse-app/src/components/ai/ProviderConnection.jsx`, `edupulse-app/tests/loading-feedback-fixture.ts`, `edupulse-app/tests/browser/pulse-navigation.spec.ts`, `edupulse-app/tests/browser/pulse.spec.ts`, `edupulse-app/tests/browser/workflows.spec.ts`, `edupulse-app/tests/browser/role-restoration.spec.ts`, `edupulse-app/tests/browser/class-lists.spec.ts`, `edupulse-app/tests/management-support-ui.ts`, `edupulse-app/tests/snapshots/pulse-navigation.spec.ts`, `edupulse-app/tests/snapshots/walkthrough.mobile.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery/README.md`, `feature-documentation/system-manual/19-loading-and-saved-connections/README.md`, and affected Manual 17 and Manual 19 captures.

### DEC-20261226-002 - Isolate long browser persistence scenarios and await settled saves

- Date: 2026-12-26
- Status: Accepted
- Scope: Full desktop/phone browser-suite stability for Pulse history, private-library uploads and instructor assessment reload restoration.
- Decision: Tests that exercise bounded account-like persistence must clear only their synthetic local fixtures before setup when the full suite shares one temporary database. A reload assertion after a save must wait for the saved UI state, not only observe a write in the test transport. Keep the actual 100-thread and 50-document product limits unchanged.
- Reason: The 1,006-case run reported five failures. The private-history scenario reached the existing 100-thread cap, and the library upload scenario ran after earlier synthetic documents had accumulated. The instructor test polled a fixture mutation that precedes React's handling of the successful response and then reloaded while **Add assessment** was still current. All three paths passed against a clean isolated database; the instructor failure was a test timing defect, while the persistence scenarios need repeatable synthetic setup.
- Egress: `pulse-tools.spec.ts` removes only synthetic memories and conversations before the private-history scenario; `pulse-actions.spec.ts` removes only synthetic knowledge documents before the file-to-library scenario; `instructor-courses.spec.ts` waits for the form to close and the saved-reader dialog to appear before reload. Update the workflow register with the recurring failure and its regression locations. No UI, stored data contract, API limit or feature behavior changes.
- Compatibility: The browser runner continues to create one fresh temporary store per complete run, and the capacity-recovery test continues to assert a real 409-style client retry state. Reload still restores a modal or reader that the UI had actually opened before reload.
- Verification: The three desktop/phone paths passed 6/6 after the changes. `npm run verify` passed docs:check, lint, typecheck, all 131 native test files, production build and deployment checks. The complete desktop/mobile `npm run test:browser` run passed 992/1,006 with 14 configured skips and 0 failures. Commit 09b9ff065da534aeb5336b018595fdaecb2b8986 was pushed and deployment dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ is Ready. The guarded reset was refused before mutation because the protected auth.users digest changed; see DEC-20261226-003.
- Affected files: `edupulse-app/tests/browser/pulse-tools.spec.ts`, `edupulse-app/tests/browser/pulse-actions.spec.ts`, `edupulse-app/tests/browser/instructor-courses.spec.ts`, and `feature-documentation/WORKFLOW-REGISTER.md`.

### DEC-20261226-003 - Stop the first-load reset when protected production state has drifted

- Date: 2026-12-26
- Status: Accepted
- Scope: One-time production academic reset for the Dean and Program Coordinator first-course-load test.
- Decision: Treat the reset SQL's pinned protected-row digest as a release guard. If a protected account, provider, chat or audit table no longer matches, stop before creating the recovery table or truncating academic data. Do not replace the expected digest or rerun against a refreshed baseline without reviewing the changed protected state and obtaining an updated owner-approved reset plan.
- Reason: The reviewed production script detected a changed protected digest in `auth.users`. The observed protected account state no longer matched the reviewed reset scope.
- Egress: The first-course-load runbook, production validation and workflow register record the refusal. Home is ready for an empty first upload, but production still contains existing academic records.
- Compatibility: The attempt stopped before backup-table creation or truncation. Read-only checks showed 91 course rows, 546 publications and 8,815 assessment attempts; no academic row or storage object was deleted. All eight exact-matched production teaching objects remain intact.
- Verification: The SQL returned `A protected account, provider, chat or audit table changed in auth.users. No academic data was reset.` The recovery table is absent. The reset digest was not edited and no second write attempt was made.
- Affected files: `feature-documentation/versions/2026-12-25-first-course-load/README.md`, `feature-documentation/versions/2026-12-25-first-course-load/validation/results.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/backend-system/supabase.md`, and `feature-documentation/backend-system/vercel.md`.

### DEC-20261226-004 - Retract top-bar labels by header width and harden AI request handling

- Date: 2026-12-26
- Status: Accepted
- Scope: Shared top-bar navigation on wider screens, provider/chat request handling, web research concurrency and retained-source lookup.
- Decision: Scale primary-nav link padding proportionally to the top bar's own container width (`cqi`) and hide only the text labels when the header's content width falls below 1150 px, restoring labels as soon as space returns. Keep every destination accessible with a screen-reader label. In the backend, apply the 600,000-byte `academic` body ceiling, read streaming JSON with byte caps, invalidate stale provider verification on `PROVIDER_KEY_LIMIT` while keeping `PROVIDER_PLAN_REQUIRED`, abort agent-run audit inserts cleanly after 2.5 s, run provider and scholarly web searches concurrently, and match hosted retained sources by stored `url` or `reference->>url`.
- Reason: Viewport-only media queries collapsed nav labels to icons on wide monitors whenever the Pulse rail or other header content narrowed the bar. Unbounded request reads, leaked audit timers and serial research calls caused avoidable resource and latency failures.
- Egress: Update the shared-interface guide and workflow register with the container-query retraction contract, and add browser overlap assertions plus backend regressions. On integration with current main, preserve main's additional `PROVIDER_PLAN_REQUIRED` invalidation code and the newer provider captures.
- Compatibility: All role nav destinations, mobile menu behavior, expanded Pulse 456 px rail, account authorization boundaries, provider credentials and stored academic data remain unchanged. No database migration or schema change is required.
- Verification: On the original branch, nav geometry checks showed zero overlap and zero overflow across instructor/student/dean/associate_dean at 1180-1920 px with Pulse closed and open, and `tests/browser/layout-reload.spec.ts` passed 12/12 with 2 configured skips. Focused backend tests passed 65/0 and `eval:rag` reported 8/8 task successes with `privateOwnerIsolation: true`. Integration verification on current main follows in the release commit.
- Affected files: `edupulse-app/src/index.css`, `edupulse-app/src/components/layout/Layout.jsx`, `edupulse-app/src/components/pulse/connected-pulse.css`, `edupulse-app/server/http.ts`, `edupulse-app/server/agentRuns.ts`, `edupulse-app/server/external/web.ts`, `edupulse-app/server/sources/store.ts`, `edupulse-app/tests/ai.test.ts`, `edupulse-app/tests/node-adapter.test.ts`, `edupulse-app/tests/openrouter-free.test.ts`, `edupulse-app/tests/browser/layout-reload.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/backend-system/README.md`, and `feature-documentation/system-walkthrough/02-shared-interface/README.md`.

### DEC-20261226-005 - Remove unreferenced frontend code, assets, imports and the lenis dependency

- Date: 2026-12-26
- Status: Accepted
- Scope: Repository tidiness in `edupulse-app` source, styles, snapshot specs and dependencies.
- Decision: Delete unreferenced components (`KnowledgeLibrary.jsx`, `OutlineMultiSelect.jsx`, `ExportOptions.jsx`, `ScreenReaderAnnouncer.jsx`), the unused `sixLayerCategories.js` data file, two unused hero WebP assets and their dead CSS rules. Remove 36 unused imports/parameters flagged by oxlint, deduplicate three mobile snapshot specs by importing their desktop counterparts, fix the `openInstructorLesson` fixture arity, simplify a redundant Escape handler in `Syllabus.jsx`, and uninstall the unused `lenis` dependency. Retain all 10 legitimate `.d.ts` companions, historical capture-run evidence, deliberate Vercel lockfile pins (`@emnapi/*`, `@napi-rs/canvas`), dynamically globbed `cit-community-*.webp` assets, ~168 candidate CSS classes with possible visual impact, and operational scripts under `scripts/` that are not documented but remain available for maintenance.
- Reason: Remove verified dead code and dependencies without risking visual capture regressions or deleting operational tooling. A stale historical note in `feature-documentation/versions/2026-10-30-landing-v3/README.md` was corrected to state that `lenis` was removed in a later cleanup.
- Egress: Lockfile and dependency documentation change only through removal of an unused package; no user-visible route, feature, or stored-data contract changes.
- Compatibility: No feature removal; every deleted component had zero imports and zero documentation references. The `@emnapi/*` and `@napi-rs/canvas` Vercel pins and all captured screens remain intact.
- Verification: `npm run lint`, `npm run typecheck`, `npm test` targeted checks and `tests/operator-steps.test.ts` in isolation passed; one full-suite native run had a transient `operator-steps.test.ts` failure that passed on rerun. `npm run docs:check` passed. No migration is required.
- Affected files: `edupulse-app/package.json`, `edupulse-app/package-lock.json`, the deleted files above, `edupulse-app/src/components/ai/ai.css`, `edupulse-app/src/components/syllabus/outline-editor.css`, `edupulse-app/src/pages/Syllabus.jsx`, `edupulse-app/tests/snapshots/{load-field-edit-mobile,outline-selector.mobile,targeted-outline-mobile,workspace-cache}.spec.ts`, other import-only test/source files listed in the commit, and `feature-documentation/versions/2026-10-30-landing-v3/README.md`.

### DEC-20261226-006 - Recapture the shared-interface scenes against current main

- Date: 2026-12-26
- Status: Accepted
- Scope: Shared-interface walkthrough captures and visual review provenance after integrating DEC-20261226-004 on current main.
- Decision: Recapture only the `02-shared-interface` desktop scenes with `SNAPSHOT_SCENES=^02-shared-interface/` on the integrated tree instead of porting older screenshots from the original branch. Keep main's newer provider, notification and settings content and record exact-hash review attestations for all 15 changed images.
- Reason: The original nav branch predates main's provider and first-load updates; porting its PNGs would have replaced current UI evidence with stale scenes. Targeted recapture keeps the guide, manifest and capture-run evidence consistent with `main`.
- Egress: `capture-runs/latest.json`, a new passed capture report, `capture-manifest.json` and `image-review.json` carry the refreshed hashes. Twelve hashes exactly match the earlier visually reviewed nav capture; the three scenes affected by later main changes were checked by full-image pixel comparison against the prior main captures, with differences confined to top-bar nav geometry and minor dynamic status text. No guide text needed correction beyond the already-updated shared-interface top-bar description and workflow register.
- Compatibility: All 110 walkthrough scenes remain present in the manifest with zero reported problems; no route, role, provider or academic behavior changes.
- Verification: Capture run `2026-12-26T12-37-42-828Z-ae88d18c` passed 9/9 selected suites with `sourceUnchangedDuringRun: true`; `npm run docs:check` passed links, screenshots, capture runs, route coverage and freshness. `tests/browser/layout-reload.spec.ts` passed 6/6 desktop cases with 1 configured mobile skip on the integrated tree, including the nav label/retraction assertions. No migration is required.
- Affected files: `feature-documentation/capture-runs/2026-12-26T12-37-42-828Z-ae88d18c.json`, `feature-documentation/capture-runs/latest.json`, `feature-documentation/capture-runs/image-review.json`, `feature-documentation/system-walkthrough/capture-manifest.json`, 15 PNGs under `feature-documentation/system-walkthrough/02-shared-interface/`, and `decisions.md`.
### DEC-20261226-007 - Keep the Pulse launcher size stable across modal layers

- Date: 2026-12-26
- Status: Accepted
- Scope: Floating Pulse launcher placement and sizing with page overlays and dialogs.
- Decision: Keep the launcher at its responsive normal size when a modal opens. Place it in the reserved bottom-right edge area, then let active-surface collision avoidance move it only when it would cover a reachable modal control. Never shrink it as a modal-state styling shortcut.
- Reason: Modal-only CSS changed the desktop launcher from 80 to 60 pixels and the phone launcher from 48 to 44 pixels while separately resizing the mascot SVG, causing the reported inconsistent appearance.
- Egress: Update launcher CSS, desktop and phone teaching-plan capture regressions, Manual 44, Pulse guidance, image-review evidence, the Pulse dock workflow register, the release record and Vercel deployment evidence. No account, academic, provider or persistence behavior changes.
- Compatibility: Preserve the ordinary desktop and phone launcher dimensions, safe-area inset, drag, perch, modal collision avoidance and the modal's reserved bottom edge.
- Verification: Integrated capture run `2026-12-26T13-10-57-317Z-8e2d4168` passed 2/2 with `sourceUnchangedDuringRun: true`; opened and reviewed the updated mobile and desktop scenes, with the unchanged landscape image retaining its existing exact-hash review. `npm run verify` passed documentation checks, lint, type checks, all 131 native test files, the production build and deployment checks. The complete browser run finished with 990 passed and 14 configured skips; its two failures were a browser-context `ENOSPC` while writing a landing-page trace and a 30-second timeout in the Program Coordinator student-directory filter. A focused rerun of the landing case and both Dean/Program Coordinator directory cases passed 3/3.
- Affected files: `edupulse-app/src/components/pulse/connected-pulse.css`, `edupulse-app/tests/snapshots/instructor-course.spec.ts`, `edupulse-app/tests/snapshots/instructor-course.mobile.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/README.md`, `feature-documentation/system-manual/44-instructor-course-workspace/README.md`, `feature-documentation/system-manual/07-pulse-guidance/README.md`, `feature-documentation/capture-runs/`, `feature-documentation/backend-system/vercel.md`, and `feature-documentation/versions/2026-12-26-pulse-launcher/`.
### DEC-20261226-008 - Cancel obsolete authenticated reads at the database transport

- Date: 2026-12-26
- Status: Accepted
- Scope: Academic reads, workspace reads, selected-account authorization, and Pulse account evidence.
- Decision: Extend ADR-006 by passing the request signal to Supabase and stopping academic paging on cancellation. Reuse a single authorized snapshot within one Pulse context resolution. Initialize cached academic data once per session mount and serialize the workspace journal once per persistence effect.
- Reason: A discarded browser response previously left server work active. Repeated cache parsing and serialization also ran on the browser main thread.
- Egress: The backend audit and workflow register describe the read pipeline and capture the next bounded projection checkpoint. UI steps and screenshots remain applicable because DTOs, loading states and controls are unchanged.
- Compatibility: Existing ordinary RLS, audited support, current subject checks, workspace revisions, journal recovery and explicit refresh behavior continue to apply. This change needs no schema migration.
- Verification: 12 focused tests passed, including ordinary and delegated management cancellation, support authorization and conditional workspace reads. The two instructor Home reload captures passed in run `2026-12-26T14-04-16-787Z-faf60b43` and both images were opened and reviewed. The local serialization benchmark and remaining release verification are recorded in the performance audit.
- Affected files: `edupulse-app/server/database.ts`, `edupulse-app/server/http.ts`, `edupulse-app/server/workspace.ts`, `edupulse-app/server/domains/`, `edupulse-app/src/context/AcademicContext.jsx`, `edupulse-app/src/context/WorkspaceContext.jsx`, `edupulse-app/tests/pulse-context.test.ts`, and the backend, workflow and core flow records.

### DEC-20261226-009 - Use confirmed revisions on explicit owner workspace refresh

- Date: 2026-12-26
- Status: Accepted
- Scope: Settings Data & Privacy workspace refresh.
- Decision: Reuse ADR-006's existing conditional endpoint for a clean, confirmed cloud workspace held in memory by the ordinary owner. A full initial read is still required after reload. Admin support keeps its verified full-workspace read. Academic refresh runs through its existing authorization and invalidation path.
- Reason: The Settings refresh requested the whole document even when the authorized revision had not changed.
- Egress: Update conditional browser regressions, Manual 27, the workflow register and the performance audit checkpoint.
- Compatibility: Dirty draft repair, explicit backup, revision mismatch behavior and audited delegation retain the existing paths. No migration or new cache is required.
- Verification: Desktop and phone owner/support refresh browser tests passed 4/4. The owner test confirms the matching revision request and the full read after reload. The support test checks the selected subject on every workspace read. Capture run `2026-12-26T14-11-15-853Z-e3ac078e` passed and its three images were reviewed. The linked workspace-size query measured a median document of 674,009 bytes before compression.
- Affected files: `edupulse-app/src/context/WorkspaceContext.jsx`, `edupulse-app/tests/browser/workspace-cache.spec.ts`, Manual 27 and the performance audit, backend, workflow and decision records.

### DEC-20261226-010 - Group staff delivery records by course before computing load rows

- Date: 2026-12-26
- Status: Accepted
- Scope: Dean and Program Coordinator instructor load lists, including delegated support.
- Decision: Index released publications and schedules once per current list model. Use the same delivery calculator for each assigned syllabus and for the independently opened course detail.
- Reason: The list repeatedly scanned all publications and schedules for each assignment. An interleaved synthetic comparison with 91 assignments and 546 publications measured calculation p95 of 18.75 ms before and 3.82 ms after.
- Egress: Update the load workspace guide, capture evidence, workflow register, core-flow checkpoints, audit benchmark and performance release record.
- Compatibility: Preserve assignment matching, separate teaching copies, visibility, per-block release windows and roster counts. No API or migration changes.
- Verification: All four delivery oversight tests passed, including batched and detail summary parity. Capture run `2026-12-26T14-17-28-932Z-8fae70bd` passed four Dean and Program Coordinator desktop/phone scenarios. Five resulting manual and walkthrough images were opened and reviewed. The performance validation records the completed native verification, focused tests on batching, the current full-browser release gate, and the read-only linked migration result for the pushed cancellation checkpoint.
- Affected files: `edupulse-app/src/components/academic/StaffCourseLoads.jsx`, `deliveryOversight.ts`, `edupulse-app/tests/delivery-oversight.test.ts`, Manual 36, and the workflow and audit records.

### DEC-20261226-011 - Record Admin startup calls and the linked term query plan

- Date: 2026-12-26
- Status: Evidence recorded under ADR-006. Existing decisions remain applicable.
- Scope: Delegated startup and confirmed course-load term filtering.
- Decision: Separate local production-build transition measurements from hosted SQL timing. Preserve current revision invalidation and index definitions pending representative authorized comparisons.
- Verification: The four-role transition probe measured six calls through readiness for Dean, Program Coordinator and Student, and seven for Instructor. The linked diagnostic plan matched 27 course loads and filtered 132 other rows, with one execution at 131.785 ms.
- Egress: Update the performance audit and verification record. No application interface, workflow, or schema changed.

### DEC-20261227-001 - Verify the existing database relationships and remote release candidate

- Date: 2026-12-27
- Status: Evidence recorded under ADR-006. Existing decisions remain applicable.
- Scope: Hosted catalog relationships and migration verification for remote main `eb9ef51e`.
- Decision: Document physical foreign keys separately from logical workspace, term, roster and handover associations. Preserve the existing schema pending evidence from authorized workflow benchmarks.
- Verification: Linked catalog inspection verified foreign-key nullability and uniqueness across the 29 public and 20 private relations. An aggregate sample sized a publication list at 140,683 bytes versus 1,030,849 for its complete row JSON, before transport compression. The documented production preflight passed. The dry run from a clean detached checkout reported no pending migrations. GitHub's billing lock prevented its verification job from starting. Local browser verification resumed with a persisted log.
- Egress: Expand the audit diagrams and record release-gate evidence. No application interface, workflow, or schema changed.

### DEC-20261227-002 - Run the Vercel API in the linked Supabase region

- Date: 2026-12-27
- Status: Accepted under ADR-006.
- Scope: Node API deployment region.
- Decision: Set one Vercel region, `sin1`, in the checked-in application configuration and verify it in the deployment check. The current Ready API runs at `iad1` and the linked database is at `ap-southeast-1`.
- Reason: Authentication, database reads and Storage calls cross regions in the previous deployment. Align the Node function with the institutional data path.
- Compatibility: The API build, credentials, database migrations and application behavior retain their existing contracts. Production probes and deployment inspection will verify the region after release.
- Verification: The added Singapore configuration assertion and existing deployment checks passed locally. The release record captures a separate ten-request public probe against the previous deployment.
- Egress: Update the Vercel runbook and performance audit. No UI or capture changes are required for the deployment region.

### DEC-20261227-003 - Make the provider-link regression independent of live media

- Date: 2026-12-27
- Status: Accepted. The existing instructor attachment contract remains applicable.
- Scope: Instructor classroom browser verification.
- Decision: Serve a synthetic player at the expected embed URL in the provider-link test and assert that it loads only after the explicit action. Keep the saved link, external redirect and invalid URL checks.
- Reason: Live provider JavaScript raised a browser storage-access error and failed the page-error assertion, which made EduPulse release verification depend on an external player.
- Egress: Update the instructor links workflow row and release validation. Application behavior and screenshots are unaffected by the fixture.
- Verification: Both focused browser cases passed with the isolated provider fixture on desktop and phone.

### DEC-20261227-004 - Synchronize the monitoring summary browser check with tab navigation

- Date: 2026-12-27
- Status: Accepted. The existing monitoring workflow remains applicable.
- Decision: Wait for the Assessment Scores tab to report itself selected before exercising the shared Students in this block card. Keep the viewport assertion on the assessment table.
- Reason: The Students tab had the same card label and count. A diagnostic confirmed the assessment heading was still absent after the existing readiness assertion, so the test could click the roster card during navigation.
- Egress: Update the monitoring regression and release evidence. Application behavior and screenshots are unaffected by this test synchronization.
- Verification: The corrected regression passed on desktop and phone. The six other failures from the full 1,010-case run passed on rerun without changes. The release evidence retains both runs and their limits.

### DEC-20261227-005 - Pass the reviewed API region to the archive deployment command

- Date: 2026-12-27
- Status: Accepted under DEC-20261227-002.
- Decision: Read the region from the exact remote-main commit and pass it explicitly to the scoped Vercel CLI upload. Reject a candidate that omits the intended region.
- Reason: The first Ready performance deployment returned HTTP 200 on both public routes but Vercel listed `iad1` for the API even though the nested application config specifies `sin1`.
- Egress: Update the release runbook and deployment evidence. Browser behavior and screenshots are unaffected.
- Verification: Deployment control tests passed. The canonical production alias points to Ready deployment `dpl_46PD2u4xM4aGJWiPxoYbgQfm1tiL` at `05ba1a4b`. Vercel and the public health response both confirmed `sin1` execution. Home and health returned HTTP 200. The reviewed linked Supabase dry run reported no pending migrations.

### DEC-20261227-006 - Defer Pulse history during academic startup

- Date: 2026-12-27
- Status: Accepted. Full release gates are in progress.
- Scope: Pulse archive startup on ordinary accounts and selected Admin views.
- Decision: Start the existing history read when the Pulse panel opens or carries messages needing archival. Keep the request scoped to that mounted view and continue saving pending messages after the panel closes.
- Reason: The previous build made a history request during every measured closed-panel Admin transition before the academic dashboard was ready.
- Egress: Update the private conversation guide, capture and verified support checks. Keep existing session gates, thread ownership, saved-message IDs and provider credentials.
- Verification: 60 desktop and phone browser cases passed across Pulse history, tools and Admin restoration. Capture `2026-12-27T04-15-56-813Z-2806af0c` passed and its changed recovery image was opened and reviewed. Linked read-only term inventory found that 2,286 roster and 67 catalog rows lack complete term fields. Keep their existing load/block relationships when implementing the separate management Home projection.
- Release verification: `npm run verify` passed. The initial complete browser suite reported 994 passes, 15 configured skips and one recurring mobile retained-source drag failure. The setup now awaits hit-test readiness before sampling coordinates and still exercises a genuine touch gesture, perch and fullscreen reset. Three focused repetitions per viewport passed, as did documentation, decision memory and type checks after the test-only correction. A clean complete rerun is required for release.

### DEC-20261227-007 - Restore the Pulse mascot to its bottom-right home after collisions clear

- Date: 2026-12-27
- Status: Accepted
- Scope: Pulse mascot placement on signed-in pages at desktop and phone widths.
- Decision: Keep the bottom-right home slot as the mascot's default position (80 px with 24 px right / 20 px bottom gaps on desktop; 48 px with 10 px / 12 px on phones). `avoidControls` now measures that CSS home slot before deciding to move, writes inline coordinates only while a visible control actually blocks the slot (or while a focused perch overlaps a control), and clears them via `reset()` as soon as the home slot is clear again. An intentional focused perch is preserved until focus ends.
- Reason: Placement bug reproduced in the browser: once `avoidControls` dodged even a transient control covering the bottom-right corner, it left inline `left`/`top` coordinates on the dock and never returned the mascot to the bottom-right after the obstacle disappeared, breaking the documented "bottom-right on every page" contract until a route reload or another reset.
- Egress: Document the home slot and return behavior in the shared-interface guide, record the recurring failure and regression coverage in the workflow register, and add a desktop/mobile browser regression in `tests/browser/pulse.spec.ts` that inserts and removes a bottom-right obstacle and asserts the slot returns and the launcher still opens Pulse. No screenshot replacement is needed: `16-pulse-dock.png` captures the mascot element itself, whose rendered appearance is unchanged, and the full-page placement evidence is the browser regression assertion.
- Compatibility: The stable launcher size across modal layers in DEC-20261226-007, collision avoidance around page controls, modal-layer filtering, focused-component perching, drag/drop guidance, panel layout and the 456 px expanded Pulse rail remain unchanged. No schema, migration, provider or authorization change.
- Verification: `tests/browser/pulse.spec.ts` passed 16/16 desktop/mobile cases with 2 configured skips, including the new collision-and-return regression on both viewports, and `tests/browser/retained-sources.spec.ts` passed alongside it on integrated `main`. Full `npm run verify` passed: docs, lint, typecheck, 131 native test files with 0 failures, production build and deployment check. The complete browser suite reached 293 desktop cases within its 40-minute cap with two unrelated failures: the landing "without WebGL" console-401 assertion reproduced identically on base commit `89d4b6b7`, and the outline-courseware PDF download timed out under full-suite load but passed in isolation (11.1s). Clean-worktree linked migration dry-run at this commit reported "Remote database is up to date"; no migration was pending or applied. Production deployment and Ready verification follow in this change set.
- Affected files: `edupulse-app/src/components/pulse/usePulseInteraction.jsx`, `edupulse-app/tests/browser/pulse.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/system-walkthrough/02-shared-interface/README.md`, and `decisions.md`.
- Release verification: Pushed `main` commit `c02b2fdf0b9e5728ca5c41c97fd6ff84b6546bbb` deployed from the repository-pinned remote-main archive as Ready production deployment `dpl_BPjoTiWQT4DPgkf5NY6NumnE8Gd8` with `githubCommitSha=c02b2fdf0b9e5728ca5c41c97fd6ff84b6546bbb`, `githubCommitRef=main` and region `sin1` (`X-Vercel-Id=sin1::...`). Both aliases `edupulse-prototype.vercel.app` and `edupulse-prototype-bhennys-projects.vercel.app` point to it; canonical home and `/api/ai?action=health` returned HTTP 200 (version `0.4.0`, `provider: none`, `ready: false`). Clean-worktree linked migration dry-run at the same commit reported the remote database up to date; no migration was pending or applied.

### DEC-20261227-008 - Scope management Home records to the selected term

- Date: 2026-12-27
- Status: Passed scoped verification. Full release verification pending.
- Scope: Dean and Program Coordinator Home and their explicit Excel review, including verified Admin support.
- Decision: Route these reads through one invoker projection behind the existing role checks and support gateway. Resolve loads and catalog by period, join enrollments through current projected course identities, and follow normalized email and block to enrich termless roster rows. Keep exact assignment and class counts through the existing course model.
- Reason: Management Home started the broad academic snapshot before opening a class or a report. Production aggregate diagnostics identified 2,286 roster and 67 catalog rows without term fields and about 1.04 MB of load JSON before transfer.
- Compatibility: Preserve registered learner identities, historic archive ownership, notice counts, directory-driven load controls, legacy details routes, and the existing audited authoring operations. The additive read migration changes no stored academic records. The Home cache is separated by role, subject, projection and term.
- Egress: Update the course-loading guide, workflow register, core flow and performance ledger. Run native SQL parity, role browser and capture checks before the full release gates.
- Verification: Seven native tests and eight desktop/phone browser checks passed. Six capture tests passed in `2026-12-27T06-57-45-559Z-c69e2e07`; all four changed images were opened and reviewed. The isolated SQL fixture transferred 2,444 bytes for the scoped records versus 528,570 bytes for the corresponding broad records. Directory and notice traffic and hosted latency were outside that measurement.

### DEC-20261227-009 - Check hosted provider health when an AI surface opens

- Date: 2026-12-27
- Status: In verification.
- Decision: Start connection health on the existing Pulse and Settings paths and when the instructor opens the courseware generation workspace. Keep the connection status in the existing account-scoped context and leave the provider callback and deliberate health checks available.
- Egress: Update the provider manual and startup regression. Existing saved connections, catalog recovery, manual generation checks and the delegated account boundary continue to apply.
- Verification: Ordinary instructor provider setup passed on desktop and phone. Both viewports verified that restoring a selected Dean account does not check provider health and opening Pulse starts one check. Direct System Admin dashboard health remains part of the operations console. Two provider/Pulse captures passed and the two changed conversation images were reviewed.

### DEC-20261227-010 - Verify the legal-page Home link after the opening reveal

- Date: 2026-12-27
- Status: In verification.
- Decision: Check the Privacy reveal and Home link in the foreground tab and require the link to receive pointer input before clicking. Assert the destination as well as the Home heading and intro bypass.
- Reason: The full browser rerun at `89d4b6b` recorded a click with the Privacy heading still visible. The legal page reveal animates the clickable clip independently of the layout box.
- Egress: Test-only change. Preserve the legal route, reveal, and settled interface.
- Verification: The foreground-tab regression passed on desktop and phone. The prior full run was stopped after its recorded failure and is not release evidence.
- Follow-up: Both no-WebGL cases rendered the flat landing page successfully, then failed on an unrelated HTTP 401 from the sign-in settings probe. The browser fixture now supplies the supported provider settings response, while the test still rejects every unexpected console error.

### DEC-20261227-011 - Revalidate clean saved workspaces by revision

- Date: 2026-12-27
- Status: In verification.
- Decision: Reuse the conditional workspace read when reloading a clean, positively versioned account journal and when manually refreshing. Selected Admin views pass the known revision through the existing verified gateway, which omits the JSONB document on a match. Cold loads, dirty journals and explicit discard use the complete document.
- Compatibility: The existing owner and subject checks, revision validation, synchronized saves and draft reconciliation still govern all writes. Both migrations are additive and change no saved records.
- Verification: Eight isolated native cases passed, including PGlite support authorization and claim restoration. Matching delegated fixture response was 88 bytes versus 21,125 bytes for the full snapshot. Eight desktop and phone browser cases passed across conditional workspace reload, explicit refresh, verified Admin Pulse entry and the landing recovery check. Four assignment and workspace capture cases passed, with ten changed images reviewed.
- Capture maintenance: The assigned-class documentation scenes explicitly seed an active syllabus. Other builder fixtures retain the drafted status their workflows expect.
- Integration: Reconciled the candidate with the Pulse placement release on remote main. Twelve integrated desktop and mobile capture cases passed, and the changed screenshots were opened and reviewed. Production migration and authenticated timing evidence remain pending.
- Release follow-up: The complete browser attempt found two Instructor reload failures. The shared workspace fixture matched only requests without query parameters, so revision-aware reloads bypassed its synthetic saved state. The shared restoration, draft-recovery and reference-intake fixtures now handle the conditional request and preserve original-file route isolation. The failed gate was stopped and supplies no release approval.
- Both affected tests passed on desktop and mobile after the fixture change. The assertions still check the restored file and explicit draft revision flow.
- The syllabus list and retained presentation captures passed in `2026-12-27T12-11-51-760Z-436bfef7`. The images matched their existing reviewed hashes.

### DEC-20261227-012 - Read syllabus headings and totals for Pulse workspace questions

- Date: 2026-12-27
- Status: In verification.
- Decision: Route workspace evidence to an owner-scoped summary with exact counts and the first 12 syllabus headings, statuses and outline lengths. A workspace-only question skips the general academic read. For verified selected accounts the audited support operation invokes the same projection under the effective account.
- Compatibility: The operation applies the existing workspace policy, keeps saved revision and write authority in the workspace table and returns no document bodies or attachment records. Multi-domain questions retain the existing academic evidence.
- Egress: Update the Pulse and selected-account guides and measure both direct and delegated response scope.
- Verification: The native transport check used only the summary RPC for **Show my syllabi**. The SQL fixture verified direct and delegated parity, student denial, owner isolation and actor claim restoration. Serialized fixture payload was 1,047 bytes for the summary versus 57,461 bytes for the workspace.
- Capture: The selected Instructor support response passed and was opened and reviewed in capture `2026-12-27T11-50-56-831Z-297e1c0d`. Output uses synthetic account records.
- Release follow-up: The complete native gate exposed an unnecessary summary read before detailed syllabus lookup. The shared detail predicate now lets the existing authorized passage search answer policy and week questions independently of the summary. Keep `system-lookup.test.ts` in the release gate.

### DEC-20261227-013 - Retrieve management Schedule independently from academic detail

- Date: 2026-12-27
- Status: In verification.
- Decision: Route staff Schedule to a read-only projection of selected-term loads, meeting provenance, course classifications, term choices and compact alert inputs. Verified delegated staff use the same projection. Class-list evidence and directory records are deferred until a class-list review explicitly opens from Schedule.
- Compatibility: Reuse the existing meeting interpretation, term/filter restoration and load action paths. Read legacy printed meeting rows without rewriting their assignments. Preserve the lookup and confirmation boundary for Pulse class-list imports.
- Verification: Eight isolated native cases passed. Exact meeting interpretation matched the previous record set for the representative loaded classes. The same SQL fixture returned 1,645 bytes of meeting projection versus 526,282 bytes for the broad record set. Hosted metrics, complete browser verification and release are pending.
- Follow-up: Both browser viewports confirmed that only the Schedule read occurs on entry and one matching-records request follows an explicit Pulse class-list review. The mount effect skips a request if its controller was already canceled during rendering or navigation.

### DEC-20261227-014 - Keep Pulse at its edge beside keyboard-scrollable calendars

- Date: 2026-12-27
- Status: In verification.
- Decision: Collision detection treats a keyboard-scrollable calendar as a surface and checks the actionable controls inside it. Keep the region keyboard focusable. Avoid repeating the layout measurement solely because Pulse updated its own styles.
- Evidence: The management Schedule capture still moved Pulse to the middle of the header after DEC-20261227-007. The entire focusable timetable was classified as one blocked area even when the launcher covered only an empty slot.
- Egress: Update the placement regression and visual capture. Continue to avoid actual meeting buttons, modal controls and focused targets.
- Verification: Six production-build captures passed in `2026-12-27T12-12-33-780Z-6d1aaa6c`. The management and instructor Schedule images show Pulse in its bottom-right slot. The management capture asserts its desktop edge offset.

### DEC-20261227-015 - Read delivery aggregates for the active academic term

- Date: 2026-12-27
- Status: In verification.
- Decision: The management Syllabi & Delivery page requests lightweight course, meeting, release and block-window records for the selected academic term. Constrain the existing guarded participation calculation to those course IDs so the database still counts the exact eligible activity. Use the same query for verified Admin delegation.
- Compatibility: Preserve the term calendar, explicit teaching syllabus bindings, block windows, source versions and the rules that keep demonstrations and submission-only materials out of participation. Assessment attempts, raw scores, learner identities and publication bodies do not enter the delivery projection.
- Verification: The isolated database matched the existing summary counts for the selected term and excluded activity from the other term. Raw serialized fixture sizes were 2,135 bytes for the projected fields versus 526,777 bytes for the broader academic records. Six targeted capture cases and eight focused browser cases passed for ordinary and delegated management. The focused native run passed all 16 tests, including authorized syllabus-passage retrieval. Hosted timing, the full release gate and deployment remain pending.

### DEC-20261228-020 - Contain native verification temporary files

- Decision: Give each serial native test process a freshly created temporary directory and remove it after the process exits.
- Downstream effects: The documented verification command retains the same files, assertions and failure reporting. Tests that use the OS temporary directory no longer accumulate scratch databases across suites. Existing app data, browser captures and deployment archives are outside the test-owned directory. This follows the existing release verification decision.
- Verification: See the verification ledger in the backend performance audit for gate results. No user-facing screen or capture changes.

### DEC-20261228-002 - Reuse academic reads on unchanged workspace confirmation

- Decision: Track the workspace revision on each pending and completed academic read. A workspace response confirming the same revision reuses that read within its original authenticated account, role and projection. A newer revision still triggers an authorized reread.
- Downstream effects: The initial authorized GET and workspace request still run independently. Explicit refresh, retry, confirmed-write readback, obsolete request cancellation and selected-account isolation use the existing rules. This follows ADR-006.
- Verification: The workspace-cache browser fixture holds workspace responses and counts completed academic GETs at unchanged and changed revisions in ordinary and verified Admin instructor views. All four desktop and mobile cases passed. Unchanged revision confirmation used one academic response and a changed revision used two, with no workspace write or replayed support action. The UI and its captures do not change.

### DEC-20261228-003 - Stream the reviewed production archive into staging

- Decision: Pipe the immutable remote main archive into the private staging extractor and require both processes to complete before deployment.
- Downstream effects: Removes the intermediate tar file while preserving the reviewed SHA, target checks, regional configuration, project-local authentication and Ready verification. No application or database changes.
- Verification: Both deployment-control tests passed on Windows. Streaming candidate 144835c0 to a byte counter measured 195,399,680 bytes. The production deployment command was not invoked.

The candidate branch remains separate from production. GitHub Actions refused to start the release checks. Keep the existing gates and see the performance audit for the local rerun status.

### DEC-20261228-004 - Wait for the authorized class before exercising theme changes

- Decision: The QR browser and capture cases confirm the authorized Class Code on the legacy route before using the Appearance settings helper.
- Downstream effects: Exercises return to the authorized class after opening Appearance and still verifies decoding, clipboard and reload without academic writes. This follows the preserved class-code and view-restoration decisions.
- Verification: The serial release browser run stopped because the dark delegated case returned to Home instead of the class. All ten focused desktop and mobile cases passed. The dark-mode capture passed and its reviewed image contains the correct class, block and readable QR.

### DEC-20261228-005 - Verify the public Home view before checking its active link

- Decision: The public navigation regression waits for the visible Home heading after returning from Pulse before asserting the exact active link.
- Downstream effects: Preserves the public routes, current-page styling, 3D workflow and navigation control. The check verifies both the actual Home view and its accessibility state.
- Verification: The serial browser gate reported the outgoing Pulse link while the URL already named Home. The focused desktop and mobile cases passed the complete navigation sequence.

### DEC-20261228-006 - Count private library documents for provider diagnostics

- Decision: Use the authenticated owner count for the health endpoint. Local database verification uses the same owner predicate without grouping chunk rows.
- Downstream effects: Existing provider setup, retained catalogs, library indexing and agent activity remain on their current authorization paths. The reported count belongs to the signed-in actor in a selected Admin view. This follows the approved provider status and scoped retrieval decisions.
- Verification: Hosted transport fixture verifies an exact count without a response body, actor ownership and a failed count response. Local RAG fixture covers a populated owner and an empty second owner. The two focused native suites passed all nine cases. UI and captures are unchanged.

### DEC-20261228-007 - Calculate Instructor Home panels only when opened

- Decision: Gate the retained To review and Upcoming list calculations by their restored panel route.
- Downstream effects: Keep the instructor class cards and legacy panel links. Plain Home skips the extra publication, saved-content and assessment scans. This change is limited to rendering and does not change network or persistence contracts.
- Verification: The instructor classroom regression passed on desktop and mobile with both retained panels restored after reload. The screenshots and visible controls are unchanged.

### DEC-20261228-008 - Record the existing selected-roster index plan

- Decision: Preserve the current indexes while evaluating direct roster reads by stable course and block identity.
- Downstream effects: No schema, role or data changes. This follows ADR-006 and the existing evidence requirement for indexing changes.
- Verification: Read-only production EXPLAIN used the course primary key and enrollment course/block index. The performance audit records the plan timings and the separate limits of the PostgreSQL usage counters.

### DEC-20261228-009 - Verify Pulse collision against page layout changes

- Decision: Move the actual search control across Pulse in the browser regression. Pulse recomputes placement for outside layout changes while ignoring placement mutations it generates itself.
- Downstream effects: Preserve the tested ability to focus the search control, keep Pulse inside the viewport and open the assistant after the movement. No product or screenshot change.
- Verification: Both dock cases passed on desktop and mobile. The candidate Supabase dry run listed exactly the five reviewable migration files with no database write.

### DEC-20261228-010 - Scope exact student course questions to enrolled labels

- Decision: Route explicit course-list questions to the existing student assignment projection. Add a read operation to the verified support dispatcher for the same selected-student result.
- Downstream effects: Course and block labels, terms and accurate assignment counts are available to Pulse System Search without retrieving full academic activity. Mixed questions retain the established contextual route. The selected Admin actor is restored after the read. No academic records are rewritten.
- Verification: The native Pulse workflow exercised a single read for each path and a safe unavailable result. The integrated SQL fixture matched ordinary and delegated responses, isolated two student accounts and rejected a non-student support subject.
- Capture: The selected student Pulse screenshot passed the production-build capture against synthetic transport. Reviewed the course, academic term and source citation.

### DEC-20261228-011 - Keep read-only academic commands out of mutation refresh

- Decision: Use a single read-only operation check to suppress the academic refresh event and command readback for publication detail, answer-key and feedback reads, and class-code lookup.
- Downstream effects: The selected record still arrives through the existing authorized transport. Version-matched publications still hydrate the current snapshot. Confirmed mutations, cross-tab refresh notices and the explicit refresh control retain their behavior. No change to UI or persisted academic data.
- Verification: The native transport fixture checks four reads emit no refresh and that class join, grading and workspace saves still emit invalidation. The delivered assessment browser regression passed across desktop and mobile. It counted zero broad academic GETs on a successful key read and confirmed that saving a grade still refreshes the results.

### DEC-20261228-012 - Release the two backend performance lines together

- Date: 2026-12-28
- Status: Accepted
- Scope: Release integration, coding-agent instructions and backend documentation
- Decision: Merge the verified release branch (`e7ecf649`) and its follow-up branch (`09986d5e`) into `claude/backend-performance` and release them as one candidate with six migrations. Correct the instruction files that still described the documentation pause and the former five-question limit.
- Reason: Neither line had a complete browser result, and the follow-up changes application code. One gate on the merged commit covers both. The documentation policy resumed on 2026-12-03 and the publishing limit became 3 to 200 questions in migration `20261127120000`; the stale notes contradicted both.
- Egress: The merge conflicted only in this log, the performance audit and two capture records. Both sides were kept, entries are in number order and the latest-run marker names the newer capture. Earlier test results for either line do not count as evidence for the merged commit.
- Compatibility: No behavior beyond DEC-20261227 and DEC-20261228 entries 001 to 011. Existing captures and guides stay valid.
- Verification: Recorded with the release gate for the merged commit.
- Affected files: `CLAUDE.md`, `.claude/CLAUDE.md`, `decisions.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/backend-system/performance-audit.md`, `feature-documentation/capture-runs/`

### DEC-20261228-013 - Give the hosted OpenRouter fixture its own secret

- Date: 2026-12-28
- Status: Accepted
- Scope: Native test fixture and performance baseline record
- Decision: Set a synthetic `AI_CONNECTION_SECRET` inside the OpenRouter key-limit test and restore the earlier value afterwards.
- Reason: Hosted mode refuses to create a device secret. The test therefore failed with `VERCEL=1` on a machine without the production secret, on `main` as well as on the release candidate.
- Compatibility: Application code is unchanged. The other provider tests already use the same approach.
- Verification: On `d6c670a7`, all 135 native test files, the build and the deployment check passed. The hosted run passed 134 of 135 files, with this test as the only failure. The corrected file passes in both modes. The browser suite runs on the commit that carries this entry.
- Affected files: `edupulse-app/tests/openrouter-free.test.ts`, `feature-documentation/backend-system/performance-audit.md`, `decisions.md`

### DEC-20261228-014 - Give every staff page a compact read

- Date: 2026-12-28
- Status: Accepted
- Scope: Dean and Program Coordinator reads, server callers of the shared academic read, verified Admin support
- Decision: Replace the remaining broad staff read with `edupulse_management_records` (people, class lists or performance), `edupulse_management_student_records` and `edupulse_management_participation`. Add an optional compact form of management Home. Let server callers of `readAcademic` name the collections they use.
- Reason: The Dean's first load carried 27.6 MB, mostly participation rows, although the Students page shows 25 students at a time. The previous Dean read failed four times in production sampling.
- Egress: People pages load no attempts or opens. The Students page requests them for the students on screen, up to 200 addresses per request, and applies the existing counting rules. Performance receives scores without answers, options or keys. Outline text stays in the database; pages receive planned week numbers.
- Authorization: Each function runs as the caller under row-level security and checks the role first. Student results stay limited to the Dean. The support dispatcher adopts the selected account before each read and restores the owner.
- Compatibility: The migration is additive. Management Home without the new argument returns its earlier response. A link to one item or material keeps the full read. A failed results read shows a retry and a dash, never zero.
- Verification: `management-records.test.ts` compares the visible results of the compact and full reads for the Dean, Program Coordinator and verified Admin, and checks refused roles. `support-subject.test.ts` bounds the delegated calls.
- Affected files: `edupulse-app/supabase/migrations/20261228120000_management_records_projection.sql`, `edupulse-app/server/domains/academic.ts`, `edupulse-app/server/http.ts`, `edupulse-app/src/context/AcademicContext.jsx`, `edupulse-app/src/components/academic/DeanStudents.jsx`, `edupulse-app/src/components/academic/useStudentRecords.js`, `edupulse-app/src/utils/managementRecords.ts`

### DEC-20261228-015 - Read instructor classes first and student activity for the open class

- Date: 2026-12-28
- Status: Accepted
- Scope: Instructor and student reads, academic data provider, verified Admin support
- Decision: Instructor pages read `edupulse_instructor_records`: classes, delivery, and pending responses without their answers. An open class adds `edupulse_instructor_class` for that class only. A private table lists registered students by class, so a student's assigned courses no longer unpack each instructor's workspace. Independent parts of the shared read run together.
- Reason: The largest instructor read carried 5.5 MB on every page. In the student course-load read, 318 of 356 ms went to unpacking ten workspace documents.
- Loading states: Pages show a loading line or a retry until the open class has arrived. They never show unread activity as zero. If access is refused during the class read, the records already on screen are cleared.
- Authorization: The instructor functions run as the caller under row-level security. The course list sent by the page only narrows the result. The registration table is private and has no grants. The workspace document stays the source of truth.
- Compatibility: The migrations are additive. Instructor Performance keeps the full read because it compares every class. The registration rows are rebuilt only when an instructor's class lists change.
- Verification: `instructor-records.test.ts` compares Home plus one class with the full read. `student-registration-lookup.test.ts` compares the old and new course lists through each class-list change. `support-subject.test.ts` covers delegated and refused requests.
- Affected files: `edupulse-app/supabase/migrations/20261228130000_instructor_class_reads.sql`, `edupulse-app/supabase/migrations/20261228140000_student_registration_lookup.sql`, `edupulse-app/server/domains/academic.ts`, `edupulse-app/server/http.ts`, `edupulse-app/src/context/AcademicContext.jsx`, `edupulse-app/src/components/classroom/ClassActivityStatus.jsx`

### DEC-20261228-016 - Save only what changed in a teaching workspace

- Date: 2026-12-28
- Status: Accepted
- Scope: Instructor workspace autosave, academic projection, class reassignment, verified Admin support
- Decision: Classify each workspace save inside the database. A save that changes only unpublished content skips the course projection and the system-wide lock. A save that leaves class lists unchanged keeps the enrollment rows. Every other save runs the complete projection, and publications are written only when they differ. Autosave sends the changed items through `edupulse_patch_workspace` under the same revision check and receives the revision and time.
- Reason: Production saves averaged about 3 seconds and reached 8.4 seconds. Editing one draft paragraph rewrote every course and publication and replaced every enrollment, then made the browser reload the academic records.
- Egress: A draft-only autosave no longer triggers an academic read. A save that changes released work, class lists or syllabi still does. Explicit saves, recovery, export and the first save after a load keep the full document.
- Authorization: The new function writes only the caller's own workspace and applies the existing document checks. The support gateway records `workspace.patch` in the same way as `workspace.save`. The classification table is private, has no grants and is empty after each save.
- Compatibility: The workspace document stays the source of truth. The server announces partial saves with `partialSave`. A browser that has not seen that announcement keeps sending full documents, so rolling back the application is safe with the migration in place. An explicit sync always rebuilds the projection.
- Deferred: A separate metadata read and single-item read were not added. Every instructor page shares one workspace provider, and a matching revision already avoids the download. Splitting the read needs a separate change to each editor.
- Verification: `workspace-save-changes.test.ts` runs the previous and new functions side by side through draft, publish, schedule, outline, class-list, suspension and withdrawal saves, and through a class transfer and its return, then compares the resulting records. `workspace-patch.test.ts` covers the difference calculation. `workspace-recovery.spec.ts` checks that autosave sends one item and reads no academic records.
- Affected files: `edupulse-app/supabase/migrations/20261228150000_workspace_save_changes.sql`, `edupulse-app/server/workspace.ts`, `edupulse-app/server/http.ts`, `edupulse-app/server/domains/support.ts`, `edupulse-app/src/utils/workspacePatch.ts`, `edupulse-app/src/context/WorkspaceContext.jsx`, `edupulse-app/src/context/AcademicContext.jsx`, `edupulse-app/src/lib/aiClient.ts`

### DEC-20261228-017 - Answer Pulse account questions from a summary

- Date: 2026-12-28
- Status: Accepted
- Scope: Pulse account and class questions for staff and instructors, verified Admin support
- Decision: Read account facts for Pulse through `edupulse_account_summary`. It returns the counts and the few rows an answer uses, and adds outlines, matching class-list rows or result totals only when the question needs them. A question naming a staff member reads courses and the staff list. Student questions keep their existing small read.
- Reason: One question could read the complete academic record, 27.6 MB for the Dean.
- Egress: The wording and limits of the answers stay the same. Pulse receives no more than before.
- Authorization: The function runs as the caller under row-level security. The support gateway runs it as the selected account.
- Compatibility: The migration is additive.
- Verification: `account-summary.test.ts` compares the summary with the previous calculation for each staff role and question type. `pulse-context.test.ts` covers the wording and refused reads. `system-lookup.test.ts` answers the summary request in its synthetic database and checks that workspace passages still answer without a provider.
- Affected files: `edupulse-app/supabase/migrations/20261228160000_account_summary.sql`, `edupulse-app/server/domains/accountContext.ts`

### DEC-20261228-018 - Keep class, offering and assignment in the existing records

- Date: 2026-12-28
- Status: Accepted
- Scope: Database structure for courses, class blocks, instructor assignments and reassignment
- Decision: Do not create separate class, offering and assignment tables in this work. Keep the typed institutional records as the authority for offerings, blocks and assignments, and keep the course projection for teaching and results. Add small derived tables where a read needs an index, as with `workspace_registration_students`.
- Reason: The measured delays came from reading and rewriting whole documents. They did not come from missing tables. Reassignment already copies the teaching record to the new instructor, moves students and scores, and leaves the former instructor's syllabus in place. New tables would need a second source of truth during a live term.
- Review when: Two instructors must share one class at the same time, one class must keep several past instructors in a report, or a term-scoped load query exceeds one second after this release.
- Egress: No schema change. The audit records the current and target relationships.
- Compatibility: Existing keys and history stay valid.
- Verification: `load-handover.test.ts` checks syllabus, materials, files, submissions, history and revoked access through transfer, removal and return. `workspace-save-changes.test.ts` repeats a transfer and its return on the new save functions.
- Affected files: `feature-documentation/backend-system/performance-audit.md`, `edupulse-app/tests/workspace-save-changes.test.ts`

### DEC-20261228-019 - Wait for Home before a support test opens a class

- Date: 2026-12-28
- Status: Accepted
- Scope: Shared browser-test helper for class codes in Admin support
- Decision: After the helper seeds an Admin support session, it waits until Home shows its heading before a test opens another page.
- Reason: A restored account on the sign-in page is redirected to Home. When the computer was slow, that redirect arrived after the test had opened the class and replaced it. One case failed this way in the full run on `d45412d2`.
- Egress: Tests only. No application code, data or access rule changes.
- Compatibility: The instructor case is unchanged.
- Verification: The Admin support case passed five consecutive runs on desktop. The full run must be repeated on the commit that contains this change.
- Affected files: `edupulse-app/tests/classroom-support-ui.ts`

### DEC-20261228-001 - Center course identity and unify class navigation

- Date: 2026-12-28
- Status: Accepted
- Scope: Instructor assigned-class workspace header and section navigation, including verified Admin instructor support views.
- Decision: Use the shared `ClassWorkspaceNavigation` component to show the course title and approved course description in a centered, course-colored identity panel. Center the section controls in a framed bar with a clear active state and include **Syllabus** when an approved retained original is available. Keep selected-block and term details visible as supporting metadata.
- Reason: Make course identity and the available class sections easier to scan while keeping the existing approved-syllabus access condition.
- Egress: Instructor class workspace, desktop and phone captures, Manual 44, instructor walkthrough, workflow register and existing selected-block/Admin support regressions use the shared component. The component is presentation-only; no route, data, persistence, authorization or migration behavior changes.
- Compatibility: Class section URL state, selected block scope, approved-file checks, Syllabus reader behavior, and reload authorization remain unchanged.
- Verification: `tests/snapshots/instructor-course.spec.ts` and `tests/snapshots/instructor-course.mobile.spec.ts` passed 13/13 in capture run `2026-12-28T07-31-48-296Z-159498d0`. Opened and reviewed all 27 changed or added Manual 44 images; exact-hash attestations are in `feature-documentation/capture-runs/image-review.json`. `npm run check:decision-log` and `npm run docs:check` passed. The unfiltered `npm run snapshots` suite could not collect because three existing mobile specs import desktop spec files (`load-field-edit-mobile.spec.ts`, `outline-selector.mobile.spec.ts`, `targeted-outline-mobile.spec.ts`); the focused desktop and phone capture run passed.
- Affected files: `edupulse-app/src/components/classroom/ClassWorkspaceNavigation.jsx`, `edupulse-app/src/components/classroom/classroom.css`, `edupulse-app/src/components/courseware/InstructorCourses.jsx`, `edupulse-app/tests/instructor-course-fixture.ts`, `edupulse-app/tests/snapshots/instructor-course.spec.ts`, `edupulse-app/tests/snapshots/instructor-course.mobile.spec.ts`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/system-manual/44-instructor-course-workspace/README.md`, the recaptured Manual 44 PNGs, `feature-documentation/system-walkthrough/04-instructor/README.md`, and capture run/review records in `feature-documentation/capture-runs/`.

### DEC-20261228-021 - Expect the Syllabus section in the class tabs

- Date: 2026-12-28
- Status: Accepted
- Scope: Browser tests for the instructor class page
- Decision: The tab lists checked by three tests now include **Syllabus**, and the check that Block section is not offered reads the class section bar instead of the removed banner.
- Reason: DEC-20261228-001 moved Syllabus into the class sections. The tests still expected the earlier six tabs, and one looked for an element that no longer exists, so it could not fail.
- Egress: Tests only. The class page is unchanged.
- Compatibility: None affected.
- Verification: `block-delivery`, `stream-courseware` and the changed `instructor-classroom` case pass on desktop and phone.
- Affected files: `edupulse-app/tests/browser/block-delivery.spec.ts`, `edupulse-app/tests/browser/instructor-classroom.spec.ts`, `edupulse-app/tests/browser/stream-courseware.spec.ts`

### DEC-20261228-022 - Keep finished teaching weeks as they were taught

- Date: 2026-12-28
- Status: Accepted
- Scope: Instructor teaching plan, workspace saves, syllabus revisions and Switch View
- Decision: A teaching week is finished when a later week has opened for any block, or when the last week has closed. Its outline, items and order can no longer change. Reading, checking, delivery, delivery dates and removal from delivery remain. The interface explains the lock and the `a1_finished_weeks` trigger enforces it with the same rule and the same sentence.
- Reason: The owner found that finished weeks could still be edited and switched, which changes the basis of later drafts and separates the saved plan from what the class was taught. A lock in the page alone would not cover a tab left open, Pulse or a direct request.
- Egress: Drafting, Stream, the topic reader, the week editor, the syllabus builder, approved-file replacement and Pulse. Weeks already past in a running class become read-only as soon as this is released, so missing work for them can no longer be added. There is no reopen control; dates are managed in Block section.
- Compatibility: Additive migration without data changes. Handover, Dean and maintenance writes are exempt. A revision or a suspension still withdraws delivered items to checked. A replaced approved file keeps the finished weeks of the existing outline.
- Verification: `finished-weeks.test.ts` and `finished-week-lock.test.ts` cover the rule, refusals, allowed changes, revision, suspension, Switch View and agreement between browser and database. `finished-weeks.spec.ts` covers the interface.
- Affected files: `edupulse-app/supabase/migrations/20261229090000_finished_week_lock.sql`, `edupulse-app/src/utils/finishedWeeks.ts`, `edupulse-app/src/utils/syllabusRevisions.ts`, `edupulse-app/src/utils/instructorCourses.ts`, `edupulse-app/src/pages/Syllabus.jsx`, `edupulse-app/src/components/courseware/CourseTopicWeeks.jsx`, `edupulse-app/src/components/courseware/TeachingWeekEditor.jsx`, `edupulse-app/src/components/courseware/InstructorCourses.jsx`, `edupulse-app/src/components/classroom/ClassStream.jsx`, `edupulse-app/src/components/classroom/TopicReader.jsx`

### DEC-20261228-023 - Draft courseware one way, from the sources it names

- Date: 2026-12-28
- Status: Accepted
- Scope: Topic generation in Drafting, Stream, the topic form and Pulse, and the generation pipeline
- Decision: One module drafts a topic's teaching material from the syllabus topic and its matching reference passages, saves it, and then drafts the assessment from the saved material. **Generate drafts** is visible in Drafting and Stream and runs for one week or every unfinished week. Saved content is never replaced. Covered materials are read in full, in windows. A failed part, question or batch no longer discards what passed. A topic without a usable reference is reported and drafted only when the instructor chooses to continue.
- Reason: The owner reported that Generate was missing from Drafting and differed from Stream, and asked whether generation is grounded in the syllabus sources and the teaching materials. The buttons were inside collapsed topics, Stream had none, Pulse saved drafts without their topic, and only the first 18,000 characters of the materials reached the model.
- Egress: More provider requests per run, limited to one at a time and shown before starting. Pulse no longer adds a separate activity item. A request "only from the syllabus" does not ask for a reference.
- Compatibility: Existing drafts and saved provenance stay valid. The request contract gains optional fields only. Every result remains a draft for human review.
- Verification: `topic-generation.test.ts`, `generation-harness.test.ts`, `courseware.test.ts`, `syllabus-sources.test.ts`, `generate-drafts.spec.ts` and `pulse-research.spec.ts`. These use controlled model answers; the quality of a hosted model's writing is not covered.
- Affected files: `edupulse-app/src/utils/topicGeneration.ts`, `edupulse-app/src/utils/teachingWindows.ts`, `edupulse-app/src/lib/rag/`, `edupulse-app/src/lib/aiClient.ts`, `edupulse-app/src/components/courseware/GenerateDrafts.jsx`, `edupulse-app/src/components/courseware/useTopicDrafts.js`, `edupulse-app/src/components/courseware/TopicContentForm.jsx`, `edupulse-app/src/components/pulse/Pulse.jsx`, `edupulse-app/src/components/pulse/PulseActions.jsx`, `edupulse-app/server/graph.ts`, `edupulse-app/server/sources/service.ts`, `edupulse-app/server/ingest/prepare.ts`

### DEC-20261228-024 - Keep hovered buttons under the pointer and linked weeks in view

- Date: 2026-12-28
- Status: Accepted
- Scope: Shared button hover style and links to a teaching week
- Decision: Primary, secondary and danger buttons keep an invisible strip under their lower edge while hovered, so lifting never takes them away from the pointer. A link to a week scrolls that week into view once when it starts outside the window. The syllabus repository test expects the Syllabus section that DEC-20261228-001 added to a class with an approved file.
- Reason: A pointer resting on the lower edge of a button made it rise and drop without end, which also blocked clicks in the phone tests. The class header now fills a phone screen, so a linked week opened out of sight. The complete run on `c13960b6` failed on the old Syllabus expectation and was stopped, so it does not count as clean.
- Egress: None.
- Compatibility: Appearance at rest is unchanged.
- Verification: `layout-feedback.spec.ts` (fails without the style), `instructor-courses.spec.ts`, `stream-courseware.spec.ts` and `syllabus-repository.spec.ts`.
- Affected files: `edupulse-app/src/index.css`, `edupulse-app/src/components/courseware/CourseTopicWeeks.jsx`, `edupulse-app/tests/browser/layout-feedback.spec.ts`, `edupulse-app/tests/browser/syllabus-repository.spec.ts`

### DEC-20261228-025 - Match Home records by hash

- Date: 2026-12-28
- Status: Accepted
- Scope: `edupulse_management_home`, the Dean and Program Coordinator Home read
- Decision: The function runs with `enable_nestloop=off`. No row, column, policy or role check changes.
- Reason: Release `a92ab338` was Ready, but Home answered 503 for the Dean on production. Row-level policies hide row counts from the planner, which expected one enrollment and one class-list row and compared every pair: 11.7 s for 2,988 enrollments against the 8 s limit of a signed-in request. The release gate used small data and could not show it. Every other new read was then timed on production records for each role and stays under 1 s, so only this function changes.
- Egress: None.
- Compatibility: Additive migration; the application is unchanged, so no new deployment is needed. To undo it, reset the setting on the function.
- Verification: `management-volume.test.ts` uses 90 courses, 3,000 enrollments, 1,300 students and 2,300 class-list rows: 9.8 s without the setting, 0.1 s with it, identical results for the Dean and Switch View.
- Affected files: `edupulse-app/supabase/migrations/20261229100000_management_home_joins.sql`, `edupulse-app/tests/management-volume.test.ts`

### DEC-20261228-026 - Show college-wide Performance as totals and pages

- Date: 2026-12-28
- Status: Accepted
- Scope: Dean Performance and the shared topic mastery view
- Decision: Tables show 50 rows per page. Above 60 assessments, materials or topics the matrix shows one total per student and asks for a course. Notes replace the history chart above 500 attempts and the radar above 60 assessments. Calculations use one prepared lookup. CSV downloads keep every row.
- Reason: The page froze the browser on production records because each cell searched every record, the whole table was drawn at once and every chart label was measured. A chart with hundreds of labels cannot be read, so fewer points lose no useful information.
- Egress: None.
- Compatibility: Results, filters, access rules and the instructor and student views at ordinary class size are unchanged.
- Verification: `performance-volume.spec.ts` on desktop and phone, and the comparison with the earlier calculations in `monitoring.test.ts`.
- Affected files: `edupulse-app/src/components/academic/academicData.ts`, `edupulse-app/src/components/academic/AcademicPerformance.jsx`, `edupulse-app/src/components/academic/TopicMastery.jsx`, `edupulse-app/src/components/academic/DeanCommon.jsx`, `edupulse-app/src/components/academic/AcademicUI.jsx`, `edupulse-app/tests/browser/performance-volume.spec.ts`, `edupulse-app/tests/college-performance-fixture.ts`, `edupulse-app/tests/monitoring.test.ts`, `edupulse-app/tests/snapshots/baseline-workflows.spec.ts`

### DEC-20261229-001 - Close the backend performance work with its limits recorded

- Date: 2026-12-29
- Status: Accepted
- Scope: Backend performance plan of 28 December 2026
- Decision: The plan is closed and new features can resume. Three size targets that miss by a small amount, two Performance views that pause for about 2 seconds with all courses chosen, and timings for ordinary sign-ins stay open as recorded limits.
- Reason: The slow pages now load in about one second or less at the 95th percentile in Switch View, and draft saves meet their target. The remaining gaps do not justify another change to the live database.
- Egress: None.
- Compatibility: Documentation only.
- Verification: Closing record in `feature-documentation/backend-system/performance-audit.md`.
- Affected files: `feature-documentation/backend-system/performance-audit.md`, `feature-documentation/backend-system/vercel.md`, `feature-documentation/versions/2026-12-26-performance-audit/validation/results.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-002 - Finish the core flow in stages with a real AI provider (G28)

- Date: 2026-12-29
- Status: Accepted. DEC-20261229-003 replaces its provider and model.
- Scope: Goal G28 in `feature-documentation/CORE-FLOW-WORKSPACE.md`: the flow from the Dean to the Instructor, the Student and monitoring, saved AI keys, changes to AI content, and chat commands
- Decision: Build 30 tasks in this order: true instructions and trackers, one real AI result, saved keys, the seven steps, changes to AI content, then the chat. A stage starts only after the owner confirms the one before it on the live site. The owner's five answers are settled. The generation check shows "Generation verified" for the Gemini key. Gemini 3.5 Flash-Lite writes drafts, and 50 questions stay the default. Every account uses its own key. The final run uses a real Second Semester 2026-2027 class. An assessment covers only its own topic. An account may save several keys per provider with one in use, and a failing key never moves to another key or model by itself. Claude is used only with a Claude Console API key, never through a Claude subscription.
- Reason: Every recorded AI test used synthetic answers, so nobody has completed the flow with a real key, and the later stages depend on real drafts. Anthropic does not let third-party apps send requests through plan logins.
- Egress: None now. During G28, generation still goes only to the provider that the signed-in account connected.
- Compatibility: This entry changes documentation only. ADR-004 still forbids a shared key. T28.6 will amend it for several keys per provider and holds the goal's only migration.
- Verification: The plan was checked against the code at `5016abe2` by reading. Every flow step has a task or an existing test, and every task has a proving command. `npm run docs:check` and `npm run check:decision-log` pass. No build, migration, deployment or AI request was run.
- Affected files: `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-003 - Use Claude instead of Gemini for goal G28

- Date: 2026-12-29
- Status: Accepted
- Scope: The AI provider of goal G28 in `feature-documentation/CORE-FLOW-WORKSPACE.md`
- Decision: G28 is built and proven with an API key from Claude Console, through the Claude connection that the application already has. This replaces two of the five answers in DEC-20261229-002: the Gemini key and Gemini 3.5 Flash-Lite. The other three answers, the build order and the gates stay. The owner has not named a Claude model, so a new key starts on the newest Sonnet, now Claude Sonnet 5.6, by the application's existing rule. The owner can choose another model in Settings. The key will have no expiry date, as the owner asked. Clearer Gemini messages move to the later list, and Gemini and the other providers keep working as they do today.
- Reason: The owner asked for Claude instead of Gemini. Every Claude request spends credit, so the Generate dialog will show an estimated cost before a run starts.
- Egress: None now. During G28, syllabus text, references and generated questions go to Anthropic under the signed-in account's own key.
- Compatibility: This entry changes documentation only. ADR-004, the saved connections and `AI_CONNECTION_SECRET` are unchanged. A Claude subscription login is still never used.
- Verification: The code for Claude requests, errors and waiting was read at `dc9a7dbd`. Prices, limits and error codes were checked on Anthropic's pages on 29 December 2026. An offline measurement with a made-up key showed that Claude's present model list fits the saved connection record. `npm run docs:check` and `npm run check:decision-log` pass. No build, migration, deployment or AI request was run.
- Affected files: `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-004 - Correct the project instructions and the tracker (T28.1)

- Date: 2026-12-29
- Status: Accepted
- Scope: `.claude/CLAUDE.md`, `edupulse-app/.claude/CLAUDE.md` and the task rows of `feature-documentation/CORE-FLOW-WORKSPACE.md`
- Decision: The project fields hold real values instead of pasted task output. Both files say to use the model and effort that the owner chose for the session. The lists of known failing browser tests are replaced by the last complete result, so any failure counts as new. A tracker row says Ready only when the test or migration it names is in the live commit `49cfd636`; rows that name neither keep their stage. Ten rows that depend on AI also say that a real provider is not proven. T10.1 closes with the owner's decision that an assessment covers its own topic only.
- Reason: New sessions started from stray text, a model rule the owner no longer wants and failures that were fixed long ago, and released work still looked unfinished.
- Egress: None.
- Compatibility: Documentation only. Four small corrections belong to the same purpose: the role name Program Coordinator in the root file, the goal range G1 to G28, the note that a push does not deploy, and three blank lines that had cut rows off from their tables.
- Verification: `Select-String` for `task-notification|Haiku` found eight lines before the change and none after. Every file name and migration in the changed rows was compared with `git ls-tree -r --name-only 49cfd636`. `npm run docs:check` and `npm run check:decision-log` pass. No workflow changed, so the workflow register is unchanged.
- Affected files: `.claude/CLAUDE.md`, `edupulse-app/.claude/CLAUDE.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-005 - Claude requests leave room for thinking and name each failure (T28.2)

- Date: 2026-12-29
- Status: Accepted
- Scope: Claude requests in `server/providers.ts`, `server/anthropic.ts` and `server/connections.ts`; the codes that drafting and the chat react to; button names in provider messages
- Decision: A Claude request holds the visible answer plus 4,096 tokens, because Claude's thinking counts in the same limit, and asks for low effort. An older model that refuses the effort setting is asked once more without it. A refusal is the new code `RESPONSE_BLOCKED`; it skips one topic and is never repeated. A spend limit is `PROVIDER_CREDITS` and stops a run at once. A rate limit and an overload carry a waiting time, and drafting waits for them. A rate limit no longer clears the verified mark of a key, for every provider. Messages use the real button names **Synchronize model list** and **Optional generation check**.
- Reason: The old limit of 5,000 tokens was sized for the answer alone, so a thinking model could stop halfway. Spend limits, overloads and refusals looked like other failures, and drafting waited for credit that does not come back by itself.
- Egress: The same request to Anthropic as before, with two more settings. Only fixed text leaves the server; Claude's own message is never shown or logged.
- Compatibility: No new dependency, migration or route. Saved keys and models stay. A test that expected a rate limit to rewrite the saved connection now expects no change to it.
- Verification: `tests/anthropic.test.ts` (22 cases), `tests/topic-generation.test.ts` and the provider suites, with synthetic replies: 102 unit tests pass. `provider-connection`, `pulse-sessions`, `pulse-navigation` and `outline-courseware` pass in the browser on desktop and phone (68 tests). No real Claude request was made and no credit was spent.
- Affected files: `edupulse-app/server/`, `edupulse-app/src/utils/topicGeneration.ts`, `edupulse-app/src/lib/`, `edupulse-app/src/components/pulse/PulseModelPicker.jsx`, their tests, Manual 03, 05, 08, 09 and 17, `backend-system/integrations.md`, `feature-documentation/WORKFLOW-REGISTER.md`

### DEC-20261229-006 - Name the model and its estimated cost before generating (T28.3)

- Date: 2026-12-29
- Status: Accepted
- Scope: The **Generate drafts** dialog, `src/utils/generationCost.ts` and the Claude key link in Settings
- Decision: The dialog names the model of the key in use. For Claude Haiku 5.5, Sonnet 5.6 and Opus 5.6 it also shows an estimated cost, from Anthropic's list prices of 29 December 2026 and an assumed 6,250 tokens in and 5,250 out per request. Any other model gets its name and no estimate. Above 200 requests the dialog says that this is a long run. A new Claude key still starts on the newest Sonnet, and a saved key keeps its model.
- Reason: Claude is billed for each use, and the dialog said only "your connected AI provider". People should see the model and the size of the bill before a run starts.
- Egress: None. The dialog reads EduPulse's own AI status, which sends no request to a provider.
- Compatibility: No migration, dependency or route. The prices are a short list in the code and are updated by hand; a model that is missing there only loses its estimate. The prices stay out of the saved key record, which has a size limit.
- Verification: `tests/generation-cost.test.ts`, `tests/model-lifecycle.test.ts` and `tests/connections.test.ts` pass. `tests/browser/generate-drafts.spec.ts` passes on desktop and phone (12 tests), including the model name, the estimate, the link, the long-run note, a model without a price and a status that cannot be read. Pictures 54 and 55 of Manual 44 were captured again and reviewed. No AI request was made.
- Affected files: `edupulse-app/src/utils/generationCost.ts`, `edupulse-app/src/components/courseware/GenerateDrafts.jsx`, `edupulse-app/src/components/courseware/instructor-courses.css`, `edupulse-app/src/components/ai/ProviderConnection.jsx`, their tests and capture scene, Manual 08 and 44, walkthrough 04, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-007 - Check a real key with one command (T28.4)

- Date: 2026-12-29
- Status: Accepted; a real draft is not proven yet, because the connected Claude account has no API credit
- Scope: The new command `npm run ai:prove`, `scripts/lib/prove-generation.ts` and `src/utils/generationCost.ts`
- Decision: One command drafts one synthetic topic with the key in `edupulse-app/.env.local`, through the same client and API code as the live site and with its time limit. It saves both drafts in a new folder under `.data`, reads them again and passes only when both are drafts, at least half of the sections and all 10 questions have a source passage, and the provider and model are recorded. Otherwise it names the failed step and its error code. Without a key it sends nothing.
- Reason: Every recorded generation test used synthetic answers. A cheap run on one computer shows whether the key, the request or the content is at fault before the owner tries it on the live site.
- Egress: Only when a person runs it with a key: about three requests with synthetic teaching text to the provider in `.env.local`. The live database is not contacted. The key and the raw answers are never printed.
- Compatibility: No migration, dependency, route or change to the app. `AI_STORE`, `AI_VECTOR_STORE`, `AI_DATA_DIR`, `AI_TIMEOUT_MS`, `LOCAL_WORKSPACE_MODE` and `VERCEL` are replaced for the run and given back.
- Verification: `tests/prove-generation.test.ts` (5 tests) runs the command's function against a stand-in for Claude: a good answer passes, answers without quotations and a refused key name their step and code, no key or no model sends nothing, and each rule of a pass is checked. `tests/generation-cost.test.ts`, both type checks and lint pass. On 29 December the real service refused a made-up key (`PROVIDER_AUTH`). The owner's key was accepted for the model list, and two runs with it stopped at the first request with `PROVIDER_CREDITS`. Each time the command named the step and the code, wrote no draft and spent nothing.
- Affected files: `edupulse-app/scripts/prove-generation.ts`, `edupulse-app/scripts/lib/prove-generation.ts`, `edupulse-app/src/utils/generationCost.ts`, `edupulse-app/package.json`, `edupulse-app/tests/prove-generation.test.ts`, `feature-documentation/backend-system/integrations.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-008 - Store several keys of one provider (T28.6)

- Date: 2026-12-29
- Status: Accepted; live since the stage 2 release (`fdee6811`)
- Scope: `edupulse_provider_connections` and its functions, the local table, `server/providerStore.ts` and the provider routes
- Decision: Each row is one saved key with its own ID, name and history columns. An account can keep up to 10 keys of one provider and has one in use. A record can hold 500,000 characters. A record that cannot be read affects only its own key: requests that need it are refused with `KEY_UNREADABLE`, while the saved list, the private library and uploads keep working. An AI request reads only the key in use. Until keys can be added (T28.7), a new key still takes the place of the provider's earlier one.
- Reason: The owner wants to keep and switch several keys. The model list of a Claude key was close to the old limit of 6,000 characters, and one damaged record made every saved key unavailable.
- Egress: No new destination. An AI request loads one record instead of every saved key.
- Compatibility: Migration `20261230090000_multiple_provider_connections.sql`. The names and arguments of the existing functions, the encryption, row-level security, grants, the provider list and `AI_CONNECTION_SECRET` are unchanged, and saved keys stay as they are. The deployed version works with the new table, but each model change there saves one more key, so the application is deployed right after the migration.
- Verification: The new tests failed first against the unchanged server, because the migration and `listProviders` did not exist. With the change, `tests/provider-migration.test.ts` and `tests/provider-store.test.ts` pass (9 tests), and so do `provider-health`, `provider-retirement-migration`, `provider-status`, `connections`, `providerOAuth` and `model-lifecycle` (29 tests), both type checks and lint. No AI request was made.
- Affected files: `edupulse-app/supabase/migrations/20261230090000_multiple_provider_connections.sql`, `edupulse-app/server/database.ts`, `edupulse-app/server/providerStore.ts`, `edupulse-app/server/http.ts`, `edupulse-app/server/domains/providerOAuth.ts`, `edupulse-app/tests/provider-migration.test.ts`, `edupulse-app/tests/provider-store.test.ts`, `feature-documentation/backend-system/supabase.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/backend-system/decisions/004-account-provider-retention.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-009 - Name, switch and follow each saved key on the server (T28.7)

- Date: 2026-12-29
- Status: Accepted; live since the stage 2 release (`fdee6811`)
- Scope: The `providers`, `provider-workspaces` and `health` requests, and how the use of a key is noted
- Decision: Every saved key has its own ID. The server puts one key in use, renames it, replaces its secret, changes its model or disconnects it, without touching the others. An added key gets a default name such as "Claude key 2", and a key that is entered again is the saved one. The last success and the last problem are noted on the key's own row, a success at most once a minute. A failing key stays in use and its error starts with its name; nothing switches by itself. The browser gets the last four characters of a key, never more. A signed-in account's key is no longer copied into a device cookie.
- Reason: The owner wants keys to be remembered and switched at any time, and wants to see which key failed and why. Rewriting the encrypted record after each answer would send up to 500,000 characters every time and could undo a change made in the meantime.
- Egress: No new destination. Switching to a saved key, or to a model in its saved list, no longer asks the provider.
- Compatibility: No further migration. Pages opened before the release still send only a provider name and get that provider's key in use, or else the one that worked last. A guest's key stays in its cookie.
- Verification: The new tests failed first, because the server could not name or switch a single key. Then `provider-store` and `provider-status` (14 tests), six files that use a saved key (`connections`, `providerOAuth`, `openai-quota`, `openrouter-free`, `anthropic`, `model-lifecycle`; 54) and four more provider files (40) passed, with both type checks and lint. The browser tests `provider-connection` and `pulse-sessions` passed on desktop and phone (52), before the cookie rule was added, which the `provider-store` test covers. Synthetic keys only; no AI request was sent.
- Affected files: `edupulse-app/server/providerStore.ts`, `edupulse-app/server/domains/providerKeys.ts`, `edupulse-app/server/connections.ts`, `edupulse-app/server/http.ts`, `edupulse-app/server/systemLookup.ts`, `edupulse-app/server/domains/providerOAuth.ts`, `edupulse-app/src/lib/savedKeys.ts`, `edupulse-app/src/lib/aiClient.ts`, `edupulse-app/src/lib/aiProviderRecovery.js`, `edupulse-app/src/components/pulse/PulseModelPicker.jsx`, `edupulse-app/tests/provider-store.test.ts`, `edupulse-app/tests/provider-status.test.ts`, `edupulse-app/tests/providerOAuth.test.ts`, `feature-documentation/backend-system/integrations.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/backend-system/decisions/004-account-provider-retention.md`, `feature-documentation/system-manual/08-ai-connections/README.md`, `feature-documentation/system-manual/09-pulse-actions/README.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`

### DEC-20261229-010 - Saved keys in Settings (T28.8)

- Date: 2026-12-29
- Status: Accepted; live since the stage 2 release (`fdee6811`)
- Scope: The AI connection card in Settings, AI & Knowledge, and the messages that name its controls
- Decision: The card lists every saved key with its name, provider, model, account, last four characters, date and way of connecting, last success and last problem. One button puts a key in use. A menu renames it, changes its model, replaces, checks or disconnects it. A new key has its own form and is sent only with Connect; choosing a provider only fills that form. Disconnecting asks first and never puts another key in use. A reload brings back an open form, panel or menu, never what was typed.
- Reason: The owner wants to see which keys exist, whose they are and when they last worked, and to switch without entering a key again. Until now a pasted key was sent at once, and choosing a provider switched to it.
- Egress: No new destination. A key is sent later than before, after Connect.
- Compatibility: No migration. Keys saved earlier show their provider and last four characters until they get a name. Additions to the plan: Change workspace and Change account ID, whose fields stood in the replaced form; Choose on the provider cards, which no longer connect; and no rise on hover for this card, because its lower edge could move without end under a resting pointer.
- Verification: The main new browser test failed first, because Settings had no form to add a key. Then type check, lint and six unit files (`workspace-view-state`, `anthropic`, `provider-status`, `providerOAuth`, `connections`, `provider-store`; 68 tests) passed. On desktop and phone, `provider-connection`, `pulse-navigation`, `loading-feedback`, `courseware-ai-readiness` and `pulse-sessions` (86) and the settings test of `pulse.spec.ts` (2) passed, none failed. 27 capture scenes passed in run `2026-12-29T09-17-33-038Z-b3e14283`, and every changed picture was compared with its earlier version. Synthetic keys and replies only: no AI request was sent, and a real key is not proven here.
- Affected files: `edupulse-app/server/anthropic.ts`, `edupulse-app/server/domains/providerOAuth.ts`, `edupulse-app/server/knowledge.ts`, `edupulse-app/server/providers.ts`, `edupulse-app/server/systemLookup.ts`, `edupulse-app/src/components/ai/ProviderConnection.jsx`, `edupulse-app/src/components/ai/SavedKeys.jsx`, `edupulse-app/src/components/ai/ai.css`, `edupulse-app/src/components/pulse/PulseModelPicker.jsx`, `edupulse-app/src/components/pulse/connected-pulse.css`, `edupulse-app/src/context/AIContext.jsx`, `edupulse-app/src/lib/savedKeys.ts`, `edupulse-app/src/pages/HelpSupport.jsx`, `edupulse-app/src/utils/workspaceViewState.ts`, `edupulse-app/tests/anthropic.test.ts`, `edupulse-app/tests/browser/provider-connection.spec.ts`, `edupulse-app/tests/browser/provider-fixture.ts`, `edupulse-app/tests/browser/pulse-navigation.spec.ts`, `edupulse-app/tests/browser/pulse-sessions.spec.ts`, `edupulse-app/tests/browser/pulse.spec.ts`, `edupulse-app/tests/loading-feedback-fixture.ts`, `edupulse-app/tests/outline-courseware-fixture.ts`, `edupulse-app/tests/provider-status.test.ts`, `edupulse-app/tests/providerOAuth.test.ts`, `edupulse-app/tests/pulse-navigation-fixture.ts`, `edupulse-app/tests/snapshots/provider-connection.spec.ts`, `edupulse-app/tests/snapshots/provider-status.spec.ts`, `edupulse-app/tests/snapshots/pulse-navigation.spec.ts`, `edupulse-app/tests/workspace-view-state.test.ts`, `feature-documentation/CORE-FLOW-WORKSPACE.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/backend-system/decisions/005-provider-access-pricing-labels.md`, `feature-documentation/system-manual/03-courseware-generation-and-review/README.md`, `feature-documentation/system-manual/05-ask-pulse/README.md`, `feature-documentation/system-manual/08-ai-connections/README.md`, `feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery/README.md`, `feature-documentation/system-manual/19-loading-and-saved-connections/README.md`, `feature-documentation/system-walkthrough/02-shared-interface/README.md`, `feature-documentation/system-walkthrough/06-mobile/README.md`, and the pictures of Manual 08, 17 and 19 and of walkthrough 02 and 06

### DEC-20261229-011 - Switch keys where a request fails (T28.9)

- Date: 2026-12-29
- Status: Accepted; live since the stage 2 release (`fdee6811`)
- Scope: The chat's model button and error line, Pulse's drafting card and the Generate drafts dialog
- Decision: These four places share one list of saved keys, and one click puts another key in use. A failed request names its key and offers Switch key and AI settings inside the error. The typed question and the drafts already saved stay, so the same button then continues with what is missing. Without a key in use the button says Choose a saved key. The model button and the dialog name the key in use. Nothing switches by itself.
- Reason: Until now a person had to leave the chat or the dialog, switch in Settings and start again. The list stands inside the error because the chat hides its model button on a small screen while a dialog is open.
- Egress: No new destination. A switch sends only the ID of the saved key to EduPulse and causes no AI request. The saved list opens without asking the provider; the model button then asks the provider in use for its current models, as before.
- Compatibility: No migration. A guest's key and this server's own key have no name and are shown with their provider. Additions to the plan: Pulse's drafting card offers the switch too, also after a run that saved a part, and `GET providers&saved=true` reads the saved list. The box that reports saved drafts uses the named greens, because its text could not be read in dark mode; light mode looks the same.
- Verification: The new tests failed first, because only Settings listed the saved keys. Then `topic-generation` and `provider-store` (30 tests), type check and lint passed. On desktop and phone, `pulse-sessions`, `generate-drafts`, `provider-connection`, `pulse-navigation`, `loading-feedback`, `courseware-ai-readiness`, `pulse-drafting`, `pulse-tools`, `pulse-actions`, `pulse-components` and `pulse` gave 162 passed, 2 skipped (one only for desktop, one only for a phone) and 0 failed. The 12 capture scenes passed in run `2026-12-29T10-32-16-308Z-7fd3e55f`. The review found a short-lived notice in two pictures, so three scenes now wait for a settled page and were taken again (runs `2026-12-29T12-02-23-277Z-76dfe3b6` and `2026-12-29T12-03-03-361Z-bd946a72`). All 13 changed and 2 new pictures were viewed. Synthetic keys and replies only: no AI request was sent, and a real key is not proven here.
- Affected files: `edupulse-app/server/http.ts`, `edupulse-app/src/components/ai/ProviderConnection.jsx`, `edupulse-app/src/components/ai/SavedKeyMenu.jsx`, `edupulse-app/src/components/ai/useSavedKeys.js`, `edupulse-app/src/components/ai/ai.css`, `edupulse-app/src/components/courseware/GenerateDrafts.jsx`, `edupulse-app/src/components/pulse/Pulse.jsx`, `edupulse-app/src/components/pulse/PulseActions.jsx`, `edupulse-app/src/components/pulse/PulseModelPicker.jsx`, `edupulse-app/src/components/pulse/connected-pulse.css`, `edupulse-app/src/context/AIContext.jsx`, `edupulse-app/src/lib/savedKeys.ts`, `edupulse-app/src/utils/topicGeneration.ts`, `edupulse-app/tests/browser/generate-drafts.spec.ts`, `edupulse-app/tests/browser/pulse-sessions.spec.ts`, `edupulse-app/tests/instructor-course-fixture.ts`, `edupulse-app/tests/provider-store.test.ts`, `edupulse-app/tests/snapshots/component-actions.spec.ts`, `edupulse-app/tests/snapshots/instructor-course-generation-scenes.ts`, `edupulse-app/tests/snapshots/instructor-course.spec.ts`, `edupulse-app/tests/snapshots/provider-connection.spec.ts`, `edupulse-app/tests/snapshots/provider-status.spec.ts`, `edupulse-app/tests/snapshots/pulse-navigation.mobile.spec.ts`, `edupulse-app/tests/snapshots/pulse-navigation.spec.ts`, `edupulse-app/tests/topic-generation.test.ts`, `.claude/CLAUDE.md`, `feature-documentation/CORE-FLOW-WORKSPACE.md`, `feature-documentation/WORKFLOW-REGISTER.md`, `feature-documentation/backend-system/README.md`, `feature-documentation/backend-system/integrations.md`, `feature-documentation/backend-system/decisions/005-provider-access-pricing-labels.md`, `feature-documentation/system-manual/08-ai-connections/README.md`, `feature-documentation/system-manual/09-pulse-actions/README.md`, `feature-documentation/system-manual/17-pulse-navigation-and-provider-recovery/README.md`, `feature-documentation/system-manual/44-instructor-course-workspace/README.md`, `feature-documentation/system-walkthrough/02-shared-interface/README.md`, `feature-documentation/system-walkthrough/04-instructor/README.md`, and the pictures of Manual 08, 09, 14, 17, 19 and 44

### DEC-20261229-012 - Gate 1 with Gemini, and no waiting between stages (T28.5)

- Date: 2026-12-29
- Status: Accepted; done on the live site
- Scope: Gate 1 of G28 and the way the later gates are checked
- Decision: Gate 1 is proven with the Gemini key that the owner had already connected, not with Claude. The trial used a 1st Semester class, because no 2nd Semester course load exists. The remaining stages follow each other without waiting for the owner's clicks. The builder does the gate checks where possible and lists the rest for the owner.
- Reason: The owner's Claude account has no API credit, and the owner asked for the draft to be made with the connected Gemini model and for all remaining work to be finished without questions.
- Egress: Google received the topic, its outcomes, the syllabus outline and passages of a public StatTrek page. No student record was sent.
- Compatibility: No code change. One public page was attached as a source in the IT 103 course, and two items named "(AI trial draft)" stay there as unpublished drafts until the owner removes them.
- Verification: The material has 17 sections, 11 with a source passage, and the assessment has 10 questions, all with one. Both were opened again in a new tab. "Generate drafts", 50 questions and Claude are not proven yet.
- Affected files: `feature-documentation/CORE-FLOW-WORKSPACE.md`, `decisions.md`

### DEC-20261229-013 - The Pulse drag test measures a settled page

- Date: 2026-12-29
- Status: Accepted
- Scope: One browser test, `retained-sources.spec.ts`
- Decision: The test that drags Pulse onto the Course field puts the field in the middle of the page at once and then measures Pulse and the field in one step.
- Reason: The page scrolls smoothly. The test's trial click began such a scroll and could end while the field still moved under the top bar, so Pulse was dropped on the bar. The application refused that drop, as it should.
- Egress: None.
- Compatibility: No application code changed.
- Verification: The full browser suite on `ca2505b6` gave 1,053 passed, 15 skipped and 2 failed. This test then failed two of three times alone; its trace shows the drop at 33 and 51 pixels from the top, on the top bar. With the change it passed 12 of 12 times on desktop and phone. The second failure, the practice session in `student-learning.spec.ts`, was a slow reload: it passed three of three times without a change.
- Affected files: `edupulse-app/tests/browser/retained-sources.spec.ts`, `decisions.md`

### DEC-20261229-014 - One length for every assessment (T28.10)

- Date: 2026-12-29
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: Submitting, answering and marking an assessment
- Decision: An assessment has 3 to 200 questions everywhere. Drafting, the editor and the server read this range from `src/lib/assessmentLimits.ts`. A submission may take up to 600,000 bytes and a marking up to 32,000; every other academic command keeps its limit.
- Reason: The server accepted at most five answers and five marks, and 5,000 bytes for one answer sheet, while a draft has 50 questions by default. Such an assessment could be delivered but neither submitted nor marked.
- Egress: None.
- Compatibility: No migration, because the database had no such limit. Assessments with three to five questions work as before.
- Verification: The new tests failed first: the server refused 12 answers and 12 marks. Then `assessment-length` (also with the hosted settings), `load-block-sections`, `assessment-answer-review`, `monitoring` and `topic-generation` passed, and the browser files `delivered-assessments`, `assessment-attempts` and `student-learning` gave 34 passed and 0 failed on desktop and phone. Type check and lint passed. No picture changed.
- Affected files: `edupulse-app/src/lib/assessmentLimits.ts`, `edupulse-app/server/contracts.ts`, `edupulse-app/server/domains/academic.ts`, `edupulse-app/server/http.ts`, `edupulse-app/src/utils/topicGeneration.ts`, `edupulse-app/src/components/courseware/AssessmentEditor.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261229-015 - Every loading step starts on Home (T28.11)

- Date: 2026-12-29
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: Home of the Dean and the Program Coordinator
- Decision: The Course loading panel on Home holds "Set classes start", "Upload course load (Excel)", "Upload class lists" and a link "All courses" to the catalog of the chosen term. Until a course load is confirmed for the term, "Upload class lists" is disabled and a line says why. The empty table names the three steps in order.
- Reason: Class lists and the first day of classes could be set only on the course catalog page, which no menu opens. A Dean who followed the menu could load courses but not finish the setup.
- Egress: None.
- Compatibility: No migration and no new read. The same dialogs and the same server checks are used. For the Program Coordinator the link opens the Courses tab of Records, because that page starts on File Import.
- Verification: Seven new checks failed first. Then `dean-records`, `class-lists`, `term-calendar` and `teaching-load` passed on desktop and phone for both roles, also from the catalog page. Capture run `2026-12-29T15-23-27-431Z-d1e006d8` passed; 16 pictures were replaced and looked at.
- Affected files: `edupulse-app/src/components/academic/DeanCourses.jsx`, `edupulse-app/tests/browser/`, `edupulse-app/tests/snapshots/card-actions.spec.ts`, `feature-documentation/`

### DEC-20261229-016 - Home names the classes of the other semester (T28.12)

- Date: 2026-12-29
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: Instructor Home and student Home
- Decision: When the other open semester (1st or 2nd Semester, AY 2026-2027) also has classes, Home shows one line with their number and a button that switches to it. The line counts classes the way Home lists them: one per block for the instructor, and for the student the enrolled classes plus the ones joined by code that are not open yet.
- Reason: Home lists one semester. A class loaded for the other one looked missing, although only the term filter hid it.
- Egress: None.
- Compatibility: No migration and no new read, because both Homes already hold the records of every semester. The line does not show for "All terms" or when the other semester has no class.
- Verification: The two new tests failed first, because the line was missing. Then `course-semesters`, `instructor-classroom` and `student-classroom` passed on desktop and phone (one test was skipped by its own condition). Capture run `2026-12-29T15-45-42-710Z-0c4dbeaf` passed with three new pictures.
- Affected files: `edupulse-app/src/components/academic/OtherTermNotice.jsx`, `edupulse-app/src/components/academic/StudentHome.jsx`, `edupulse-app/src/components/academic/academic.css`, `edupulse-app/src/pages/Dashboard.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-001 - The upload says which references can be read (T28.13)

- Date: 2026-12-30
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: Syllabus upload in a class and on the Syllabus page; the Syllabus sources panel
- Decision: One function, `readSyllabusReferences`, reads the references of a saved syllabus one after the other and reports its progress. Both uploads start it after the save, and the panel's "Search and read sources" uses the same function. Afterwards the page says how many references can be read, how many are book listings without text and how many could not be opened, with their names and "Open references".
- Reason: An upload in a class said nothing about its references. The instructor learned that a source had no text only when drafting stopped.
- Egress: The same reads of public pages and catalogs as "Search and read sources", now also after an upload in a class. No AI request and no AI key is needed.
- Compatibility: No migration. The syllabus is saved first, and nothing that happens while reading undoes it. Closing the class stops the reading, and a notice says so. One page that fails does not stop the others. A sign-in, limit or connection problem stops the run, because the next page would meet it too.
- Verification: `reference-reading` failed first, because the function did not exist; then it passed with `reference-intake` and `syllabus-sources` (13 tests). `approved-course`, `approved-syllabus`, `retained-sources` and `class-syllabus` pass on desktop and phone. The new browser test also found that "Open references" opened Drafting without going down to the references; the class page now goes there once Drafting is drawn. Capture run `2026-12-29T16-06-52-065Z-5c09dbdc` passed with 14 pictures.
- Affected files: `edupulse-app/src/lib/aiClient.ts`, `edupulse-app/src/lib/rag/syllabusReferences.ts`, `edupulse-app/src/components/courseware/`, `edupulse-app/src/pages/Syllabus.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-002 - References can be added in the class (T28.14)

- Date: 2026-12-30
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: The Syllabus sources panel in a class and on the Syllabus page; Generate drafts
- Decision: The panel also shows when the syllabus lists no reference, and holds "Add a reference" with the link and file form of the syllabus builder. An added entry is saved in the workspace copy of the syllabus with the mark `added` and shows "Added by you, not in the approved syllabus file". Its menu can remove it again. "Use this page" now also indexes the chosen page. Generate drafts counts references the same way as the panel and opens it.
- Reason: Drafts need a source with readable text. A syllabus without references had no panel at all, so the instructor could not supply one in the class.
- Egress: The same reads as the syllabus builder's reference form. The mark stays in the syllabus and is not sent with a request.
- Compatibility: No migration. The approved file and its extracted outline are not changed. The save is refused when the outline changed in the meantime; text that was already read is kept. A reference that the approved file already lists gets no mark. A syllabus with a reference stored as plain text no longer loses it when another one is added.
- Verification: The new unit test and three new browser tests failed first. Then `reference-intake`, `syllabus-sources` and `reference-reading` (14 tests), `workspace-view-state` (12), and `retained-sources`, `generate-drafts` and `approved-course` (42 on desktop and phone) passed, with `outline-sources`, `reference-intake`, `citation-repair`, `outline-selection-context` and `courseware-ai-readiness` (20). Capture run `2026-12-29T16-22-47-210Z-c727c5b3` passed with three new and 16 replaced pictures.
- Affected files: `edupulse-app/src/components/courseware/`, `edupulse-app/src/components/syllabus/ReferenceIntake.jsx`, `edupulse-app/src/lib/rag/syllabusReferences.ts`, `edupulse-app/src/utils/workspaceViewState.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-003 - A missing drafting button explains itself (T28.15)

- Date: 2026-12-30
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: Stream, Drafting, Manage teaching plan, Generate drafts and the Deliver dialog of an assigned class
- Decision: One function, `draftingReason`, decides why drafting is not offered: a view-only term, no approved syllabus, no teaching weeks, every week finished, nothing missing, or no AI key in use. The first reason that applies is shown as one line in place of the button. Generate drafts also compares the estimated size of the drafts with the room left in the instructor's workspace and keeps its button disabled when they do not fit. The Deliver dialog names a syllabus that is not active and links to the Syllabus page.
- Reason: The button used to disappear without a word, so an instructor could not tell a finished class from a missing syllabus or a missing key. A run that does not fit used to fail only while saving.
- Egress: None. The reasons come from records and settings that the page has already read.
- Compatibility: No migration and no change to stored data. The size estimate uses 12,500 bytes for each content and 1,300 for each question, against 2,950,000 bytes; the server still accepts up to 3,000,000.
- Verification: The new unit test and four browser tests failed first. Then `drafting-reason` (3 tests) and `generate-drafts`, `finished-weeks` and `instructor-courses` passed on desktop, the new and changed ones on phone as well, with `stream-courseware`, `course-semesters`, `courseware-ai-readiness` and `approved-course` (30 with `finished-weeks`, on desktop and phone). Capture run `2026-12-29T16-50-30-204Z-1f0b890d` passed with four new and 16 replaced pictures.
- Affected files: `edupulse-app/src/utils/draftingReason.ts`, `edupulse-app/src/components/courseware/`, `edupulse-app/src/components/classroom/`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-004 - The exact source of a section or question opens in a dialog (T28.16)

- Date: 2026-12-30
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: All instructor views of an AI-made material or assessment: document, slides, read-only assessment, assessment editor, answer key and the delivered copies in Stream
- Decision: "Source passage" stands on every section and question of an item the AI wrote and opens `SourcePassageDialog`, which replaces the hover note. It shows the item, the source title and place, and the passage in its surrounding text. For a question it also shows the reference passage of the lesson section that holds the quoted sentence (`passageChain`), or says that the material has changed since. An item without a recorded passage says "No source recorded" and what to check. The reader header counts the items with a source. A delivered copy holds no AI data, so its views read the passages from the instructor's own saved item.
- Reason: The hover note existed in two views only, disappeared without a word where nothing was recorded, and its Escape key closed the whole reader. An instructor has to be able to check every question before delivery.
- Egress: None. Everything shown is already saved with the draft. "Open original at passage" reads the retained or attached file as before.
- Compatibility: No migration. A section or question that was edited no longer matches its passage and says so. Drafts made before passages were recorded show "No source recorded". Uploaded files keep no such button. Students never receive the passages and never see the button.
- Verification: The two new unit tests and three new browser tests failed first. Then `draft-source-passages` (4 tests) and the new browser tests passed on desktop and phone, with the 129 neighbouring desktop tests: 127 passed, 1 was skipped and 1 failed ("class and item history return to the originating Home card", a focus race this change had introduced). That was fixed, and 16 of 16 repeats then passed on desktop and phone. Capture run `2026-12-29T17-36-17-811Z-219787e4` passed with 28 scenes; 12 pictures were replaced and 1 was added.
- Affected files: `edupulse-app/src/components/courseware/`, `edupulse-app/src/components/classroom/`, `edupulse-app/src/components/ui/ModalLayer.jsx`, `edupulse-app/src/lib/rag/draftPassages.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-005 - Practice from a reading or a finished quiz explains and cites (T28.17)

- Date: 2026-12-30
- Status: Accepted; live since the stage 3 release (`22bed307`)
- Scope: "Practice from a finished quiz" and "Mock quiz from advanced reading" in Practice Assessments, and the `generate` operation of the practice API
- Decision: One writer (`writePractice`) serves custom practice and every preset. A preset asks for five multiple-choice questions, each with an explanation and an exact quotation from the student's own delivered teaching. A finished quiz uses the teaching it covers that is open now, from its own week or else the earliest covered week, at most six materials. Only its topic labels go to the provider. The set is titled "Practice for" and the quiz title, and is saved like a reading practice. A bad reply is asked for once more with the reason; a second one stops with a plain message and saves nothing.
- Reason: Preset practice showed only right or wrong. A student could not see why an answer was correct or where to read about it, and one malformed reply ended the attempt.
- Egress: The same delivered teaching passages as before. Official questions, options and keys are never sent, and the correction never quotes them.
- Compatibility: No migration; the database already accepts cited sets on teaching materials. The client's requests are unchanged. Older sets without explanations still open. Covered teaching without readable text is left out; a chosen reading without it says so, as before.
- Verification: 13 of 16 `practice-source` tests failed first. Then `practice-source` and `student-learning` (17 tests) and `block-delivery` passed, and so did the 22 `student-learning` browser tests on desktop and phone (the finished-quiz test needed its own button text corrected first). Capture run `2026-12-29T17-47-36-440Z-12365a72` passed with 16 scenes; 1 picture was added and 1 replaced. No real provider has written such a set yet.
- Affected files: `edupulse-app/server/domains/practice.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-006 - Gemini is asked for JSON and its failures are told apart (T28.31)

- Date: 2026-12-30
- Status: Accepted; live since 30 December 2026 in `8c77a439`
- Scope: Every request to a Gemini key: chat, drafting, Pulse edits, practice and the generation check
- Decision: `server/gemini.ts` sends the request itself, as the other providers do, and the package `@langchain/google-genai` is removed. Structured work asks for `application/json`. The answer gets 4,096 tokens more for thinking, and the three models whose levels are known think as little as they can; a model that refuses the setting is asked once more without it. A reply that Google cut off, blocked or left empty is never used and says which it was. A limit of the day (`PROVIDER_DAILY_LIMIT`) names the time it ends in the Philippines and stops a run at once, a busy minute is waited for, and a model without allowance asks for another model. The writer also tells any model how to write quotation marks and line breaks after an unreadable reply, and logs the reason of every refused attempt without its text.
- Reason: On the live site four replies in a row were not valid JSON, so the lesson could not be saved. Gemini is the provider the owner has connected. A used-up day looked like a busy minute, so a run waited for nothing.
- Egress: The same address, key and content as before. The system text moves to the field Google has for it.
- Compatibility: No migration. Saved keys and models stay as they are.
- Verification: The new tests in `gemini` failed first. They cover the request, the settings per model, the second request, hidden thinking, every finish reason, the three kinds of limit and the reset time. They replace two tests of the old package. `gemini`, `providers`, `connections`, `provider-store`, `provider-status`, `topic-generation`, `courseware`, `ai` and `prove-generation` then passed. On the live site the lesson that had failed was then written, and another assessment got all of its 50 questions.
- Affected files: `edupulse-app/server/`, `edupulse-app/src/lib/`, `edupulse-app/tests/`, `edupulse-app/package.json`, `feature-documentation/`

### DEC-20261230-007 - One module for the actions on a class item (T28.18)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: Checking, delivering, hiding, revising, removing, saving and scheduling an item, and adding a teaching week
- Decision: `src/utils/classItems.ts` holds these updates as pure functions. Each takes the workspace and the item as the person saw it, checks the week lock, the status and a stale copy, and returns the next workspace or throws the message shown today. `CourseTopicWeeks.jsx` and `DeliverySettings.jsx` call them inside `workspace.commit`. `setDelivery` changes only the values it receives; dates alone keep the status, and a changed time limit or number of attempts returns an assessment to draft.
- Reason: The rules sat inside two components, so the chat could not follow the same ones without copying them.
- Egress: None.
- Compatibility: No migration and no new wording. Dates saved on a checked assessment that never had limits no longer return it to draft.
- Verification: `tests/class-items.test.ts` failed first because the module did not exist. Then it and `finished-weeks` passed, and so did `instructor-courses`, `block-delivery`, `finished-weeks` and `delivered-assessments` in the browser on desktop and phone.
- Affected files: `edupulse-app/src/utils/classItems.ts`, `edupulse-app/src/components/courseware/`, `edupulse-app/tests/`

### DEC-20261230-008 - Earlier versions beside each class item (T28.19)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: Teaching materials and assessments in an instructor's workspace
- Decision: `workspace.content[id].versions` holds up to three earlier texts with date, reason, title and content, newest first, and at most 600,000 bytes in the whole workspace. The oldest go first, but never the newest one of the item just changed. A version leaves out the writer's notes and keeps the source passages. Only a change by AI and a restore create one. Restoring makes the old text a draft, keeps the replaced text as a version, and leaves the place, dates, limits and files of the item alone. A delivered item asks first; a finished week and a view-only semester offer **View** only.
- Reason: A change by AI must be reversible without a copy made by hand.
- Egress: None. Versions stay in the instructor's workspace; a publication holds only the content.
- Compatibility: No migration. The server accepts the extra field, and older items simply have none.
- Verification: `item-versions` failed first because the module did not exist. Then it, `load-block-sections` (no version in a publication or a student's read), `workspace-save-changes`, `workspace-patch` and `finished-week-lock` passed, and so did the new tests in `instructor-courses` and `finished-weeks` on desktop and phone. Capture runs `2026-12-29T21-34-25-484Z-03a3351d` and `2026-12-29T21-34-37-255Z-a2da8005` passed; 3 pictures were added.
- Affected files: `edupulse-app/src/utils/itemVersions.ts`, `edupulse-app/src/components/courseware/`, `edupulse-app/src/components/classroom/ClassStream.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-009 - AI edits for long assessments and for pack questions (T28.20)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: Pulse edits of an open assessment or lesson, and the operator request they send
- Decision: The edit contract accepts up to 200 questions (`ASSESSMENT_QUESTIONS.max`) and 100 sections (`MATERIAL_SECTIONS`), and an operator request may hold 300,000 characters. The prompt shows the 40 items around the first target instead of always the first 40. The format of a question may be any of the seven named in `src/data/assessmentFormats.ts`, including the two choice formats.
- Reason: Delivery accepts 200 questions, but AI edits stopped at 50. Pack questions name their choice format, and the contract knew only the written formats, so each edit of such an assessment was refused.
- Egress: The same provider and the same kind of content. A long assessment sends up to 40 items around the target, as before.
- Compatibility: No migration. Requests of older tabs are accepted unchanged.
- Verification: The new tests in `item-edits` failed first. Then `item-edits`, `request-frame`, `operator` and `pulse-drafting` passed, and so did `pulse-list-edits` in the browser on desktop and phone.
- Affected files: `edupulse-app/src/agents/`, `edupulse-app/src/data/assessmentFormats.ts`, `edupulse-app/src/lib/assessmentLimits.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-010 - A changed question keeps a real source (T28.21)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: The `operator` route when it changes or adds items of a teaching material or an assessment
- Decision: A request may name the items in `change` (command, list, positions) and carry `grounding`: the teaching text for questions, or the syllabus references for sections. At most 12 questions or 6 sections are rewritten, or 3 sections added, per request. The model quotes its source for each item. A changed question without an exact, supporting quotation is asked for once more; then the request ends with `SOURCE_MISMATCH` (422) and nothing changes. A section without one is kept, with the note "Section 2 has no source passage. Check it yourself." The quotation is removed from the item and returned as a passage.
- Reason: An AI edit used to leave a question whose recorded source no longer matched it.
- Egress: The covered teaching text, at most 18,000 characters, or the retained reference passages go to the connected provider with the items to change, as when drafting.
- Compatibility: No migration. Without the two fields a request works as before, so older tabs and the chat's edits of an open form are unchanged.
- Verification: `tests/grounded-changes.test.ts` failed first. Then it, `item-edits`, `operator`, `request-frame`, `draft-source-passages` and `pulse-drafting` passed. No real provider has made such a change yet; gate 4 does that.
- Affected files: `edupulse-app/src/agents/`, `edupulse-app/src/lib/rag/teachingExcerpt.ts`, `edupulse-app/server/domains/operator.ts`, `edupulse-app/tests/`, `feature-documentation/backend-system/integrations.md`

### DEC-20261230-011 - Change with AI compares before it saves (T28.22)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: Written teaching materials and question assessments in Stream, Drafting and their readers
- Decision: One dialog changes chosen questions or sections: correct, harder, easier, simpler words, explanation only, remove, or the instructor's own words. It shows before and after with the source of each, and only its button saves. Saving keeps the earlier text as a version, replaces only the chosen items, and leaves the item a draft that must be checked again. A delivered item names the consequence first and becomes a draft revision in the same save. A copy that changed meanwhile is refused. An open editor with unsaved edits comes first; without them it takes over the new text. Removing needs no AI request and never leaves fewer than 3 questions or 1 section.
- Reason: After generating, an instructor could only rewrite by hand on the class page. Correcting an AI draft is part of the core flow.
- Egress: The chosen items with the covered teaching text or the retained reference passages go to the connected provider after "Prepare preview". Student data is never part of it.
- Compatibility: No migration. Uploaded files show why they cannot be changed here.
- Verification: `content-change` failed first because the module did not exist. Then it, `item-versions` and `finished-weeks` passed, and so did `instructor-courses`, `stream-courseware` and `finished-weeks` in the browser on desktop and phone. Capture runs `2026-12-29T21-58-44-120Z-08ea7c7c` and `2026-12-29T22-00-05-857Z-de969b2c` passed; 4 pictures were added, and the pictures of the item menus and readers that show the new button were replaced. Answers were synthetic.
- Affected files: `edupulse-app/src/components/courseware/`, `edupulse-app/src/utils/contentChange.ts`, `edupulse-app/src/components/ai/useAIStatus.js`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-012 - Add to an item, or write all of it again (T28.23)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: The "Add" and "Write it all again" choices of Change with AI
- Decision: Added questions come from the assessment writer, which avoids the saved ones, continues their ids and stops at 200. For one or two questions it asks for three and keeps the number wanted. Added sections go at the end or after a chosen section. A whole rewrite uses the same writers as Generate drafts for the item's topic, with an optional instruction. An assessment keeps its number of questions unless the instructor changes it. The item keeps its id, title, place, topic links, files, coverage, dates and limits. The preview shows the whole new text and the saved one, and "Replace with this version" saves with the rules of DEC-20261230-011.
- Reason: Instructors also ask for more questions or a new version, and creating a second item would lose dates, coverage and order.
- Egress: The same as Generate drafts for one topic, after "Prepare preview".
- Compatibility: No migration.
- Verification: The new tests in `topic-generation` and `content-change` failed first and then passed, and so did `instructor-courses` and `generate-drafts` in the browser on desktop and phone. Capture runs `2026-12-29T22-16-50-237Z-cd7445bd` and `2026-12-29T22-17-10-590Z-f73b16f6` passed; 3 pictures were added and 3 replaced. Answers were synthetic.
- Affected files: `edupulse-app/src/utils/topicGeneration.ts`, `edupulse-app/src/utils/contentChange.ts`, `edupulse-app/src/components/courseware/`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20261230-019 - A short outage does not end a draft, and a part says so (T28.32)

- Date: 2026-12-30
- Status: Accepted; live since the stage 4 release (`6a4efa34`)
- Scope: Drafting from Generate drafts, the topic form and Pulse; server errors of every provider
- Decision: A server error (5xx) or a lost connection between EduPulse and a provider now carries `retryAfterSeconds`: the time the provider names, else 15 seconds. The existing wait in `patiently` then applies. It waits twice, and twice as long the second time, because an overload that is still there needs more time. `generateTopicAssessment` reports a short result, and `draftTopics` marks that topic `short` with the number of questions and the way to add the rest. When the provider was the cause, the topics after it are not started, as before.
- Reason: On the live site one server error of Google ended an assessment at 10 of 50 questions, and the dialog called it saved like any other.
- Egress: The same requests; at most two more for a batch that met a server error.
- Compatibility: No migration. Saved drafts keep their notice "Partial assessment draft".
- Verification: The new cases in `topic-generation`, `gemini` and `anthropic` failed first and then passed with `connections`, `provider-store`, `providers` and `ai`. `generate-drafts` shows the part and its message on desktop and phone.
- Affected files: `edupulse-app/server/`, `edupulse-app/src/utils/topicGeneration.ts`, `edupulse-app/src/components/`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270101-001 - Pulse knows every loaded course (T28.24)

- Date: 2027-01-01
- Status: Accepted; live since the stage 5 release (`b4c3754a`)
- Scope: The course list Pulse uses in the instructor view
- Decision: `loadedCourses` lists the instructor's courses from the loads of the chosen semester, each with its approved syllabus. In `courseCatalog` a loaded course replaces the curriculum entry with the same code, and others are added. The open class page names the current course. Until the records arrive, the curriculum list is used as before.
- Reason: Courses outside the BSIT curriculum list, such as GE electives, were loaded and shown on Home, but the chat did not know them.
- Egress: None.
- Compatibility: No migration. Other roles keep the curriculum list.
- Verification: The new test in `pulse-routing` failed first. Then `pulse-routing` and `operator` passed, and so did `pulse-tools`, `pulse-navigation`, `pulse` and `pulse-actions` in the browser on desktop and phone. The browser runs used the finished code of the stage, T28.24 to T28.29.
- Affected files: `edupulse-app/src/agents/loadedCourses.ts`, `edupulse-app/src/agents/operator.js`, `edupulse-app/src/components/pulse/Pulse.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270101-002 - Class commands are read by rules (T28.25)

- Date: 2027-01-01
- Status: Accepted; live since the stage 5 release (`b4c3754a`)
- Scope: Sentences an instructor types about a class, a teaching material or an assessment
- Decision: `readClassCommand` reads the class, the item, positions, dates and numbers with fixed rules and returns nothing, one question with choices, a reason, or one command. It never guesses: several classes or items lead to a question, a past date and an hour without AM or PM are asked for, and a number outside the limits names the limits. Two commands in one sentence prepare the first and say so. `src/utils/writtenItems.ts` holds the limits that the reader and the change dialog share.
- Reason: A command that changes records must mean the same thing every time, and must work without an AI key.
- Egress: None.
- Compatibility: No migration. Nothing uses the reader until T28.26.
- Verification: `tests/class-commands.test.ts` failed first because the module did not exist. Then it, `content-change`, `request-frame`, `item-edits` and `pulse-routing` passed.
- Affected files: `edupulse-app/src/agents/classCommands.ts`, `edupulse-app/src/agents/requestFrame.ts`, `edupulse-app/src/agents/operator.js`, `edupulse-app/src/utils/writtenItems.ts`, `edupulse-app/tests/`

### DEC-20270101-003 - Class commands from the chat, confirmed on a card (T28.26)

- Date: 2027-01-01
- Status: Accepted; live since the stage 5 release (`b4c3754a`)
- Scope: Pulse in the instructor view, including the verified Admin in an instructor's view
- Decision: Pulse reads class commands after its memory step and a selected field, and before every other route. A command becomes a card with the item, its class and week, and the exact effect. Only the card's button saves, through `classItems` and the announcement save of the class page, and the item is checked again at that moment. A step that must come first, "Mark checked" or "Prepare draft revision", has its own button; the same card then goes on. Unsaved edits of the open item come first. Without a known class the card asks "Which class?". In other signed-in views Pulse answers "Only the assigned instructor can change class content."
- Reason: Instructors asked to manage a class by typing, with the same rules as the buttons.
- Egress: None. These commands make no AI request.
- Compatibility: No migration. Requests about an item that is open in its editor keep changing the open form.
- Verification: `class-proposals` failed first. Then it, `class-commands`, `pulse-tools`, `pulse-routing` and `pulse-followups` passed, and so did `pulse-class-commands`, `pulse-tools`, `pulse-list-edits`, `pulse-navigation`, `pulse-sessions` and `pulse-drafting` in the browser on desktop and phone. The browser and capture runs used the finished code of the stage, T28.24 to T28.29. Capture runs `2027-01-01T04-50-14-258Z-922b8cd4` and `2027-01-01T04-50-47-402Z-cb804a12` passed; 3 pictures were added; their scenes wait for the app's fonts. The list of old and new dates has its own style and a test, because the home page's rule for `.pulse-actions li` reaches Pulse's cards.
- Affected files: `edupulse-app/src/agents/classProposals.ts`, `edupulse-app/src/components/pulse/`, `edupulse-app/src/components/pulse/Pulse.jsx`, `edupulse-app/src/components/ui/PageModal.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270101-004 - Content changes from the chat use the same comparison (T28.27)

- Date: 2027-01-01
- Status: Accepted; live since the stage 5 release (`b4c3754a`)
- Scope: Sentences that change, add, remove or rewrite questions and sections of a saved item
- Decision: A card calls `prepareChange` and `applyChange` and shows `ChangePreview`, so the limits, sources, versions and status rules are those of Change with AI. The instructor's sentence is the request, and the positions go with it as numbers. Changes, removals and up to 10 new questions are prepared at once; a rewrite and larger additions first name the number of AI requests and wait for "Start". The state of a card is kept outside the panel, so closing Pulse does not lose or repeat a request.
- Reason: Correcting one question should not need three dialogs, and must not skip the comparison.
- Egress: The same content as Change with AI, after the instructor's request.
- Compatibility: No migration. When the item is open in its editor, single changes still go into the open form.
- Verification: The new tests in `class-proposals` and `class-commands` failed first and then passed with `content-change`; `pulse-class-commands`, `pulse-drafting` and `instructor-courses` passed in the browser on desktop and phone. The browser and capture runs used the finished code of the stage, T28.24 to T28.29. Capture runs `2027-01-01T04-50-14-258Z-922b8cd4` and `2027-01-01T04-50-47-402Z-cb804a12` passed; 2 pictures were added. Their first version showed the choices of a question in one bold row, from the same rule of the home page; the comparison now has its own style and a test. Answers were synthetic.
- Affected files: `edupulse-app/src/components/pulse/`, `edupulse-app/src/agents/`, `edupulse-app/src/utils/contentChange.ts`, `edupulse-app/src/components/pulse/Pulse.jsx`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270101-005 - "Where is this from?" reads the saved record (T28.28)

- Date: 2027-01-01
- Status: Accepted; live since the stage 5 release (`b4c3754a`)
- Scope: Questions about the source of a question, a section or a whole item, in the instructor view
- Decision: A card reads the passage kept with the item, names its title, place and lesson section, and opens the same dialog as "Source passage". When none is recorded, or the lesson changed since, it says so in the words of that dialog. It makes no AI request and changes nothing, so it also works in a view-only semester and beside open edits. Other roles get no answer from it.
- Reason: The recorded passage is the evidence. An AI answer could only guess at it.
- Egress: None.
- Compatibility: No migration.
- Verification: The new test in `class-proposals` failed first. Then it, `class-commands` and `draft-source-passages` passed, and so did `pulse-class-commands` in the browser on desktop and phone. The browser and capture runs used the finished code of the stage, T28.24 to T28.29. Capture run `2027-01-01T04-50-14-258Z-922b8cd4` passed; 1 picture was added.
- Affected files: `edupulse-app/src/components/pulse/ClassSourceCard.jsx`, `edupulse-app/src/components/courseware/SourcePassageDialog.jsx`, `edupulse-app/src/agents/classProposals.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270101-006 - The fourteen sentences are the contract of the class chat (T28.29)

- Date: 2027-01-01
- Status: Accepted; live since the stage 5 release (`b4c3754a`)
- Scope: Pulse in all five roles
- Decision: Manual 09 lists the sentences, and one browser test says them in that order on one class. The same sentences are sent as Dean, Program Coordinator and student, where nothing changes and no passage or key appears, and as the verified Admin in an instructor's view, where they work.
- Reason: Single tests of each command did not show that a whole week can be prepared, delivered and corrected by typing.
- Egress: None beyond the commands themselves.
- Compatibility: No migration.
- Verification: `pulse-class-commands` passed on desktop and phone. The fake chat replies of the account fixture now carry their own ids, like the real server's; one id for all of them made React warn about repeated messages.
- Affected files: `edupulse-app/tests/browser/pulse-class-commands.spec.ts`, `edupulse-app/tests/account-support-fixture.ts`, `feature-documentation/`

### DEC-20270101-007 - Saves by button use the partial save too (T28.33)

- Date: 2027-01-01
- Status: Accepted; live since 2 January 2027 (`df0db943`)
- Scope: `commit` in `edupulse-app/src/context/WorkspaceContext.jsx`, used by every save that waits for the server
- Decision: A confirmed save compares the new workspace with the last copy the server confirmed and sends the difference with that revision. Without a confirmed copy, with an older server, or for a change that a patch cannot express, it sends the complete document as before. The class records are read again only when the server says that they can have changed.
- Reason: The automatic save got the partial request on 28 December 2026, but saves by button did not. On a connection of about 5 kB a second, one live **Save change** timed out and the next took 74 seconds.
- Egress: Less than before; the same data to the same server.
- Compatibility: No migration. The revision check, the merge of class-list changes and the recovery of a lost answer stay as they were.
- Verification: The new test in `workspace-recovery` failed first, because the whole workspace was sent. Then it passed, and with it 123 browser tests each on desktop and phone around every page that saves by button (18 files, built app). `workspace-patch`, `workspace-save-changes` and `workspace-conditional` passed.
- Affected files: `edupulse-app/src/context/WorkspaceContext.jsx`, `edupulse-app/tests/browser/workspace-recovery.spec.ts`, `feature-documentation/`

### DEC-20270101-008 - Pulse's cards and counts with a real class (T28.34)

- Date: 2027-01-01
- Status: Accepted; live since 2 January 2027 (`df0db943`)
- Scope: Cards in Pulse, the line that says when a week opens, and questions about numbers
- Decision: Card titles get a light color in dark mode, and buttons in a card wrap their text. `deliveryLine` names four or more blocks with the same moment together; fewer stay one by one. `accountQuestion` also accepts a short question about numbers of students, instructors, courses, classes or blocks. Questions with a digit or about a limit, a sample or a calculation stay ordinary questions.
- Reason: Synthetic classes have one or two blocks and short titles, so these flaws showed only on the live site.
- Egress: None. Such a question is now answered from authorized records instead of a general search.
- Compatibility: No migration. Classes with up to three blocks read as before.
- Verification: The new tests in `block-calendar`, `account-summary` and `pulse-class-commands` failed first and then passed, in the browser on desktop and phone. `pulse-context`, `pulse-routing`, `system-lookup` and `conversation-subject` passed.
- Affected files: `edupulse-app/src/utils/blockCalendar.ts`, `edupulse-app/src/components/pulse/connected-pulse.css`, `edupulse-app/server/domains/accountContext.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270102-001 - The AI is told what harder and easier mean (T28.35)

- Date: 2027-01-02
- Status: Accepted; live since 2 January 2027 (`df0db943`)
- Scope: Requests that rewrite questions, from **Change with AI** and from the chat
- Decision: The instruction for a rewritten question defines a harder and an easier question. It is left out for sections, for added questions and when only the explanation changes.
- Reason: On the live site, Gemini 3.5 Flash-Lite answered **Harder** with the same choices and a reworded question.
- Egress: One more sentence in the instruction; no more course content.
- Compatibility: No migration. The source, format and version rules stay.
- Verification: The new test in `grounded-changes` failed first and then passed, with `item-edits`, `operator`, `request-frame`, `pulse-drafting`, `content-change` and `class-proposals`. Whether a real model writes harder questions is checked after the release.
- Affected files: `edupulse-app/src/agents/itemEdits.ts`, `edupulse-app/tests/grounded-changes.test.ts`, `feature-documentation/`

### DEC-20270102-002 - A short correction is complete, and a deadline before the opening is named (T28.36)

- Date: 2027-01-02
- Status: Accepted; goes live with the T28.36 to T28.38 release
- Scope: Requests that rewrite items, in Pulse and **Change with AI**; the deadline of a delivered item, in Pulse and **Set delivery**
- Decision: The instruction for a rewrite says what "correct", "fix" and "improve" mean when nothing else is said. When the model still asks a question about a rewrite, the app answers once that the request is complete; a second question is shown to the instructor. A deadline that comes before the week opens for some blocks is named with those blocks. It is a warning, because the instructor may set the opening afterwards.
- Reason: On the live site, Gemini 3.5 Flash-Lite answered "Correct question 5" with a question, and a deadline of January 20 was accepted for a week that opens on February 8.
- Egress: A few more sentences in the instruction; at most one more request when the model asks back.
- Compatibility: No migration. Adding items still lets the model ask at once. An item with its own release time keeps its existing check.
- Verification: The new tests in `grounded-changes`, `block-calendar` and `pulse-class-commands` failed first and then passed, in the browser on desktop and phone. `item-edits`, `request-frame` and `class-proposals` passed.
- Affected files: `edupulse-app/src/agents/itemEdits.ts`, `edupulse-app/src/utils/blockCalendar.ts`, `edupulse-app/src/components/pulse/ClassCommandCard.jsx`, `edupulse-app/src/components/courseware/`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270102-003 - A question about numbers is answered with totals (T28.37)

- Date: 2027-01-02
- Status: Accepted; goes live with the T28.36 to T28.38 release
- Scope: System Search and Pulse answers to questions such as "how many students and instructors are there", for the Dean, the Program Coordinator, the Instructor and the System Admin
- Decision: Such a question gets one source, the totals, as complete sentences. Management reads the registered students, the instructors with an account and the courses on record. An instructor reads the registered students, the courses of the account and the enrolled students of each, with a note that one student can be in two courses; the number of instructors stays with management. Names never appear. Questions about results, about "my students" and from a student account keep their former path. The list of words that System Search corrects now holds plurals, so a correct plural is not called a mistake.
- Reason: On the live site the question was sent to the right records after T28.34, but the excerpt that Pulse quoted from them held no totals.
- Egress: None. No model or outside service is used for this answer.
- Compatibility: No migration. It uses the reads each role already has: the student directory for its total, the account summary, and the faculty list for management only. In Switch View the same support functions are used.
- Verification: `account-counts` failed first and then passed for every role, Switch View included. `account-summary`, `system-lookup`, `pulse-context`, `pulse-routing`, `pulse-followups`, `pulse-student-courses`, `pulse-workspace-summary` and `conversation-subject` passed.
- Affected files: `edupulse-app/server/domains/accountContext.ts`, `edupulse-app/server/systemLookup.ts`, `edupulse-app/tests/account-counts.test.ts`, `feature-documentation/`

### DEC-20270102-004 - A harder question is compared with the earlier one (T28.38)

- Date: 2027-01-02
- Status: Accepted; goes live with the T28.36 to T28.38 release
- Scope: Requests to make a choice question harder, in Pulse and **Change with AI**; class commands that name an item by its title
- Decision: The app compares the right answer before and after. The same answer counts as not harder when it is a sentence or a list (five or more content words), or when the question is only reworded. The AI then gets one more request that asks for a concrete case. The first valid change is kept, so a second reply that is wrong, blocked or no better never loses it; the preview then carries a note. An item whose full title is in the sentence is the one that is meant.
- Reason: On the live site, Gemini 3.5 Flash-Lite kept the right answer word for word although the instruction asks for an application of the lesson. Code can see that; an instruction alone does not prevent it.
- Egress: At most one more request with the same content, and only for such a question.
- Compatibility: No migration. Other changes, such as simpler words, keep their answer on purpose and are not compared. A short answer, such as one term, may be right again in a new situation.
- Verification: The new tests in `grounded-changes` and `class-commands` failed first and then passed; `item-edits`, `content-change`, `request-frame`, `pulse-drafting`, `operator` and `targeted-outline` passed.
- Affected files: `edupulse-app/src/agents/itemEdits.ts`, `edupulse-app/src/agents/classCommands.ts`, `edupulse-app/src/utils/contentChange.ts`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270102-006 - The Pulse dock stays in its corner while the page scrolls

- Date: 2027-01-02
- Status: Accepted
- Scope: The floating Pulse mascot on every signed-in page, desktop and phone
- Decision: The dock stays bottom-right while the page scrolls. It moves aside only for a control that cannot be scrolled out from under it: one fixed or stuck to the screen, or any control on a page that cannot scroll far enough. A control cut off by a scrolling or clipping box does not count. Every page keeps room below its last control (104 px, 68 px on phones).
- Reason: The owner saw the mascot leave its place while scrolling. Moving out of the way of every passing control made it jump, and controls hidden inside a scrolled box moved it for nothing. The owner chose bottom-right.
- Egress: None.
- Compatibility: No migration. A control that passes under the dock is reached by scrolling; dragging Pulse and its help perch are unchanged.
- Verification: The new browser test in `pulse.spec.ts` failed first and then passed on desktop and phone.
- Affected files: `edupulse-app/src/components/pulse/usePulseInteraction.jsx`, `edupulse-app/src/components/pulse/connected-pulse.css`, `edupulse-app/tests/`, `feature-documentation/`

### DEC-20270102-007 - Nobody has two classes at the same time (T28.39)

- Date: 2027-01-02
- Status: Built and verified locally; release and live correction follow
- Scope: Class meeting times and class lists of every role: course loads, block sections, class lists, class codes and the data scripts
- Decision: In one academic term, no student, no block and no instructor has two class meetings at the same time. One may start when another ends. Every way of writing a class, a meeting time or a class list keeps this rule, and the existing records must follow it too.
- Reason: The owner reported the problem as returned. On the live records of 1st Semester 2026-2027, 323 of 1,032 students with a timetable have a clash, from 35 pairs of classes, and 6 instructors have 23 clashing pairs. `scripts/populate-academic-data.ts:51` gave classes hours from a counter on 25 November and filled them to 35 students without reading other times. Migration `20261129105500` refuses only new instructor clashes, kept the existing ones and never covered students or blocks. Its decision is in the feature baseline (`backend-system/decisions/002-feature-preservation-baseline.md`), because this file began on 25 December.
- Egress: Corrected hours and class lists change the Schedule, the class cards and the delivery dates that follow a meeting day.
- Compatibility: A printed time from a confirmed load and an uploaded class list are never changed without the owner.
- Verification: `tests/student-timetable.test.ts` covers the block, class list, class code, meeting edit, roster move and section name paths, and fails without migration `20270102090000`. The live correction was rehearsed and rolled back: 1,133 clashes become 105, all in classes of the two instructors whose courses are left untouched. Before this closes: the live correction and the owner's decision about those classes.
- Design: The rule stands on the class record because every path writes it. A clash saved earlier is kept until someone corrects it, so an unrelated save never fails. A letter block such as A repeats in every year level, so only full section names count as one group; the students cover the letter blocks.
- Affected files: `edupulse-app/supabase/migrations/20270102090000_student_timetable_conflicts.sql`, `edupulse-app/tests/student-timetable.test.ts`, `feature-documentation/`
