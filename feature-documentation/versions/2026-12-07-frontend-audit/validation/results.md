# Topic generation verification

The browser scenarios use fictional records and controlled provider replies. Courseware validation and question de-duplication run through the current application. The fixtures hold the next batch and the workspace response independently. No hosted academic write or paid inference was used.

## Evidence

- `npm run test:browser -- tests/browser/instructor-courses.spec.ts tests/browser/stream-courseware.spec.ts tests/browser/topic-work.spec.ts --workers=1` passed all 34 selected cases on the updated base. A second targeted run passed six assessment-count and classroom-support cases. The full browser catalog was outside these runs.
- `tests/browser/instructor-courses.spec.ts` covers provider refusal, source-limited fallback, uploaded teaching text, full batches, partial drafts, explicit Stop, dismissal and reload. The 50-question scenario passed on desktop and phone, checking every batch and a single workspace write.
- `tests/browser/stream-courseware.spec.ts` and `tests/browser/topic-work.spec.ts` cover the Stream entry point, material and assessment authoring, original files, submission bins and read-only reload.
- `tests/browser/classroom-support.spec.ts` passed four ordinary instructor and selected Admin support cases. The synthetic transport checks selected-subject requests, class code confirmation and reload without replay.
- `npm run build:capture` and the targeted instructor-course and Class Stream capture suites passed four cases. Nine screenshots were reviewed against their exact hashes. [Capture report](../../../capture-runs/2026-12-07T12-22-55-795Z-d03b04b7.json)
- `node --import tsx --test --test-concurrency=1 tests/courseware.test.ts tests/courseware-plan.test.ts tests/topic-work.test.ts tests/instructor-courses.test.ts` passed 48 of 48 before the fast-forward.
- The first full native run reported 624 passes and one Node/V8 crash in `dean-management.test.ts`. The isolated repeat of that file passed all seven tests. The candidate's full gate runs on the updated base.

## Release

The candidate introduces no migration. The release status is pending completion of the documentation and verification gates.
