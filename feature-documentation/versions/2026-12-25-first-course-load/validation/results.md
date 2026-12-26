# Validation - 25 December 2026

## Verification

- npm run docs:check: passed after the final release evidence update.
- npm run build:capture: passed.
- Targeted desktop/mobile snapshot run: 18/18 passed. Four changed Home images were opened and reviewed; exact hashes are in feature-documentation/capture-runs/image-review.json.
- Focused Dean-record and teaching-load browser run: 26/26 passed across desktop and mobile, covering empty Home, selected term, reload and first reviewed workbook import.
- npm run verify: passed docs, lint, typecheck, all 131 native test files, production build and deployment checks.
- Full desktop/mobile npm run test:browser: 992 passed, 14 configured skips, 0 failures across 1,006 cases.

## Production release

- Commit 09b9ff065da534aeb5336b018595fdaecb2b8986 is pushed to origin/main.
- Clean-worktree migration dry-run listed exactly 20261225130000_account_recent_agent_run.sql, matching the migration in the reviewed commit. It was applied and confirmed in linked history.
- Deployment dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ is Ready with the canonical aliases.
- Canonical landing page and /api/ai?action=health returned HTTP 200. Anonymous health reports provider none and ready false; no live user-provider inference is claimed.

## Production reset guard stop

The owner authorized a one-time empty-start academic reset. Its reviewed SQL ran after the application release from a clean worktree, then stopped with: `A protected account, provider, chat or audit table changed in auth.users. No academic data was reset.` The guard failed before recovery-table creation or truncation.

A read-only follow-up confirmed 91 course rows, 546 publications, 8,815 assessment attempts, and no recovery table. No academic rows or storage objects were deleted. The eight teaching-file objects remain because the unchanged database still references them. The protected-account digest was not regenerated and the reset SQL was not rerun.

The UI release is complete, but production is not in an empty upload-test state. Review the changed protected account state and approve a newly scoped guarded reset plan before revising the digest or attempting another reset.
