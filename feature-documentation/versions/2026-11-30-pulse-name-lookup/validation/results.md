# Validation

## Local checks

- `node --import tsx --test tests/conversation-subject.test.ts tests/system-lookup.test.ts` passed all 8 tests, including both direct `system-chat` questions, a first-letter typo, exact-ID behavior, no-match guidance and a fresh authorized directory read. Neither provider inference nor public search was used for these profile lookups.
- `npm run build:capture` completed, then the targeted desktop and mobile System Search snapshot suites passed all 9 tests. Captures use synthetic student records and the real deterministic answer builder; all 12 images were opened and reviewed. The successful run is [`2026-11-30T06-38-24-388Z-aa8e1e5a`](../../../capture-runs/2026-11-30T06-38-24-388Z-aa8e1e5a.json); exact image hashes are in [`image-review.json`](../../../capture-runs/image-review.json).
- `npm run verify` passed: lint, typecheck, pinned model verification, 603 native tests, production build and deployment check. Existing lint warnings and the large-chunk advisory remain.
- `npm run docs:check` exited successfully with its documented owner pause since 14 November 2026. The affected manual, walkthrough, backend notes, capture fixture, screenshots and release record were updated directly.
- `npm run test:browser -- --workers=4` is running across 948 cases; final totals are added after completion.

## Production

No schema change or migration is required. Production deployment and Ready verification are recorded after the completed change is pushed to `main`.
