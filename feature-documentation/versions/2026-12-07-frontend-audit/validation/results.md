# Topic generation verification

The browser scenarios use fictional records and controlled provider replies. Courseware validation and question de-duplication run through the current application. The fixtures hold the next batch and the workspace response independently. No hosted academic write or paid inference was used.

## Evidence

- `npm run test:browser -- tests/browser/instructor-courses.spec.ts tests/browser/stream-courseware.spec.ts tests/browser/topic-work.spec.ts --workers=1` passed all 34 selected cases on the updated base. A second targeted run passed six assessment-count and classroom-support cases. The full browser catalog was outside these runs.
- `tests/browser/instructor-courses.spec.ts` covers provider refusal, source-limited fallback, uploaded teaching text, full batches, partial drafts, explicit Stop, dismissal and reload. The 50-question scenario passed on desktop and phone, checking every batch and a single workspace write.
- `tests/browser/stream-courseware.spec.ts` and `tests/browser/topic-work.spec.ts` cover the Stream entry point, material and assessment authoring, original files, submission bins and read-only reload.
- `tests/browser/classroom-support.spec.ts` passed four ordinary instructor and selected Admin support cases. The synthetic transport checks selected-subject requests, class code confirmation and reload without replay.
- `npm run build:capture` and the targeted instructor-course and Class Stream capture suites passed four cases. Nine screenshots were reviewed against their exact hashes. [Capture report](../../../capture-runs/2026-12-07T12-22-55-795Z-d03b04b7.json)
- `node --import tsx --test --test-concurrency=1 tests/courseware.test.ts tests/courseware-plan.test.ts tests/topic-work.test.ts tests/instructor-courses.test.ts` passed 48 of 48 before the fast-forward.
- The first full native run reported 624 passes and one Node/V8 crash in `dean-management.test.ts`. The isolated repeat of that file passed all seven tests.
- The release run of `npm run verify` passed the documentation, lint, type, model, native, build and deployment checks. The native suite passed all 627 tests. `VERCEL=1 npm test` separately passed all 627 tests. Both used Node 24.13.0 on Windows.

## Release

Commit `dd5bb4b74dffc454af2e6633fd0b9810b5a39123` was pushed to `main`. The school-account deployment check resolved that exact SHA. Deployment `dpl_Dw44bt5ahwLWVGHsVeaAjU7W1Npv` reached **READY** with the production alias assigned. The canonical home page and AI health endpoint returned HTTP 200. The live assets contain the validated question count, close confirmation and partial draft labels.

The change required no database migration. The live health endpoint reported `provider: none`. The hosted checks establish delivery of the frontend build. Generation, cancellation and save behavior were exercised with controlled local transports.
