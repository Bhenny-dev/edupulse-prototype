# Validation

## Local checks

- `node --import tsx --test tests/conversation-subject.test.ts tests/system-lookup.test.ts` passed all 8 tests, including both direct `system-chat` questions, a first-letter typo, exact-ID behavior, no-match guidance and a fresh authorized directory read. Neither provider inference nor public search was used for these profile lookups.
- `npm run build:capture` completed, then the targeted desktop and mobile System Search snapshot suites passed all 9 tests. Captures use synthetic student records and the real deterministic answer builder; all 12 images were opened and reviewed. The successful run is [`2026-11-30T06-38-24-388Z-aa8e1e5a`](../../../capture-runs/2026-11-30T06-38-24-388Z-aa8e1e5a.json); exact image hashes are in [`image-review.json`](../../../capture-runs/image-review.json).
- `npm run verify` passed: lint, typecheck, pinned model verification, 603 native tests, production build and deployment check. Existing lint warnings and the large-chunk advisory remain.
- `npm run docs:check` exited successfully with its documented owner pause since 14 November 2026. The affected manual, walkthrough, backend notes, capture fixture, screenshots and release record were updated directly.
- `npm run test:browser -- --workers=4` completed with exit code 1 across 948 cases: 680 passed, 253 failed and 15 were skipped. The failures span broader admin reload, courseware and source handling, provider, roster, monitoring and workspace scenarios. The targeted name and typo-query tests in `system-search.spec.ts`, `public-pulse-search.spec.ts` and the Pulse account-name cases passed in desktop and mobile runs.

## Production

No schema change or migration is required. Commit `77288fdce70f4ba413c392920affa83903a89a9a` is pushed to `main` and deployed as `dpl_37w5NDn6BRKjoD5JDzyzDZc8ShK8`. Vercel reports **READY** and lists `edupulse-prototype.vercel.app` as the canonical alias. The alias returned HTTP 200 with a fresh cache miss; `GET /api/ai?action=health` returned HTTP 200 and version 0.4.0. That unauthenticated health response reports `ready: false` for the public guest context, so it does not verify a signed-in account's private library or saved provider connection.
