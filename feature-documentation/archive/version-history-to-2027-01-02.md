# Version history until 2 January 2027


The 7 November voice and provider-limit update adds optional browser speech with review/conversation modes and distinguishes OpenAI billing/spend/usage failures from temporary throttling.

The 7 November loading and account connections update retains encrypted providers across sign-out, separates ChatGPT plan requirements from API billing, and audits request-driven loading feedback across roles.

The 7 November bounded syllabus fix separates research and small drafting stages across requests, preserving one final review and the existing interface. Validation distinguishes synthetic provider/browser evidence from live inference.

The 7 November IT course seed saves 288 official-directory enrollments in nine blocks and 93 new teaching drafts, preserving three earlier items and actual student activity. [Manual 18](system-manual/18-it-course-seed/README.md) and the full review pack distinguish real persistence from synthetic UI validation.

The 6 November workspace-status update removes the page-wide save banner and keeps backup, retry and conflict recovery in **Settings → Data & Privacy**. It is live from `7063fd4`; all 199 release-gate tests, six focused browser cases and public hosted checks passed.

The 6 November Courseware update combines the former list and builder tabs, with **View** or **Generate** as primary actions and the remaining controls in three-dot menus. It is live from `737d685`; the release gate passed 199 tests, 30 distinct browser cases were covered across focused runs and public hosted checks passed. The release records the capture and hosted-validation boundaries.

The 4 November formatting update added formatted courseware Markdown and moved **AI draft review** after the content. That release shipped from `b380f91` and passed its local release gate, focused browser checks and public hosted checks. Saved content and instructor editing remain available; refreshed examples distinguish synthetic display checks from real model-generation evidence.

The 3 November completion release finished the pending account dashboards and outline/editor work, fixed Pulse's named-role navigation and clarified direct Anthropic failures. Its local release gate passed 199 unit/integration tests; 207 runnable browser cases passed across the broad run and corrected reruns, with 19 declared skips. That release shipped from `80b55c6` and passed public hosted checks. See its release validation for the account-specific Anthropic and GitHub billing limits.

Version folders are release records. Preserve released records, and add corrections in a new version. Each one records features, architecture, validation evidence, deployment status and known limitations. No secrets or student records belong here.

| Version | Scope | Status |
| --- | --- | --- |
| [22 December second-pass integration](versions/2026-12-08-second-pass-audit/README.md) | Full Dean/Coordinator to Instructor to Student delivery, context-grounded courseware, references, scoped reload recovery and integrated regression | 962/976 browser, `npm run verify`, six captures passed; migration applied; Vercel deployment waits for school-account authorization |

Execution is tracked in [WORKPLAN.md](WORKPLAN.md). A release is verified only after lint, typecheck, tests, build, deployment validation and remote checks have evidence.

29 October backend harness: implementation and isolated local validation; included in the 30 October combined release.

30 October request intake: bounded API request intake (408 for a stalled body, 405 with Allow for an unsupported method, 404 for an unknown action, cancellation when the client disconnects); included in the 30 October combined release.

30 October landing v3: white and light-blue landing page with an opening, a 3D ring, geometric motion, an agents scope with agent portraits and a 3D agent workspace whose studio is also the Pulse office (Workspace buddies); included in the 30 October combined release.

7 November 2026: Automatic records and instructor course rosters records navigation, safe refresh and saved membership decisions.

7 November 2026: The public site as a 3D school: the home page as a walk through a 3D classroom school with the KCP building, eight themed-room pages in the top bar (with three games on Play), a speed dial per page, and day and night across the site.

8 November 2026: Instructor summary navigation: keyboard-accessible summary links, active syllabi and draft/published course filters.

8 November 2026: Interactive rooms, a seamless clock and a lighter site: the eight public pages as single rooms you tap to zoom into (cats, game cabinets, the agents' chat), the wall clock becoming the agents scope and then the workspace, students on the yard, cards without coloured edges, less server traffic, only usable models and Lighthouse results.

12 November instructor updates · course-labelled blocks, recorded results, deletion, unified history and attributed sharing.

- 12 November 2026 · Curriculum population

Editable teaching-load details and OCR schedule recovery documents the reviewed fields, guarded extraction and validation.

25 November 2026: Management-loaded classes and direct approved-file intake.

25 November 2026: Atomic class codes and QR invitations.

25 November persistent academic population covers the owner-scoped CIT/loaded-department population, native learner activity and bounded large-record projection. Deployment evidence is recorded in its validation page.


25 November source-load correction prevents population from inventing assignments/sections and records the guarded correction and all-instructor workbook audit.


26 November loading feedback audit records the all-role scan, corrected pending surfaces and desktop/phone verification.
