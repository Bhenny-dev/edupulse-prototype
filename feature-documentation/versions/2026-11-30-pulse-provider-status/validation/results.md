# Validation

## Local checks

- `npm run verify` passed: lint, typecheck, pinned model verification, 602 native tests, production build and deployment check. The build reported only the existing large-chunk advisory.
- `node --import tsx --test tests/provider-status.test.ts` passed both provider-status cases, including saved/active/untested and generation-tested replies, no provider request or key exposure, and the verified Admin support boundary.
- `npm run build:capture` and the targeted provider-status snapshot passed. The synthetic desktop scene was captured at 1440 × 900, opened and visually reviewed. Its image hash is recorded in `capture-runs/image-review.json` and the [capture run](../../../capture-runs/2026-11-30T04-27-32-253Z-a8187976.json). It does not use a real credential or call Gemini.
- `npm run docs:check` exited successfully with the existing owner pause in `DOCUMENTATION-POLICY.md`/`doc-map.json`; the affected guide, capture pipeline, screenshot, and backend docs were updated directly.
- `git diff --check` passed.

## Browser suite

The isolated `npm run test:browser -- --workers=1` run started 948 cases and was interrupted after 62: 58 passed and 4 failed. The failures were three `baseline-workflows.spec.ts` cases (released-course selector, assessment View action, and Pulse page heading) and one `card-actions.spec.ts` case (expected course card menu content). The earlier unstable PDF-preview ink-height failure did not reproduce after restoring dependencies. The suite was not completed, so this release does not claim a passing full browser gate. A clean `main` worktree comparison was attempted, but that checkout lacked the ignored local environment used by the browser harness, so it is inconclusive.

## Production

No migration or provider credential change is required. Production deployment and Ready/alias verification are pending the reviewed push to `main`; no live Gemini inference was performed. A saved model must still pass **Test selected model** to verify current provider access and quota.
