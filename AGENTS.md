# EduPulse: instructions for coding agents

Claude and Codex follow this page. `CLAUDE.md` imports it.

## Before you change something

1. **Mandatory for every edit, small ones too:** read [decisions.md](decisions.md) in full. It holds the rules that must stay true, each with the test or migration that guards it, and the recent changes. Record your edit there in one line, in the same commit; the hook refuses it otherwise. Do not weaken a guard to make a change pass. Ask the owner when a request goes against a rule.
2. For a main flow, look up its row in the [workflow register](feature-documentation/WORKFLOW-REGISTER.md). Read only that row.
3. Open work on the Dean -> Instructor -> Student flow is in [CORE-FLOW-WORKSPACE.md](feature-documentation/CORE-FLOW-WORKSPACE.md). History is in `feature-documentation/archive/`; search it, do not read it whole.
4. Work on `main` in this folder. Make no branch and no separate copy, also when your own instructions suggest one; the hook refuses a commit anywhere else. Finished work is pushed and released.

## Match the work to the size of the change

| Change | Run in `edupulse-app` |
| --- | --- |
| Small edit or fix | `npm run test:related` (add `-- --browser` for a screen). It finds the tests that use the changed files. |
| Group of changes, before its release | `npm run verify`, `npm run test:hosted`, and the browser specs of the changed screens with one worker |
| Full browser suite | Only when the owner asks |

Stay inside the request. Another problem you find becomes a line in the core flow workspace. Collect small changes into one release.

**A problem that comes back** means its guard missed a way to cause it. Find every way to write that data, put the rule where all of them pass (usually the database), test each one, and add or correct its row in `decisions.md`.

## Guides and pictures are paused

The owner paused them on 2 January 2027 until the system is finished, because each round costs much time and many tokens. Do not write guides, take pictures or restore the removed ones. A visible change needs its tests and its line in `decisions.md`. Details, and how the pause ends: [DOCUMENTATION-POLICY.md](feature-documentation/DOCUMENTATION-POLICY.md).

The `commit-msg` hook checks `decisions.md` and the links. Never use `--no-verify` or unset `core.hooksPath`.

## What must keep working

- **Approved features stay.** A missing server operation is unfinished work, not a reason to remove its interface. [ADR-002](feature-documentation/backend-system/decisions/002-feature-preservation-baseline.md) lists what the owner confirmed. A button, a sample result or a toast does not prove that something is saved.
- **System Admin access.** A verified System Admin can open any Dean, Program Coordinator, Instructor or Student account and do that role's work, through the checked and recorded path. When a role check or a data read changes, test the ordinary role and the Admin path: first load, reload, one allowed action, a revoked role, and a short failure. Use production-sized data for school-wide pages.
- **Reload.** A reload returns to the same page, tab, reader or dialog after the account is checked again. It never repeats a save, submission, opening, publication or AI request. Never store permissions, keys, records or unsaved text as a view hint. Loaded pages do not reload by themselves on focus or timers.
- **Teaching order.** Materials come before the assessments that cover them, in Drafting, Stream and the student view, with the overall assessment last in its topic. Older publications have no saved order, so test those too. Drafting and Stream read one class plan: test both after publishing, hiding, revising or moving.
- **Delivered assessments.** Both class tabs open the same student-shaped form with the published key and the scores of the chosen block. An instructor's test attempt never records learner activity.

## Releasing

Owner's standing instruction (25 November 2026): commit, push, migrate and deploy completed changes, then verify Ready. Steps: [vercel.md](feature-documentation/backend-system/vercel.md).

1. Apply migrations from a clean worktree of the reviewed commit. Compare the dry run's full pending list with that commit. Stop if it lists anything else. Then check `npx supabase migration list --linked`, and remove that worktree.
2. Push, then run `npm run deploy:production -- --check` and `npm run deploy:production` from PowerShell in `edupulse-app`. It deploys remote `main`, never local edits.
3. A push is not a release. Verify Ready and the production address. Automatic deployment on push is off, and GitHub Actions is blocked by billing. Do not change billing, another project or permissions to get around that.

A one-time correction of live records saves the earlier values first, runs in one transaction, and is removed from the project afterwards.

## Layout

- `edupulse-app/`: the application. React and Vite in `src/`, the Node API in `server/`, one Vercel function in `api/`, migrations in `supabase/migrations/`.
- `feature-documentation/`: pages to look things up in. `backend-system/`, `session-generated/` (charts and reports), `archive/` (history).
