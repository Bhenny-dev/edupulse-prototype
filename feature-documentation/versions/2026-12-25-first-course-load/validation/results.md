# Validation — 25 December 2026

## Completed

- `npm run docs:check`: passed before the final release-record update; rerun after this record is written.
- `npm run build:capture`: passed.
- Targeted desktop/mobile snapshot run: **18/18 passed**. Four changed Home images were opened and visually reviewed; exact hashes are in `feature-documentation/capture-runs/image-review.json`.
- Focused browser run for `dean-records.spec.ts` and `teaching-load.spec.ts`: **26/26 passed** across desktop and mobile. This covers the empty Home state, selected term, reload, and the first reviewed workbook import.
- Production reset rehearsal: all guarded backup, truncate and invariant checks completed inside a transaction that was intentionally rolled back; a follow-up query confirmed no recovery table remained.

## Release gate blocked

`npm run verify` passed documentation checks, lint and typecheck, then completed the native suite with **7 failures**. Each failure returned PGlite `ErrnoError` 51 (`ENOSPC`) from filesystem-backed tests. C: had about **3 MB free**. The failures were in reference discovery, reference intake, syllabus sources, system lookup, targeted outline, conditional workspace and workspace persistence; they are outside this Home change. The gate did not reach its production build or deployment check.

An inspection found 421 EduPulse-generated test temporary directories in `%TEMP%`, totaling about **8.0 GB**. No running Node process referenced them. An automatic review blocked the cleanup command, so those directories have not been removed. The complete browser suite, push, deployment, production data reset and storage-object removal remain pending.

## Production reset scope

The explicitly authorized one-time reset has **not** been applied. After the release gate is green and the code is deployed from reviewed remote `main`, apply the reviewed operational SQL from a clean worktree, verify its protected recovery snapshot and preserved-table invariants, then remove the 8 backed-up old teaching-file objects only when the production object set and hashes exactly match the local manifest. Keep account identities and nonacademic provider/chat/audit data.
