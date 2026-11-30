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

The first full-browser attempt reused a manually started development server, so I stopped it and discarded those results. The clean rerun used `CI=1`, fresh ports and a new `PW_DATA_DIR`. I interrupted the run after four unrelated broader scenarios failed; Playwright completed the active file and stopped at case 64 with 60 passes and 4 failures (cases 51, 54, 55 and 62). The failures were in the baseline workflow's loading suggestions, assessment policy and Pulse guidance cases and the Dean card actions case. The full 954-case browser gate is not green; the remaining 890 cases were not run. The requested drag flow, source citation and Admin review desktop/phone cases passed in focused runs.

## Hosted release

Feature commit `9812c89eb91ed6d60b9263d57613ab94c1673069` and documentation commits `996f38fd00effcab998251bb883fd051c118f05d` and `cfc729a3f956e34ff498c996a90c6b2f4737e737` were pushed to `main`. Migration `20261130110000_admin_demonstration_answer_review.sql` is applied and listed remotely. The remote-main archive deployment for commit `cfc729a3`, `dpl_FvVikaX79xkqcYwbbVYXtn5BYkmU`, is **READY** with canonical aliases `edupulse-prototype.vercel.app` and `edupulse-prototype-bhennys-projects.vercel.app`. The canonical `/api/ai?action=health` returned HTTP 200, version 0.4.0. Vercel's production build ran `npm run verify` and reported deployment checks passed. The clean local browser run was interrupted after case 64 with the four unrelated failures above.
