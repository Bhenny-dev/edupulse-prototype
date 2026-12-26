# Performance checkpoint verification

- 12 native Pulse context, authorization and workspace revision tests passed.
- 18 desktop and phone Admin browser tests passed, including each role's reload path, scope isolation, late responses and retry.
- Four desktop and phone Settings refresh tests passed for ordinary owners and verified Admin support.
- Four delivery oversight tests passed, including comparison against the existing detail calculation.
- A local production-build probe recorded first and repeated delegated transitions for all four academic roles. It used synthetic transport. The linked diagnostic query for the term load count supplied a separate hosted query plan. See the audit for timings and measurement limits.
- Seven selected snapshot tests passed across three runs. Changed screenshots were opened and their hashes recorded.
- `npm run verify` passed the first verification run, including the native suite, build and deployment checks. The later staff batching change passed its focused native tests and current type checks. The production build at the end of the verification run included the batching change.
- The first full browser attempt was interrupted after the development server reloaded during edits. The frozen-source rerun contains 1,010 tests. Its completion and production evidence are pending.
- The project-scoped Vercel preflight verified access. The linked Supabase dry run from a clean detached checkout at pushed commit `71a43bf0` reported the production database up to date. Neither subsequent checkpoint adds a migration. Repeat the linked check on the final remote release commit before deployment.

The [performance audit](../../../backend-system/performance-audit.md) describes the measured scope and limitations. Full suite evidence and production verification are pending. These checkpoints have no schema migration.
