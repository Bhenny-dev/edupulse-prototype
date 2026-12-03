# Copilot continuation validation

## Focused regression evidence

- `tests/ai.test.ts` verifies a truncated response is retried once with a compact instruction, then generation proceeds to the next part.
- `tests/class-codes.test.ts` verifies the Admin support read receives the selected student's schedule, isolates it from other subjects, and restores claims.
- `tests/snapshots/account-support.spec.ts` and `account-support-mobile.spec.ts` verify the delegated schedule, width/overflow, reload restoration, and no repeated support-entry POST. These use synthetic UI transports; the PGlite test separately checks SQL behavior.
- `tests/browser/schedule.spec.ts` verifies the wider compact calendar and no horizontal overflow.

## Verification results

- `npm run verify` passed: documentation check, lint, typecheck, embedding model verification, 626/626 native tests, production build, and deployment checks. The build emitted the existing large-chunk advisory.
- Focused tests `node --import tsx --test --test-concurrency=1 tests/ai.test.ts tests/class-codes.test.ts`: 44 passed, 0 failed, including compact retry and PGlite migration/claim restoration.
- `npm run docs:check` passed after updating the capture evidence.
- `npx playwright test tests/browser/schedule.spec.ts --project=desktop`: 4 passed (instructor, enrolled student, empty student, and Dean calendar).
- `npm run test:browser` began 974 cases with the repository's configured single worker and was interrupted after case 106. The progress output had marked 20 tests failed across academic-population, approved-course, baseline-workflows, card-actions, citation-repair, class-lists, course-seed, and courseware specs. Several tests waited for controls absent on the rendered page. The full suite did not pass and needs separate baseline triage; these failures are outside the schedule files changed here.
- Desktop and mobile Admin student Schedule captures: 2 passed in run `2026-12-03T23-23-31-531Z-5910205a`. Both images were opened and reviewed; their hashes and review notes are in `capture-runs/image-review.json`.

## Production migration and deployment

Migration `20261203223600_admin_student_schedule.sql` is already applied to the linked EduPulse database: local and remote migration histories match. No database write was needed for this commit. Production deployment must be built from remote `main` and its Ready state confirmed separately after the push.

## Known evaluation limit

The local stored-syllabus evaluation `session-generated/2026-10-05-courseware-accuracy/evaluation-data/courseware-opencode-qwen25-3b-2026-12-03-compactretry.json` completed 3/6 rows. The compact retry rescued a dense week that had stopped on a truncated stream. Other failures remained, including request timeout, incomplete output, repeated assessment options, and invented URLs. The smaller local model is not certified for broad generation quality.

## Capture details

- `npm run build:capture` passed.
- Schedule screenshots show the Admin student view on desktop and the Agenda on phone; Tuesday/Thursday meetings and times/room are visible, and the page has no horizontal overflow.
- Images: `system-manual/41-student-learning/32-admin-student-schedule.png` and `33-admin-student-schedule-phone.png`.
