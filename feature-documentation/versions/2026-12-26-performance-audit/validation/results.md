# Performance checkpoint verification

- 12 native Pulse context, authorization and workspace revision tests passed.
- 18 desktop and phone Admin browser tests passed, including each role's reload path, scope isolation, late responses and retry.
- Four desktop and phone Settings refresh tests passed for ordinary owners and verified Admin support.
- Four delivery oversight tests passed, including comparison against the existing detail calculation.
- A local production-build probe recorded first and repeated delegated transitions for all four academic roles. It used synthetic transport. The linked diagnostic query for the term load count supplied a separate hosted query plan. See the audit for timings and measurement limits.
- Seven selected snapshot tests passed across three runs. Changed screenshots were opened and their hashes recorded.
- `npm run verify` passed the first verification run, including the native suite, build and deployment checks. The later staff batching change passed its focused native tests and current type checks. The production build at the end of the verification run included the batching change.
- The first full browser attempt was interrupted after the development server reloaded during edits. The frozen-source rerun covered all 1,010 cases. The results and follow-up runs are recorded below.
- The project-scoped Vercel preflight verified access and remote commit `eb9ef51e`. The linked Supabase dry run from a clean detached checkout of that commit reported the production database up to date. No migration was run.
- GitHub's [verification run](https://github.com/Bhenny-dev/edupulse-prototype/actions/runs/51961876834) exited before a runner started. Its check annotation reports a billing lock. The local browser run was restarted with an isolated database and a persisted output log after the previous process ended without a result.
- The Singapore region configuration passed `npm run deployment:check`. A ten-request client sample against the previous Washington, D.C. deployment measured 452 ms to first response headers for Home and 2,255 ms for anonymous health. The median for the nine following requests was 64 ms and 299 ms respectively. Connection reuse or function startup may affect those numbers. The sample exercises public routing and does not measure authenticated database latency.
- The browser release run exposed an uncaught storage-access error from the external YouTube iframe. The desktop and phone regression now serves an isolated provider fixture and passed both targeted cases. The release suite must cover the revised fixture.
- The full suite at `09710d3f` covered the revised fixture and finished with 988 passes, 15 configured skips, and seven failures. Six passed unchanged in the focused rerun. The remaining monitoring test could click a shared summary card before the scores tab had become active. The revised test checks the selected tab, retains the original scroll assertion, and passed on desktop and phone. Application runtime and deployment configuration are identical to those exercised by the full suite.

The production deployment for `02ae5848`, `dpl_Cr9yEc2PXu3PTBb7hn4Wibgz8K4L`, reached Ready and served the canonical Home and health endpoints with HTTP 200. Vercel still reported `iad1` for the API. The archive deployment command now forwards `sin1` explicitly from the reviewed commit.

Production commit `05ba1a4b647665b0b86d1401f6e5889d1b25e778` is Ready as `dpl_46PD2u4xM4aGJWiPxoYbgQfm1tiL`. A separate canonical-alias inspection resolved to that deployment, and the API function ran in `sin1`. Home and `/api/ai?action=health` returned HTTP 200. The health response request ID also showed Singapore ingress and execution. Authenticated production latency remains unmeasured. Supabase's linked dry run from a clean detached checkout reported up to date. No migration was applied.

The [performance audit](../../../backend-system/performance-audit.md) describes the measured scope and limitations. These checkpoints have no schema migration.

## 27 December continuation

- Reconciled remote `main` at `9471299b` with the Ready Singapore runtime at `05ba1a4b` before changing the application. The difference was release documentation.
- Closed-panel history now starts on first Pulse use or when there are carried messages. The recovery capture `2026-12-27T04-15-56-813Z-2806af0c` checked zero conversation reads before opening and exactly one after opening. Its retry image was opened and reviewed. This is local fixture evidence.
- All 60 focused desktop/phone cases passed across `admin-reload.spec.ts`, `pulse-sessions.spec.ts` and `pulse-tools.spec.ts`. The selected-instructor check verifies the outgoing subject header when Pulse is first opened after verified reload.
- The linked read-only catalog summary identified term fields on load and course-term records, with roster and catalog relationships still required for accurate Home totals. No schema or hosted records were changed by this continuation.
- Native verification passed. The first full 1,010-case run reported 994 passed, 15 configured skips and one failure in the mobile fullscreen retained-source perch scenario. The test now waits for the launcher and course control to be actionable before sampling gesture coordinates. A clean complete browser result is still required before production release. The initial logs are `.data/demand-history-full-browser.log` and `.data/demand-history-verify.log` in `edupulse-app`.
- The corrected retained-source regression passed three times each on desktop and phone. Documentation, decision memory and type checks passed after the test-only stabilization. The next complete browser log is `.data/demand-history-release-browser.log`.

## 28 and 29 December release

- Commit `a92ab338` passed the full gate (native, hosted and 1,025 browser tests, 15 configured skips). Twelve migrations were applied and deployment `dpl_6VrVKgDL9YP8cbMXbeazjkqnZ1KR` was Ready on 28 December at 22:23 Manila time.
- Home then answered 503 for the Dean and Program Coordinator for about 15 minutes. Commit `7c513e75` added migration `20261229100000_management_home_joins.sql`, which corrected it without a new deployment. That commit had targeted tests only: Home, compact reads, deployment control and the volume test.
- Commit `49cfd636` keeps the Dean's Performance page responsive. It passed `npm run verify`, the hosted tests and the full browser suite in one run: 1,027 passed, 15 configured skips, 0 failed. Deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ` is Ready in `sin1`, and Home and the health endpoint returned 200.
- The Dean's Home and Performance pages were then opened on production in Switch View. Thirty Home reads returned 200.
- Record counts and hashes matched before and after the release of 28 December.

The [closing record](../../../backend-system/performance-audit.md#closing-record) holds the timings, the Switch View matrix, the findings and the remaining limits.
