# Validation — 26 December 2026

## Local verification

- `npm run build:capture`: passed on integrated main.
- Targeted desktop and mobile capture run `2026-12-26T13-10-57-317Z-8e2d4168`: 2/2 passed with `sourceUnchangedDuringRun: true`. Updated mobile and desktop images were opened and reviewed; hashes are in `feature-documentation/capture-runs/image-review.json`.
- The regression checks launcher bounds before and after opening **Manage teaching plan**. It also verifies the modal close control remains clear in desktop, phone portrait and landscape.
- `npm run docs:check`, `npm run check:decision-log` and `npm run verify`: passed. Verification includes lint, type checks, all 131 native test files, production build and deployment checks.
- Full desktop/mobile `npm run test:browser`: 990 passed, 14 configured skips and 2 failures in 1,006 cases. The failures were a browser-context `ENOSPC` while writing a landing-page trace and a 30-second timeout in the Program Coordinator student-directory filter. An isolated rerun of the landing case and both Dean/Program Coordinator directory cases passed 3/3.

## Production release

- The clean detached worktree at pushed commit `048817b637d130c71971f4e6355183f67735cf87` linked to EduPulse and ran `npx supabase db push --linked --dry-run`. The remote database was up to date; there were no pending migrations and no migration write was needed.
- Vercel deployment `dpl_4cGzNakvEtPoFDMnZbHdQU2B9rxt` is **Ready** for production and carries commit `048817b637d130c71971f4e6355183f67735cf87`. The canonical alias `edupulse-prototype.vercel.app` and project alias `edupulse-prototype-bhennys-projects.vercel.app` were assigned.
- The canonical landing page and `/api/ai?action=health` returned HTTP 200. Anonymous health reports version `0.4.0`, `provider: none`, and `ready: false`; this release does not connect a provider or verify live inference.
