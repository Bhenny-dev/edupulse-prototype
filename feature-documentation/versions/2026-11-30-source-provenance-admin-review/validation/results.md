# Validation

## Local checks

- `tests/student-learning.test.ts`: PGlite verifies saved Admin feedback, exact actor/subject/test attribution, denial of unlabelled feedback, and denial of direct non-Admin delegation.
- `tests/browser/student-learning.spec.ts`: exercises a saved Admin attempt with objective answers and matching node links; checks objective score/key, written pending status, published matching guide and labelled command flags on desktop and phone.
- `tests/browser/system-search.spec.ts`: verifies built-in product help is labelled general, does not claim a file location, and has no course-record link on desktop and phone (2/2).
- `tests/browser/instructor-courses.spec.ts`: verifies the authorized source label, read-only reload behavior, exact highlighted retained-source passage, and original-copy navigation on desktop and phone (4/4).
- `tests/courseware.test.ts`, `tests/draft-source-passages.test.ts` and `tests/component-scope.test.ts`: 24 tests passed for source-bound excerpts, assessment quotations, source restrictions and section-scoped generation.
- `tests/browser/pulse-components.spec.ts`: the existing drag-to-generate-all-fields flow passed on desktop and phone (2/2).
- Snapshot captures show the product-guide disclaimer and the saved Admin score/answer review. They use controlled academic and system-search transports, not hosted accounts or paid inference.

Focused browser checks passed: Admin matching-answer review and built-in-source citation on desktop and phone (4/4); exact source passage and reload cases on desktop and phone (4/4); and the earlier T11.4 Pulse drag flow on desktop and phone (2/2). Both updated documentation capture scenes passed. `npm run verify` passed, including lint, typecheck, 603 native tests, production build and deployment packaging checks. `npm run docs:check` exited 0 with the documented owner pause; the direct changed-screenshot evidence check passed.

The full `npm run test:browser` run is continuing on the configured single worker. By case 96, four unrelated course-seed/courseware scenarios had failed: `course-seed.spec.ts` authored lessons, `courseware-ai-readiness.spec.ts` unavailable AI generation, and both `courseware-formatting.spec.ts` cases timed out. The requested drag flow, source citation and Admin review desktop/phone cases passed in focused runs. Final suite results are pending; these failures are recorded for follow-up rather than reported as a green full browser gate.

## Hosted release

Pending push, migration application, remote-main production deployment and independent Ready/canonical-alias verification.
