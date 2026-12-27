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
