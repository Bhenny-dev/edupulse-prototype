# EduPulse standing rules

Read this page before changing anything. Each rule names what guards it: a test, or a database rule (a migration). A rule without a working guard does not count, so a fix and its guard are made together.

- **Add or change a rule** only when the owner decides something that must stay true. Write one row with its guard. Do not add a row for an ordinary change: its commit message says what changed and how it was checked.
- **A problem that comes back** means its guard missed a way to cause it. Find every way to write that data, put the rule where all of them pass (usually the database), and test each one.
- **Never** weaken or delete a guard to make a change pass. Ask the owner when a request goes against a rule.
- `npm run check:decision-log` refuses a rule whose guard file is missing and a page longer than 16 KB. Paths start at `edupulse-app/`; `db:` is a file in `supabase/migrations/`.
- Reasons and history until 2 January 2027 are in the [archive](feature-documentation/archive/decisions-2026-12-25-to-2027-01-02.md). Search it with a rule's words; do not read it whole.

## Records and schedules

| Rule | Guard |
| --- | --- |
| In one academic term no student, no block and no instructor has two classes at the same time. One may start when another ends. | `tests/student-timetable.test.ts`, `tests/instructor-timetable.test.ts`, `db:20270102090000_student_timetable_conflicts.sql` |
| A class exists only after a confirmed course load. Each block in the load becomes one class of its instructor. | `tests/load-block-sections.test.ts`, `tests/browser/teaching-load.spec.ts` |
| A class list keeps every row. Changing it in one place changes it everywhere it is shown. | `tests/roster-sync.test.ts`, `tests/student-timetable.test.ts` |
| Past terms are view-only. Only the current and the next term can change. | `tests/historical-loads.test.ts`, `tests/semester-catalog.test.ts`, `tests/browser/course-semesters.spec.ts` |
| Home names the other open semester when it also has classes, so none is hidden. | `tests/browser/course-semesters.spec.ts` |
| A finished teaching week keeps its outline, items and order. Reading, delivery dates and removal from delivery still work. | `tests/finished-week-lock.test.ts`, `tests/browser/finished-weeks.spec.ts` |
| Saving changes only what changed and never overwrites newer work. | `tests/workspace-save-changes.test.ts`, `tests/workspace-patch.test.ts` |
| Numbers on staff pages equal the records behind them, also with thousands of rows. | `tests/management-records.test.ts`, `tests/management-volume.test.ts` |

## Roles and privacy

| Rule | Guard |
| --- | --- |
| Each role sees only its own data. The server and database decide, not the page. | `tests/academic.test.ts`, `tests/auth-roles.test.ts` |
| The Program Coordinator has the Dean's loading and delivery work, without student results. | `tests/access.test.ts` |
| A verified System Admin can open any role's account and do that role's work. Each action is checked and recorded. Learner attempts made this way are labelled and never count as results. | `tests/support-delivery.test.ts`, `tests/browser/account-support.spec.ts` |
| Answer keys stay private until a student has submitted. Pulse never answers an assessment. | `tests/assessment-answer-review.test.ts`, `tests/browser/assessment-attempts.spec.ts` |
| A reload returns to the same view after checking the account again. It never repeats a save, a submission, an opening or an AI request. | `tests/workspace-view-state.test.ts`, `tests/browser/layout-reload.spec.ts` |
| Real class lists, course loads, syllabus files and keys are never committed or deployed. | `tests/private-files.test.ts`, `tests/deployment-control.test.ts` |

## Teaching and assessments

| Rule | Guard |
| --- | --- |
| Teaching materials come before the assessments that cover them, in Drafting, Stream and the student view. | `tests/instructor-courses.test.ts`, `tests/browser/student-block-delivery.spec.ts` |
| An assessment is written from the saved teaching material of its own topic. | `tests/topic-generation.test.ts`, `tests/generation-harness.test.ts` |
| An assessment has 3 to 200 questions everywhere: drafting, editing, submitting and marking. | `tests/assessment-length.test.ts` |
| AI work stays a draft until the instructor checks it. Changed items need checking again. | `tests/class-items.test.ts`, `tests/content-change.test.ts` |
| Every section and question shows its source passage, or says that none is recorded. Students never see the source button. | `tests/draft-source-passages.test.ts`, `tests/browser/citation-repair.spec.ts` |
| Changing an item keeps up to three earlier versions. Published copies hold none. | `tests/item-versions.test.ts` |
| Practice explains its answers, cites the reading and never repeats official questions. | `tests/practice-source.test.ts` |
| Pending, missing and zero scores are three different things on every page. | `tests/monitoring.test.ts` |
| A missing button says why it is missing and what to do next. | `tests/drafting-reason.test.ts` |

## AI providers

| Rule | Guard |
| --- | --- |
| AI runs only through providers the account connects itself. Nothing runs on the device, and no shared key exists. | `tests/legacy-local-model-cleanup.test.ts`, `scripts/check-deployment.ts` |
| An account keeps up to 10 keys per provider, with one in use. A failing key is named. Nothing switches key or model by itself. | `tests/provider-store.test.ts`, `tests/browser/provider-connection.spec.ts` |
| Each failure says its cause: key, model, busy minute, daily limit, filter or connection. | `tests/gemini.test.ts`, `tests/anthropic.test.ts`, `tests/providers.test.ts` |
| A stopped run keeps the finished drafts. The same button continues with what is missing. | `tests/topic-generation.test.ts`, `tests/browser/generate-drafts.spec.ts` |
| "Works with AI" is claimed only after a real provider wrote the content and it was reopened with its sources. | `tests/prove-generation.test.ts` |

## Pulse and the interface

| Rule | Guard |
| --- | --- |
| Pulse stays at the bottom right while a page scrolls. It moves aside only for a control that cannot be scrolled out from under it. | `tests/browser/pulse.spec.ts` |
| Pulse changes class records only through a card whose button the person presses. Typing or saying yes confirms nothing. | `tests/class-commands.test.ts`, `tests/browser/pulse-class-commands.spec.ts` |
| Pulse finds commands by fixed rules and asks when a class, item or date is unclear. | `tests/class-commands.test.ts` |
| No page repeats another page's sections. | `tests/browser/dashboard-navigation.spec.ts`, `tests/browser/instructor-updates.spec.ts` |
| An uploaded file is shown as the file itself. Text read from it is only the fallback. | `tests/browser/approved-syllabus-original.spec.ts`, `tests/browser/teaching-original-file.spec.ts` |

## Working on the project

| Rule | Guard |
| --- | --- |
| A small change runs `npm run test:related`. The full suite runs once for a group of changes, before its release. | `tests/related-tests.test.ts` |
| A change people can see carries its guide text and screenshots in the same commit. | `tests/docs-impact.test.ts`, `tests/docs-captures.test.ts` |
| A release contains only committed work of this project, never local edits. | `tests/deployment-control.test.ts` |
