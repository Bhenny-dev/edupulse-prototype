# EduPulse decisions: required memory for every edit

**Mandatory.** Read this whole page before every edit, and record every edit under [Recent changes](#recent-changes) in the same commit. The commit hook refuses an edit that is not recorded.

The tables hold the rules that must stay true. Each rule names what guards it: a test, or a database rule (a migration). A rule without a working guard does not count, so a fix and its guard are made together.

- **Add or change a rule** only when the owner decides something that must stay true. Write one row with its guard. An ordinary edit gets one line under Recent changes, not a row.
- **A problem that comes back** means its guard missed a way to cause it. Find every way to write that data, put the rule where all of them pass (usually the database), and test each one.
- **Never** weaken or delete a guard to make a change pass. Ask the owner when a request goes against a rule.
- `npm run check:decision-log` refuses a rule whose guard file is missing, more than 30 recent changes, and a page longer than 20 KB. Paths start at `edupulse-app/`; `db:` is a file in `supabase/migrations/`.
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
| There is one system: `main` in the project folder, on GitHub and in production. Work is done on `main`, then pushed and released. No branch and no separate copy holds work; a checkout made only for a check is removed right after it. | `tests/decision-log.test.ts`, `tests/deployment-control.test.ts` |
| A small change runs `npm run test:related`. The full suite runs once for a group of changes, before its release. | `tests/related-tests.test.ts` |
| Guides and pictures are paused since 2 January 2027, until the owner says the system is finished. Nobody writes, captures or restores them before that. | `tests/docs-pause.test.ts` |
| A release contains only committed work of this project, never local edits. | `tests/deployment-control.test.ts` |

## Recent changes

One line for each edit, newest first: what changed, why, and how it was checked. Before you edit a file, look here for what was changed in the same place, and keep it working. When there are more than 30 lines, move the oldest to `feature-documentation/archive/decisions-recent.md`.

- 2027-01-02: Release of the shared look, the thin scrollbars, the pause of guides and the one-system rule recorded (T28.41, live in `2497878f`). No rule changed. Found while checking: the start page downloads the PDF library (backlog 25).
- 2027-01-02: In a narrow top bar the search box gives way first, then the role name, so a menu name is never covered (`src/index.css`, `Layout.jsx`). "Student" in the System Admin menu was cut off on a laptop. `tests/browser/layout-reload.spec.ts`.
- 2027-01-02: No separate copies, by the owner's decision: all work is done on `main` in the project folder, then pushed and released. The hook refuses a commit on another branch or in another copy (`scripts/docs-check.mjs`). `tests/decision-log.test.ts`.
- 2027-01-02: Scrollbars are thin and light on every page, in both themes (`src/index.css`), by the owner's wish. Checked in Chromium on Settings, Schedule and Syllabus: 10 px wide, no sideways scrolling, and the breadcrumb stays aligned.
- 2027-01-02: One shared look on every page: the breadcrumb starts at the page column (`--page-width`, `--page-gutter` in `src/index.css`), dark-mode buttons and upload areas have a quiet outline (`--accent-border`), due dates and Draft badges are readable, and the Dean's breadcrumb says All courses. `tests/browser/layout-feedback.spec.ts`.
- 2027-01-02: Guides and pictures are paused and removed until the system is finished, by the owner's decision: the screens still change, and each round costs many tokens. A capture build refuses to start. The removed files are in Git at `dc028df7`. `tests/docs-pause.test.ts`.
- 2027-01-02: The last 105 student and 2 instructor clashes were solved in the live records, by the owner's decision, also in the two protected instructors' courses; printed hours and uploaded files stayed. A recount shows 0 clashes. After a roster correction, check that all blocks of a course have the same `TeachingSyllabusID`, or the course shows twice.
- 2027-01-02: Release of the clean-up recorded (T28.40, live in `dc028df7`). No rule changed.
- 2027-01-02: `decisions.md` is mandatory again for every edit, by the owner's decision: read first, one line per edit, refused by the hook without it. Claude loads it in every session through `CLAUDE.md`. `tests/decision-log.test.ts`.
- 2027-01-02: Unit tests run without internet (`scripts/test.mjs`), because a slow search index made three drafting tests fail. All 157 files pass.
- 2027-01-02: Unused code, one-time population scripts and 1,099 old record files removed. Running such a script again could write class hours around the schedule rule. `npm run verify` and the hosted tests pass.
- 2027-01-02: Rules cut to one page, history moved to the archive, and `npm run test:related` added, so that a small edit takes minutes. `tests/related-tests.test.ts`.
- 2027-01-02: The database refuses two classes at the same time for a student, a block or an instructor; 55 generated class hours were moved and 2 printed ones restored (T28.39, live in `1f4ca75c`). The clash had returned because the earlier rule covered only new instructor clashes. `tests/student-timetable.test.ts`.
- 2027-01-02: The Pulse icon stays at the bottom right while a page scrolls (`src/components/pulse/`, live in `1f4ca75c`). `tests/browser/pulse.spec.ts`.
- 2027-01-02: "Harder" is checked against the earlier answer, a full title names its item, and a question about numbers gets totals (T28.36 to T28.38, live in `684a94ee`).
