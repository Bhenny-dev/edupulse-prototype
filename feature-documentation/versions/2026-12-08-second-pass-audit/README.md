# EduPulse second-pass audit · 8 December 2026

Baseline: `main` at `68461a55` (`Remove Pulse audio features`), version `0.4.0`. The worktree was clean and matched `origin/main` before this audit. Pulse audio stays removed. This record covers the 40 continuation requirements in the supplied second-pass brief and the first corrected security issue; it is an incremental audit, not certification of the whole system.

## Scope and evidence rules

The brief refers to previous specifications `BE-AI-001`–`030` and `FE-UI-001`–`060`. Their complete requirement text is not present in the repository. The December 7 audit records confirm that gap. This matrix does not recreate or infer the missing 90 specifications; reconcile them if their canonical text becomes available.

The matrix uses the supplied statuses. Source inspection, existing native/browser records, this turn's tests, hosted behavior and measured performance are distinct evidence. A component's presence is not completion. “Partially completed” includes items not yet independently tested in this pass; the evidence and outstanding work columns state the limit. Performance thresholds in the brief remain proposed targets until a baseline is measured.

## Five-iteration implementation plan

Each iteration has six phases. A phase moves to **Complete** only after the listed artifact, regression, capture or command exists. The iterations follow the documented academic flow and preserve implemented contracts; they do not treat all 40 SYS requirements as one release or imply that unmeasured targets have been met.

### Iteration 1 — Reconstruct the approved flow

| Phase | Work | Evidence | State |
| --- | --- | --- | --- |
| 1 | Read project instructions, workflow register, core-flow workspace, role guides and governing decisions. | `AGENTS.md`, `WORKFLOW-REGISTER.md`, `CORE-FLOW-WORKSPACE.md`, ADR-001/002 and role manuals. | Complete |
| 2 | Trace Dean/Program Coordinator course loads, block schedules and class-list enrollment to the instructor's assigned course. | Core-flow G1/G2; Manuals 46/47; class-list, term-calendar and block-calendar scenarios. | Complete |
| 3 | Trace the instructor syllabus to shared course outlines, week/topic order and block-specific delivery windows. | Core-flow G2/G3/G24/G25; Manual 44; instructor-course and block-delivery scenarios. | Complete |
| 4 | Trace retained syllabus references and uploaded teaching files into source-grounded material and assessment generation. | Core-flow G9/G10; Manual 31/44; source, attachment and covered-material tests. | Complete |
| 5 | Trace publication to student Stream, attempts, scores, progress, staff monitoring and self-practice. | Core-flow G3-G7 and G13; Manuals 36/41/44; student-learning, monitoring and practice regressions. | Complete |
| 6 | Record confirmed defects separately from unverified or unavailable evidence. | SYS-001..040 matrix; prior BE-AI/FE-UI source texts and hosted AI evaluation are identified as unavailable. | Complete |

### Iteration 2 — Account scope and role handoff

| Phase | Work | Evidence | State |
| --- | --- | --- | --- |
| 1 | Reproduce the Admin selected-subject cache collision. | SYS-001 source inspection; Admin reload regression seeds v1 and two subject caches. | Complete |
| 2 | Scope cached snapshots to verified actor, effective subject, role and projection; discard ambiguous v1. | `academicSnapshotCache.js` and `AcademicContext.jsx`. | Complete |
| 3 | Check pending support verification, session loss, read failure and cross-subject isolation. | `tests/browser/admin-reload.spec.ts` desktop/mobile regression; full Admin reload spec previously passed 32 cases. | Complete |
| 4 | Add same-role Instructor A-to-B and old-response-last coverage. | `tests/browser/admin-reload.spec.ts` switches from Rowan to a second synthetic instructor, lets the previous view's academic request deliberately ignore `AbortSignal`, then releases its private class after the new instructor's course appears. The new instructor remains visible and the former course stays absent on desktop and phone (2/2 focused browser cases passed). | Complete |
| 5 | Measure transition and academic-read latency on representative workloads before optimization. | No controlled latency baseline collected; prompt targets remain proposals. | Open |
| 6 | Update the Admin workflow row, guide and screenshot evidence. | Workflow register and Manual 23 now document same-role switching and stale-response isolation. The existing selected-account screenshots remain accurate because no UI changed; no recapture was needed. | Complete |

### Iteration 3 — Syllabus sources and original-document credibility

| Phase | Work | Evidence | State |
| --- | --- | --- | --- |
| 1 | Inventory retained-source, cited-original, compact-excerpt and Pulse source entry points. | Callers in `SyllabusSources`, `ReferenceIntake`, `DraftEvidence`, `SourcePassageInspector`, `DraftSourceNote` and `PulseSourceDialog`. | Complete |
| 2 | Give substantial retained/original files the dedicated viewport-sized `PageModal` reader. | `RetainedSourceReview.jsx`, `CitedSourceFile.jsx`, `PulseSourceDialog.jsx`; desktop and mobile source-reader checks pass. | Complete |
| 3 | Preserve nested reader focus, Escape return, Pulse state and full-viewport geometry. | `PageModal`, `ModalLayer`, focus-return view hints and reader CSS; retained and Pulse citations pass desktop/mobile reload and close checks. | Complete |
| 4 | Check exact quotation matching, cited page, authorized original bytes and retry when unavailable. | System-search fixture PDF matches the saved quote on page 3; desktop/mobile tests cover 200, 503 retry and 404 unavailable recovery. | Complete |
| 5 | Recapture desktop/phone retained-source and original-citation scenes; inspect exact image hashes. | Selected snapshot run `2026-12-08T09-24-08-727Z-bd275f5a`: 10 passed; all 32 changed screenshot hashes were opened and reviewed. | Complete |
| 6 | Update source guides, workflow register, decision record and capture run. | Manuals 24/31/44, both walkthroughs, workflow register, ADR-002, capture pipeline records and `npm run docs:check` updated/passed. The Dec 9 source-action regression also confirms Pulse explanation uses an explicit draft request with the selected passage and matched retained excerpt; see the new focused browser and capture evidence in `validation/results.md`. | Complete |

### Iteration 4 — Generation, delivery and learner context

| Phase | Work | Evidence | State |
| --- | --- | --- | --- |
| 1 | Verify generated teaching uses readable syllabus references and attached originals, with explicit source limits. | Full `npm run verify` passed 623 native tests, including source-grounded courseware and uploaded-material generation contracts; hosted provider was unavailable, so no live-model quality claim is made. | Complete |
| 2 | Verify assessment coverage uses preceding teaching materials, including uploaded-file text and legacy sequence. | Full `npm run verify` passed material-lineage, readable-upload, assessment-key, legacy-order and student-practice source tests. | Complete |
| 3 | Verify generated drafts, validated partial results, failed-save recovery and no duplicate inference on reload. | The assigned topic form now retries saving the same generated draft after an unconfirmed write. Tests compare exact payloads and check for repeated inference. The separate week workspace already resumes explicitly from acknowledged parts after reload. In-progress generation in the assigned topic form still has no persisted checkpoint. | Partial |
| 4 | Verify block delivery, student eligibility, attempts, answer review and score boundaries. | Full native suite passed; 32 focused desktop/phone cross-role browser cases passed across course assignment, delivery, student work and monitoring. | Complete |
| 5 | Verify course/topic/material practice selection, source-linked feedback, history and separation from official grades. | Full native suite and the 32 focused cross-role browser cases passed practice scope, saved sessions, source links and official-grade separation. | Complete |
| 6 | Verify progress and monitoring across student, instructor, Dean/Coordinator and authorized Admin views. | Full native suite and the 32 focused cross-role browser cases passed; production-sized aggregation performance remains unmeasured. | Complete |

### Iteration 5 — Integrated regression and release evidence

| Phase | Work | Evidence | State |
| --- | --- | --- | --- |
| 1 | Run touched desktop/phone role workflows from course load through student work and instructor/staff readback. | The focused cross-role desktop/phone run passed 32 cases in 4.8 minutes; Pulse context/Admin role-correction passed 4/4 and independent attachment-download failure recovery passed 2/2. The 16 December 52-case desktop batch passed 45/52 before corrections; the corrected source-selection, reader, supporting-flow and topic-work specs now pass 17/17 on desktop and 17/17 on phone. Separate focused reruns passed 5/5: fullscreen Pulse-perch reset (desktop/phone), mobile retained-source close/focus, instructor block-calendar schedule, and instructor Stream latest-week reload. | Partial |
| 2 | Run native, type, lint and application verification gates. | `npm run verify` passed on 21 December before upstream integration and the class code focus fix. It completed all 128 native test files using a fresh process per file, then passed the build and local deployment checks. The integrated candidate needs a fresh result. | Partial |
| 3 | Run the full browser suite and resolve genuine regressions without weakening assertions. | The 21 December run ended at desktop case 453 of 974 without a final report. Focused Dean and Coordinator delivery and assessment checks passed at both viewports. The previous completed browser run had 867 passes, 14 skips and 87 failures. See the validation record for current evidence. | Partial |
| 4 | Recapture changed scenes, inspect each changed image and record exact hashes. | The 16 December snapshot run passed 8/8 with 16 reviewed images. The 21 December run `2026-12-21T03-17-37-185Z-5ddf441c` added reviewed desktop and phone screenshots for the unavailable instructor class. Class code focus and integrated Pulse captures are being checked separately. | Partial |
| 5 | Run `docs:check`, reconcile the Core Flow task rows and write final validation evidence. | The Core Flow T27.9 row and log record the corrected desktop/phone behavior and 17/17 focused results per viewport. `npm run docs:check` passed after the audit and screenshot records were updated; the CRLF-aware whitespace check passed. The full browser gate remains red. | Partial |
| 6 | Commit/push and complete the authorized production procedure only after every release gate passes. | Blocked by the red full browser gate and pending focused reruns, capture refresh and release checks. No commit, push, migration or deployment was performed. | Blocked |

## Priority correction completed in this pass

`SYS-001` was confirmed in `src/context/AcademicContext.jsx`: the v1 key preferred the Admin actor's `accountId` over the selected subject, so subjects using the same role could share a cache entry. The provider also matched snapshots only by role while session verification could be in progress.

The correction moves snapshots to v2 keys containing actor, effective subject, role and the authorized full-projection scope. V1 entries are discarded and never migrated. Cache envelopes must match their v2 key and scope and remain within the five-minute limit. Academic data renders only for the current authenticated identity after verification; no academic cache is used as authorization. Session loss clears academic snapshot entries. A new desktop/phone regression confirms same-role Instructor A-to-B changes also discard a delayed old response.

The regression seeds a legacy collision plus separate Student A and Student B snapshots, holds support verification and the academic read, and checks that no private class appears while verification is pending or under Student B. It passed in desktop and mobile browser projects. `npm run typecheck` passed. No performance optimization or latency claim is included.

## Requirement traceability

| ID | Priority | Status | Finding and evidence | Next action / limit |
| --- | --- | --- | --- | --- |
| SYS-001 | P0 | IMPLEMENTED AND VERIFIED | Cache v2 keys include actor, subject, role and scope; v1 is discarded; render is identity- and verification-gated. `academicSnapshotCache.js`, `AcademicContext.jsx`; `admin-reload.spec.ts` covers scoped restoration and the late-response same-role switch on desktop/phone. | Add an explicit logout-cache assertion. |
| SYS-002 | P0 | PARTIALLY COMPLETED | `AuthContext.jsx` has restore versions, picker versions, cancellation and retry; `admin-reload.spec.ts` covers reload, recoverable verification and same-role Instructor A-to-B with an old response released last. | Define and test rapid repeated switches, overlapping workspace reads and every terminal state. |
| SYS-003 | P1 | PARTIALLY COMPLETED | `App.jsx`, keyed `AcademicProvider`, and `WorkspaceProvider` retain some shared infrastructure while scoped sessions remount. | Measure shell remounts and preserve only role-independent UI after a transition regression. |
| SYS-004 | P1 | VERIFIED EXISTING | Manual 23 and `AccountSwitchModal.jsx` describe search, filters and pages up to 50; account-support browser/capture coverage exists. | Measure picker latency with production-sized directories and test slow pagination. |
| SYS-005 | P1 | PARTIALLY COMPLETED | `AuthContext.jsx` awaits verified support entry and exit; no controlled latency trace exists. | Record click, server verification and first usable content separately before changing this path. |
| SYS-006 | P0 | PARTIALLY COMPLETED | Restore/switch operations use abort controllers and version checks; academic sessions abort on unmount. Desktop/phone coverage now releases a delayed old academic reply after switching instructors. | Test overlapping workspace reads and rapid repeated switches where earlier responses finish last. |
| SYS-007 | P0 | PARTIALLY COMPLETED | The authorized academic endpoint currently supplies a broad projection consumed by `AcademicContext.jsx`. | Profile critical versus deferred records; no progressive hydration change is justified yet. |
| SYS-008 | P0 | PARTIALLY COMPLETED | Academic reads deduplicate an in-flight request per current cache identity. | Count requests across workspace revisions and audit WorkspaceContext read deduplication. |
| SYS-009 | P1 | PARTIALLY COMPLETED | `server/domains/academic.ts` and its supporting domains contain the relevant reads. No query waterfall trace was collected. | Measure server/database timings and parallelize only independent authorized reads. |
| SYS-010 | P1 | PARTIALLY COMPLETED | Snapshot TTL is five minutes; v2 keys and scope validation are implemented, and the late-response instructor switch is covered. | Add explicit freshness and revocation tests; define revalidation policy. |
| SYS-011 | P1 | PARTIALLY COMPLETED | Workspace journal persistence exists; serialization cost was not measured. | Profile representative journal sizes before changing storage behavior. |
| SYS-012 | P1 | PARTIALLY COMPLETED | Routes/components use lazy loading in places; no bundle or cold-route profile was recorded. | Measure route chunks and cold loads before selective preloading. |
| SYS-013 | P1 | PARTIALLY COMPLETED | No role-transition timing instrumentation or p50/p95 baseline was collected. | Add privacy-safe timing marks after the first baseline method is agreed. |
| SYS-014 | P1 | PARTIALLY COMPLETED | Account selection and recovery messages exist; the full transition feedback sequence has not been audited. | Verify pending, success, failure and cancellation labels in each role. |
| SYS-015 | P1 | PARTIALLY COMPLETED | Support restoration has a pending message and skeleton state documented in Manual 23 and captured by the account reload suite. | Check progressive skeleton coverage for each cold role route. |
| SYS-016 | P0 | PARTIALLY COMPLETED | Academic records are now suppressed unless the current identity is authenticated and its subject-scoped snapshot matches. | Audit role title, navigation and all other role-specific content during the same transition. |
| SYS-017 | P0 | VERIFIED EXISTING | Retry preserves the protected URL and selected hint; changed/revoked accounts stay gated. `admin-reload.spec.ts` covers these recovery cases. | Extend to interrupted academic reads and explicit cancellation. |
| SYS-018 | P0 | IMPLEMENTED AND VERIFIED | `RetainedSourceReview.jsx` now opens in viewport-sized `PageModal`; desktop/mobile checks cover formatted text, retained bytes, PDF export and parent focus restoration. | Keep reader screenshots and guides aligned with future layout changes. |
| SYS-019 | P0 | IMPLEMENTED AND VERIFIED | `CitedSourceFile.jsx` and retained Pulse citations use the shared viewport-sized reader; original PDF highlight, download, checksum/access recovery and reload pass desktop/mobile. | Keep attachment and retained-file authorization checks in place. |
| SYS-020 | P1 | PARTIALLY COMPLETED | Reader entry points inventoried in `SyllabusSources`, `ReferenceIntake`, `DraftEvidence`, `SourcePassageInspector`, `DraftSourceNote` and `PulseSourceDialog`; other multi-page course readers already use `PageModal`. | Complete the remaining format/role inventory and check all account-record references separately. |
| SYS-021 | P1 | PARTIALLY COMPLETED | Existing readers expose format-specific controls, but a complete format/role permission matrix was not reviewed. | Verify navigation, zoom, search, download and editing by format and role. |
| SYS-022 | P1 | PARTIALLY COMPLETED | PDF, DOCX, PPTX and text renderers exist; large-file render and cleanup performance was not measured. | Test progressive rendering and repeated large-file open/close resource cleanup. |
| SYS-023 | P1 | PARTIALLY COMPLETED | Retained-file flows keep original bytes and citation metadata in existing source workflows. | Verify original fidelity and provenance across every standalone reader format. |
| SYS-024 | P1 | PARTIALLY COMPLETED | Nested reader focus returns to its named source action or a visible parent control; Escape closes only the top reader. Citation page/highlight and reload are covered. | Verify scroll position after closing nested readers and focus behavior for every caller. |
| SYS-025 | P1 | PARTIALLY COMPLETED | Pulse citation reads recheck current access; tests cover success, 503 retry and 404 unavailable states without losing the authorized parent view. | Extend unsupported-format, revoked-source and attachment failure coverage across readers. |
| SYS-026 | P0 | VERIFIED EXISTING | Dec 7 topic-generation records cover provider preflight, validated batches, stop/close protection and partial output (`instructor-courses.spec.ts`, audit validation). | Preserve these behaviors in future editor changes; current pass did not rerun the full topic suite. |
| SYS-027 | P0 | IMPLEMENTED AND VERIFIED | The assigned topic form retains its prepared draft after a failed save. Retry retains the original source, outline and topic comparison and submits the same payload. Desktop and phone Playwright cases verify no extra inference or workspace writes on reload. | Retention is limited to the open form. |
| SYS-028 | P0 | PARTIALLY COMPLETED | `outline-courseware.spec.ts` passes on desktop and phone for the separate week workspace: reload recovers private acknowledged parts and explicit resume requests only the missing part. | Persist authorized checkpoints for in-progress generation in the assigned topic form. |
| SYS-029 | P1 | PARTIALLY COMPLETED | `StudentPractice.jsx` and practice history exist; full slow/failing/regenerate recovery was not audited here. | Verify generation state, persistence receipt and reload without replay. |
| SYS-030 | P1 | PARTIALLY COMPLETED | Shared assessment formats and a 50-question path are documented; editor scale and navigation were not profiled. | Measure large question sets and preserve all published/manual marking formats. |
| SYS-031 | P1 | VERIFIED EXISTING | Four-source Pulse limit is covered by `chat-sources.test.ts`; current manual/register state no audio controls. Audio stays removed. | Broader interrupted-chat/provider/context-switch verification remains. |
| SYS-032 | P0 | BLOCKED | The Dec 7 AI audit records hosted inference as unavailable (`provider: none`, `ready: false`) and broad courseware quality uncertified. | Run live provider and evaluator checks only when the authorized provider/model is available. |
| SYS-033 | P1 | PARTIALLY COMPLETED | Component and workflow audits exist, but no exhaustive async-control inventory was completed. | Audit pending/disabled/error/success states across routes and roles. |
| SYS-034 | P1 | PARTIALLY COMPLETED | Directories and tables have search/filter/pagination in several flows; large-data rendering was not measured. | Test production-sized lists and identify actual render/query bottlenecks. |
| SYS-035 | P0 | PARTIALLY COMPLETED | Workspace revision and conflict protection exist; whole-system unsaved-state behavior during role changes is unverified. | Test every editor dismissal, route change, support switch and failed save. |
| SYS-036 | P1 | PARTIALLY COMPLETED | Recovery and offline patterns exist in multiple areas; no cross-route failure audit was performed. | Verify localized retry and preservation of unaffected authorized content. |
| SYS-037 | P1 | PARTIALLY COMPLETED | Earlier audit records explicitly leave tablet, theme and complete accessibility coverage open. | Run the full role/viewport/theme/keyboard matrix; do not infer WCAG conformance. |
| SYS-038 | P0 | PARTIALLY COMPLETED | Browser/native suites cover many roles and reload flows but do not form a complete role × workflow matrix. | Add same-role A→B, revoked access, slow reads and editor-transition cases. |
| SYS-039 | P1 | PARTIALLY COMPLETED | Screenshot infrastructure exists and the cache regression passed desktop/mobile. No before/after latency sample or full visual matrix exists. | Capture and inspect the specified screens and collect controlled cold/warm p50/p95 timings. |
| SYS-040 | P0 | PARTIALLY COMPLETED | This file establishes the canonical SYS-001–040 matrix with evidence and limits. Prior BE-AI/FE-UI master texts remain unavailable. | Reconcile prior requirement text when supplied; update each row with implementation, tests and metrics as work proceeds. |

## Confirmed next implementation groups

1. Complete the account-transition regression set and collect synthetic plus authorized latency traces before performance tuning (`SYS-002`–`013`).
2. Add a fullscreen document-reader variant and convert the retained and cited original readers (`SYS-018`–`025`), preserving existing source authorization and download paths.
3. Extend the acknowledged-parts checkpoint contract to the assigned topic form (`SYS-028`). The current form can retry saves while open, and the separate week workspace already supports explicit resume after reload.
4. Continue the role, async interaction, accessibility, performance and traceability matrices. Do not treat the proposed numeric targets as measured results.
