# EduPulse: instructions for coding agents

## Required decisions memory

Before inspecting implementation details, planning, editing or releasing, read the full root [decisions.md](decisions.md) and the affected workflow records. Update `decisions.md` in the same change set after every repository edit, including code, schema, configuration, tests, documentation, build and deployment changes. Record downstream effects and verification; when an edit follows an existing decision without changing it, record that explicitly. The decision log does not replace feature manuals, the workflow register, approved ADRs or release evidence. `npm run check:decision-log` and `npm run docs:check` enforce the update rule. Do not bypass either check or the commit hook.

## Required workflow register

After reading `decisions.md`, and before planning, coding or releasing a feature, read [feature-documentation/WORKFLOW-REGISTER.md](feature-documentation/WORKFLOW-REGISTER.md). Open the linked manual, decision record and regression scenario for the affected workflow. Update the register in the same commit whenever the flow, ownership, persistence rules or verification changes. Record a recurring failure and its regression coverage in the affected row so future changes can find the fix.

## Strict requirement: documentation changes with every feature change

Any change to a feature must update its screenshots and documentation **in the same commit**. Replace changed screenshots, edit stale guide text, remove screenshots and sections for removed screens, and insert new ones for new screens. Update the capture pipeline (`edupulse-app/tests/snapshots/`) together with the interface it captures. The System Manual, the System Walkthrough, the Backend System docs and the pipeline must always match `main`.

The full rule, update steps and exemption format are in [feature-documentation/DOCUMENTATION-POLICY.md](feature-documentation/DOCUMENTATION-POLICY.md). Before every commit:

1. Recapture the affected scenes (`npm run snapshots` in `edupulse-app`, or a targeted run).
2. Open each changed or new image, then edit the matching guides so they describe only what is visible.
3. Run `npm run docs:check` in `edupulse-app`.

The `commit-msg` hook enforces this rule. Never use `--no-verify` and never unset `core.hooksPath`. Use a `Docs-Impact: none — <reason>` trailer only when nothing visible or documented changed.

## Project layout

* `edupulse-app/`: the application (React/Vite front end, Node API in `server/`, Vercel function in `api/`). The release gate is `npm run verify`, plus `npm run test:browser`.
* `feature-documentation/`: `system-walkthrough/` (screens by role), `system-manual/` (tasks step by step), `backend-system/`, `session-generated/` (generated charts and figures; never screenshots) and `versions/` (release records).

## Core flow workspace

Work on the Dean / Program Coordinator -> Instructor -> Student flow follows [feature-documentation/CORE-FLOW-WORKSPACE.md](feature-documentation/CORE-FLOW-WORKSPACE.md): read it first, take its goals in order, move a task's stage only with evidence, and update its task rows and log in the same commit as the work.

## Preserve the approved feature contract

Backend improvements do not authorize removing or bypassing documented frontend features. Before changing a workflow, read its current manual, role walkthrough, backend decisions and requirements. [ADR-002](feature-documentation/backend-system/decisions/002-feature-preservation-baseline.md) records the owner-confirmed preservation baseline and later corrections. Missing backend operations are unfinished implementation, not permission to drop the interface. Compare every affected role and route, preserve actual authorized data boundaries, and record unresolved contradictions or gaps explicitly. A preview control, sample result or success toast is not evidence of a working persistent feature.

## Preserve System Admin access

A verified System Admin can switch into any available Dean, Program Coordinator, Instructor or Student account and use the supported workflows for that view. Do not make an approved Admin action fail because the actor's own role differs from the selected academic role. Keep direct Admin management actions enabled wherever approved. Use the audited, server-verified delegation path for selected-account actions and keep the current role and account scope enforced on every read and write. Keep labelled Admin demonstrations available for learner actions that support them.

When a role-only guard, data-loading path or authorization check changes, test the ordinary role and the verified Admin path before release. Cover the selected account on initial load and reload, an actual permitted action across the relevant boundary, revoked or changed roles, and transient failure without a forced exit or replay. Test against production-sized data where the staff view aggregates school-wide records.

## Preserve the current view across reloads

This requirement applies to existing features and every new feature. A deliberate browser reload must restore the current authorized route, tab, reader, modal or popover, including the role and selected person in a System Admin support view. Add opt-in navigation references to the shared view-state mechanism and verify them against freshly authorized records before rendering. Scope references to the actual account, support subject and role; do not cache authorization, provider credentials, account DTOs, command payloads or unsaved form content as view hints.

Keep protected routes and academic/workspace startup gated until session and support-subject restoration settle. A temporary verification failure must preserve the URL and offer retry or explicit exit; revoked or changed permissions must not render the former subject. Reload restoration must never replay account-enter/leave commands, material opens, assessment start/responses/submission, publication, explicit saves or paid inference. Existing dirty-draft journal reconciliation and debounce saves retain their revision/conflict rules after authorization; navigation hints cannot issue saves. Preserve the later manual-refresh correction: focus, timers and reconnects must not involuntarily reload loaded pages. Include reload regression coverage and matching documentation/captures with affected features.

## Teaching sequence and assessment sources

Teaching materials precede the assessments that cover them in the drafting tab, instructor Stream and student weekly view. Keep intentional teaching and assessment cycles, and display the overall assessment last within its topic. Handle older publications that lack a saved order. AI topic assessments require readable text from their covered teaching materials, including uploads attached to those materials. Check both legacy order and the uploaded-file generation path when changing either feature. [ADR-002 teaching sequence and sources](feature-documentation/backend-system/decisions/002-feature-preservation-baseline.md#27-november-2026--teaching-sequence-and-assessment-sources).

The instructor's Stream and drafting tab use the same class plan for weeks, topics and sequence. Stream shows the confirmed delivered subset and reads the published content. Test both tabs after publishing, hiding, revising or moving existing work, including delayed delivery reads and reload.


## Delivered assessments

Open a delivered assessment in either instructor class tab with the shared student-shaped form, the exact published key and per-student scores for the selected block. Use objective selection controls for multiple choice and true or false. Preserve all five manually marked written formats, the student answer-review boundary, and the difference between pending, missing and zero scores. An instructor's test attempt and restoring any assessment view never record learner activity or marks.

## EduPulse production trigger after the Vercel transfer

Owner standing instruction (25 November 2026): always commit and push completed changes, apply their migrations, and complete the production deployment and Ready verification. Do not stop at a local-only fix.

For Claude and Codex: after an authorized push, follow `feature-documentation/backend-system/vercel.md`. Run `npm run deploy:production -- --check` then `npm run deploy:production` from `edupulse-app` using its ignored project-local school-account sign-in. This deploys an archive of remote main, never local unfinished changes. Verify Ready separately. A push, an empty trigger commit or a successful GitHub check is not deployment evidence. Never change another project's credentials or billing.

Apply production migrations from a clean worktree of the reviewed remote commit. Compare the linked dry-run's complete pending migration list with the files in that commit, then run the write only for the reviewed list. Stop if the list includes an uncommitted or unrelated migration.
