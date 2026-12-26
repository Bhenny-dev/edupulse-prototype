# Validation — 26 December 2026

## Local verification

- `npm run build:capture`: passed on integrated main.
- Targeted desktop and mobile capture run `2026-12-26T13-10-57-317Z-8e2d4168`: 2/2 passed with `sourceUnchangedDuringRun: true`. Updated mobile and desktop images were opened and reviewed; hashes are in `feature-documentation/capture-runs/image-review.json`.
- The regression checks launcher bounds before and after opening **Manage teaching plan**. It also verifies the modal close control remains clear in desktop, phone portrait and landscape.
- `npm run docs:check`, `npm run check:decision-log` and `npm run verify`: passed. Verification includes lint, type checks, all 131 native test files, production build and deployment checks.
- Full desktop/mobile `npm run test:browser`: 990 passed, 14 configured skips and 2 failures in 1,006 cases. The failures were a browser-context `ENOSPC` while writing a landing-page trace and a 30-second timeout in the Program Coordinator student-directory filter. An isolated rerun of the landing case and both Dean/Program Coordinator directory cases passed 3/3.

## Production release

The change has no database migration. The clean-worktree linked migration dry-run and production deployment status will be recorded after the reviewed commit is pushed.
