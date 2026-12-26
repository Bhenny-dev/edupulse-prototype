# EduPulse feature documentation

Read the root [decisions.md](../decisions.md) before any EduPulse work, then start with the [required workflow register](WORKFLOW-REGISTER.md) before changing a main flow. Update the decision log in the same change set after every repository edit.

## Standard folders

| Folder | Covers | Contents |
| --- | --- | --- |
| [26 December performance audit and checkpoints](versions/2026-12-26-performance-audit/README.md) | Scoped read cancellation, owner revision refresh, staff delivery grouping and next bounded projections | [Verification and release tracking](versions/2026-12-26-performance-audit/validation/results.md) |
| [26 December Pulse launcher stability](versions/2026-12-26-pulse-launcher/README.md) | Consistent responsive Pulse launcher size and modal-safe placement | [Capture, verification and release status](versions/2026-12-26-pulse-launcher/validation/results.md) |
| [23 December provider access audit](versions/2026-12-23-provider-free-access/README.md) | Current free API options, provider/model pricing hints, account-specific generation checks and Cohere trial boundaries | [Provider scan and release validation](versions/2026-12-23-provider-free-access/validation/results.md) |
| [22 December second-pass integration](versions/2026-12-08-second-pass-audit/README.md) | Dean/Coordinator to Instructor to Student delivery, source-grounded teaching/assessment, scoped reloads and cross-role regression | [Final validation and release status](versions/2026-12-08-second-pass-audit/validation/results.md) |
| [12 December on-device model retirement](versions/2026-12-12-hosted-generation/README.md) | Hosted-only inference, deterministic document reading, keyword retrieval and legacy model-data boundaries | [Implementation and release validation](versions/2026-12-12-hosted-generation/validation/results.md) |
| [7 December Pulse four-source contract](versions/2026-12-07-pulse-four-sources/README.md) | One four-file limit across the chat contract, page sources, saved conversations and planner edits | [Audit matrix and validation](versions/2026-12-07-pulse-four-sources/validation/results.md) |
| [4 December public-research conversation](versions/2026-12-04-public-research-conversation/README.md) | Explicit "research about" requests, web corrections and name corrections in one public thread | Focused native routing, privacy and mocked end-to-end checks; see [validation](versions/2026-12-04-public-research-conversation/validation/results.md). |
| [7 December frontend audit](versions/2026-12-07-frontend-audit/README.md) | Instructor topic generation, dismissal safeguards and saved partial assessment drafts | [Verification and release status](versions/2026-12-07-frontend-audit/validation/results.md) |
| [4 December Copilot continuation](versions/2026-12-04-copilot-unfinished/README.md) | Compact recovery for truncated courseware output and completed Admin-selected student schedule projection | Focused SQL, desktop/phone reload and layout checks; migration/deployment status in [validation](versions/2026-12-04-copilot-unfinished/validation/results.md). |
| [3 December practice seed](versions/2026-12-03-practice-seed/README.md) | Course-linked sample sessions and required workflow documentation | Seed scope, maintenance commands and validation. |
| [2 December custom practice sessions](versions/2026-12-02-custom-practice-sessions.md) | Practice-only generation, feedback and session history | Course-week material selection and regenerated attempts. |
| [2 December student Stream](versions/2026-12-02-student-stream/README.md) | One-column student feed with teaching-first assessment visibility | Desktop and phone browser checks. |
| [2 December course practice](versions/2026-12-02-course-practice/README.md) | Course cards, per-session trends, and cited practice feedback | Course and session progress with verified teaching passages. |
| [2 December Admin joins a class for a student](versions/2026-12-02-admin-student-class-join.md) | Verified Student Home lookup and enrollment | Audited enrollment and reload verification. |
| [2 December workbook course loading](versions/2026-12-02-workbook-course-loads.md) | Workbook source matching and atomic course-load confirmation | Excel, database, browser and capture verification. |
| [1 December course delivery progress](versions/2026-12-01-course-delivery-progress/README.md) | Course-level assessment submissions, material opens and combined progress | Staff browser, database authorization and capture checks. |
| [1 December Pulse course loading and original-file citations](versions/2026-12-01-pulse-course-loads-and-citations.md) | Course-loading guidance and original-file passage verification | Focused server, desktop and phone checks. No migration. |
| [30 November source provenance and Admin answer review](versions/2026-11-30-source-provenance-admin-review/README.md) | Distinguish product help from course sources and save/review attributed Admin student demonstrations | Feature commit `9812c89e`; migration `20261130110000` applied; verified production deployment `dpl_FvVikaX79xkqcYwbbVYXtn5BYkmU` READY on the canonical alias |
| [30 November Pulse outline generation scope](versions/2026-11-30-pulse-outline-drag-scope/README.md) | Drag Pulse to a syllabus section and generate only that section's fields | Live from `e65b6a3a` (`dpl_G5ZEtp1koc34pAKhQYo6K7TVv8P8` Ready); targeted desktop/phone drag cases passed; full browser gate stopped at an unrelated PDF ink threshold. [Validation](versions/2026-11-30-pulse-outline-drag-scope/validation/results.md) |
| [30 November Pulse person lookup](versions/2026-11-30-pulse-name-lookup/README.md) | Direct user/student name questions, correction phrasing and bounded first-letter typo retrieval | [Validation](versions/2026-11-30-pulse-name-lookup/validation/results.md) |
| [30 November Pulse provider status](versions/2026-11-30-pulse-provider-status/README.md) | Accurate Pulse answers for saved provider status and generation testing | Live from `686a3774` (`dpl_6Xq3HwjYMteRK4jQEuFoZNVmYzVt` Ready); 602 native tests passed; browser suite stopped at 62/948 with four existing baseline UI failures. [Validation](versions/2026-11-30-pulse-provider-status/validation/results.md) |
| [30 November source passages](versions/2026-11-30-source-passages/README.md) | Reference intake and verified instructor citations | [Validation](versions/2026-11-30-source-passages/validation/results.md) |
| [29 November instructor timetables](versions/2026-11-29-instructor-timetables/README.md) | Meeting conflicts, adjacent classes and audited corrections | [Validation](versions/2026-11-29-instructor-timetables/validation/results.md) |
| [29 November Pulse official uploads](versions/2026-11-29-pulse-official-uploads/README.md) | Registrar and approved syllabus intake, assessment explanation previews and management oversight | [Validation](versions/2026-11-29-pulse-official-uploads/validation/results.md) |
| [28 November Student Stream and assessment formats](versions/2026-11-28-student-stream/README.md) | Unified Stream, course Performance, assessment Scores and Week 1 delivery | Student guides and validation |
| [28 November Student Home class joining](versions/2026-11-28-student-join-class/README.md) | Visible class-code entry and student sign-in guidance for Admin support | Student manual, walkthrough and verification |
| [28 November Admin management access](versions/2026-11-28-admin-management-access.md) | Verified Dean and Program Coordinator support with bounded academic reads | See verification |
| [28 November scroll-based reading](versions/2026-11-28-scroll-reading/README.md) | Automatic student reading progress and staff monitoring | See verification |
| [27 November staff course loads](versions/2026-11-27-staff-course-loads.md) | Instructor-centered workload, syllabus and delivery for Dean and Program Coordinator | Staff manual, walkthrough, backend notes and validation |
| [27 November teaching sequence](versions/2026-11-27-teaching-sequence.md) | Material-first publication order and AI assessments grounded in covered teaching files | Instructor and student guides, backend contract and regression evidence |
| [27 November class Stream](versions/2026-11-27-class-stream.md) | Delivered work, placed announcements and editable weekly teaching plans | Instructor and student guides, database contract and validation |
| [18 November historical CIT loads](versions/2026-11-18-historical-cit-loads/README.md) | Approved previous-term assignments, inactive historical staff and semester-specific degrees | Live; 478 native, 18 integrated and four deployed browser checks passed |
| [18 November unified Students](versions/2026-11-18-unified-students/README.md) | One all-department directory with section-card filters and complete filtered CSV | Live; 474 native, 40 local and 20 deployed browser checks passed |
| [18 November department blocks](versions/2026-11-18-student-blocks/README.md) | All-department home placements and confirmed first-year correction | Live; 474 native and 60 deployed browser checks |
| [18 November course semesters](versions/2026-11-18-course-semesters/README.md) | Three-field course catalog, shared semester scope and instructor-confirmed class lists | Live from e3b3f481; 463 native and 44 local browser checks |
| [18 November card actions](versions/2026-11-18-card-actions/README.md) | Course catalog lifecycle, Add Course and consistent Course/Instructor overflow menus | Live · 459 native tests, 42 local and 12 deployed browser checks |
| [17 November instructor handover](versions/2026-11-17-instructor-handover/README.md) | Assignment-only instructor details and independent same-class teaching continuity | Live · 449 native tests and four deployed browser checks |
| [17 November teaching-load intake](versions/2026-11-17-load-document-intake/README.md) | All-department restoration, cleared loads, PDF/OCR review and academic terms | Ready · 446 native tests and six deployed browser checks |
| [15 November unified Course workspace](versions/2026-11-15-unified-courses/README.md) | Merged course cards, instructor-load CRUD and read-only syllabus/content scans for Dean and Program Coordinator | Live; 390 native and six production-UI checks passed |
| [15 November redundant control cleanup](versions/2026-11-15-redundant-controls/README.md) | Removed routine shared refresh and generic workspace warning; retained error recovery | Live; 388 native and four production-UI checks passed |
| [15 November Admin view footer cleanup](versions/2026-11-15-admin-view-footer/README.md) | Removed the bottom selected-view indicator and return shortcut; retained account-menu switching | Live; 388 native and 12 production-UI checks passed |
| [15 November separate Syllabus repository](versions/2026-11-15-syllabus-repository/README.md) | Restored Instructor repository, draft PDF import/export and sharing outside Course | Live; 388 native and 12 production-UI checks passed |
| [15 November teaching reset](versions/2026-11-15-teaching-reset/README.md) | Removed rejected teaching seeds while preserving loaded courses and block rosters | Applied; hosted preservation/readback checks passed |
| [14 November instructor course workspace](versions/2026-11-14-instructor-course-workspace/README.md) | Assigned courses, chronological topic content, private attachments and system-first chat | See validation |
| [14 November Pulse dictation](versions/2026-11-14-pulse-dictation/README.md) | One microphone/stop control, automatic multilingual transcription and explicit Send | See validation |
| [14 November Pulse voice access](versions/2026-11-14-pulse-voice-access/README.md) | Visible microphone control and independent reply playback | See validation |
| [14 November outline section references](versions/2026-11-14-outline-section-references/README.md) | Canonical section links reach retained-source preparation and weekly generation | See validation |
| [13 November student summary cards](versions/2026-11-13-student-summary-cards/README.md) | Dashboard SummaryCard reused across student learning and performance | See validation |
| [13 November editable syllabus](versions/2026-11-13-editable-syllabus/README.md) | Direct draft fields, saved builder and contextual week continuation | See validation |
| [Monitoring consistency](versions/2026-11-13-monitoring-consistency/README.md) | Shared summary cards, compact actions and independent student activity | See validation |
| 2026-11-13 | [Registered syllabus sharing](versions/2026-11-13-syllabus-sharing/README.md) | Registered recipients, safe adoption and suspension before deletion. |
| [13 November reference repair](versions/2026-11-13-reference-continuations/README.md) | Joined references, catalog discovery and privately indexed readable sources | See validation |

| [13 November score label cleanup](versions/2026-11-13-score-label-cleanup/README.md) | Removed visible test indicators and Activity origin columns | See validation |
| [13 November course dialogs](versions/2026-11-13-course-content-dialogs/README.md) | Content tabs, separate readers and all-question assessments | See validation |
| [13 November academic header cleanup](versions/2026-11-13-academic-header-cleanup/README.md) | Removed routine ready/export controls and extra Admin checkbox | See validation |
| [13 November student learning](versions/2026-11-13-student-learning/README.md) | Course caps, enrolled cards, practice progress and explicit Admin demonstrations | See validation |
| [13 November bounded teaching loads](versions/2026-11-13-bounded-loads/README.md) | Actual 5-10 course/block allocations per instructor; history preserved | See validation |
| [13 November dashboard fix](versions/2026-11-13-dashboard-readonly/README.md) | Read-only instructor/support dashboard startup, reload and refresh | See validation |
| [12 November recent role history](versions/2026-11-12-recent-role-history/README.md) | Complete seven-day role totals, notices and separately attributed support operations | See validation |
| [12 November admin role monitoring](versions/2026-11-12-admin-role-monitoring/README.md) | Four role stations with account, activity, AI and shared health monitoring | See validation |
| [12 November courseware editor width](versions/2026-11-12-courseware-editor-width/README.md) | Wider, growing assessment and teaching-material fields | See validation |

| [12 November teaching sets](versions/2026-11-12-teaching-sets/README.md) | Per-instructor syllabus mix, complete drafts and labelled delivery with later assessments untouched | See validation |
| [12 November authored weeks](versions/2026-11-12-authored-weeks/README.md) | Original Weeks 1–5 teaching/activity/assessment drafts with accurate provenance | See validation |
| [12 November instructor monitoring](versions/2026-11-12-instructor-monitoring/README.md) | Combined class rosters, assessment analytics and confirmed reading progress | See validation |

| [12 November targeted outline edits](versions/2026-11-12-targeted-outline-edits/README.md) | Content-only section/field proposals with immutable IDs and atomic persistence | See validation |
| [12 November CIT accounts](versions/2026-11-12-cit-accounts/README.md) | CIT-only active students and named support selection | See validation |
| [12 November genuine records](versions/2026-11-12-genuine-records/README.md) | Demonstration cleanup and removal of Review Inbox | See validation |
| [12 November builder header](versions/2026-11-12-builder-header/README.md) | Removed curriculum-outline loading button; retained import and drafting controls | See validation |
| [11 November Dean activity records](versions/2026-11-11-dean-activity-records/README.md) | Four-item Dean navigation, clickable shared cards and year-grouped downloadable block lists | See validation |

| [11 November outline sections](versions/2026-11-11-outline-sections/README.md) | Shared week sections, seven assessment formats, teaching attachments and retained-source inspection | See local validation |
| [11 November provider cards](versions/2026-11-11-provider-cards/README.md) | Gemini card, compact provider logos and removal of the settings Knowledge library panel | See local validation |
| [11 November second admin](versions/2026-11-11-second-admin/README.md) | Second designated Google admin, protected accounts and retained role/person views | See registration and validation |
| [11 November assessment radar](versions/2026-11-11-assessment-radar/README.md) | Three scored quizzes, matched learner/instructor progress and repaired timed-attempt roster labels | See validation |
| [11 November local model catalog](versions/2026-11-11-local-model-catalog/README.md) | Twelve downloadable browser models, compatibility, cache inspection and selected removal | See validation and GPU limitation |
| [11 November sign-in icons](versions/2026-11-11-sign-in-icons/README.md) | Password show/hide eye and visible Google sign-in mark on desktop and phone | See validation |
| [10 November admin reload restoration](versions/2026-11-10-admin-reload-restoration/README.md) | Selected-person/page restoration, bounded view hints, reader positions, popovers and explicit recovery | See release validation |
| [10 November learner publication metadata](versions/2026-11-10-learner-publication-metadata/README.md) | Private teacher review data excluded from learner payloads without changing scores or versions | See validation |
| [10 November source evidence guard](versions/2026-11-10-source-evidence-guard/README.md) | Exclude historical catalog/search pages while preserving inspectable originals | See validation |
| [10 November reference intake](versions/2026-11-10-reference-intake/README.md) | Link/file metadata, retained copies, retryable private indexing and formatted citations | See release validation |
| [10 November progressive outlines](versions/2026-11-10-progressive-outlines/README.md) | One-week preparation, visible retained previews, safe placement and same-course sequence patterns | See release validation |
| [10 November completion register](versions/2026-11-10-completion-audit/README.md) | Conversation requests, binding corrections, persisted evidence and remaining work | Updated as each increment completes |
| [10 November synced pipeline progress](versions/2026-11-10-pipeline-progress/README.md) | Version-bound test activity, real scoring, matching student/instructor labels and activity filtering | See release validation |
| [10 November account self-recognition](versions/2026-11-10-account-self-recognition/README.md) | Verified username, role and functions for casual English/Filipino self questions | See release validation |
| [10 November approved instructor seed](versions/2026-11-10-approved-course-seed/README.md) | All 14 approved originals represented across seven instructor accounts, preserving existing data | Persisted intake verified; enrollment/generation/delivery continue |
| [10 November course generation and source reading](versions/2026-11-10-course-source-reading/README.md) | Serialized on-device JSON schema, safe worker errors, formatted retained-source review and PDF reading copies | See release validation |
| [9 November syllabus file compatibility](versions/2026-11-09-syllabus-file-compatibility/README.md) | Larger approved copies, scaled PDF tables, full source identity and explicit row-mapping warnings | See release validation |
| [9 November public Pulse search](versions/2026-11-09-public-pulse-search/README.md) | Relevant public staff, project credits and feature answers with spelling correction and follow-ups; no AI connection | See release validation |
| [9 November conversation follow-ups](versions/2026-11-09-conversation-follow-ups/README.md) | Relevant English/Filipino person follow-ups with current access checks | See release validation |
| [9 November retained syllabus sources](versions/2026-11-09-retained-syllabus-sources/README.md) | Read references, retain private copies and cite actual passages | See release validation |
| [9 November approved syllabus intake](versions/2026-11-09-approved-syllabus-intake/README.md) | Add courses from approved PDF/DOCX copies through My Syllabus | See release validation |
| [9 November combined oversight](versions/2026-11-09-combined-oversight/README.md) | One syllabus/delivery view with correct teaching-week coverage and retained roles | See release validation |
| [9 November outline selectors](versions/2026-11-09-outline-selectors/README.md) | Searchable unclipped categorized choices with keyboard/touch support | See release validation |
| [9 November cached workspaces](versions/2026-11-09-cached-workspaces/README.md) | Retained readers and manual refresh without command replay | See release validation |
| [9 November outline-driven courseware](versions/2026-11-09-outline-driven-courseware/README.md) | Bounded complete lessons, planned item formats and atomic week saves | See release validation |
| [9 November named staff](versions/2026-11-09-named-staff/README.md) | Confirmed surname logins and corrected academic staff roles | See hosted account validation |
| [9 November System Search](versions/2026-11-09-system-first-search/README.md) | System-first keyless answers, spelling suggestions and sourced Internet images | See release validation |
| [8 November Pulse context and account support](versions/2026-11-08-pulse-context-and-account-support/README.md) | Authorized record answers, public research, scoped agent handoffs and searchable account support views | See release validation |
| [28 October component actions](versions/2026-10-28-component-actions/README.md) | Selected-field drafting, dropped references, clean Pulse, Settings Help/shortcuts and expanded outline | Integrated with later releases; current combined validation is recorded below |
| [29 October landing v2](versions/2026-10-29-landing-v2/README.md) | Editorial landing page, shared design tokens, contrast and motion rules, skip link, formatted PDF downloads | Live from 354b0a1; verify 148/148, browser 140 passed; hosted checks passed |
| [28 October landing and motion](versions/2026-10-28-landing-and-motion/README.md) | CIT-focused landing page with KCP photographs and college emblems; page, view and dialog transitions | Live from `952107c`; verify and browser suites passed |
| [28 October role restoration](versions/2026-10-28-role-restoration/README.md) | Authenticated role dashboards, charts/matrices, records intake, readers, notices and solid dark surfaces | Live; included in the verified baseline release |
| [27 October Pulse drafting](versions/2026-10-27-pulse-drafting/README.md) | Course-aware syllabus generation, public research, readable proposals and detailed feature-loss scan | Live; included in the verified baseline release |
| [System Walkthrough](system-walkthrough/README.md) | Frontend: **what is on each screen**, by role (public site, shared interface, Dean and Associate Dean, Instructor, Student, mobile) | Screenshots of every page, tab, dropdown, popover and modal, with a guide per folder |
| [System Manual](system-manual/README.md) | Frontend: **how to complete each task**, step by step | Numbered steps with a screenshot for each, from sign-in to syllabus, courseware and the AI features |
| [Backend System](backend-system/README.md) | Backend: API, agents, data stores, security boundaries | [Supabase configuration](backend-system/supabase.md), [Vercel configuration](backend-system/vercel.md), and [scoped latency and recovery decision](backend-system/decisions/006-scoped-latency-and-recovery.md), written from the live services and the repository |
| [Session-generated material](session-generated/README.md) | Material produced during a work session rather than captured from the interface | Evaluation data and charts, architecture figures, results-and-discussion write-ups |

Screenshots in the walkthrough and manual are real captures of the documentation capture build (`dist-capture`), made by the Playwright scripts in `edupulse-app/tests/snapshots/`. This build includes preview personas and sample academic data; some manual tasks exercise real documents, while local generative models are retired. Section 08 of the walkthrough distinguishes refreshed synthetic UI fixtures from its earlier hosted account validation. [Capture-run metadata](capture-runs/README.md) records executed suites, source/build provenance and image hashes. Charts and diagrams remain in *session-generated*; release validation evidence is recorded in each version folder.

**Strict requirement:** every feature change updates its screenshots and documentation in the same commit. Changed screenshots are replaced, stale text is edited, removed screens are taken out and new screens are added. A commit hook, `npm run verify` and CI enforce this. See the [documentation policy](DOCUMENTATION-POLICY.md) and the [source-to-documentation map](doc-map.json).

## Version history

The [7 November voice and provider-limit update](versions/2026-11-07-voice-and-quota/README.md) adds optional browser speech with review/conversation modes and distinguishes OpenAI billing/spend/usage failures from temporary throttling.

The [7 November loading and account connections update](versions/2026-11-07-loading-and-connections/README.md) retains encrypted providers across sign-out, separates ChatGPT plan requirements from API billing, and audits request-driven loading feedback across roles.

The [7 November bounded syllabus fix](versions/2026-11-07-bounded-syllabus-drafting/README.md) separates research and small drafting stages across requests, preserving one final review and the existing interface. Validation distinguishes synthetic provider/browser evidence from live inference.

The [7 November IT course seed](versions/2026-11-07-it-course-seed/README.md) saves 288 official-directory enrollments in nine blocks and 93 new teaching drafts, preserving three earlier items and actual student activity. [Manual 18](system-manual/18-it-course-seed/README.md) and the full review pack distinguish real persistence from synthetic UI validation.

The [6 November workspace-status update](versions/2026-11-06-workspace-status-settings/README.md) removes the page-wide save banner and keeps backup, retry and conflict recovery in **Settings → Data & Privacy**. It is live from `7063fd4`; all 199 release-gate tests, six focused browser cases and public hosted checks passed.

The [6 November Courseware update](versions/2026-11-06-unified-courseware/README.md) combines the former list and builder tabs, with **View** or **Generate** as primary actions and the remaining controls in three-dot menus. It is live from `737d685`; the release gate passed 199 tests, 30 distinct browser cases were covered across focused runs and public hosted checks passed. The release records the capture and hosted-validation boundaries.

The [4 November formatting update](versions/2026-11-04-courseware-formatting/README.md) added formatted courseware Markdown and moved **AI draft review** after the content. That release shipped from `b380f91` and passed its local release gate, focused browser checks and public hosted checks. Saved content and instructor editing remain available; refreshed examples distinguish synthetic display checks from real model-generation evidence.

The [3 November completion release](versions/2026-11-03-claude-completion/README.md) finished the pending account dashboards and outline/editor work, fixed Pulse's named-role navigation and clarified direct Anthropic failures. Its local release gate passed 199 unit/integration tests; 207 runnable browser cases passed across the broad run and corrected reruns, with 19 declared skips. That release shipped from `80b55c6` and passed public hosted checks. See its release validation for the account-specific Anthropic and GitHub billing limits.

Version folders are release records. Preserve released records, and add corrections in a new version. Each one records features, architecture, validation evidence, deployment status and known limitations. No secrets or student records belong here.

| Version | Scope | Status |
| --- | --- | --- |
| [23 December provider access audit](versions/2026-12-23-provider-free-access/README.md) | Add free and evaluation hosted APIs; classify every provider model by price, quota and account-access limits | [Validation](versions/2026-12-23-provider-free-access/validation/results.md) |
| [22 December second-pass integration](versions/2026-12-08-second-pass-audit/README.md) | Full Dean/Coordinator to Instructor to Student delivery, context-grounded courseware, references, scoped reload recovery and integrated regression | [962/976 browser, `npm run verify`, six captures passed; migration applied; Vercel deployment waits for school-account authorization](versions/2026-12-08-second-pass-audit/validation/results.md) |
| [12 December on-device model retirement](versions/2026-12-12-hosted-generation/README.md) | Remove local inference runtimes, OCR and embedding/re-ranking models; keep hosted providers, deterministic extraction and keyword search | [Migration applied; browser/native gates passed; Vercel Ready pending](versions/2026-12-12-hosted-generation/validation/results.md) |
| [7 November bounded syllabus drafting](versions/2026-11-07-bounded-syllabus-drafting/README.md) | Research once, bounded encrypted draft steps, automatic transient retry and one final preview | [Validation](versions/2026-11-07-bounded-syllabus-drafting/validation/results.md) |
| [7 November IT course seed](versions/2026-11-07-it-course-seed/README.md) | Official IT enrollments, complete Programming draft, authored weekly content and task audit | [Validation](versions/2026-11-07-it-course-seed/validation/results.md) |
| [6 November landing workspace and arrivals](versions/2026-11-06-landing-workspace-arrivals/README.md) | The agent workspace is the 3D room alone on the screen (no request panel) with answers in bubbles; section cards ease in from a side instead of being built from 3D pieces | [Validation](versions/2026-11-06-landing-workspace-arrivals/validation/results.md) |
| [6 November workspace status](versions/2026-11-06-workspace-status-settings/README.md) | Removed page-wide save banner; recovery controls in Settings | [Validation](versions/2026-11-06-workspace-status-settings/validation/results.md) |
| [6 November combined Courseware](versions/2026-11-06-unified-courseware/README.md) | One course list/weekly workspace, contextual action menus and preserved review/delivery features | [Validation](versions/2026-11-06-unified-courseware/validation/results.md) |
| [4 November courseware formatting](versions/2026-11-04-courseware-formatting/README.md) | Formatted content, preserved slide emphasis and evaluation at the end | Checks in [validation](versions/2026-11-04-courseware-formatting/validation/results.md) |
| [3 November Claude work completion](versions/2026-11-03-claude-completion/README.md) | Original account dashboards, wide outline and growing editors, named-role Pulse navigation and direct Anthropic workspace/error recovery | Final checks in [validation](versions/2026-11-03-claude-completion/validation/results.md) |
| [2 November account role dashboards](versions/2026-11-02-account-role-dashboards/README.md) | Signed-in Dean, Associate Dean, Instructor and Student accounts get the original role dashboards (cards, quick actions, onboarding, block sections, score snapshot, stations, review queue, reminders, score trend and management charts), filled from their own records | Unit, browser and capture checks in [validation](versions/2026-11-02-account-role-dashboards/validation/results.md) |
| [2 November outline and editor fields](versions/2026-11-02-outline-and-editor-fields/README.md) | One wide Course Outline table with Midterm and Finals headings, fields that grow with their text, on-screen AI setup and generation notices, and an Account fallback for unknown Settings tabs | Browser and capture checks in [validation](versions/2026-11-02-outline-and-editor-fields/validation/results.md) |
| [2 November student directory](versions/2026-11-02-student-directory/README.md) | Official profiles, year/department/program filters, instructor roster selection and protected enrollment access | Live: 2,286 accounts verified; 187 unit tests and 195 browser cases passed; real sign-in and access checks passed |
| [Landing hero, arrivals and pictures](versions/2026-10-31-landing-hero-seams/README.md) | The opening on every load with no Skip intro, a 3D hero emblem (the Pulse ring around KCP and CIT medallions) without duplicate screens, section cards built in place from 3D pieces in tech materials that hand over to the content, and phase, role and finding sections shown as pictures | Release gate, browser suite and hosted checks in [validation](versions/2026-10-31-landing-hero-seams/validation/results.md); deployed 2 November |
| [31 October reasoning budgets](versions/2026-10-31-reasoning-budgets/README.md) | Reasoning models keep their answer budget (OpenRouter, OpenAI, Gemini), one OpenRouter retry without reasoning, JSON read from wrapped replies, Ollama context sized to the prompt, and a capacity scan of every model path | Verify (185/185) and browser suite (193 passed) in [validation](versions/2026-10-31-reasoning-budgets/validation/results.md); deployed 2 November |
| [30 October combined release](versions/2026-10-30-integrated-release/README.md) | Content generation harness, confirmed persistence, bounded API request intake, approved landing, scripted Agent workspace and the studio in the Pulse office | Verify passed (176/176); browser 185 passed, 16 skipped, and the five landing failures fixed and rerun (34/34 runnable); live from `ebe4834` (31 October); hosted checks passed; GitHub Actions did not start (billing lock) |
| [29 October landing v2](versions/2026-10-29-landing-v2/README.md) | Editorial landing page (comparison, product chapters, six-phase timeline, cited research), shared design tokens and WCAG contrast, motion rules, skip link, formatted PDF downloads | Live from 354b0a1; verify 148/148, browser 140 passed; hosted checks passed |
| [28 October landing and motion](versions/2026-10-28-landing-and-motion/README.md) | Landing page redesign around the CIT (features, six phases, roles, Pulse, colleges, FAQ), KCP assets, entrance motion with reduced-motion fallback | Live; 135 unit/integration + 119 browser tests passed; CI billing lock documented |
| [28 October role restoration](versions/2026-10-28-role-restoration/README.md) | Account sections restored across eight page branches, record-derived charts, private file intake and dark consistency | Live; included in the verified baseline release |
| [27 October interface consistency](versions/2026-10-27-interface-consistency/README.md) | Dialog spacing, page tabs, avatar launcher, loading feedback and older-feature audit | Live; 126 unit/integration + 99 browser tests passed; CI billing lock documented |
| [28 October baseline restoration](versions/2026-10-28-baseline-workflows/README.md) | Shared records/loading, mapped mastery, assessment policies/marking, saved versions and offline review | Live from `e976ae3`; four migrations applied; 139 unit/integration + 135 browser tests passed; hosted-auth limit in validation |
| [Provider connection recovery](versions/2026-10-25-provider-connections/README.md) | OpenRouter return/retry, OpenAI model routing, explicit provider choices and generation verification | Verified and promoted; provider-consent limits in validation |
| [26 October source context and PDF fidelity](versions/2026-10-26-source-context-pdf/README.md) | Focused UI, conversational buddies, complete ruled-PDF cells and PDF downloads | Live; 126 unit/integration + 89 browser tests passed; hosted authentication gap documented |
| [26 October Pulse tools and workspace](versions/2026-10-25-pulse-agent-tools/README.md) | Validated tools, PDF imports, private context, faster greetings and animated workspace buddies | 122 unit/integration + 85 browser tests; hosted canaries passed |
| [24 October audit integration](versions/2026-10-24-audit-integration/README.md) | Install/security fixes, authorized academic records, scoring, shared limits and documentation evidence | Verified and promoted; source/build/canary evidence in validation |
| [v0.0.0](versions/v0.0.0/README.md) | Recorded baseline before connected AI | Historical baseline |
| [v0.1.0](versions/v0.1.0/README.md) | Real AI API, LangChain/LangGraph RAG, private vector knowledge, working UI integration | Deployed; local/live checks pass; GitHub runner billing lock recorded |
| [v0.1.1](versions/v0.1.1/README.md) | Ensure deployment tests execute and fail when tests are missing | Local and Vercel verification passed; supersedes v0.1.0 deployment gate |
| [v0.2.0](versions/v0.2.0/README.md) | Persistent academic workspace, real syllabus files and reviewed outline activation | Deployed; local, Vercel, live AI, and production browser checks passed; GitHub billing lock remains |
| [v0.4.0](versions/v0.4.0/README.md) | Agentic RAG with named LangGraph agents, real-document ingestion in a sandbox, free in-process embeddings and reranking, hybrid vector search, verification and correction, comparison, references, accurate Pulse guidance (includes the unreleased v0.3.0 work) | See [validation results](versions/v0.4.0/validation/results.md) |

Execution is tracked in [WORKPLAN.md](WORKPLAN.md). A release is verified only after lint, typecheck, tests, build, deployment validation and remote checks have evidence.

[29 October backend harness](versions/2026-10-29-backend-harness/README.md): implementation and isolated local validation; included in the 30 October combined release.

[30 October request intake](versions/2026-10-30-request-lifecycle/README.md): bounded API request intake (408 for a stalled body, 405 with Allow for an unsupported method, 404 for an unknown action, cancellation when the client disconnects); included in the 30 October combined release.

[30 October landing v3](versions/2026-10-30-landing-v3/README.md): white and light-blue landing page with an opening, a 3D ring, geometric motion, an agents scope with agent portraits and a 3D agent workspace whose studio is also the Pulse office (Workspace buddies); included in the 30 October combined release.

[7 November 2026: Automatic records and instructor course rosters](versions/2026-11-07-automatic-records-and-course-rosters/README.md) records navigation, safe refresh and saved membership decisions.

[7 November 2026: The public site as a 3D school](versions/2026-11-07-landing-classroom/README.md): the home page as a walk through a 3D classroom school with the KCP building, eight themed-room pages in the top bar (with three games on Play), a speed dial per page, and day and night across the site.

[8 November 2026: Instructor summary navigation](versions/2026-11-08-dashboard-summary-navigation/README.md): keyboard-accessible summary links, active syllabi and draft/published course filters.

[8 November 2026: Interactive rooms, a seamless clock and a lighter site](versions/2026-11-08-interactive-rooms-and-performance/README.md): the eight public pages as single rooms you tap to zoom into (cats, game cabinets, the agents' chat), the wall clock becoming the agents scope and then the workspace, students on the yard, cards without coloured edges, less server traffic, only usable models and Lighthouse results.

[12 November instructor updates](versions/2026-11-12-instructor-syllabi/README.md) · course-labelled blocks, recorded results, deletion, unified history and attributed sharing.

- [12 November 2026 · Curriculum population](versions/2026-11-12-curriculum-population/README.md)

[Editable teaching-load details and OCR schedule recovery](versions/2026-11-18-editable-load-details/README.md) documents the reviewed fields, guarded extraction and validation.

[25 November 2026: Management-loaded classes and direct approved-file intake](versions/2026-11-25-managed-classes/README.md).

[25 November 2026: Atomic class codes and QR invitations](versions/2026-11-25-class-code-qr/README.md).

[25 November persistent academic population](versions/2026-11-25-academic-population/README.md) covers the owner-scoped CIT/loaded-department population, native learner activity and bounded large-record projection. Deployment evidence is recorded in its validation page.


[25 November source-load correction](versions/2026-11-25-source-load-correction/README.md) prevents population from inventing assignments/sections and records the guarded correction and all-instructor workbook audit.


[26 November loading feedback audit](versions/2026-11-26-loading-audit/README.md) records the all-role scan, corrected pending surfaces and desktop/phone verification.
