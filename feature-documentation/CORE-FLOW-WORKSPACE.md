# Core flow workspace: Dean and Program Coordinator, Instructor, Student

One shared plan for the core academic flow of EduPulse:
**Dean / Program Coordinator -> Instructor -> Student -> monitoring.**
Everyone who works on this flow (Claude, Codex, the owner) reads this file first, works one goal at a
time and updates the task rows and the log **in the same commit** as the work.

4 December: Dean and Program Coordinator Home Course loading header cleanup is **Complete**. Both role captures verify Excel upload is the sole header action, with row Actions still available. Catalog controls remain on Course. See [Manual 46](system-manual/46-course-load-workspace/README.md).

4 December: The isolated [CIT Weeks 1 and 2 demo](system-manual/56-academic-population/cit-week-demo.md) is **Complete**. It uses reviewed AY 2025–2026 outlines as labelled historical references for a 2026–2027 sample. The local smoke check covers source links, completion and scored practice. The production academic data is unchanged.

- Owner request: 18 November 2026. The owner's original wording governs; the refined prompt the owner
  supplied with it is used where it states the same goal more precisely.
- Live site: https://edupulse-prototype.vercel.app (a push to `main` does not deploy; see [Vercel](backend-system/vercel.md)).
- Production database: Supabase project `xyziepdkdvvuhgkymooo`, linked in `edupulse-app/supabase/.temp`.

## How work moves

| Stage | Meaning | Evidence in the task row |
|---|---|---|
| Draft | Task and acceptance written, nothing built | none |
| Build | Being implemented | files being changed |
| Complete | Code done; its own unit and browser tests pass | test names |
| Tested | The release gate passes on the exact commit | gate run |
| Ready | Pushed to `main`, migration applied to production, deployment live | commit, migration, deploy check |

| Current checkpoint | Scope | Evidence | Stage |
| --- | --- | --- | --- |
| Management Home term projection | Read one term for Dean, Program Coordinator, and verified Admin support. Preserve legacy roster and catalog relationships, Excel review and read-only history. | `tests/management-home.test.ts`, `tests/browser/dean-records.spec.ts`, and the shared management support scene. Opened live in Switch View on 29 December 2026: 30 loads, each with status 200 ([closing record](backend-system/performance-audit.md#closing-record)). | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

1. One goal at a time. A goal is Ready only when every task in it is Ready; then push, migrate and
   start the next goal.
2. Keep what works. Read the feature's manual, walkthrough and ADRs before changing it
   ([AGENTS.md](../AGENTS.md)); a missing backend operation is unfinished work, never a reason to
   remove an interface.
3. A task row moves only with evidence: a test name, a command run, a commit or a migration version.
   A button, a preview or a toast is not evidence.
4. Anything found broken or missing while working is added as a task (or to the backlog) instead of
   being fixed silently in another goal.

### Release gate (run from `edupulse-app`)

1. `npm run verify` (docs check, lint, typecheck, unit and integration tests, build,
   deployment check).
2. `VERCEL=1 npm test` (hosted mode turns every request into a guest).
3. The browser specs of the touched screens with one worker
   (`npx playwright test <spec> --workers=1`); compare failures with the known list in
   [.claude/CLAUDE.md](../.claude/CLAUDE.md) before blaming a change.
4. Migrations: the PGlite tests apply the same SQL file; production gets
   `npx supabase db push --linked`, then `npx supabase migration list --linked` must show the version
   on the remote side.
5. Deployment: the GitHub status of the pushed commit reports the Vercel deployment as successful and
   the live bundle contains the new screen text.

## Performance checkpoint

| Task | Stage | Evidence |
| --- | --- | --- |
| Trace authenticated startup and stop obsolete reads during account switches | Complete | [Performance audit](backend-system/performance-audit.md), ordinary/delegated cancellation regression in `tests/pulse-context.test.ts` and 18 focused Admin browser checks. |
| Revalidate a clean owner workspace by revision on manual refresh | Complete | Four Settings browser checks cover ordinary and delegated desktop/phone flows. Matching revision omits the document. |
| Compute staff load delivery without repeated institution-size scans | Complete | Four delivery oversight tests and four management capture scenes passed. [Synthetic benchmark](backend-system/performance-audit.md#staff-delivery-calculation). |
| Replace broad Home and selected class retrieval with scoped projections | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) | [Role and contract matrix](backend-system/performance-audit.md#proposed-demand-driven-contracts). Built as term, class and page reads: migrations `20261227064700` and `20261228130000`, `management-home.test.ts` and the [closing record](backend-system/performance-audit.md#closing-record). |

### Private data

The official samples in `C:\Users\Benny\OneDrive\Documents\EduPulse\` (`Class List`, `Course Load`,
`Syllabi`) contain real names and student numbers. Never commit them or copy their rows into
fixtures. Tests build synthetic files; checks against the originals run only on this machine and
skip when the folder is absent.

### Seeded data and exclusions

The owner keeps Marielle Angela Fianza-Buya and Rogelio L. Guisdan out of seeding: their courses
(WMADE 4, WMADE 3, and their IT 204 blocks B and D) stay untouched so the owner can try the Course Load
and Class List uploads on them. `scripts/seed-courseware-pack.ts` refuses those two accounts unless
`--include-protected-owner` is passed.

- Sharmaine Pangcog (current semester, six blocks of 35 demonstration students, seeded earlier): IT 204
  has the 18-week courseware pack (`Coursewares\IT204_...`, 36 drafts, 145 questions); IT 103 and
  GE ELEC-IT have no pack. Everything is a draft: nothing is delivered, no scores or access are written.
- The other seven instructors have only 2nd Semester 2025-2026 loads on record, so no current course
  exists to seed for them.
- The two WMADE 3 class lists (sections 4 and 5, 20 and 29 students) still upload: the blocks A and B
  exist on Guisdan's load with no students, every listed student has an active account and none is in
  WMADE 3 yet; the Dean's matching picks section 4 -> block B and section 5 -> block A.
- The WMADE 3 pack (`Coursewares\WMADE3_...`) is staged only: its assessments use about 15 other part
  layouts that the reader does not support yet, and its only course is Guisdan's. WMADE 4 is not used.

## Owner requirements

Dean and Program Coordinator
- **R-D1** Upload the course load that defines each instructor's load, and upload student lists that
  fill the block sections. (Owner: complete.)
- **R-D2** Monitor each instructor's uploaded syllabus, the course outline per week and topic, and the
  courseware delivered. (Owner: not sure.)
- **R-D3** Changing the instructor of a block keeps its courseware: the new instructor continues the
  delivery and can add and attach files; the records belong to the new instructor and are revoked from
  the former one. The former instructor keeps a copy of the syllabus on their syllabus page but can no
  longer open the course block, so scores and courseware cannot be touched by mistake.
- **R-D4** See student progress from material access and assessment scores: an overall summary and a
  breakdown per topic and per material, in modals, popovers or sections of one page. (Owner: not done.)

Instructor
- **R-I1** Receive the course loads from the Dean or Program Coordinator.
- **R-I2** Upload the syllabus on the course once; it applies to every block section of that course.
- **R-I3** Delivery follows each block's scheduled days and times from the course load; each week shows
  the hours and meeting days available, so topics, materials and assessments fit.
- **R-I4** Create or attach any file as teaching material or assessment.
- **R-I5** Answer their own assessments.
- **R-I6** Generation is optional. Teaching materials are generated from the references section
  (retrieved by PostgreSQL full-text and deterministic keyword matching) and from attached files
  (text extracted without on-device models, original kept as the true copy). Image-only or textless
  PDFs require a searchable copy. Asked where content came from, the chat opens the extracted file at
  the exact section, highlighted, with the original attached. It warns about insufficient context but
  never fails indefinitely: when the instructor confirms, it generates from the context available, and
  for cited sources it cannot reach it suggests links to open, or extracts them (noise removed) into
  the reference's attachments.
- **R-I7** Assessment generation uses only the materials that come before the assessment (all of them,
  extracted on the backend for fast generation), produces at least 50 complete items (question,
  options, explanation) and can elaborate an explanation on request.
- **R-I8** Delivery is set automatically on the block schedule for old and new courseware; editing one
  material or assessment changes only that item, and automatic placement continues for new items.
- **R-I9** Monitor student performance overall, per topic, per item, per student and per course, with
  few clicks (modals).

Student
- **R-S1** Receive the courses they are added to by the instructor or the Dean; open the delivered
  courseware.
- **R-S2** A horizontal progress bar on each course card and on the learning materials.
- **R-S3** Practice quizzes from past or finished quizzes; mock quizzes from advanced reading materials
  (unavailable when there are none).
- **R-S4** A dashboard of their own performance from material access and assessments.
- **R-S5** Assessments allow 1 to 3 attempts, set by the instructor.
- **R-S6** Reminders: blue (delivered assessment, gentle), orange (3 days before the due date),
  red (due date missed).

Chat (Pulse)
- **R-C1** Understands misspellings, synonyms and composed requests, and picks the right path
  (system only, conversational, research, reference, reasoning).
- **R-C2** Knows the components, fields, pages, roles, data and files, and fills the right fields when
  it generates.
- **R-C3** Official teaching materials and assessments use the references section, never Wikipedia or
  other unreliable sources.
- **R-C4** Recognizes the official Class List, Course Load and Syllabus formats on upload and starts the
  matching import. Class lists and course loads use supported spreadsheets; syllabus and reference
  PDFs must contain selectable/searchable text. Image-only files are refused with a clear correction.

## Audit (18 November 2026, commit `d94a52e0`)

Functional: works and is covered by tests. Partial: exists but incomplete or unverified. Missing: not
in the code.

| Req | Today | Evidence | Goal |
|---|---|---|---|
| R-D1 loads | Functional | Load import with block sections (`97405adc`), `tests/load-block-sections.test.ts`; migration `20261118090000` applied in production | - |
| R-D1 lists | Partial (G1 in progress) | Class lists accepted `.csv,.xlsx,.pdf,.docx,.txt`; the official `.xls` (BIFF8 compound file) was not read. The list names sections `WMADE 3 - 4`, the load names the same block `WMADE 3 B`. Every listed student must already have an account (`register_instructor_class`) | G1 |
| R-D2 | Partial | Instructor cards open `DeanCourseInspection` (syllabus, blocks, weekly outline with items); no planned, scheduled or delivered counts per block | G7 |
| R-D3 | Functional, verify | `20261117104340_instructor_load_continuity.sql`, `tests/load-handover.test.ts` (block handover copies teaching, keeps scores, access and schedules); former instructor's syllabus copy not checked in the browser | G8 |
| R-D4 | Partial | `StudentMonitoring.jsx`, `MonitoringAnalytics.jsx`, `TopicMastery.jsx`; per-material and per-item drill-down unverified | G7 |
| R-I1 | Functional | Course cards from loads (`InstructorCourses.jsx`, `utils/instructorCourses.ts`) | - |
| R-I2 | Partial, verify | Syllabus kept per course; blocks listed under the course (`CourseBlockSections.jsx`) | G2 |
| R-I3 | Partial | Delivery window editor preset from load days and time (`blockDelivery.ts`); saved only by hand; no weekly contact hours from actual meetings, no check against the outline's hours | G2 |
| R-I4 | Functional, verify | `TopicContentForm.jsx`, `TeachingAttachments.jsx`, `AssessmentEditor.jsx`, original file viewer | G3 |
| R-I5 | Missing | No instructor test attempt | G4 |
| R-I6 | Partial | Hosted generation, text extraction without on-device models, PostgreSQL full-text/keyword retrieval, `SourcePassageInspector.jsx`, reference intake; coverage warning with "generate anyway", highlighted citation in the original and link suggestions unverified | G9 |
| R-I7 | Missing | Generated assessments allow 3 to 5 questions (`server/contracts.ts`, `courseContentGenerator.js`) | G10 |
| R-I8 | Partial | Publications carry delivery windows (`deliveryState`); automatic placement and isolated edits unverified | G3 |
| R-I9 | Partial | `AcademicPerformance.jsx`, `AttemptReview.jsx`, `ScoringSheet.jsx`, `TopicMastery.jsx`; item analysis and course drill-down unverified | G7 |
| R-S1 | Functional, verify | Enrollment through instructor class lists; `StudentCourses.jsx` | G1 |
| R-S2 | Missing | No progress element in `StudentCourses.jsx` (material opens are already stored) | G5 |
| R-S3 | Partial | 3 to 5 question practice quiz from a delivered reading (`server/domains/practice.ts`, `StudentPractice.jsx`); none from finished quizzes; no advanced-reading marker | G6 |
| R-S4 | Partial, verify | `Performance.jsx`, dashboard reminders | G5 |
| R-S5 | Functional, verify | Instructor sets 1 to 3 attempts and a time limit in `DeliverySettings.jsx` (`assessmentPolicy.maxAttempts`, 1 to 3 in `server/workspace.ts`); the database enforces it (`20261028130100_assessment_workflows.sql`, `tests/baseline-workflows.test.ts` "timed attempts"); students see allowed attempts and "Start next allowed attempt" (`AcademicLibrary.jsx`) | G4 |
| R-S6 | Partial | Dashboard "Pulse Reminders" lists unopened materials and unanswered assessments without due-date colours | G5 |
| R-C1, R-C2 | Partial | Goal routing (`agents/requestGoal.ts`), list edits (`requestFrame.ts`, `itemEdits.ts`) | G11 |
| R-C3 | Partial, verify | RAG over the library and references; web only on explicit research requests (`systemChatPolicy.ts`) | G9 |
| R-C4 | Partial | Excel course-load and class-list imports are implemented; searchable-text syllabus/reference intake is retained. Image-only and textless files are refused; no on-device OCR. Review the active formats against the Dean and Instructor routes | G1, G11, G9 |

## Goals and tasks

### G1. Official class lists fill block sections (R-D1, R-S1, R-C4)

The Dean or Program Coordinator uploads the registrar's class lists; each lands in its course-load
block, and the listed students get the course.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T1.1 | Read legacy `.xls` workbooks in the browser (`src/utils/xlsWorkbook.ts`): compound file, BIFF8 shared strings split across CONTINUE records, labels, numbers, RK and MULRK, formula strings. `readGrid` uses it, so every spreadsheet import (student directory, course loads, class lists) takes `.xls` | `tests/xls-workbook.test.ts` (mini stream and regular sectors, CONTINUE split switching to UTF-16, rich and phonetic strings, damaged files); local-only test reads both official class lists (20 and 29 students, every declared row) | Ready |
| T1.2 | Recognize the official Class List report (`src/utils/classListReport.ts`): course code, registrar section, title, units, faculty, term, schedule, students (name, sex, student number, program, status), declared count | `tests/class-list-report.test.ts`; a declared count that differs from the rows read, and students without a number, are reported | Ready |
| T1.3 | Match a class list to its course-load block: course and term must agree; faculty surname, first meeting day and start time, and room rank the blocks; a tie is left to the Dean. `sectionOf` also reads `WMADE 3 - 4` | `tests/class-list-report.test.ts`: `WMADE 3 - 4` (Mon and Tue 07:30, A322) goes to `WMADE 3 B` (MT 7:30 - 10:00), `WMADE 3 - 5` (02:00 pm) to `WMADE 3 A`, on the official files too | Ready |
| T1.4 | Dean Courses page: "Upload class lists" takes several files and previews each one's proposed block (with the reasons), its registered students, those without an EduPulse account and those not enrolled; the block can be changed; Confirm adds the registered students with `block.add` (a block known only from the teaching-load rows is saved with its printed schedule) | `tests/browser/class-lists.spec.ts` (desktop and mobile): two lists land on IT 202 A and B; uploading the same list again adds nobody twice; a non-list file and a course without a load explain themselves | Ready |
| T1.5 | The instructor's class list uploader reads `.xls` with the same reader, keeps enrolled students, leaves the block to the instructor and warns when the file is for another course | `tests/browser/class-lists.spec.ts` (instructor case) | Ready |
| T1.6 | A student added from a class list gets the course | `tests/load-block-sections.test.ts`: after the Dean's `block.add`, the students are enrolled in the block as soon as the instructor's syllabus for that term is saved, and a student sees only their own enrollment | Ready |

Design rule confirmed by T1.6: a student reaches a course through the instructor's course, which exists once the
instructor has a syllabus for it in that term (`project_workspace`). Until then the class list waits on the block,
visible to the Dean and the instructor.

### G2. Syllabus and weekly schedule per block (R-I2, R-I3)

The course load gives each block its meeting days and time; the Dean's term calendar gives the first day of
classes. Together they date every teaching week, so courseware opens on class days without the instructor
typing dates; an instructor can still save other dates for a block.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T2.1 | Meeting calendar per block from the load's days and time and the term calendar: each week's meetings and contact hours (MT 7:30 - 10:00 is 2 meetings, 5 hours); `src/utils/blockCalendar.ts` and the same rule in the database (`default_block_window`). Course-load review, manual loads and new blocks accept up to three meeting days | `tests/block-calendar.test.ts` (TTH, MT, lecture plus laboratory slots, afternoon times, classes starting mid-week) | Ready |
| T2.2 | Block sections show each block's weekly contact hours and warn when the term's scheduled hours fall short of the syllabus's "No. of Hours"; topics are never dropped. The official syllabi print a total ("No. of Hours: 90 Hours") and no weekly hours, so the check is per term | `tests/block-calendar.test.ts` (`termHours`); `tests/browser/term-calendar.spec.ts` | Ready |
| T2.3 | One syllabus per course serves all its blocks; blocks keep their own schedules | `tests/browser/term-calendar.spec.ts`: IT 102's one syllabus serves BSIT-1A (saved dates) and BSIT-1B (class schedule) | Ready |
| T2.4 | A block without saved dates opens each week at its first class meeting with no manual save; a block the instructor customized keeps its dates; publishing no longer needs a saved schedule once the term calendar exists | `tests/term-calendar-delivery.test.ts`: refused before the calendar, week 1 open at Monday 7:30 Manila time, week 10 scheduled, a saved schedule replaces the default; `tests/browser/block-delivery.spec.ts` unchanged | Ready |
| T2.5 | The Dean or Program Coordinator records when classes start and how many teaching weeks the semester has (Dean Courses, "Set classes start"; command `term.calendar`; migration `20261119010000_term_calendar_default_delivery.sql`) | `tests/term-calendar-delivery.test.ts` (validation, roles, instructor read); `tests/browser/term-calendar.spec.ts` | Ready |

### G3. Courseware delivery lifecycle (R-I8, R-I4)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T3.1 | A new material or assessment is placed on each block's schedule for its week | `tests/term-calendar-delivery.test.ts`: the same lessons open Monday 7:30 for block A and Tuesday 2:00 PM for block B; `tests/block-calendar.test.ts` (`weekDeliveries`) | Ready |
| T3.2 | Editing one item creates a new version of that item only; other items' schedules and student records stay | `tests/term-calendar-delivery.test.ts`: a revised lesson keeps its publication and gets a new version, the other lesson is unchanged and the student's reading record stays | Ready |
| T3.3 | Instructor sees each item's state per block: draft, scheduled, open, closed (Weeks and topics: "Delivery: A open since ..., B opens ..."; "Opens when delivered" for a checked draft) | `tests/browser/term-calendar.spec.ts` (the weeks view line for BSIT-1A and BSIT-1B) | Ready |
| T3.4 | Any file type can be attached as material or assessment and opened as the original. Add teaching material and Add assessment already take any file up to 4 MB; "Attach teaching file" (a material read from the file) now takes every format the server reads: PDF, Word, PowerPoint, Excel, CSV, HTML, text and Markdown (`src/utils/teachingSources.ts`) | `tests/teaching-source-types.test.ts` (each offered type is one the extractor reads); `tests/browser/teaching-original-file.spec.ts` (PowerPoint, PDF, Word and pictures shown as themselves, other files downloadable) | Ready |

### G4. Assessment attempts and instructor test attempts (R-S5, R-I5)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T4.1 | Attempts already exist (1 to 3 in Delivery settings, enforced by the database): the student sees the allowed count and "Start next allowed attempt" only while attempts remain | `tests/baseline-workflows.test.ts` ("timed attempts": a third start is refused with code 22023); `tests/browser/assessment-attempts.spec.ts` (student with 2 attempts: no restart after the second) | Ready |
| T4.2 | Show which attempt counts (the database's scoring rule: the latest submitted attempt) to the student and the instructor: the student's result reads "Attempt 2 of 2. No attempts left." or "Your latest attempt is the one recorded."; Delivery settings says the latest submitted attempt is the one recorded in performance | `tests/browser/assessment-attempts.spec.ts` | Ready |
| T4.3 | Instructor "Test attempt" on any assessment in Weeks and topics: answered like a student, marked with the answer key in the browser (`src/utils/assessmentTrial.ts`), written questions left unmarked, nothing sent or saved | `tests/assessment-trial.test.ts`; `tests/browser/assessment-attempts.spec.ts` (no workspace or academic command is sent) | Ready |
| T4.4 | A verified Admin in the selected Student view can start and submit an assessment as an attributed demonstration, then see its saved score and answer review. Feedback is available only for the same Admin's test attempt; objective keys display after submission, and the written answer plus published marking guide display while its score remains pending | `tests/student-learning.test.ts` (SQL delegation, actor/subject/test checks); `tests/browser/student-learning.spec.ts` (saved matching pairs, objective score/key and written pending guide on desktop and phone) | Ready (`9812c89e`; migration applied; deployment `dpl_FvVikaX79xkqcYwbbVYXtn5BYkmU` READY; canonical alias HTTP 200) |

### G5. Student progress and reminders (R-S2, R-S4, R-S6)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T5.1 | Course card progress bar: completed materials and answered assessments over delivered items (`src/components/academic/studentProgress.ts` `courseProgress`), with a text label such as "2 of 4 items done", also in the opened course | `tests/student-progress.test.ts`; `tests/browser/student-progress.spec.ts` | Ready |
| T5.2 | The passive material bar tracks the furthest point reached in Document. Closing midway saves partial progress. Reaching the end marks the material Done and updates the course and week counts. | `tests/browser/monitoring.spec.ts` (partial progress, close, reopen, reload without replay, completion), `tests/block-delivery.test.ts` (monotonic, versioned and scoped persistence), desktop and phone captures in Manual 37 | Ready |
| T5.3 | Reminder states in Asia/Manila days, on the server's clock (`serverNow` in the academic read, kept as `clockOffset`): blue (delivered, more than 3 days left or no due date), orange (3 days or less), red (due date missed), done; most urgent first on the dashboard and in notifications | Unit tests at the 3-day, due-moment and Manila-midnight boundaries; `tests/browser/student-progress.spec.ts` (a device 10 days behind the server) | Ready |
| T5.4 | The student performance page shows access and scores per course and topic (already built: By Topic, Learning Materials and Assessment Scores views) | `tests/browser/role-restoration.spec.ts` (student pages) | Ready |

- 2026-11-28: Replaced student reading confirmation buttons with passive scroll progress. The saved percentage follows the current published version and is reflected in class monitoring. Native SQL and reader reload checks cover the new path. Reader measurements account for the dialog's opening animation.

### G6. Practice and mock quizzes (R-S3)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T6.1 | Practice quiz from a finished quiz: new questions on the same topics, never the official items or the keys of open assessments. Students pick a quiz they submitted (Practice Assessments, "Practice from a finished quiz"); the API (`practice` `generate` with `source:'assessment'`, `finishedQuizSource` in `server/domains/practice.ts`) writes from the teaching the quiz covers (`coverage.materialIds`, else its week and topic) that the student can still read, names the quiz's topic labels and refuses a draft that repeats an official question. Migration `20261127090000` adds `source_kind` and lets a submitted quiz seed practice after its block window closes; closed teaching stays closed | `practice-source.test.ts` (no item, option or key in the prompt; repeated item rejected; closed and uncovered teaching left out), `block-delivery.test.ts` (past-window quiz allowed only with your own attempt; a quiz is never reading), `student-learning.spec.ts` (submitted quizzes only, sent source, disabled with an explanation when none). Released: `54518a5e`, migration `20261127090000` applied and listed remotely, deployment `dpl_DUu4XdQqSoqkAYt4r4Jz3FkesV18` Ready on `edupulse-prototype.vercel.app` | Ready |
| T6.2 | Instructor marks materials as advanced reading; students take mock quizzes from them; the action explains itself and stays disabled when there are none. Instructors check "Advanced reading" when adding a teaching material or switch it on a draft in the reader (a delivered version needs a draft revision first); the flag travels in the published content (`content.advancedReading`). Students get "Mock quiz from advanced reading", listing only marked delivered reading; the API (`source:'advanced'`) and the database (migration `20261127100000`, `source_kind` `advanced`) both refuse unmarked reading. Ordinary reading practice stays as "Practice from a reading" | `student-learning.test.ts` (marked reading seeds a mock quiz, ordinary reading practice unchanged, an assessment is never advanced reading), `block-delivery.test.ts` (unmarked reading refused), `student-learning.spec.ts` and `instructor-courses.spec.ts` on desktop and phone; rendered student panels and instructor reader reviewed. Released: `e64b52a5` and `9f8930e6` (the switch now flips at once and reverts on a failed save), migration `20261127100000` applied and listed remotely, deployment `dpl_2sbFdxB4qbWuE7DVNNvk3FRzd4Mp` Ready on `edupulse-prototype.vercel.app` | Ready |

### G7. Performance monitoring (R-I9, R-D4, R-D2)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T7.1 | One set of calculations for instructor and Dean views: overall, course, block, student, topic, material, item. Item results come from `itemAnalysis` in `monitoringModel.ts` beside the existing course, block, student, topic and material calculations: each student's latest marked, student-recorded attempt on the current version; every question is one mark; awaiting-marking answers and Admin demonstrations are left out | `item-analysis.test.ts` | Ready (`4fde00a8`) |
| T7.2 | Instructor drill-down in modals: course, block, student or topic, item (percent correct per item). The block monitoring modal's Assessment Scores tab adds "Item analysis" (`ItemAnalysis.jsx`): choose a released assessment, see each question's topic, marked answers, correct count and percent, with questions below 50% named in text. Course, block, student and topic levels already existed | `monitoring.spec.ts` (every question listed; percent equals correct over marked on screen) on desktop and phone; rendered panel reviewed | Ready (`4fde00a8`) |
| T7.3 | Dean and Program Coordinator drill-down, read-only: overview, course, block, student, topic, material or item. The Dean's Performance page (course and block filters, Overview, By Topic, Learning Materials, Assessment Scores) now includes the same item analysis; students never see it. Owner decision: Performance is not in the Dean's navigation since the 22 November layout, so it opens by address or Pulse only | `monitoring.spec.ts` (Dean reads item analysis with no write; student page has none) | Ready (`4fde00a8`); placement waits for the owner |
| T7.4 | Per-instructor delivery uses the assigned teaching syllabus and the same saved windows and term-calendar defaults as the instructor. The course scan shows each block's students, planned and released weeks, delivered and scheduled weeks, unscheduled releases, next opening and prepared items. | `delivery-oversight.test.ts` checks distinct teaching copies, saved and default windows. `dean-management.spec.ts` verifies counted delivery and read-only inspection on desktop and phone. | Ready (`606da020`) |
| T7.5 | Dean and Program Coordinator start on instructor course loads. Assign or edit a course within the current academic term, check syllabus and delivery per instructor, and open the authorized course scan. Course, Instructors and Students link to the relevant workflows. | Both role tests in `dean-management.spec.ts` pass on desktop and phone, including explicit save, reload and course handover invalidation. The desktop and phone capture suites pass. | Ready (`606da020`); live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed |
| T7.6 | Verified Admin can open both management dashboards. Bounded reads preserve the selected role, reports and existing course-load actions. Reload and retry keep the account selected. | `support-delivery.test.ts`, `support-subject.test.ts`, desktop and phone `account-support.spec.ts` and production rollback probe | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T7.7 | Give Dean and Program Coordinator the five-page Home, Schedule, Syllabi & Delivery, Instructors and Students workspace. Home's Course loading table contains only courses with confirmed instructor loads for the selected term. Its first-load state is empty, and a reviewed Excel upload can create a missing course and assignment together after explicit confirmation; catalog controls remain on Course. Schedule aggregates the authorized term's instructor/block load records; Syllabi & Delivery groups courses by term and shows aggregate assessment participation, material access and combined progress. Instructor loading remains available from Home and Instructors. Keep verified Admin support access and reload restoration. | `dean-records.spec.ts` and `teaching-load.spec.ts` passed 26/26 desktop/mobile checks; targeted Home capture passed 18/18. T28.11 put every loading step on Home. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. The one-time reset of old records stays on the later list. | Ready |

- 2026-11-28: Recorded Admin role access as a standing requirement in AGENTS.md. A production read verified the account before the oversized academic request. The paged replacement was replayed inside a rollback-only probe for both management roles.
- 2026-11-30: T7.7 reached Ready after `npm run verify` passed all 603 tests, deployment checks passed, and the affected Dean/Coordinator browser coverage passed on desktop and mobile, including selected-term calendar reloads and verified Admin support reloads. Screenshot and guide updates remain deferred under the owner's paused documentation policy.
  - 2026-12-25: Correct Home to list confirmed instructor loads only. The first-load state and Excel-import path pass the focused desktop/mobile browser checks; Home screenshots and guides now show the empty state. Stage remains Build until the full release gate and the guarded production reset/deployment are complete.
  - 2026-12-25: Full `npm run verify` reached native tests but 7 unrelated filesystem-backed cases failed with PGlite `ENOSPC` while C: had about 3 MB free. The browser-focused course-load checks and all 18 targeted captures remain green. Release and production reset stay pending until free space allows a complete gate.


### G8. Instructor change continuity (R-D3)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T8.1 | After a handover the new instructor sees the courseware and can add files; the former instructor cannot open the block; scores and access are unchanged. Proven in the database: the replacement reads the copied publications, the transferred score, access, schedules and the inherited private file; the former instructor reads the block roster before the handover and neither the roster nor the transferred score after it | `load-handover.test.ts` (new before/after assertions for the former instructor); `instructor-handover.spec.ts` covers the Dean's assignment and removal in the browser | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T8.2 | The former instructor keeps a read-only copy of their syllabus on the Syllabus page. R-D3 asks only that they keep a copy and cannot open the block, so the copy stays editable (locking it would also lock an instructor who still teaches another block of that course); the replacement gets an independent copy marked `handedOverFrom` | `load-handover.test.ts` (syllabus `s1` stays in the former instructor's workspace) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T8.3 | Prevent overlapping instructor assignments, imports and transfers. Allow adjacent meetings and let management correct individual blocks. **Reopened as T28.39 on 2 January 2027:** students, blocks and the clashes that already existed were not covered. | `instructor-timetable.test.ts`, `class-schedule.test.ts` and `dean-block-sections.spec.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

### G9. Source-grounded material generation (R-I6, R-C3)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T9.1 | Generation reads only the course's references and attached files (extracted, chunked, indexed); the web only when asked. Topic generation already sent `research:'sources'` (outline rows with sections); rows without sections defaulted to `'auto'`, which researched the public web unless told not to. `buildCourseInput` now sends `'sources'` unless the request explicitly asks for the web (`explicitWebRequest`), honouring R-C3 | `courseware-research.test.ts` (no request and a teaching instruction stay on sources; an explicit internet request opens the web), `courseware.test.ts` (`'sources'` never calls web search) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); proven with Gemini 3.5 Flash-Lite on 29 December 2026, see T28.5 |
| T9.2 | Coverage check before generation names uncovered topics and offers "Attach more sources" and "Generate from what is available". When a topic has no readable reference (`SOURCE_REQUIRED`) or no matching saved passage (`SOURCE_NOT_READY`), the topic form now names the topic and the reason and offers both choices instead of a dead end (R-I6). "Attach more sources" closes the form at the course references; "Generate from what is available" retries with `allowLimitedSources` (contract, `aiClient.ts`, `courseware.ts`), and the draft carries a limited-sources warning and stays unpublished. The form's two checkboxes now sit beside their labels | `courseware.test.ts` (confirmed request drafts and warns; unconfirmed still refuses), `instructor-courses.spec.ts` (choice shown, no flag until asked, saved draft warns) on desktop and phone; rendered notice reviewed. Gate on the shared tree: 582 of 583 (the one failure is `academic-restoration.test.ts` account guidance, caused by Codex's uncommitted `guidance.js`), build passes | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); the refusal and both choices were seen with Gemini 3.5 Flash-Lite on 29 December 2026; a draft made with "Generate from what is available" was written with Gemini 3.5 Flash-Lite on 30 December 2026 |
| T9.3 | "Where is this from?" opens the extracted text at the cited passage, highlighted, with the original file. Built as `SourcePassageInspector` in the document viewer: select a generated passage, "Find source for selection" locates it in the retained sources (`syllabus-sources` `locate`), and the popover shows the quote, the source text with the match highlighted, and "Open retained copy". Its old spec (`outline-selection-context.spec.ts`) used the removed per-week Course page and fails on `main`; a replacement runs on the current class page | `instructor-courses.spec.ts` (quote bound to the request, highlighted match, retained original offered) on desktop and phone | Ready (`0cf8503f`, live in production `29374387`) |
| T9.4 | Unreachable cited sources: candidate links to open; on request the page text is extracted, cleaned and attached to that reference for review. A reference with no readable text (unreadable link, or catalog record only) gets "Find other pages" in its Syllabus sources menu: source operation `candidates` searches the public web for the title and authors (never Wikipedia, never the unreadable link) and lists up to five pages with Open and "Use this page"; `attach-link` downloads the chosen page, refuses catalog or search listings, and retains its extracted text under the same citation for review (the syllabus citation is unchanged) | `reference-discovery.test.ts` (fixed search and download: candidates filtered, listing refused, chosen page retained, reviewable and used as evidence), `instructor-courses.spec.ts` (menu, list, Use this page) on desktop and phone; rendered list reviewed | Ready (`d266b7ef`, live in production `29374387`) |
| T9.5 | Accept instructor-supplied source URLs, clean HTML publication text and show the verified reference quotation on each generated section. | `courseware.test.ts`, `draft-source-passages.test.ts`, desktop and phone source-passage captures | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); proven with Gemini 3.5 Flash-Lite on 29 December 2026, see T28.5 |
| T9.6 | Source dialogs identify the actual source type and recorded page/section. Built-in EduPulse product guidance is labelled general help and cannot be mistaken for an attached course reference. Generated section/item **Source passage** notes remain exact excerpts matched to the supplied reference or covered teaching file; no generic description stands in for a quotation | `instructor-courses.spec.ts` (account origin and section label; exact source passages); `system-search.spec.ts` (product guide is not course evidence); `draft-passages-scenes.ts` desktop/phone | Ready (`9812c89e`; deployment `dpl_FvVikaX79xkqcYwbbVYXtn5BYkmU` READY; canonical alias HTTP 200) |
| T9.7 | If a provider stream is empty or truncated, retry that generation part once with a compact instruction before treating it as failed. Keep contract repair bounded to its existing four attempts and do not retry unrelated provider errors. | `tests/ai.test.ts` (one compact retry, followed by the next part); stored-syllabus evaluation `2026-12-03-compactretry.json` (3/6 completed; retry rescued a dense truncated week; remaining quality limits recorded) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); real provider not proven, see T28.5 |
| T9.8 | Retire all on-device model inference: Ollama, browser generation, OCR, embeddings and semantic reranking. Keep account-connected hosted generation, deterministic text extraction, PostgreSQL full-text/keyword retrieval, exact source citations and the legacy-data boundary. Refuse image-only/textless files clearly; clear the former browser model cache. | `npm run verify` passed with the provider-retirement migration, cache cleanup, reference intake, keyword retrieval, image/PDF rejection and deploy-asset checks; the 22 December full browser gate passed 962 cases with 14 skips. Host-level Ollama and ignored model files remain because automatic review rejected their removal; no alternate deletion path was used. Commit `bf5fe664` is pushed and its sole pending migration was applied from a clean worktree. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T9.9 | **Generate drafts** for a week, or for every unfinished week, in Drafting and Stream; the topic form and Pulse use the same steps. Each topic's material is written from the outline topic and its matching reference passages, and saved before its assessment is written | `topic-generation.test.ts`, `generation-harness.test.ts`, `generate-drafts.spec.ts`, `pulse-research.spec.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); proven with Gemini 3.5 Flash-Lite on 30 December 2026 |
| T9.10 | Finished weeks are read-only in the interface and the database, so later drafts stay consistent with what was taught | `finished-weeks.test.ts`, `finished-week-lock.test.ts`, `finished-weeks.spec.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

### G10. Assessment generation from preceding materials (R-I7)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T10.1 | Collect every material before the assessment (by week and order) from stored extracted text. Built in G24: a topic assessment reads the teaching text and saved uploads of the materials it covers (since the previous assessment, or every material in the topic for an overall assessment), in teaching order | `courseware-plan.test.ts`, `instructor-courses.spec.ts` (G24 cases) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed). The owner decided on 29 December 2026: an assessment covers its own topic only |
| T10.2 | Generate 50 or more multiple-choice items in validated batches: four options, one correct, explanation, topic and source; duplicates removed; partial results kept on failure. The publish projection refused assessments outside 3 to 5 questions, so even courseware-pack drafts (one question per marking point) could not be published: migration `20261127120000` raises the bound to 3 to 200 and the editor's add-question cap matches. Topic AI assessments take "Number of questions" (default 50, up to 200) and are built in checked batches of up to 10 (`questionCount` in the contract, prompt and `repairDraft`); each batch is told the existing stems, duplicate stems are dropped, ids are renumbered, and a failed batch keeps the items already checked with a warning naming how many were made | `student-learning.test.ts` (50 items publish with keys private, 201 refused; fails without the migration), `courseware-plan.test.ts` (exact count in the prompt, 10 validated, 11 refused, single assessments keep 3 to 5), `instructor-courses.spec.ts` (12 requested gives batches 10 and 3 with 12 unique ids; a failed batch keeps 10 with the warning) on desktop and phone | Ready (`29374387`, live in production `29374387`); proven with Gemini 3.5 Flash-Lite on 30 December 2026: 50 of 50 questions with a source passage |
| T10.3 | Pulse offers an explanation-only preview in the saved draft assessment editor. The request can name a question or use the selected explanation field. Applying or saving the proposed wording retains the question, choices, key and format-specific fields | `item-edits.test.ts` covers the named item, selected field, repair, and a matching item in a 60-question assessment. The desktop and phone capture suites exercise the current instructor assessment editor | Ready (`606da020`) |
| T10.4 | Bring the covered teaching passage, filename or section into each generated question and show field-level progress for instructor edits. | `instructor-courses.spec.ts`, `draft-source-passages.test.ts`, desktop and phone assessment captures | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); proven with Gemini 3.5 Flash-Lite on 29 December 2026, see T28.5 |
| T10.5 | Read the covered materials in full. Only the first 18,000 characters reached the model before; long materials are now divided into windows and the questions are spread over them. One bad question no longer discards its batch | `generation-harness.test.ts`, `topic-generation.test.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); real provider not proven, see T28.5 |

### G11. Pulse and the official documents (R-C1, R-C2, R-C4)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T11.1 | Pulse reads the registrar `.xls` on the device. Dean and Program Coordinator views review the same matched block import as Course and explicitly confirm `block.add`. Instructors choose an assigned block for the report's course and term, then confirm append registration by active student number. The class-list review reopens after the authorized role and subject resolve, and asks for the files again | `class-list-report.test.ts` covers routing and registrar statuses. `class-lists.spec.ts` covers management, instructor, reload and revoked Admin support with a synthetic 2,100-student directory | Ready (`606da020`) |
| T11.2 | An instructor's PDF or DOCX syllabus with an upload request or no message offers **Review in the approved syllabus intake**. Each card hands its original file to **My Syllabus** in the same tab and account view. The instructor checks the outline, attests to the approved copy and explicitly saves | `class-list-report.test.ts` covers syllabus intent. `approved-syllabus.spec.ts` verifies same-filename files, handoff, reload and explicit saving | Ready (`606da020`) |
| T11.3 | Misspelled or composed requests for these actions reach the same actions. `agents/typos.ts` corrects a short vocabulary of action words (register, upload, import, approved, syllabus, class, list, roster, students, section) before the Operator reads intent: one edit for words of 5 to 7 letters, two from 8, and only a swap of two letters for 4-letter words, so "lost" stays; words that start with a vocabulary word are kept. Searches and account requests keep the original spelling | `class-list-report.test.ts` ("registr this class lsit" plans what "register this class list" plans; "uplaod my aproved sylabus" offers the intake; real words kept) | Ready (`606da020`) |
| T11.4 | Drag Pulse onto an editable syllabus section and ask it to generate all fields. Keep generation within the dropped section and discard model changes to unrelated syllabus sections. Explicit whole-syllabus wording broadens the scope | `component-scope.test.ts`; `pulse-components.spec.ts` (actual desktop and phone drag, all five editable Course Outline controls, unrelated-field preservation and explicit whole-syllabus request) | Ready (`e65b6a3a`) |

### G12. End-to-end scenarios

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T12.1 | Load, class list, syllabus, delivery, student opens a material and takes an assessment, instructor and Dean monitoring show it | `tests/load-block-sections.test.ts` joins the saved Dean course load and confirmed class-list membership to the instructor's approved syllabus, checked weekly material/assessment, scheduled publication, student reading/score, and instructor/Dean readback. `tests/harness-delivery.test.ts` and `tests/courseware-plan.test.ts` separately verify provider-backed generation persistence and material-source context. Focused integrated scenario passes; full release gates still pending. | Complete |
| T12.2 | A student cannot read another student's scores; a former instructor cannot read the block; answer keys stay hidden before release. `assessment-answer-review.test.ts` now enrolls a classmate in the same block: the learner reads their own attempt, the classmate reads none of it and cannot open its review, published copies carry no keys, and an assessment scheduled for later is neither readable nor startable until the same start succeeds once it is released. The former instructor case is `load-handover.test.ts` (G8: after the handover the block roster and the transferred scores are not readable, the syllabus is kept) | `assessment-answer-review.test.ts`, `load-handover.test.ts` | Ready (`606da020`) |

## Backlog

- Students on an uploaded class list who have no EduPulse account yet are enrolled automatically when
  their account is created (today: upload the same list again).
- Students see a course they are listed in before the instructor's syllabus exists, marked as waiting for
  the syllabus (today the course appears with the syllabus; see the G1 design rule).
- The instructor's class list upload sets aside listed students who have no account instead of refusing
  the whole list (the Dean's upload already does).

## Log

- 2027-01-02: T28.39 is **Verified locally** (`DEC-20270102-007`). One rule on the class records stops a student, a full section name or an instructor from having two classes at once. One migration. The correction of the live records is rehearsed and waits for the release.
- 2027-01-02: T28.39 added as **Draft** (`DEC-20270102-007`). The owner reported that students and instructors again have two classes at the same time. The live records and the cause are in the row. Nothing is built yet.
- 2027-01-02: T28.38 reached **Complete** (`DEC-20270102-004`). A harder question whose right answer stays the same is asked for once more, and the preview says so when it still is the same. The full title of an item settles which one a command means. No migration.
- 2027-01-02: T28.37 reached **Complete** (`DEC-20270102-003`). "How many are the students and instructors?" is answered with the totals the role may see. T28.34 had only sent the question to the right records. No migration.
- 2027-01-02: T28.36 reached **Complete** (`DEC-20270102-002`). "Correct question 5" is carried out instead of answered with a question, and a deadline before the week opens is named in Pulse and in **Set delivery**. No migration.
- 2027-01-02: T28.33 to T28.35 are **Ready**: commit `df0db943` is live as `dpl_EuEtXbC93VigxuoHW6ybeYthvF4Q`; no migration was pending. Before that, `npm run verify` and the hosted-mode tests passed (159 test files each, 0 failed), and the affected browser tests passed on desktop and phone (123 each for T28.33, 104 and 1 skipped each for T28.34, 50 each for T28.35). Opened as an instructor, the new version answered a question about the numbers of students and instructors from the account's own records, but without the totals; T28.37 corrects that.
- 2027-01-02: T28.35 reached **Complete** (`DEC-20270102-001`). The AI is told what a harder and an easier question are, because a small model otherwise only rewords it. No migration.
- 2027-01-01: T28.34 reached **Complete** (`DEC-20270101-008`). The live check of stage 5 in a class with 17 blocks found four flaws in Pulse: card titles in dark mode, long choices, repeated opening times, and a question about numbers that got an unrelated answer. No migration.
- 2027-01-01: T28.33 reached **Complete** (`DEC-20270101-007`). The live check of stage 4 showed that a save by button uploads the whole workspace, which a slow connection does not finish in time. Such a save now sends only the changed items. No migration: the server has accepted partial saves since 28 December 2026.
- 2027-01-01: Stage 5 of G28 is live. Commit `b4c3754a` is **Ready** on production as `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`; no migration was pending. Before that, `npm run verify` and the hosted-mode tests passed, and the full browser suite (1,166 tests, 1,088 of them against the built app) gave 1,137 passed and 15 skipped at first; the other 14 had met a slow internet connection, an outdated test or the settings of that run, and passed when repeated. The class page and Pulse of the trial instructor open signed in; Pulse answered where a live question comes from, and prepared a delivery, an announcement and a new week, which were canceled. T28.24 to T28.29 are **Ready**. T28.30, the live run, is left.
- 2027-01-01: T28.29 reached **Complete** (`DEC-20270101-006`). The fourteen sentences of Manual 09 are one browser test: a new week is generated, checked, delivered, hidden, dated, rewritten, extended, corrected and traced to its source from the chat alone. All tasks of stage 5 are built; the release and gate 5 follow. No migration.
- 2027-01-01: T28.28 reached **Complete** (`DEC-20270101-005`). Pulse answers where a question or section comes from out of the saved record, also in a view-only semester and beside open edits. No migration.
- 2027-01-01: T28.27 reached **Complete** (`DEC-20270101-004`). The chat changes, adds, removes and rewrites content through the same comparison as Change with AI. "Regenerate … with 20 questions" is understood. A request goes on while the panel is closed, and stops when its card or Pulse goes away. No migration.
- 2027-01-01: T28.26 reached **Complete** (`DEC-20270101-003`). The class commands run through the same functions as the buttons of the class page. Typing "yes" never confirms a card. A card keeps its state when the panel is closed and opened again. Two details beyond the plan: a view-only semester is named, and "Generate week 2" without a course now asks which class. No migration.
- 2027-01-01: T28.25 reached **Complete** (`DEC-20270101-002`). The reader follows the order and the words of the plan, with these differences. The words that an announcement or a new week will save are cut off before the other commands are tried, so "Announce … that the quiz is hidden" stays an announcement. "Deliver … on January 12" answers that the release date is set first. A course that is not the instructor's is named. An hour without AM or PM is asked for. "Make it shorter" without an item stays on the path of the open editor. "Hide the answers of the quiz" and "Remove week 3" are not commands. No migration.
- 2027-01-01: T28.24 reached **Complete** (`DEC-20270101-001`). Pulse reads the courses of an instructor from the confirmed loads of the chosen semester, not only from the curriculum list, and knows which class is open. A loaded course without an approved syllabus still offers the syllabus that matches its semester. No migration.
- 2026-12-30: Stage 4 of G28 is live. Commit `6a4efa34` is **Ready** on production as `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`; no migration was pending. Before that, `npm run verify` and the hosted-mode tests passed, and the full browser suite gave 1,119 passed and 15 skipped; 2 tests ran out of time and then passed 6 of 6 times each when run again on their own. The Home of the System Admin, the Home of the trial instructor and that instructor's Drafting tab open signed in; the changes with a real provider (gate 4) are recorded separately. T28.18 to T28.23 and T28.32 are **Ready**. Stage 5 starts now.
- 2026-12-30: T28.32 reached **Complete** (`DEC-20261230-019`). A provider that is overloaded for a moment no longer ends a draft at the first try, and an assessment that still ends early says how many questions it has. No migration.
- 2026-12-30: T28.23 reached **Complete** (`DEC-20261230-012`). Change with AI can add questions or sections and write a whole item again. New questions always go at the end and never repeat the saved ones. One addition to the plan: when no matching reference is found for a rewritten lesson, the dialog offers "Generate from what is available", as Generate drafts does. No migration.
- 2026-12-30: T28.22 reached **Complete** (`DEC-20261230-011`). An instructor can correct, reword, make harder or easier, or remove chosen questions and sections, see each one before and after with its source, and save it as a draft. Details the plan left open: in a finished week or a view-only semester the menu does not list it, and the dialog gives the reason when opened by address; a quiz without readable teaching material is changed with a note that it has no source; the assessment editor gained "Cancel edits", because a change by AI waits for open edits. No migration.
- 2026-12-30: T28.21 reached **Complete** (`DEC-20261230-010`). The operator route can change or add named items with the teaching material or the references as grounding, and returns the passage of each changed item. The button that uses it follows in T28.22. No migration.
- 2026-12-30: T28.20 reached **Complete** (`DEC-20261230-009`). AI edits accept assessments of up to 200 questions and lessons of up to 100 sections. Found on the way: questions from the courseware packs carry the format names `true_false` and `multiple_choice`, which the strict edit contract refused, so Pulse could not edit any of them. It accepts them now. No migration.
- 2026-12-30: T28.19 reached **Complete** (`DEC-20261230-008`). Up to three earlier versions of an item are kept beside it and can be read and restored. Restoring keeps the item's dates, limits and files, and keeps the replaced text as a version. The AI changes that create versions follow in T28.22 and T28.23. No migration.
- 2026-12-30: T28.18 reached **Complete** (`DEC-20261230-007`). The buttons of the class use one module of item actions, which the chat uses from T28.26 on. One behaviour changed as planned: saving only an opening or due date no longer returns a checked assessment to draft; before, that happened when the assessment had no limits yet. No migration.
- 2026-12-30: T28.31 is **Ready**: commit `8c77a439` is live as `dpl_Aq1gzpykgRLiFwnNPvSXtspSGJ29`. Before the release, `npm run verify`, the hosted-mode tests and 108 browser tests around drafting, keys and the chat passed. Then two weeks of a trial instructor's class were drafted on the live site with Gemini 3.5 Flash-Lite. Week 17, from an added web page: a lesson of 5 sections, 4 with a source passage; a question led to its lesson passage and on to the page behind it. Its assessment has 10 of the 50 questions, because Google answered the second batch with a server error; T28.32 corrects how that is handled and reported. Week 16, without a usable reference: the draft stopped with "Needs a reference", and "Generate from what is available" wrote the lesson and 50 questions, all 50 with a source passage. After a reload the assessment opened with the same sources. The four drafts are not checked and not delivered.
- 2026-12-30: T28.31 was added and reached **Complete** (`DEC-20261230-006`). The live check of stage 3 asked Gemini 3.5 Flash-Lite for one lesson from a web page that uses many quotation marks. The server log showed four replies that ended properly but were not valid JSON. The Gemini request, the only one left that used the LangChain package, never asked Google for JSON and ignored why Google stopped. `server/gemini.ts` replaces it. No migration.
- 2026-12-30: Stage 3 of G28 is live. Commit `22bed307` is **Ready** on production as `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`; no migration was pending. Before that, `npm run verify` and the hosted-mode tests passed, and the full browser suite gave 1,103 passed, 15 skipped, 0 failed. Signed in, the Home of the System Admin, the Dean, the Program Coordinator and an instructor opened, and the four loading buttons stand on the Home of the Dean and the Program Coordinator. The Student view stayed closed, because it holds the private work of a real person. In an instructor's class without references, Generate drafts answered "Needs a reference", Add a reference read a web page and marked it "Added by you, not in the approved syllabus file", and the draft that followed did not finish: Gemini's replies could not be read as JSON four times in a row. T28.31 corrects that. T28.10 to T28.17 and T7.7 are **Ready**. Stage 4 starts now.
- 2026-12-30: T28.17 reached **Complete** (`DEC-20261230-005`). Every practice set EduPulse writes now explains its answers and cites the teaching material. A reply that is incomplete, cites text that is not there or repeats a question is asked for once more, then nothing is saved. A browser test shows that a failed request keeps the chosen quiz and that a reload opens the saved set without a second request. Picture 06 of Manual 41 still showed the old phone top bar and was replaced. No migration.
- 2026-12-30: T28.16 reached **Complete** (`DEC-20261230-004`). The source of every AI-made section and question opens in a dialog, and Escape closes only that dialog. Found and fixed on the way: after closing a dialog that lay over another one, focus could land on the wrong control, because the page below is still hidden for some frames; the dialog now waits up to half a second for the control that opened it (`ModalLayer.jsx`). In the slide view, Space now presses the focused button instead of moving to the next slide. No migration.
- 2026-12-30: T28.15 reached **Complete** (`DEC-20261230-003`). Two simplifications to the plan. The line has its own button only for a missing AI key ("Choose a saved key" and "AI settings"), because "Upload approved syllabus", "Add teaching week" and the term choice already stand beside it. The Generate drafts button of a week stays when only the key is missing; the dialog it opens then says so and stays closed for starting. No migration.
- 2026-12-30: T28.14 reached **Complete** (`DEC-20261230-002`). An instructor can add a link or a file as a reference in the class, also when the syllabus lists none. One addition to the plan: "Remove added reference" in the menu of an added entry. No migration.
- 2026-12-30: T28.13 reached **Complete** (`DEC-20261230-001`). After a syllabus upload the page reads the references itself and says how many can be read, which are book listings and which could not be opened. The unit test has its own file, `tests/reference-reading.test.ts`, instead of `syllabus-sources`. No migration.
- 2026-12-29: T28.12 reached **Complete** (`DEC-20261229-016`). Instructor and student Home name the classes of the other open semester and show them with one click. The records of every semester were already loaded, so there is no new read. No migration.
- 2026-12-29: T28.11 reached **Complete** (`DEC-20261229-015`). The Dean and the Program Coordinator can start all three loading steps from Home: the course load, the first day of classes and the class lists. Before the first load, the class-list button is off and says why, and the empty table lists the three steps in order. "All courses" opens the full course catalog, which no menu listed. No migration.
- 2026-12-29: T28.10 reached **Complete** (`DEC-20261229-014`). Submitting, answering and marking accept 3 to 200 questions, the same range that drafting and the editor use; before, the server stopped at five. The scenario test now submits and marks 50 questions and reads one score as instructor, student and Dean, which closes K10. No migration.
- 2026-12-29: Stage 2 of G28 is live. Commit `fdee6811` is **Ready** on production as `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. Its one migration, `20261230090000_multiple_provider_connections.sql`, was applied just before, after the dry run listed only that file. Before that, `npm run verify` and the hosted-mode tests passed (149 test files, 0 failed), and the full browser suite gave 1,053 passed, 15 skipped and 2 failed, where both failures were timing faults of the tests: the Pulse drag in `retained-sources.spec.ts` measured a page that still scrolled and passes since `fdee6811`, and the practice session in `student-learning.spec.ts` passed three of three times alone. Signed in, the Homes of the System Admin, the Dean, the Program Coordinator and one instructor open. Settings lists the two keys saved before this release, each with its last use. Switching to the other key in Settings stayed after a reload, and one click in the chat switched back. The Student view was not opened, because it would show a real student's private work. T28.6 to T28.9 are **Ready**. Left for the owner, who alone enters keys: add a second key with a name and account, switch between the two in Settings and in the chat, and find both after signing out and in. Stage 3 starts now.
- 2026-12-29: Gate 1 (T28.5) passed on the live site with a real provider, Gemini 3.5 Flash-Lite, at the owner's request (`DEC-20261229-012`). One material (11 of 17 sections with a source passage) and one assessment (10 of 10 questions) were written, saved as drafts and reopened with their sources. Before that, two topics were refused with "Not enough source context", correctly: their readable references were index pages or covered another subject. After the matching StatTrek lesson was attached under the StatTrek entry the syllabus already lists, the first try passed. One request met a temporary error at Google and passed when repeated. The owner also asked to finish all remaining tasks without waiting for the clicks of each gate; the builder now does the gate checks where possible and lists what only the owner can check.
- 2026-12-29: T28.9 reached **Complete** (`DEC-20261229-011`). The chat's model button lists the saved keys and switches with one click. When a key fails, the chat, its drafting card and the Generate dialog name it, offer another saved key and then continue with what is still missing. Additions to the plan: the list opens inside the error, Pulse's drafting card has it too, the button says "Choose a saved key" when none is in use, and the saved list opens without asking the provider. Synthetic keys only; no AI request was sent. Gate 2 is next: it releases T28.6 to T28.9 together with the migration of T28.6.
- 2026-12-29: T28.8 reached **Complete** (`DEC-20261229-010`). Settings lists the saved keys with their name, account, last use and last problem. One click switches, and a menu renames, changes the model, replaces, checks or disconnects one key. Pasting a key no longer connects by itself. Additions to the plan: "Change workspace", "Change account ID" and the word "Choose" on the provider cards. Synthetic keys only; no AI request was sent.
- 2026-12-29: T28.7 reached **Complete** (`DEC-20261229-009`). The server adds, names, switches, replaces and disconnects single keys, notes when each one last worked or failed, and names a failing key. Four additions to the plan: the model list of a key that is not in use can be read, the health reply names the key in use, the workspaces of one named key can be listed, and a signed-in account's key is no longer copied into a device cookie. Synthetic keys only; Settings shows the list with T28.8.
- 2026-12-29: T28.6 reached **Complete** (`DEC-20261229-008`). One account can hold several keys of one provider, and a long model list fits again. Two additions to the plan: an AI request reads only the key in use, so more keys do not make it slower, and until T28.7 a new key still takes the place of the provider's earlier one. The migration is not applied yet; it goes out with gate 2.
- 2026-12-29: Stage 1 of G28 is live. Commit `f61f7905` is **Ready** on production as `dpl_2cctpH2UBNhowka9FqrWWunWJ6gD`, without a migration. Before that, `npm run verify` and the hosted-mode tests passed (149 test files, 0 failed), and the full browser suite gave 1,031 passed, 15 skipped, 0 failed. The home page and the health address answer 200. Signed in, the Homes of System Admin, Dean, Program Coordinator and Instructor open with their records and without console errors. The Student view was not opened, because the live site has no test student and a real student's records are private. T28.1 to T28.3 are **Ready**. T28.4 stays at **Build** and is **not proven**: the owner's Claude key works, but its account has no API credit, so two real runs stopped at the first request with `PROVIDER_CREDITS`. Nothing was spent. Gate 1 (T28.5) waits for credit. The owner asked to carry on, so stage 2 starts now; its tasks T28.6 to T28.9 send no paid request.
- 2026-12-29: T28.4 is at **Build** (`DEC-20261229-007`). `npm run ai:prove` drafts one synthetic topic through the app's own code, reads it again and checks its sources. A stand-in for Claude proves the command itself. No key is connected, so the real run is not proven and no money was spent. One addition to the plan: a run that returns fewer than the 10 questions asked for does not pass.
- 2026-12-29: T28.3 reached **Complete** (`DEC-20261229-006`). Generate drafts names the model and about what the run costs, with a link to the real costs. Two corrections to the plan: the dialog reads the AI status itself, because Home does not, and on phones the longer text has its own row. No AI request was made.
- 2026-12-29: T28.2 reached **Complete** (`DEC-20261229-005`). Claude requests leave room for thinking, and every failure names its cause. Two additions to the plan: a full context window counts as a cut-off answer, and the chat also names a declined request. Checked with synthetic replies only; it goes live with the rest of stage 1.
- 2026-12-29: T28.1 reached **Complete** (`DEC-20261229-004`). 56 released rows now say Ready with their commit and deployment. 37 rows of G14 to G27 name no test or migration, so they keep Complete, Tested or Verified locally, although their work is live too. Ten rows that depend on AI say that a real provider is not proven yet.
- 2026-12-29: G28 now uses Claude instead of Gemini, as the owner asked (`DEC-20261229-003`). T28.2 to T28.5, the key examples and the cost section changed. The order, the gates and the owner's other answers stay. Nothing was built and no AI request was made.
- 2026-12-29: Goal G28 added as **Draft** after the owner approved its plan (`DEC-20261229-002`). Its 30 tasks lead to a complete run of the core flow on the live site with a real AI key. Planning only read code and documents; nothing was built, migrated or deployed.
- 2026-12-28: T9.9, T9.10 and T10.5 reached **Complete**. Commit `a92ab338` is Ready on production with its migration applied. The live instructor pages show **Generate drafts** on Stream and in Drafting, and finished weeks are read-only. Generation with a real provider was not run on production.
- 2026-12-22: T9.8 and T27.3 reached **Tested** after `npm run verify`, the complete 976-case browser gate (962 passed, 14 skipped) and six current retained-source snapshots passed. The 11 changed images were opened and their hashes recorded. Commit `bf5fe664` is pushed and its sole migration was applied from a clean worktree. T27.6's later production deployment and Ready verification are recorded below.
- 2026-12-22: T27.6 reached **Complete** after the remote `main` archive for `e06dc3415dbd1f5079d4256c76451e30886d7534` deployed as `dpl_4eU5NHmVSRE1fKuQQkbwH9gsDqmY` and Vercel reported **Ready**. The canonical production home and health endpoint both returned HTTP 200; health reports `provider: none`, `ready: false`, so no live hosted provider is connected.
- 2026-12-16: T27.9 is verified on desktop and phone. The source-basis popover now offers **Update source basis** when a new passage is selected, while keeping the previous quote/result bound until the user updates it. The four focused browser specs passed 17/17 in each viewport; the targeted snapshot run passed 8/8 and its 16 changed screenshots were opened and hash-recorded. `npm run docs:check` passed. The separate full browser gate remains red.
- 2026-12-13: Added the G12.1 cross-flow persistence regression. It verifies the assigned course and confirmed roster become an instructor course after syllabus save, then follows checked teaching and assessment through scheduled delivery, student reading/score, and instructor/Dean readback. Synthetic content is used in this database scenario; provider and source-grounding behavior is covered separately. The focused integration test passed.
- 2026-12-03: Student and instructor Stream announcements now use one shared card renderer. The card retains author/date, placement, body and links, while instructor post actions remain instructor-only. Both role captures are refreshed; no data or authorization behavior changed.
- 2026-11-18: workspace created from the owner's request and the audit above. Production migrations up
  to `20261118090000` are applied (`npx supabase migration list --linked`).
- 2026-11-18: audit correction. R-S5 was marked Missing because a search pattern did not cover
  `assessmentPolicy.maxAttempts`; attempts 1 to 3 exist and are enforced. G4 now verifies them.
- 2026-11-18: G1 built (T1.1 to T1.6 Complete). Both official class lists are read in full and land on
  their teaching-load blocks; no migration needed.
- 2026-11-19: G1 Tested and pushed as `edbe7f13`: `npm run verify` 497 of 497, `VERCEL=1 npm test` 497 of
  497, browser specs class-lists, dean-block-sections, dean-management, dean-records, course-semesters
  and historical-loads on desktop and mobile (`automatic-records` 18/19/33 fail on `6d872a35` too).
  Not yet Ready: Vercel created no build for `6d872a35` or `edbe7f13` (last build `d94a52e0`,
  13:13 UTC on 18 November) and the live bundle does not contain "Upload class lists"; the owner checks
  the Vercel dashboard.
- 2026-11-19: G2 built (T2.1 to T2.5 Complete): the Dean records when classes start, and blocks
  without saved dates open each week at their first class meeting.
- 2026-11-19: G2 Tested and pushed as `b841dbce`: `npm run verify` 503 of 503, `VERCEL=1 npm test` 503 of
  503, browser specs term-calendar, block-delivery, dean-management and dean-records on desktop and
  mobile (56 passed; `courseware-unified` fails on `d94a52e0` too). Migration
  `20261119010000_term_calendar_default_delivery` applied with `npx supabase db push --linked`.
  Not yet Ready for the same reason as G1: no Vercel build since `d94a52e0`.
- 2026-11-19: Owner correction: schedule editors use Monday-Saturday, one or two checked days (M, T, W, Th, F, S). Shared day picker used by document review, manual loads and block creation. Calendar regression covers TTh and Saturday; original imported source facts are preserved. The 1 December correction below expands the picker limit to three.
- 2026-11-19: G3 Tested: `npm run verify` 505 of 505, `VERCEL=1 npm test` 505 of 505, browser specs
  term-calendar, block-delivery and teaching-original-file on desktop and mobile (22 passed).
  `outline-sources.spec.ts` (5 tests, desktop and mobile) fails on clean `main` too: its fixture course
  `retained-course` is not in the instructor's teaching load. No migration.
- 2026-11-19: Courseware packs. `scripts/lib/courseware-pack.ts` reads a pack folder of weekly PDFs (teaching
  material, assessment, instructor key, source register) and `scripts/seed-courseware-pack.ts` adds the weeks
  a course lacks as drafts (dry run, `--check-transaction` rollback, `--apply`; private evidence under `.data`).
  A written part worth several points becomes one question per marking point, because every question is
  worth one mark. Tests: `tests/courseware-pack.test.ts` (invented sample pack, plus the real IT 204 pack when
  it is present), `tests/browser/courseware-pack.spec.ts`. Applied to Pangcog IT 204: revision 18 to 19, 18
  materials and 18 assessments (145 questions) as drafts; enrollments (210), publications (0), attempts (0)
  and the Guisdan and Fianza-Buya workspaces are unchanged.
- 2026-11-19: Blockers found. GitHub Actions cannot run for any recent commit ("The job was not started because
  your account is locked due to a billing issue"), and Vercel has not built a commit after `d94a52e0`. The
  owner checks both dashboards; G1 to G3 stay Tested, not Ready, until a build reports success.
- 2026-11-19: G4 Tested: `npm run verify` 521 of 521, `VERCEL=1 npm test` 521 of 521, browser specs
  assessment-attempts (new), student-block-delivery and pipeline-progress on desktop and mobile (all pass).
  In `baseline-workflows.spec.ts` line 29 (Dean course loading, no "Released course" field) and line 47
  (assessment builder, no `data-content-id`) fail the same way on `d94a52e0`, before today's work, and
  line 54 is the documented Pulse failure. No migration.
- 2026-11-19: G4 pushed as `72c97eea`.
- 2026-11-19: G5 Tested: `npm run verify` 528 of 528, `VERCEL=1 npm test` 528 of 528, browser specs
  student-progress (new), assessment-attempts, student-block-delivery and role-restoration on desktop and
  mobile. Two role-restoration tests (instructor pages, student "assigned units") fail the same way on
  `72c97eea`. The academic read now returns `serverNow`; no migration.
- 2026-11-22: The Classroom-style UI redesign (U1 to U5: `e69758bb`, `cf7ad117`, `618f3283`, `83608e8d`) was
  reverted at the owner's request. The signed-in pages for every role are back to the `7c548a38` interface.
  The owner will decide the next UI change from that baseline. No migration.
- 2026-11-22: Owner request: within each role, no page repeats another page's sections, and the Dashboard
  no longer previews or links to other pages. Dean and Program Coordinator: the Dashboard is the oversight
  page (syllabus stations, released courseware, syllabus and delivery table, alerts, recent activity);
  `/monitor` redirects to it, its Student Oversight tab and the class-list columns are removed (Students and
  Course pages hold them), and the preview persona uses the same view with the sample Dean records.
  Instructor: the Dashboard keeps recent course activity (getting started in the preview); course counts stay
  on Course, students and scores on Student Monitoring. Student: the Dashboard keeps reminders, upcoming
  activities, the block and material sources; course cards stay in My Courses, scores and trends in
  Performance. Documentation captures under `tests/snapshots` still visit `/monitor` tabs; they are updated
  when the owner resumes the documentation policy. No migration.
- 2026-11-23: Owner request: course loads are uploaded from the College's Excel schedule
  (`CIT-TENTATIVE-SCHEDULE-FOR-First-Semester-S.Y-2026-2027.xlsx`), not from PDF or picture scans. Course >
  "Upload course load (Excel)" reads every sheet on the device (`utils/loadWorkbook.ts`): the faculty-load
  sheet (instructor name row, then SC_ID, Descriptive Title, Hour, Day, Room, Block, Units, Hours and a totals
  row) becomes the existing teaching-load review, and the block timetable sheet checks each block, year and
  schedule. BLOCK A-1 is block A of a Year 1 course, BLOCK 2-E block E of Year 2, BLOCK A&B-1 a shared class.
  The review shows sheet and row, the year level, source checks (a timetable block printed twice, a printed
  total that disagrees with its rows, schedules that differ from the timetable, a block listed under two
  instructors) and the timetable classes that no instructor in the file teaches. A PDF on the course-load
  button is refused; Pulse also reads an attached Excel schedule. Tested: `npm run verify` 536 of 536,
  `VERCEL=1 npm test` 536 of 536, teaching-load, load-field-edit (its Days step now uses the picker; it
  failed on `0cb7fd7c` too), course-semesters and dean-management on desktop; `dean-management:116` fails
  the same way on `fe8ca171`. No migration.


## 23 November 2026 - Supporting UI specification ownership

See versions/supporting-ui-qa-2026-11-23.md for the independent QA matrix and Claude handoffs. Codex supporting changes: student course table with home-block context, no standalone Dean Students station (authorized class-directory links retained), presentation-only Pulse suppression during the actual unanswered student assessment reader, a named Next action for accessible same-course reader items, and neutral Recorded sources wording. Do not turn these UI changes into new enrollment, source processing, scoring, submission, release or academic approval implementations. Schema-limited MCQ options and the audited baseline three-source cap must be resolved with their connected backend, not cosmetic controls. Never claim fixture verification proves real learner achievement or server-side integrity.

## 23 November 2026 - Claude: connected items from the supporting specification

- K6 / G1 four sources: a Pulse message carries up to four files (`MAX_CHAT_SOURCES` in `server/contracts.ts`, saved conversations, chat body limit 400 kB). Each file is read on its own; an unreadable file is named with its reason and the readable ones stay attached. `tests/chat-sources.test.ts`, `tests/browser/pulse-components.spec.ts`.
- I3 immediate answer review: migration `20261123090000_assessment_answer_review.sql` adds `edupulse_attempt_feedback(attempt)`. Only the student who submitted the attempt reads each question's result, the key and the instructor's explanation (taken from the saved item only when it is the version answered). Nothing is released while a later attempt is open and still submittable; an unmarked written response stays "awaiting review"; a revised assessment says the review is no longer available. Academic operation `feedback` (students only, never a support view), `AnswerReview.jsx` under the saved score. Delivery settings tells the instructor that with more than one attempt students see the answers before retaking (the conflict is surfaced, not decided). `tests/assessment-answer-review.test.ts`, `tests/browser/assessment-attempts.spec.ts`.
- Checked, unchanged: N2 draft continuation is on main (`9115b147`, `tests/editable-syllabus.test.ts`); answer keys and explanations are stripped from student copies in the database, so Pulse has no route to them.
- Still open from the handoff: K4 reassignment conflicts, K8 more than four MCQ options (schema), K10 essay review flow, K11 file submissions, K12 radar semantics (owner decision), K13 history.
- Released: `b0d6fafc` pushed to main; migration `20261123090000` applied with `npx supabase db push --linked` (listed on both sides); production deployment `dpl_4UpdpZjKyDtJBVKn7ibTgkwuLZw7` Ready on `edupulse-prototype.vercel.app` (remote `npm run verify` passed). The production API recognizes the `feedback` operation (a guest is refused with 403, an unknown operation with 400).


## 23 November 2026 - Student classroom phase

Owner now requests student Home course cards, Join Class, published announcements, weekly topics/material-associated assessments, own Scores and a read-only published outline. This supersedes the earlier table-only Home interpretation; My Courses retains its secondary table. Codex owns Student UI; Claude owns Instructor UI and concurrent class-code/announcement backend. See versions/student-ui-2026-11-23.md for the audit matrix, test evidence and dependencies. Do not regress backend membership uniqueness, publication visibility, student-owned answer review or pending manual scores. Never turn an unavailable student draft/upload API into a fake saved draft or successful file submission.

## 24 November 2026 - Claude: instructor class space (G13)

Owner request (23 November): a Classroom-style layout for instructors first, keeping the top bar; Dashboard becomes Home; Create class for instructors and Join class for students (Codex builds the student side on this backend); topics collapse with their teaching materials, assessments and announcements; People is the Class List; Marks are Scores; provider links (Drive, Docs, Slides, Sheets, Forms, YouTube, web pages) instead of new editors. The earlier left-rail redesign, reverted on 22 November at the owner's request, is not reused.

### G13. Instructor class space

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T13.1 | Home for instructors and students in the top bar and in Pulse (Dean, Program Coordinator and System Admin keep Dashboard). Instructor Home (`classroom/InstructorHome.jsx`) has one card per assigned course with its blocks, student counts and syllabus status, and Create class. The Course station reopens the class last opened in the tab, otherwise Home | `tests/browser/instructor-classroom.spec.ts` (desktop and mobile), `tests/operator.test.ts`, the updated instructor specs | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.2 | Class space (`courseware/InstructorCourses.jsx`): banner with code, title, term, blocks and syllabus status; tabs Announcements, Teaching Materials & Assessments, Class List, Scores; Syllabus and Block sections as class actions. Old `?view=` links and `week`, `item`, `publication`, `add` links open the right tab; an unknown course says so with Back to Home | instructor-classroom spec; block-delivery, instructor-courses, courseware-pack, term-calendar, syllabus-repository, supporting-spec, approved-syllabus-original | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.3 | Class codes, migration `20261123120000_class_codes_and_announcements.sql`: one code per block section, 7 characters without I, L, O, 0 or 1; create, replace, turn off; a block the load does not list yet is added as Add block section already allows. A student looks a code up, then joins through `register_instructor_class`, as the Dean's `block.add` does: never moved from another block of the course, at most 35, joins logged for the Class List. Academic operations `class-code` (instructor) and `class-join` (student); support views cannot use either | `tests/class-codes.test.ts` (PGlite), `tests/classroom-commands.test.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.4 | A join changes the instructor's workspace revision. A newer copy that differs only in the class lists now merges into pending edits and into confirmed commits (`utils/workspaceRoster.ts`, `WorkspaceContext.jsx`) instead of a save conflict; any other change still raises the conflict | `tests/classroom-utils.test.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.5 | Weeks collapse and expand (Expand all, Collapse all, kept for the tab); each week counts its teaching materials, assessments and announcements and lists the announcements filed under it; a linked week is always shown | instructor-classroom spec | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.6 | Announcements (`classroom/ClassStream.jsx`): post, edit, delete; all block sections or one; optional week; up to 10 links. Students read those of their own enrolled block (`edupulse_class_announcements`), none while suspended | PGlite announcement test, instructor-classroom spec | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.7 | Class List per block: the existing roster (suspend, remove, add students) once the course exists, the confirmed class list before; the block's code and who joined with it. Scores per block with the existing assessment score view (EduPulse scores, not official grades) | instructor-classroom spec | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.8 | Provider links on drafts, link materials and announcements: recognized providers, Open with the provider, a privacy-enhanced YouTube player on request (CSP `frame-src` allows `www.youtube-nocookie.com`). The instructor handover copies file paths only, and the Dean's course inspection keeps links | `tests/classroom-utils.test.ts`, PGlite patch assertions, instructor-classroom spec | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.9 | Make **Join Class** visible on Student Home with or without classes. A student can look up and confirm an instructor’s code. Verified Admin · Student support can confirm class membership for the named student through the audited gateway. Reload restores the dialog after verification and clears typed codes. | `tests/browser/student-classroom.spec.ts` covers own-account confirmation and verified support restoration. Commit `a71bdb71` reached Ready on the production alias. | Ready |

Not done, and why:
- Google Drive Picker needs a Google Cloud project with an OAuth client ID, an API key, the `drive.file` scope and the College's approval. Until then instructors paste share links; nothing claims a Drive connection.
- Student Monitoring still shows the same per-block rosters and scores as the Class List and Scores tabs; a next step can make it open the class tabs instead of its own window.
- Reordering topics, sub-topics below week, topic and item, and files on announcements (files stay with teaching materials).

Failures seen while checking that do not come from this change (same on HEAD `e1a75166`, or they need pages that no longer exist for signed-in instructors): `pulse-navigation.spec.ts:4` (Pulse stays open after an account view switch, identical on HEAD), the support case of `dashboard-readonly.spec.ts` (no `.support-view-banner` exists in the app), the five `approved-syllabus.spec.ts` intake tests (the signed-in Course page has had no Upload syllabi link), `dashboard-navigation.spec.ts` 18 and 40 and the instructor `workspace-cache.spec.ts` tests (the old `[data-course]` and `[data-content-id]` lists), and `dean-records` and `layout-feedback` as already listed in `.claude/CLAUDE.md`.

- 2026-11-24: G13 built. Also fixed: the preview student Home used `BookOpen` without importing it, so its sources card crashed (present on HEAD).
- 2026-11-24: Released together with Codex's student Home and Join class (`feature-documentation/versions/student-ui-2026-11-23.md`), at the owner's choice, because both sides share Dashboard, Layout and the academic context and the join needs migration `20261123120000`. `npm run verify` and `VERCEL=1 npm test` passed (549 tests); the instructor and student classroom, class-lists and course-semesters browser specs passed; only the known support case of `dashboard-readonly` failed.
- 2026-11-24: Consistency pass after a rendered audit of every instructor page (desktop and mobile): the class title now uses the page-header size (24px) with a space between code and title for screen readers, every section heading inside a class is the card-title size (18px; the class sidebar stays smaller), block counts say "1 student", and the Class List roster card is titled "Enrolled students" under its block heading (Student Monitoring keeps its title).

## Topic files, submission bins and comments

Instructors can attach batches of files when creating a topic item or editing its draft. Each file uses private storage and the existing 4 MB file limit. The workspace stores file references. An instructor can publish a standalone submission bin or enable a bin on an assessment. Checks, delivery schedules, deadlines and delivered revisions follow the existing courseware flow.

Students can attach files, submit a link or write inside a delivered bin. A saved receipt restores on reload and the assigned instructor can review the work. Class threads are scoped to the enrolled block. A private thread and its replies are available to its student and assigned instructor. Test coverage lives in tests/topic-work.test.ts and tests/browser/topic-work.spec.ts.

Local verification passed all 551 automated tests and six targeted browser cases across desktop and mobile. Browser cases used local fixtures. Database isolation and storage access were exercised in PGlite.

## 24 November 2026 - Claude: class pages nested in Home (G14)

Owner request (24 November): opening a class on Home must not leave Home for a separate Course page. Remove the instructor Course station and nest the class as a page modal over Home so no section repeats another page. Apply Google Classroom's documented teacher features and common UI principles (consistency, recognition over recall, user control and an obvious way out, visible status, minimal repetition), in at least ten iterations, each pushed and deployed.

Sources: Classroom Help "Get started with Classroom for teachers", "Invite students to your class", "Manage class details and settings", "Add topics to the Classwork page", "View or update your gradebook".

### G14. Class pages nested in Home

| Iteration | Work | Classroom reference | Stage |
|---|---|---|---|
| T14.1 | A class opens as a page modal over Home (`?course=` on `/dashboard`); Back, Escape and Close return to Home; the instructor Course station is gone and old `/courseware` links open the same modal | Home: "To enter a class, click the class name on the card" | Complete |
| T14.2 | Class header: one identity line (code, title, term) in the modal header, tabs fixed under it, Block sections with its own heading and a way back | Stream: class Settings, tabs at the top | Complete |
| T14.3 | Class card More menu on Home: Copy class code, Open Class List, Open Scores, Open Block sections; the card shows blocks, students and syllabus | Class card More: Copy invite link, Open gradebook | Complete |
| T14.4 | Home has no floating "To review" or "Upcoming" shortcuts. Class Scores and Stream provide the respective review and date views; an already-restored panel URL remains reloadable | `instructor-classroom.spec.ts`; Home capture | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T14.5 | Announcements: class code card with Copy and Display (large code for a projector); Upcoming lists the next items with View all | Stream: class code with Full screen display | Complete |
| T14.6 | Add a Drafting tab beside Stream. Both views use the same approved-syllabus weeks, topics and sequence; Drafting holds private/checked work and Stream shows the confirmed delivered subset. Topic authoring and the selected class/tab restore after reload. Legacy Courseware materials links and signed-in Pulse review actions resolve into Drafting. | Instructor class: Drafting plan and Stream share one saved plan; direct tab/topic reload and legacy selected-week route regression on desktop and phone. | Complete |
| T14.7 | Class List: the instructor then each block with its student count, search and Invite students (makes and copies the class code) | People: Teachers, Students, Invite students | Complete |
| T14.8 | Scores: the block's scores with a banner for written responses waiting for marking and a jump to the review list | Grades: gradebook grid, colour-coded status | Complete |
| T14.9 | States and access: loading, empty and error states inside the modal; focus returns to the card; full-screen modal on phones; Pulse and notifications open the class modal | UI principles | Complete |
| T14.10 | Audit: release gate, 14 instructor specs on desktop, the instructor Home grid is a labelled "Your classes" region, notes and log updated | UI principles | Complete |

Not done in G14, and why:
- Student Monitoring (the instructor station) still shows the same rosters and scores as the Class List and Scores tabs. The owner asked to remove the Course navbar only, and several specs depend on that page, so it stays until the owner says to fold it into the class.
- A single Create menu (Classwork's Create) was not added: materials and assessments are added inside their topic, where the week and topic are already known.
- A gradebook grid of students by assessments with status colours needs a new data view and was not built; Scores shows the existing per-assessment tables with a marking banner.

- 2026-11-24: G14 built in ten iterations, each pushed (a03312d7 class modal, a4b7db94 header, c6716d3b card menu and Home To review/Upcoming, 227401f8 code display, 821fb075 week filter, 017c3dec Invite students, 4fbbb1d9 Scores banner, 80ed2be7 focus return) and deployed from PowerShell. Deploying from Git Bash fails silently (GNU tar cannot read C: paths), so the first two iterations reached production with the next deploy.
- 2026-12-04: Removed the floating review/upcoming rail from Instructor Home at the owner's request. Class Scores and Stream remain the ordinary entry points; captured Home verifies the rail is absent, and the regression keeps previously opened panel URLs reloadable.

## 25 November 2026 - Claude: automatic class codes and the class as a page (G15)

Owner request (25 November): a class code must be made automatically when the Dean or Program Coordinator loads a course and be unique across every loaded course, so each code names one class; the class page must not overlap the Pulse chat panel and must be a page modal, not a popover.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T15.1 | Migration `20261125010000_automatic_class_codes.sql`: a trigger on the institutional records issues a code the moment a class (block section) record is created, whoever creates it (Dean load import, Dean block.add, instructor add); a changed instructor retires the old code and issues a fresh one; a deleted class retires its code; classes already loaded are given codes by `backfill_class_codes()`. Codes stay globally unique (`class_codes.code` UNIQUE, never reused). A turned-off code is not remade by an ordinary update. Issuing never blocks a load. The instructor's create returns the automatic code | `tests/class-codes.test.ts` (PGlite: automatic codes, uniqueness, join by code, turned-off stays off, handover, backfill) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T15.2 | The class page fills the area under the 64px top bar (the bar stays usable) and, with Pulse open, ends where the panel starts; below 1200px it leaves room for the bottom-docked panel; phones keep the full-screen page modal | `instructor-classroom.spec.ts` geometry test | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T15.3 | Owner correction: constrain the class-code sidebar and wrap its actions so it cannot cover the announcement feed. Admin instructor support reads class codes, joins and announcements and can use code/announcement controls through the audited gateway. Code display/confirmation restore only from fresh authorized class data, without replaying writes. Supersedes T13.3's account-only instructor restriction. | `tests/class-codes.test.ts`, `tests/classroom-commands.test.ts`; desktop/mobile `tests/browser/classroom-support.spec.ts`; captures in Manual 44. Migration `20261125013623` applied and remote history confirmed; source `d96d85c0` pushed. Deployment in progress. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

Historical G15 limitation: Dean views do not list class codes. G18 subsequently removed instructor Create class and new-block creation, and G19 replaced best-effort code issuance with atomic management loading. The current behavior and production evidence are recorded in those later entries.

- 2026-11-25: Codex corrected sidebar intrinsic-width overflow and added Admin instructor classroom support. Native support tests verify code replacement/post persistence, actor audit attribution, cross-instructor isolation, revoked-subject rejection and claim restoration. `npm run verify` passed (554 tests); `VERCEL=1 npm test` passed (555, including the final view-hint regression); 17 distinct browser cases passed and one desktop-only case skipped on phones. Desktop/phone captures use fictional accounts. Production migration applied and remote history confirmed. Push/deployment in progress; no Ready claim.
- 2026-11-25: To review and Upcoming moved off Home's page (they sat after the class cards) to two circle buttons on the left edge of Home, with a count badge each (bottom-left on phones). Each opens its own page modal under the top bar (`classroom/HomePanels.jsx`, URL `?panel=review|upcoming`): To review lists waiting written responses by class and assessment with Open Scores; Upcoming lists every saved due date and week opening, each opening its class. Closing returns focus to the circle. Spec: `instructor-classroom.spec.ts` (circle buttons).
## 25 November 2026 - Approved-only course outline correction

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T15.4 | Course modal selects an attested approved retained teaching syllabus independently of repository drafts; no repeated intake or draft-editing action alongside its outline. Draft-only classes retain approved intake without rendering a draft outline. Remove the weekly instruction paragraph and source-retention footer; preserve controls and backend limits. | `instructor-courses.test.ts` approved-selection regression; `approved-course.spec.ts` desktop/phone approved/active/draft/reload checks; two reviewed Manual 44 captures. 29 browser cases passed; isolated unit gate 555/556 with the sole external-web timeout passing on rerun; build and deployment checks passed. No migration. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

- Owner correction supersedes the earlier pre-approval draft-outline display in Course. No inferred approval, automatic activation, schema change or academic mutation is introduced. Unrelated schedule work remains outside this release.

## 25 November 2026 - Claude: Schedule page (G16)

Owner request (25 November): add a Schedule station to the top bar for instructors and students: a calendar of the class schedules a student is enrolled in or an instructor teaches. (The same message asked to separate the Syllabus page from the class Syllabus view; see the next entry.)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T16.1 | Migration `20261125030000_student_class_schedule.sql` returns only meeting days, times and room for the student's enrolled or joined classes. Migration `20261203223600_admin_student_schedule.sql` adds that same projection to the verified Admin support read while the selected student's claims are active. The gateway does not expose institutional load rows and restores Admin claims/audit behavior. The compact Week grid fits without horizontal scrolling; phones use Agenda. A read failure remains visible as `scheduleError`. | `tests/class-codes.test.ts` (PGlite direct/delegated reads and claim restoration); desktop and mobile Admin student Schedule captures (reload restores the selected account without replay) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T16.2 | `/schedule` (`pages/Schedule.jsx`, top-bar Schedule for instructors and students, after Home): a week calendar with real dates, previous/next week and Today, a Next class line, an Agenda view (default on phones), overlapping meetings side by side, and classes with no recorded day and time listed apart. The URL restores the Major or Minor (GE) course filter with the selected week and view. A meeting opens its class page over Home. `utils/classSchedule.ts` | `tests/class-schedule.test.ts`, `tests/browser/schedule.spec.ts` (instructor, student, empty) | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

Not done: the calendar shows the weekly class meetings, not due dates or week openings (those stay in Home's Upcoming page); Dean and Program Coordinator have no Schedule.

### G16 (continued): the Syllabus page and the class Syllabus view are separate

Owner request (25 November): the Syllabus page saves every syllabus uploaded, shows shared syllabi and creates drafts; the Syllabus button in the class presents only the instructor's originally uploaded file and the course outline extracted from it, which is the reference for the sections built in Teaching Materials & Assessments. The two connect by links only.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T16.3 | Syllabus page (My Syllabus): an Upload syllabi intake saves each approved PDF or DOCX automatically. It becomes the class's approved syllabus (Active) when its course code is loaded to the instructor for the selected semester and the class has none; otherwise it is kept as Approved - Uploaded and links to the class when the course is loaded. The old `?upload=approved` link still opens it focused | `tests/browser/class-syllabus.spec.ts`, `approved-syllabus.spec.ts`, `approved-syllabus-original.spec.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T16.4 | Class Syllabus view (`classroom/ClassSyllabus.jsx`, `?view=class-syllabus`, the banner Syllabus button): the uploaded file (View uploaded file in a page over the class, Download) or a matched historical PDF (View original file in a page modal, Download original PDF), with the saved outline shown separately, with "Manage syllabi in Syllabus" and an Open Teaching Materials & Assessments button. A class with no approved syllabus says so and links to the Syllabus page. The class no longer has an upload, a shared-syllabus picker or a draft link: Announcements' Next step and Teaching Materials point to the Syllabus page | `class-syllabus.spec.ts`, `instructor-courses.spec.ts`, `supporting-spec.spec.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T16.5 | Rendered review of Home, Schedule (desktop and phone), the Syllabus page and the class Syllabus view, with four fixes: the class card button also carried the legacy `instructor-course-card` class, whose centred, padded flex rules shrink-wrapped the banner (each card now spans its banner and body across the card); the Schedule "Next class" line is one text span (its comma no longer wraps to a new line); the Syllabus page intake clears its review once saved, so the same copy cannot be saved twice; "Manage syllabi in Syllabus" is a visible secondary button and the class tabs scroll in one line on phones | `instructor-classroom.spec.ts` (banner and body span the card), `class-syllabus.spec.ts` (Save syllabus gone after saving); 43 browser cases passed on desktop and phone | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T16.6 | Owner correction: the Schedule meeting cards drop the coloured left stripe on a pale fill. A meeting is now a framed card like a Home class card: a solid header band across the top holds the centred course code and block (stacked in narrow side-by-side lanes), with solid 3px edges on the left, right and bottom and a plain body for the time and room. The colour is the course's own tone (`classTone`, the same as its Home card, not the code length) with fixed edge colours that keep 4.5:1 contrast for the white header text in light and dark mode. An hour is 66px so a one-hour class shows its time and room in full | `schedule.spec.ts` (edge widths, full-width header, centred code); rendered light and dark captures reviewed | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T16.7 | Owner request: one class card holds one block section. Home lists one card per block of every loaded course (`classOf` narrows the course to its block), so a course loaded with blocks A and B is two cards. The class opens as `/dashboard?course=<id>&block=<block>` and every tab (Announcements, Teaching Materials, Class List with Add students for irregular students, Scores, Block section) reads only that block; a link without a valid block lands on the course's first block. The card menu has one code, one invitation link and Block section (singular); announcements post to the open block with no block picker. `Schedule` meetings open their own block | `instructor-classroom.spec.ts`, `term-calendar.spec.ts` (two cards, one block per class), `supporting-spec.spec.ts`, block-delivery, course-semesters; Home and Class List renders reviewed | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
## 25 November 2026 - Flat interface icons (G17)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T17.1 | Audit role routes and replace shared raised glass icons with flat outline tiles; flatten upload-state icons, Home shortcut buttons and public information badges. Preserve all actions, labels, roles and view references. | `flat-icons.spec.ts`: five roles and public routes on desktop/phone, both themes and reload. `flat-icons-support.spec.ts`: four Admin support subjects and 3:1 glyph contrast in both themes. 22 browser cases passed; 11 reviewed role/dark/phone/public/upload captures; isolated release gate passed 561 tests, with final lint/typecheck and browser audit on latest source. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

- Full page inventory and visual examples are in Manual 53. Unrelated classroom/Syllabus work is preserved separately. No database migration is required.


## 25 November 2026 - Management-loaded classes and in-class intake (G18)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T18.1 | Remove instructor class/new-block creation; retain existing-roster enrollment and management automatic classes. Guard both classroom RPC construction paths. | Native class-code tests pass with the new migration; browser enrollment and Home regression coverage. | Complete |
| T18.2 | Copy active invitation URLs; own verified students automatically join after navigation/sign-in. Reload requires an explicit retry. | Desktop/phone invitation, sign-in, wrong-role, invalid-code and no-replay browser cases. | Complete |
| T18.3 | Empty class accepts an approved file in Teaching Materials & Assessments; header Syllabus appears only after save, with no repeated intake or draft controls. | Real PDF drag/drop, retained-original checks and save/reload browser coverage; Manual 54 captures. | Complete |

The owner's correction supersedes T13.1's Create class control and T16.4's empty-class Syllabus redirect. The separate Syllabus repository and original-file reader remain. No sample result is offered as hosted authorization proof.

- Codex evidence: 563-test isolated release gate passed; latest card/phone/reader fixes were integrated from `5b1948aa`, followed by lint/typecheck, production/capture builds and focused database/browser checks. 79 distinct browser cases pass; one desktop-only case is skipped on phones. Six capture cases and 11 reviewed images update Manual 54 and the Admin sidebar scenes. The linked migration is applied and confirmed remotely. Production Ready is inspected separately after the authorized push.


## 25 November 2026 - Atomic class codes and minimal QR card (G19)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T19.1 | Initialize the class and code at the end of management loading; preserve supplied sections and explicit disables; backfill parent-only loads without student activity. Code failure rolls the load back. | Native persistence, batch, rollback, backfill and role regressions. Source `fb7d02fc`, applied migration `20261125084915`, hosted 566/566 tests and Ready deployment `dpl_4iY8WPvCoYSzMjTMmz6m5sGBe8YH`. | Ready |
| T19.2 | Announcements shows only Class Code, code and enlarge; popover contains enlarged code, locally generated QR and copyable invitation URL. Preserve management controls inside the popover/Class List. | Desktop/phone, light/dark pixel QR decoding, copy actions, Admin support, reload, focus and no replay; Manual 55 captures. Same released source/deployment; deployed-asset checks pass for Instructor and Admin with controlled transport. | Ready |

- Evidence: 8 native classroom tests pass after correcting the maintenance-only guard; 43 distinct desktop/phone cases pass, with one desktop-only case skipped. Light/dark QR pixels decode to the exact invitation URL for instructor and Admin. Six final capture cases and nine reviewed images update Manual 55 and the Admin sidebar. Migration applied and remote history confirmed; aggregate checks find no missing classes/code history, and the security advisor reports no error-level issues. Vercel's full release gate passes all 566 tests on `fb7d02fc`; independent inspection confirms Ready and the canonical alias. Public site/health return 200. [Production evidence and limits](versions/2026-11-25-class-code-qr/validation/results.md#production-result-25-november-2026).

## 25 November 2026 - Persistent academic population (G20)

The owner now requests populated, functional records for every active instructor and student, with natural titles and no test indicators. This authorizes new generated teaching and learning activity for the interactive population; it supersedes prior seed exclusions and the earlier actual-activity-only population instruction for this batch. Preserve original work, scores, directory identities, completed terms and access restrictions. The owner explicitly chose to keep suspended/disabled accounts restricted. Retain durable private provenance; generated activity is not evidence of independent human learning.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T20.1 | Back up the database records; populate current management loads/classes and registered rosters with at most 35 members per class. | Private snapshot, deterministic allocation, role/capacity checks, rollback rehearsals, guarded and resumable commits. | Complete |
| T20.2 | Prepare retained authored syllabus originals and weekly content; preserve uploaded originals and saved work; check before publication, retain editable drafts, add schedules and announcements. | Validated workspace sizes, original-file checks, delivery and authorized student visibility. | Complete |
| T20.3 | Populate scored responses, reading, practice and discussion/submission records through the real RPCs; keep fresh work and attempts available. | Durable generated-row provenance, native scoring/review, student-to-instructor readback and instructor-to-student delivery. | Complete |
| T20.4 | Keep large populated academic responses complete. | Real-socket streamed JSON beyond 4.5 MB; existing disconnect/deadline checks. | Complete |

### G20 scope correction, 25 November 2026

The owner narrows the population to CIT and students in departments explicitly present in the retained instructor loads. SourceRows identify BSIT, CTELA for PROF ED 16, and CABM for GE ELEC-IT. Existing individual cross-department enrollments remain. Reconcile this session's wider allocations from the private baseline without deleting Auth/directory users or genuine activity. The scoped plan includes 1,637 registered students, 27 teaching workspaces and 115 class sections. New learning items use system-created text, with no material/assessment file attachments. Preserve uploaded syllabus originals. Vary opens, confirmed reading, answered/unanswered assessments, reviewed/pending written answers and practice.

G20 evidence: scoped classes, teaching and 115 activity batches are committed in the linked database; native publication/response/review and real browser reload checks pass. All 115 class codes are present; original files/content and restrictions remain unchanged. The release gate passes 573 tests; the classroom browser run passes 25 cases with one desktop-only skip. Ten exact-hash desktop/phone images are reviewed under capture run 2026-11-25T13-12-10-514Z-f666ebef. Deployment follows the authorized push and is inspected separately.


## 25 November 2026 - Respect source load bounds (G21)

The owner identifies excess classes and requests comparison of registered instructors against the first-semester CIT tentative workbook. This supersedes G20's inferred permission to add catalog subjects or expand section counts for population.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T21.1 | Audit all registered instructors against source identities and rows; retain restrictions and report missing/contradictory mappings. | Read-only workbook SHA, 11-account private review, explicit blank/combined block and identity gaps. | Complete |
| T21.2 | Retire the reported instructor's 20 proven seed extras, preserving eight confirmed sections and learning history. | Native regression, hosted rollback and committed transaction, unchanged before/after teaching/history, fresh authorized browser read. | Complete |
| T21.3 | Prevent future course/section invention and receipt reuse under changed plans. | Bounded allocation/department/restriction regressions, release gate and reviewed desktop/phone captures. | Complete |
| T21.4 | Reconcile other instructors' conflicting source assignments and the missing instructor identity mapping. | Confirm source precedence and resolve overlapping course/block ownership before replacing earlier confirmed loads. Private audit records the differences; no replacements applied. | Draft |

Other instructors' workbook conflicts are documented; their assignments are not silently remapped. [Evidence and limits](versions/2026-11-25-source-load-correction/validation/results.md).


## 26 November 2026 - Loading feedback audit (G22)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T22.1 | Prioritize a source scan of all role pages, async components, shared dialogs and lazy boundaries. | 195 JSX/TSX files, 89 async/promise units; explicit findings and delegated/already-covered exclusions in the version audit. | Complete |
| T22.2 | Replace missing pending animation with the existing themed feedback. | Actual-request flags, reduced motion, retained input/error recovery, no replay or fake success; 574-test release gate, eight held-request desktop/phone cases and eight capture cases. | Complete |

[Scan, validation and scope](versions/2026-11-26-loading-audit/README.md). Source-load mapping conflicts from G21 remain pending; this UI task does not change academic assignments.

## 27 November 2026 - Class Stream and drafting tabs (G23)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T23.1 | Show active publications and scoped announcements in instructor Stream, with read-only readers and legacy links. Keep week reordering in the teaching tab. | `instructor-classroom.spec.ts` checks both viewports, legacy URL, draft exclusion and reader reload. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T23.2 | Save placements before or inside weeks or topics, and show them in the student weekly list. | `class-codes.test.ts` verifies persistence and block scope. Instructor and student browser checks verify placement and reload. Manual 41 and 44 captures reviewed. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T23.3 | Add, edit, reorder and remove empty teaching weeks. Keep the reference outline in Syllabus and preserve delivered work, exam slots and history. | `instructor-classroom.spec.ts`, `instructor-courses.test.ts` and Manual 44 captures. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

The published readings, assessments and saved schedules remain the delivery sources. Announcements stay anchored to the saved calendar week. A missing topic falls back to that week.

## 27 November 2026 - Teaching sequence and assessment grounding (G24)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T24.1 | Keep covered materials ahead of their assessments across drafting, Stream and the student list. Use a deterministic fallback for older publications and preserve existing grades. | `instructor-courses.test.ts` and instructor/student browser cases reproduce assessments with earlier IDs and contradictory or missing order metadata. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T24.2 | Read the covered teaching text and its saved uploads before an explicit AI topic assessment. Save a linked draft for review and prevent file reads or inference on reload. | `courseware-plan.test.ts` and desktop and phone `instructor-courses.spec.ts` verify source boundaries, saved uploads and draft persistence. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T24.3 | Keep the owner-confirmed contract discoverable from coding-agent instructions, manual, walkthrough and capture scenes. | ADR-002, Manual 41 and Manual 44. Eleven capture cases pass with reviewed images. | Complete |
| T24.4 | Make topic generation status and validated counts visible, protect active and unsaved forms, and surface confirmed partial drafts. | Forty targeted browser cases and both 627-test native runs passed. Manual 44 has nine reviewed captures. Runtime `dd5bb4b7` is Ready with no migration. [Release verification](versions/2026-12-07-frontend-audit/validation/results.md) | Ready |

The reported Capstone Project 2 sequence exposed that population workspace items had positions while their published DTOs lacked `teachingOrder`. The read-side correction covers existing releases and the producer now carries the same position into new releases.

G24 release: `b368efa3` is Ready as `dpl_6Fi41iYy49i4j8ghHMsXXK8KMj3k` on `edupulse-prototype.vercel.app` (checked 27 November 2026; the site returns 200).

## 27 November 2026 - Shared instructor class plan (G25)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T25.1 | Derive both instructor tabs from the same topics and workspace sequence. Use confirmed publications for Stream items and retain existing legacy publications. | Shared-plan unit test and instructor comparison with stale projection topic and order metadata. | Complete |
| T25.2 | Start the instructor Stream at the latest opened teaching week for the selected block. Show earlier opened weeks next and upcoming weeks after them. Keep the shared plan and its topic and item sequence. | Tests cover saved openings, calendar defaults, legacy releases, classroom reload on desktop and phone, and chronological drafting. | Complete |
| T25.2 | Synchronize publishing, hiding and revisions without showing stale delivery after a save. Keep the class and retry when delivery reads fail. | Instructor desktop and phone round-trip across both tabs, including reload and retry after a failed or interrupted delivery read. | Complete |

The shared plan retains instructor-only workspace controls in **Teaching Materials & Assessments** and announcement and read-only delivery actions in **Stream**.

27 November follow-up. Stream opens at the latest week that has opened for the block. Earlier weeks and future openings remain available in the feed. The desktop and phone captures and reload checks cover Week 2 opening above Week 1.

## 27 November 2026 - G6 practice from finished quizzes

T6.1 is Ready (see G6): 579-test gate and `VERCEL=1 npm test` passed before the push. Known unrelated failure: `student-learning.spec.ts:21` (course tabs) still expects table rows in "Personal assessment results", which `a9686aa7` regrouped into week lists with "Resume assessment"; it fails without this change too. T6.2 (advanced reading marker and mock quizzes) is next.

## 27 November 2026 - Delivered assessment form and scores (G26)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T26.1 | Open the published form from both instructor class tabs and use the same controls for all seven response formats. | Desktop and phone cases in delivered-assessments.spec.ts submit both choice types and every written format. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T26.2 | Show the exact published key, current block student scores and individual response review. Preserve grade confirmation and authorized reload. | block-delivery.test.ts and delivered-assessments.spec.ts check ownership, role support, pending and zero results, version scope, marking and reload. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T26.3 | Record the instructor and student steps with current captures. | Manual 41 and 44, walkthroughs, backend contract and class-stream capture scenes. | Complete |
| T26.4 | Display matching prompts in Questions and Answers columns. Connect selected nodes in the student form and instructor trial. Keep the labelled response available for instructor marking. | `npm run verify` passed 596 tests. The 22 targeted desktop and phone browser checks cover keyboard linking, alignment, correction, submission, Admin student attribution and reload. Manual 41, 44 and 56 show the current control. | Tested |

## 27 November 2026 - Remaining work scan

Scan of this file, the 23 November supporting specification (`versions/supporting-ui-qa-2026-11-23.md`) and the known browser failures in `.claude/CLAUDE.md`. Work order: the open goals in plan order, then the owner's open items, then stale browser specs. Items marked "Owner" wait for a decision and are not built on a guess.

| Item | Source | State on 27 November | Next action |
|---|---|---|---|
| G1 to G5 | Goals | Ready: their migrations are listed remotely and the live `54518a5e` bundle serves their screens ("Upload class lists", "Start next allowed attempt"), checked by crawling the deployed chunks | Task rows set to Ready |
| T6.2 Advanced reading and mock quizzes | G6, R-S3 | Ready: `9f8930e6`, migration `20261127100000` applied, deployment `dpl_2sbFdxB4qbWuE7DVNNvk3FRzd4Mp` Ready | None |
| T7.1 to T7.5 Performance monitoring and staff workspace | G7, R-I9, R-D1, R-D4, R-D2 | T7.1 to T7.3 Ready. T7.4 and T7.5 browser and unit acceptance passed. | Verify production Ready |
| T8.1, T8.2 Instructor change continuity | G8, R-D3 | Tested: former-instructor revocation and syllabus copy asserted; Dean browser flow repaired | K4 timetable conflicts next |
| T9.1 to T9.4 Source-grounded generation | G9, R-I6, R-C3 | T9.1 to T9.4 Tested; T9.2 Ready (`17724cbf`), T9.1 deploying (`328eb78d`) | Release T9.3/T9.4 |
| T10.1 to T10.3 Large assessment generation | G10, R-I7 | T10.1 and T10.2 Tested (50+ items in checked batches; publishing bound raised to 200); T10.3 Tested (explanation-only rewrite enforced in code) | Release T10.2, then T10.3 |
| T11.1 to T11.4 Pulse and official documents | G11, R-C2, R-C4 | T11.1 to T11.3 Ready. T11.4 Ready (`e65b6a3a`): dropped-section scope is preserved while all editable fields are generated; explicit whole-syllabus wording still broadens. The full serial browser gate stopped at an unrelated retained-PDF ink threshold; see T11.4 validation. | Proceed to G12; track the unrelated browser-gate issue separately |
| T12.1, T12.2 End-to-end scenarios | G12 | T12.1 Draft. T12.2 Tested for learner isolation, scheduled answer-key release and former instructor revocation | Run the combined scenario in T12.1 after the pending work ships |
| T21.4 Workbook conflicts | G21 | Owner: source precedence for overlapping course and block ownership | Wait |
| K4 Reassignment conflicts | 23 Nov spec | Transfers reject overlapping assignments and identify the conflicting class | T8.3 |
| K8 More than four MCQ options | 23 Nov spec | Open: schema, keys, scoring and editor must change together | Build after G10 |
| K10 Essay review consistency | 23 Nov spec | Closed by T28.10: pending review and marking exist, and one corrected score shows for student, instructor and Dean (`tests/load-block-sections.test.ts`) | None |
| K11 File submissions | 23 Nov spec | Done: submission bins (private files up to 4 MB, links, text, instructor review) | None |
| K12 Progress radar | 23 Nov spec | Owner: meaning of "overall score accessed" | Wait |
| K13 Term history | 23 Nov spec | Open: role and term end-to-end audit | With G12 |
| I1 AI answer-key warnings | 23 Nov spec | Open | With G10 |
| Stale browser specs | `.claude/CLAUDE.md` | `student-learning.spec.ts:21` fixed by Codex in `c463f7c2`; `instructor-handover.spec.ts` repaired; `monitoring.spec.ts:48` and the automatic-records suite now follow the assigned-block class-list flow, current roster actions menu and manual-refresh UI. A clean workspace refresh synchronously updates the accepted revision before a subsequent save. The complete automatic-records suite passed 16/16 desktop and phone cases. Still open: `outline-sources.spec.ts`, `courseware-unified.spec.ts` and other cases listed in `.claude/CLAUDE.md` | Repair the remaining specs one at a time |

## 27 November 2026 - Instructor course load workspace (G7)

The staff Dashboard lists workloads per instructor and opens assignment, editing, syllabus and delivery for each load. The same delivery calculation serves the dashboard and the course scan, including calendar default openings. Course manages catalog records and class lists. Instructors links each account to its load view. The unit, browser and capture evidence is recorded in [the staff release record](versions/2026-11-27-staff-course-loads.md).

## 28 November 2026 - Join Class on Student Home (G13)

The owner’s empty and populated Student Home examples were both from Admin support. **Join Class** is now visible beside **Academic term**. Student accounts use the existing class-code command, and Admin support opens sign-in guidance. Browser coverage checks the first enrollment, restores an open support dialog after the same subject is verified, and checks that reload sends no join. [Release verification](versions/2026-11-28-student-join-class/validation/results.md).

## 28 November 2026 · Student Stream and Week 1 assessment formats

| Task | Work | Acceptance | Stage |
| --- | --- | --- | --- |
| T13.10 | Combine student announcements and weekly work in **Stream**. In **Performance**, show **Overall course progress** and its percentage over delivered course items first, then personal material access and marked average score. Keep the progress bar inside Performance, not above the tabs. Move saved scores and answers into the assessment page. | `student-classroom.spec.ts` (28 desktop/phone cases), `class-stream.spec.ts` and its phone companion; `npm run verify` passed with 626 native tests and production build. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.11 | Deliver all seven Week 1 formats across current loads. Keep current publications, keys, attempts and schedule constraints. | Eight rehearsed and applied batches added 179 publications for 27 courses. The linked audit confirms all seven formats in each course and a second plan proposes zero inserts. | Complete |
| T13.14 | Put the shared **Upcoming** card on the left of the student Stream, with announcements and topic progress in the right column. Stack the card after the feed on phones. | The new `student-classroom.spec.ts` scenario passed on desktop and phone with the authorized class's future dates, assessment eligibility and read-only reload. Five targeted capture cases passed. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

4 December: The student Upcoming card uses the selected class's existing records for week openings and unfinished assessment deadlines; it does not load or open future resources. [Student guide](system-manual/41-student-learning/README.md#open-an-enrolled-course) shows the updated layout. All 30 student classroom cases passed. Six instructor Stream failures (announcement placement, teaching-plan synchronization and week ordering on both screen sizes) reproduced on base commit `43cdf129`. The full browser run stopped at the populated instructor records case on its first failure; that case also reproduced on the base commit. These instructor failures remain open for separate triage. The reviewed migration list is unchanged and the linked Supabase dry run reported the database up to date.

[Release verification](versions/2026-11-28-student-stream/validation/results.md).

## 27 November 2026 - Explanation-only elaboration (T10.3)

T9.3, T9.4 and T10.2 are Ready: their commits are live in production `29374387`. T10.3 is Tested. A Pulse request to elaborate, expand or rewrite the explanation of a question changes only the explanation. The frame records the part, the model contract names it, and the merge copies everything else from the current question, so a model that rewrites the stem or moves the key cannot change them. "elaborate" is now a rewrite verb, and a selected item supplies the list for "make it more detailed". Next: G11 (Pulse routing for official document uploads).

## 27 November 2026 - Pulse and the official documents (G11)

The initial work added document recognition and intake cards. [Manual 9](system-manual/09-pulse-actions/README.md) shows the finished review and confirmation paths.

## 29 November 2026 · Pending-work completion

The Dean dashboard and Students header changes are reconciled with the current Student Stream and Admin support release. Pulse registrar imports use the authorized block commands, and syllabus cards retain the correct original file by card and account view. The current assessment draft editor shows the old and proposed explanation before accepting an edit. The assessment database test checks same-block learner isolation and scheduled release. Source `606da020` is Ready on the canonical production alias. T12.1 is the next combined scenario. [Release validation](versions/2026-11-29-pulse-official-uploads/validation/results.md)

## 29 November 2026 · Matching question and answer nodes (T26.4)

The delivered form reads labels from both published lists and Markdown tables. Selecting a question and answer joins their nodes. All question nodes need a match before the student can submit. The instructor trial keeps its links local. Browser checks cover incomplete responses, saved pairs awaiting marking, and restoration without replaying start or submit. The linked database migration history was current at `20261128102811`. [Student phone capture](system-manual/41-student-learning/README.md#enter-assessment-responses) and [instructor example](system-manual/44-instructor-course-workspace/README.md#open-a-delivered-assessment-and-review-scores).

29 November 2026. The private timetable audit covered 11 instructors and 95 active sections. It identified 23 overlapping pairs across six instructors and six unreadable class records. Existing meeting times await an approved correction.

30 November 2026. Added direct reference URL intake and verified excerpts for teaching and assessment drafts. Instructor edits hide a former excerpt once the bound content changes. The source notes and URL form restore the authorized view on reload.

30 November 2026. Corrected Pulse source provenance so built-in product-guide text cannot appear to be a file-backed course reference, while generated teaching and assessment notes continue to quote only exact matched evidence. Added saved Admin student demonstration answer review through the audited support path; objective answers appear immediately, and written matching answers show the published guide while retaining pending instructor marking. SQL and browser regressions cover actor attribution, saved matching pairs, answer display and source labels. [Release record](versions/2026-11-30-source-provenance-admin-review/README.md).

30 November 2026. T11.4 fixes Pulse dragging onto a syllabus section: “all fields” now fills that selected section and model changes outside it are discarded; naming the whole syllabus still broadens the request. Desktop and phone drag coverage verifies all five editable Course Outline controls and preserves other syllabus sections. The final scope-specific browser rerun passed 4/4; the Pulse component suite passed 10/10; component-scope and drafting tests passed 17/17; `npm run verify` passed with 603 native tests and a production build. The full serial browser gate reached 33 of 950 cases before an unrelated retained-PDF ink assertion failed (`0.349`, expected `> 0.4`) and was stopped. Commit `e65b6a3a` is on `main`; deployment `dpl_G5ZEtp1koc34pAKhQYo6K7TVv8P8` is Ready and the canonical alias returned HTTP 200. No database migration was required.

30 November 2026. Aligned the automatic-records browser fixture and manual to assigned-block student registration; targeted failed-save and delayed-read cases passed on desktop and phone (4/4). This preserves the current instructor boundary where class lists can only be added to assigned blocks.

### 30 November 2026 · Class Stream, topic work and results

| Task | Work | Acceptance | Stage |
| --- | --- | --- | --- |
| T13.12 | Start Instructor and Student Stream on the week and topic list. Open topic work and restore authorized topic and reader state. | The native suite passed. The instructor/student classroom browser suites passed 49 checks with one existing mobile skip, and topic-work reload/recovery checks passed 4/4 desktop and phone. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T13.13 | Add AI entry points, draft removal, and submission bins after a material or for the whole topic. Keep the overall assessment last and reuse private file and link submissions. | Topic-work browser checks passed 4/4: instructor draft/revision/reload and student file/link submission, private/class comments, and no replay after reload. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T7.5 | Show score and material access matrices for the selected block, with personal views for students. Show the two overall rates in Performance. | Score, material-access and performance captures exist for instructor and student views; the classroom browser suites passed desktop and phone navigation/restoration, with 49 checks passed. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

The existing publication and topic-work operations retain their authorization and storage rules. The results matrix uses current version marks and recorded material opens. It excludes submission bins from material access and instructor class aggregates omit Admin demonstrations.

30 November 2026. The automatic-records snapshot exposed a workspace revision race after a confirmed class-list update: the next edit could use the revision from before the explicit refresh. Workspace loads now synchronously advance the confirmed snapshot used by an immediate follow-up save. The registration, reload, move and removal flow and automatic-refresh boundaries passed in the focused desktop/phone browser suites (42/42 across automatic-records and instructor courses). Source note captures passed 2/2 and automatic-records captures passed 5/5; all changed images were visually reviewed. `npm run verify` passed with 600 unit tests. `npm run docs:check` exits successfully but reports the owner-paused documentation policy since 14 November. The broad browser suite was stopped at 92/948 after seven failures in legacy `baseline-workflows`, `card-actions`, `citation-repair` and `course-seed` cases that still assert retired selectors, menus or routes; this broader gate did not pass. The changed instructor-course and automatic-records desktop/phone suites passed 42/42.

1 December 2026. Continued and verified the remaining Class Stream, topic-work and results tasks. The native test runner passed its full suite. The topic-work browser spec passed 4/4 desktop and phone cases. The instructor and student classroom browser suites passed 49 cases with one existing mobile case skipped. T13.12, T13.13 and T7.5 move to Complete; no additional code change was required beyond the already-present implementation and captures.

1 December 2026. Course loading now uses the dedicated Schedule page for meeting times. The Week view reserves readable lanes for simultaneous classes and keeps the time gutter visible. [Calendar guide and capture](system-manual/46-course-load-workspace/README.md#read-the-weekly-calendar).

1 December 2026. Verified the College's official First Semester AY 2026–2027 Excel workbook extracts 55 load rows. The course review now matches the printed `SC_ID` separately from the block. The directory review accounted for 16 instructor warnings across three placeholder rows, seven suspended-account rows and six rows attributed to a Program Coordinator account. The footer can retain ready rows for explicit confirmation. No live loads were imported during verification. [Excel review guide and capture](system-manual/47-teaching-load-documents/README.md#review-an-official-excel-schedule).

1 December 2026. Course-load review, manual loads and new blocks accept up to three meeting days from Monday through Saturday. The browser regression checks the fourth-day limit and hours for TThF. The timetable database test saves a three-day workbook row and checks overlap on the third day.

1 December 2026. Schedule filters already authorized classes by Major or Minor (GE) before calculating Week lanes, Agenda entries, the next class, and classes without meeting times. All courses includes institutional and unclassified courses. Verified the filter, reload, empty state and seven-lane calendar in the Schedule browser and capture tests.

1 December 2026. The hosted Schedule check exposed a race when clearing the course type and immediately changing the term. Schedule controls now preserve the latest search parameters from the current URL between consecutive changes.

3 December 2026. The Admin · Student support academic read now includes the selected student's `edupulse_student_class_schedule()` result, matching ordinary student Schedule data without exposing load records. The regression exercises a joined student with a recorded TTh meeting through the verified Admin path; the student Week grid fits without a horizontal scrollbar. Captured the delegated view with its recorded time and room.

4 December 2026. Completed the Admin student Schedule projection, added phone Agenda coverage and checked reload restoration does not replay account entry. The courseware Writer now retries one empty or truncated provider stream with a shorter instruction before the existing contract correction loop; other provider failures continue through the existing failure path.

1 December 2026. Replaced the three Syllabi & Delivery tabs with a course progress table and an aggregate read for Dean and Program Coordinator, including verified Admin support views.

### 1 December 2026 class syllabus originals

T16.4 keeps the original PDF page reader and restores it on reload for the current authorized syllabus. Local historical originals retain their source year. The teaching population gate now requires a matched approved file for the teaching term. See `class-syllabus.spec.ts`, the managed-class capture, and the Supabase migration and operating notes.

## 1 December 2026 ? Instructor Stream authoring

| Task | Acceptance | Evidence | Stage |
| --- | --- | --- | --- |
| Stream courseware | Existing weekly Stream with course progress and contextual edit, add and remove actions. The teaching plan, syllabus intake and original deep links remain reachable from Stream. | `stream-courseware.spec.ts`, desktop and phone captures | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

## 2 December 2026 - Stream topics and uploaded assessments

| Task | Acceptance | Evidence | Stage |
| --- | --- | --- | --- |
| Topic page and original uploads | Stream groups topics by week with participation and opens a topic page with separate material and assessment tabs. Uploaded materials open their originals. Uploaded assessments include a submission bin. Question assessments can opt in. | Desktop and phone Stream captures, `stream-courseware.spec.ts` and `topic-work.spec.ts` | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |

## 2 December 2026 - Student Stream topics

| Task | Acceptance | Evidence | Stage |
| --- | --- | --- | --- |
| Student topic navigation | The Student Home Stream shows delivered topics in week cards with personal progress. The topic modal opens materials and assessments, and reload restores navigation without recording another open or submission. | Student classroom and delivery browser tests, desktop and phone topic captures | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| Stream assessment eligibility | The feed uses one column. Linked assessments wait for the delivery of their source materials, and unlinked assessments need delivered teaching in their own topic. The Stream excludes unavailable assessments from its progress bars. | Release gate, student classroom, block delivery, delivered assessments and learning browser checks on desktop and phone | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |


2 December 2026. Course-load review preserves the official workbook's 55 faculty assignments and keeps the 72 unmatched timetable entries outside the selection. A matching workbook cell can fill a blank schedule field, with its sheet and row displayed. The import commits selected assignments and catalog additions together, reports conflicts by source row, and returns a saved count. Retrying an unchanged request retrieves the same receipt. [Excel review and receipt](system-manual/47-teaching-load-documents/README.md#review-an-official-excel-schedule).


2 December 2026. Join Class on Admin · Student allows explicit code lookup and confirmation for the selected student. Direct invitations retain their own-student sign-in flow. Browser and database regressions cover selected-account binding, transient retry, reload without a write and audit attribution. [Admin support steps](system-manual/23-account-support-and-pulse-context/README.md).


2 December 2026. Practice Assessments holds self-practice only. Students select one course week, delivered materials and a format. Saved sessions retain the selection, private generated keys, scores and answer feedback. Regeneration writes a new variant into the same session. Official assessments remain in the course. [Manual 41](system-manual/41-student-learning/README.md#practice-assessments).

| G6 task | Acceptance | Evidence | Stage |
| --- | --- | --- | --- |
| Course practice dashboard | Start from a course. Show scored baselines, course and session charts, topic progress, and feedback linked to the source passage. | Desktop and phone practice browser scenarios and captures, provider and database regression tests, and production-schema migration rehearsal | Complete |
| Course-linked practice seed | Add one labelled sample session and two scored examples per eligible current student/course. Keep personal baselines and official grades independent. | `33f4cc28` Ready, migration `20261203143123` applied, 1,198 sessions and 2,396 scored examples verified. [Release evidence](versions/2026-12-03-practice-seed/validation/results.md) | Ready |

### Student Home

Student Home shows class search, course cards, course progress, Join Class and compact alerts. Students open a course Stream for announcements and assessments. The Student Progress browser scenario checks the Home layout, server-time assessment alerts and the route into an unanswered assessment. [Student guide](system-manual/41-student-learning/README.md#open-an-enrolled-course).

4 December 2026. Student course completion now appears in the Performance tab as the first section, with a visible percentage and delivered-item count. Material access and marked average score follow. Desktop and phone classroom captures and browser checks verify the order; progress remains scoped to the selected course and delivered items. `npm run verify` passed with 626 native tests and the production build; the focused student classroom browser suite passed all 28 desktop/phone cases. The 974-case serial browser run was stopped at 75 cases due its duration, so it is not claimed as passed. [Manual 41](system-manual/41-student-learning/README.md#content-filters-and-complete-assessment-view).

7 December 2026. T24.4 adds provider preflight, validated question counts, close confirmation and a saved partial assessment notice to the instructor topic workflow. The 50-question browser case verifies each of the five batches and a single confirmed draft write on desktop and phone. [Frontend audit and validation](versions/2026-12-07-frontend-audit/README.md)

## 8 December 2026 — Second-pass core-flow integration (G27)

The five-iteration, six-phase audit plan and SYS evidence are tracked in [the second-pass audit](versions/2026-12-08-second-pass-audit/README.md). Work stays on the Dean/Program Coordinator → Instructor → Student handoff and preserves the existing course-load, syllabus, materials-first assessment, delivery, scoring and practice contracts. Use synthetic fixtures for browser work; do not import or rewrite official institutional records during verification.

| Task | Work | Acceptance and evidence | Stage |
| --- | --- | --- | --- |
| T27.1 | Reconstruct the documented core flow and preserve existing supported behavior. | Workflow register, Manuals 31/36/41/44/46/47 and G1-G10/G24-G27 mapped into SYS-001..040; prior BE-AI/FE-UI texts are recorded as unavailable. | Complete |
| T27.2 | Prevent Admin academic cache reuse across selected subjects. | Cache v2 scopes actor, subject, role and authorized projection; v1 is discarded. Admin reload browser regression passed desktop and phone; `admin-reload.spec.ts` passed 32 cases in this pass. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T27.3 | Open retained and cited originals in a viewport-sized reader with citation, download, focus and source-recovery behavior intact. | Desktop/phone source-reader and citation checks cover exact original PDF highlight, download, focus return, 200/503/404 recovery and reload. Independent teaching-file download failure releases only its own control and leaves sibling downloads enabled (2/2 desktop/phone). The retained-source close/focus fix and Pulse-perch reset passed focused desktop/phone coverage. Snapshot run `2026-12-22T06-55-23-551Z-700dc27d` passed all six retained-source desktop/phone scenes; all 11 changed source screenshots were opened, visually reviewed and hash-recorded. The full browser gate passed 962 cases with 14 expected skips. See [validation results](versions/2026-12-08-second-pass-audit/validation/results.md). | Tested |
| T27.4 | Verify syllabus-source and uploaded-file lineage into teaching material and covered assessments. | Current `npm run verify` passed 603 native tests, including readable-source selection, uploaded-material extraction, materials-first assessment lineage and legacy ordering. `outline-sources.spec.ts` passed 10/10 desktop/phone cases, including source explanation context, attachment reload, seven response formats and separate section assessment preservation. Hosted inference was unavailable; model quality is not certified. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed); the way from a question to its lesson and on to the reference was opened on a draft of Gemini 3.5 Flash-Lite on 30 December 2026; an uploaded file is not proven with a real provider |
| T27.5 | Verify publication to student learning, scored attempts, progress, staff monitoring and selected-context practice. | Current native verification passed all 603 tests; focused 32-case desktop/phone browser coverage passed delivery, student attempts, practice scope/source, official-grade separation and monitoring paths. See validation results. | Verified locally; real provider not proven, see T28.5 |
| T27.6 | Complete integrated role/viewport regression, documentation captures and release gates. | Focused routing passed 13 cases with one expected skip. The 22 December `npm run verify` passed documentation, lint, both type-check projects, all 128 native test files, production build and deployment checks. Full `npm run test:browser` passed 962 of 976 cases with 14 expected skips. Targeted snapshots passed 6/6 and all 11 changed source images were opened, visually reviewed and hash-recorded. The reviewed migration is applied. Remote `main` commit `e06dc3415dbd1f5079d4256c76451e30886d7534` deployed as `dpl_4eU5NHmVSRE1fKuQQkbwH9gsDqmY`, status **Ready**; the canonical home and health endpoint both returned HTTP 200. Health reports no hosted provider connected. Earlier browser failure totals and recovery history are in [validation results](versions/2026-12-08-second-pass-audit/validation/results.md). | Complete |
| T27.7 | Retry an instructor's generated draft save without regenerating. | Desktop and phone checks confirm that the retry sends the same generated assessment and that reload replays neither generation nor saves. The focused desktop capture shows the failed save and **Retry save**. Saving compatible intermediate topic batches across reload is separate work. | Tested |
| T27.8 | Let students choose a week, one topic within it, or specific materials for practice. | `student-learning.spec.ts` passed desktop and phone: topic changes clear material choices, hidden or future content stays absent, the generation command contains only the selected publication version, and reload reopens the saved session without another generation. Desktop and phone practice-builder captures passed and were visually reviewed. The fixture uses controlled academic and provider transport; it does not prove live inference. | Ready (live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed) |
| T27.9 | Keep selected source quotes and lookup results bound while enabling a second source-basis lookup from the open phone popover. | The updated action is available inside the popover. The selected passage changes only after confirmation; the prior quote/result remains visible until then. Four focused browser specs passed 17/17 on desktop and 17/17 on phone. The targeted snapshot run passed 8/8, all 16 changed images were reviewed and hash-recorded, and `npm run docs:check` passed. | Tested |
| T27.10 | Recover stale instructor course links after verifying the current teaching load. | Desktop and phone coverage checks the unavailable explanation, authorized Admin support, retry after a temporary failure, restoration without a write and unobstructed dialog text. Manual 44 records both viewports. | Tested |
| T27.11 | Return focus from a restored Class Code popover to the current enlarge control. | Focus waits for the class modal to become visible again after Escape or close. Eight browser cases passed across ordinary Instructor and verified Admin, both themes and both viewports. The capture suite also checks focus after reload and decodes the QR directly from each saved popover screenshot. | Tested |

21 December 2026. Verification passed all 128 native files after each file was given a fresh Node process. The subsequent browser run was interrupted at desktop case 453 of 974. Follow-up work recovered the class code focus behavior and verified the Dean and Coordinator delivery views and delivered assessments on desktop and phone. The working candidate includes the five newer commits from remote `main` that affect Pulse. The [validation record](versions/2026-12-08-second-pass-audit/validation/results.md) records the evidence for the final integration and release.

## 29 December 2026 - Make the core flow work end to end with a real AI provider (G28)

For the builder session, which sees only this repository and this plan. Checked against `main` at `5016abe2` on 29 December 2026. File paths are inside `edupulse-app/` unless they start with `feature-documentation/` or name a root file. The provider changed from Gemini to Claude later the same day (`DEC-20261229-003`).

| Task | Work | Acceptance and evidence | Stage |
| --- | --- | --- | --- |
| T28.1 | Correct the project instructions and the tracker | New sessions start from true instructions, and released rows say Ready. The search for the pasted text and the Haiku rule finds nothing. 56 rows moved to Ready; the test or migration that each one names was found in `49cfd636`. Live with stage 1 in `f61f7905`, deployment `dpl_2cctpH2UBNhowka9FqrWWunWJ6gD`. | Ready |
| T28.2 | Claude requests that fail clearly | Each failure names its cause and what to do next. `tests/anthropic.test.ts` covers every row of the table below, and `tests/topic-generation.test.ts` covers the waiting, the stop and a declined topic. `provider-connection` passes on desktop and phone. The real service's refusals of an unknown key and of an account without credit are recognised; a real draft is not proven, see T28.4 and T28.5. Live in `f61f7905`, deployment `dpl_2cctpH2UBNhowka9FqrWWunWJ6gD`. | Ready |
| T28.3 | The model and its cost named before you generate | The Generate dialog names the model and an estimated cost: `tests/generation-cost.test.ts`, `tests/model-lifecycle.test.ts`, and `tests/browser/generate-drafts.spec.ts` on desktop and phone. The tokens per request are assumed until T28.4 measures them. Live in `f61f7905`, deployment `dpl_2cctpH2UBNhowka9FqrWWunWJ6gD`. | Ready |
| T28.4 | Prove a full draft on this computer with a real key | `npm run ai:prove` prints PASS with a real provider. The command is ready, and `tests/prove-generation.test.ts` checks it with a stand-in. The owner's key works, and Claude lists 16 models for it. Two real runs on 29 December stopped at the first request with `PROVIDER_CREDITS`, because the account has no API credit. Nothing was written and nothing was spent: **not proven**. | Build |
| T28.5 | Gate 1: one topic, live | One real material and one real assessment reopen with their sources. Done on the live site on 29 December 2026 at the owner's request, with Gemini 3.5 Flash-Lite: IT 103, week 11, "t-Test, Chi-Square Test". The material has 17 sections, 11 with a source passage. The assessment has 10 questions, all with a source passage. Both reopened in a new tab with their sources and stay unpublished drafts. Two differences from the plan: the class is in 1st Semester, because no 2nd Semester course load exists yet, and the drafts came from the topic's own form, because every open week already had content. "Generate drafts" and 50 questions are left for gate 3. Claude is still not proven, see T28.4. | Ready |
| T28.6 | Store several keys per provider | Two Claude keys of one account both stay, with one in use, and a key with a long model list can be saved: `tests/provider-migration.test.ts`. One damaged key does not hide the others, and an earlier local database keeps its key: `tests/provider-store.test.ts`. The migration was applied on 29 December 2026. Live in `fdee6811`, deployment `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. | Ready |
| T28.7 | The server remembers, labels and switches keys | A failing key is named and stays in use, and nothing switches by itself. Two Claude keys can be named, switched, replaced and disconnected, and stay after signing out and in: `tests/provider-store.test.ts`, with synthetic keys. Live in `fdee6811`, deployment `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. | Ready |
| T28.8 | Saved keys in Settings | Each key shows its name, account, last use and last problem. Two Claude keys are added, named, switched and disconnected one at a time, and stay after a reload, on desktop and phone: `tests/browser/provider-connection.spec.ts`, with synthetic keys. Live in `fdee6811`, deployment `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. | Ready |
| T28.9 | Switch keys in one click, and name the key in errors | The chat's model button lists the saved keys, and one click switches. When a key fails, the chat, its drafting card and the Generate dialog name it, offer another key and then continue with what is missing, on desktop and phone: `tests/browser/pulse-sessions.spec.ts` and `tests/browser/generate-drafts.spec.ts`, with synthetic keys. Live in `fdee6811`, deployment `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. | Ready |
| T28.10 | Submit and mark any assessment that can be delivered | A student submits 3 to 200 answers, the instructor marks them, and the student, the instructor and the Dean read the same score: `tests/assessment-length.test.ts` and `tests/load-block-sections.test.ts` (50 questions, 47 of 50 after marking). `tests/browser/delivered-assessments.spec.ts` and `tests/browser/student-learning.spec.ts` do it on screen with 12 questions, as student, instructor and Admin demonstration. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.11 | Everything the Dean needs to load is on Home | Home of the Dean and the Program Coordinator has **Set classes start**, **Upload course load (Excel)**, **Upload class lists** and **All courses**: `tests/browser/dean-records.spec.ts` checks the four for both roles, before and after the first load, and `class-lists.spec.ts` and `term-calendar.spec.ts` finish each step from Home. Pictures in Manual 36 and 46. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.12 | Classes in the other semester are never hidden | Home of the instructor and of the student says "You also have 2 classes in 2nd Semester · AY 2026–2027." with "Show them", which switches the semester: two tests in `tests/browser/course-semesters.spec.ts`, on desktop and phone. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.13 | Say which references can be read, right after the upload | An upload in the class or on the Syllabus page is followed by "Reading 3 references (1 of 3)" and then by the counts, the names and "Open references": `tests/reference-reading.test.ts` and two tests in `tests/browser/approved-course.spec.ts`, on desktop and phone. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.14 | Add a reference when the syllabus has none that can be read | The references panel also shows for a syllabus without references. A link or file added there is marked "Added by you, not in the approved syllabus file", is indexed, and the next draft uses it: `tests/reference-intake.test.ts` and three tests in `tests/browser/retained-sources.spec.ts`, on desktop and phone. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.15 | A missing drafting button explains itself | Stream, the Drafting header, each week and topic, the Generate drafts dialog and the Deliver dialog say in one line why something is not offered and what comes next. `tests/drafting-reason.test.ts` holds every case and their order; `generate-drafts`, `finished-weeks` and `instructor-courses` show the lines in the browser. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.16 | Open the exact source of every section and question in a dialog | Document, slides, read-only assessment, editor, answer key and delivered materials each have "Source passage" on every AI-made section and question. It opens a dialog with the passage and, for a question, the reference behind the lesson section. The reader header counts the items with a source. `tests/draft-source-passages.test.ts` and one browser test in `stream-courseware`, `delivered-assessments` and `student-learning` show it. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.17 | Practice that explains its answers and shows its source | Practice from a reading, an advanced reading or a finished quiz has five multiple-choice questions, each with an explanation and the passage it came from. `tests/practice-source.test.ts`, `tests/block-delivery.test.ts` (the database accepts the sets) and `student-learning` (failed, slow and reloaded requests, SYS-029) show it with synthetic answers; real provider not proven. Live in `22bed307`, deployment `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. | Ready |
| T28.31 | Gemini answers with complete JSON, and its failures say what to do | Added on 30 December 2026: the live check of stage 3 found that Gemini could not finish a lesson, because its replies were not valid JSON four times in a row. EduPulse now asks Google for JSON, gives the thinking its own room, and tells a cut-off, blocked or empty reply, a busy minute, a used-up day and a model without allowance apart: `tests/gemini.test.ts`. The refused lesson then finished on the live site with Gemini 3.5 Flash-Lite: 5 sections, 4 with a source passage. | Ready (live in `8c77a439`, deployment `dpl_Aq1gzpykgRLiFwnNPvSXtspSGJ29`) |
| T28.18 | One set of item actions for the buttons and the chat | Checking, delivering, hiding, revising, removing, saving, setting dates and adding a week go through one module, `src/utils/classItems.ts`, with the messages they had: `tests/class-items.test.ts` holds one success and one refusal for each. `instructor-courses`, `block-delivery`, `finished-weeks` and `delivered-assessments` pass unchanged in the browser. Setting only dates on a checked assessment keeps it checked. Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.19 | Keep the earlier version | An item that has earlier versions shows **Earlier versions** in its menu and its topic: up to three, each with date and reason, **View** and **Restore**. `tests/item-versions.test.ts` holds the limits, the order of removal and the restore; `tests/load-block-sections.test.ts` shows that a publication and a student never receive one; `instructor-courses` and `finished-weeks` do it on screen, on desktop and phone. Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.20 | AI edits work on long assessments | Question 120 of 150 can be rewritten, with the questions around it in the request, and a list of 200 is full: `tests/item-edits.test.ts`. The questions of the courseware packs, which name their choice format, can be edited too; before, every AI edit of them failed. `pulse-list-edits` passes in the browser. Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.21 | A changed item keeps a real source | A changed question needs an exact quotation from the teaching material; after two attempts without one, nothing changes and the message says so. A changed section without a passage is kept and named. `tests/grounded-changes.test.ts` covers both, an explanation-only change, twelve questions within 18,000 characters and an old request. Correction: the reply to an explanation-only change has no passages; the app moves the saved passage to the changed question (T28.22). Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.22 | Change, correct or remove what the AI made | **Change with AI** stands in the menu and the reader of an item, in Stream and in Drafting. Before and after are compared with their sources and then saved as a draft; the earlier text stays under Earlier versions. `tests/content-change.test.ts` holds each status, a stale copy and the sources; `instructor-courses`, `stream-courseware` and `finished-weeks` do it on desktop and phone. Shown with synthetic answers; real provider not proven, see gate 4. Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.23 | Add to an item, or write all of it again | **Add** puts 1 to 50 questions or 1 to 3 sections into an item, and **Write it all again** replaces its text; both name the number of AI requests first and keep the item's id, title, place, files, dates and limits. `tests/topic-generation.test.ts` and `tests/content-change.test.ts` hold the limits, the avoided questions and the kept settings; `instructor-courses` does both on desktop and phone. Shown with synthetic answers; real provider not proven, see gate 4. Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.32 | A short outage no longer ends a draft, and a part says what is missing | Added on 30 December 2026: on the live site Google answered one batch with a server error. The assessment was saved with 10 of 50 questions, and the dialog said only "Draft saved". Now a server error or a lost connection to a provider carries a waiting time, and a run waits twice, the second time longer, before it gives up. A part is marked **Saved in part** with its number of questions and the way to add the rest: `tests/topic-generation.test.ts`, `tests/gemini.test.ts`, `tests/anthropic.test.ts` and `generate-drafts`. Live in `6a4efa34`, deployment `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. | Ready |
| T28.33 | A save by button sends only what changed | Added on 1 January 2027: in the live check of stage 4, **Save change** ended in a timeout on a slow connection and then took 74 seconds. Every save by button (**Save change**, **Mark checked**, **Deliver**, a class command) still uploaded the whole workspace, up to 1.9 MB for the trial accounts, and read it back. It now sends only the changed items, like the automatic save, and gets back only the new revision. A change that cannot be told that way still sends everything, and a save whose answer is lost is found by reading, not sent twice: `tests/browser/workspace-recovery.spec.ts`. Live in `df0db943`, deployment `dpl_EuEtXbC93VigxuoHW6ybeYthvF4Q`. | Ready |
| T28.35 | "Harder" and "Easier" change what is asked | Added on 2 January 2027: in the live check of stage 4, **Harder** gave a question with the same choices in other words. The request now says what a harder question is (apply, compare or explain in a new situation, with wrong choices a learner could really make) and what an easier one is (one stated fact in plain words). It counts for the button and for the chat, and the answer still needs a quotation from the lesson: `tests/grounded-changes.test.ts`. Live in `df0db943`, deployment `dpl_EuEtXbC93VigxuoHW6ybeYthvF4Q`. | Ready |
| T28.24 | The chat knows every loaded course | The chat finds every course in the instructor's loads of the chosen semester by code and by title, also one outside the curriculum: `tests/pulse-routing.test.ts` and `tests/browser/pulse-tools.spec.ts` ("Generate week 2 for GE ELEC-IT" reaches the generation card). Live in `b4c3754a`, deployment `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. | Ready |
| T28.25 | Read a class command | A pure reader turns a sentence into one class command, one question with choices, or a reason, without an AI request: `tests/class-commands.test.ts` is a table of the sentences of T28.29, their variants, every question and refusal, and sentences that are not commands. It also reads "extend by 2 days", "remove the time limit" and "release now". Live in `b4c3754a`, deployment `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. | Ready |
| T28.26 | Run class commands from the chat | Mark checked, deliver, hide, prepare a revision, remove a draft, set dates and limits, announce and add a week work from the chat. Each shows a card with the item and what will change, and saves only after **Confirm**: `tests/class-proposals.test.ts` and `tests/browser/pulse-class-commands.spec.ts` (saved state after a reload, Cancel, a missing class, a failed save), on desktop and phone. Live in `b4c3754a`, deployment `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. | Ready |
| T28.27 | Change content from the chat | "Make question 3 of the IT 204 week 2 quiz harder" shows before and after with their sources, then **Save change**. Adding, removing and writing an item again work the same way: `tests/browser/pulse-class-commands.spec.ts` covers each, and a stopped, refused or discarded change that saves nothing, on desktop and phone. Shown with synthetic answers; real provider not proven, see gate 5. Live in `b4c3754a`, deployment `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. | Ready |
| T28.28 | "Where is this from?" | "Where is question 3 of the IT 204 week 2 quiz from?" answers with the passage, its title and place, the lesson section behind it and **Open source passage**, without an AI request. Without a number it says how many questions have a source. `tests/browser/pulse-class-commands.spec.ts` covers a source, none, and a lesson that changed since, on desktop and phone. Live in `b4c3754a`, deployment `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. | Ready |
| T28.29 | Fourteen sentences, five roles | All fourteen sentences work in order for one new week, for the instructor and for the verified Admin in an instructor's view, and change nothing for the Dean, the Program Coordinator and the student: `tests/browser/pulse-class-commands.spec.ts`, on desktop and phone, with synthetic answers. Gate 5 follows. Live in `b4c3754a`, deployment `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. | Ready |
| T28.34 | Pulse's cards and counts with a real class | Added on 1 January 2027, from the live check of stage 5 in a class with 17 blocks. The title of a card was hard to read in dark mode, a choice with a long title left its card, and a delivery card named the same opening time 17 times. Pulse also answered "how many are the students and instructors" with an unrelated source. Card titles are light in dark mode, long choices wrap, blocks that open together are named once ("All 17 blocks open Mon, Feb 15, 8:00 AM"), and a short question about numbers of people or classes is answered from the account's own records: `tests/block-calendar.test.ts`, `tests/account-summary.test.ts`, `tests/browser/pulse-class-commands.spec.ts`. Live in `df0db943`, deployment `dpl_EuEtXbC93VigxuoHW6ybeYthvF4Q`. | Ready |
| T28.36 | A short "correct" is carried out, and a deadline before the opening is named | Added on 2 January 2027, from the live check of stage 5. "Correct question 5 of the … week 15 quiz" made the model ask which wording was wanted. The request now says that "correct", "fix" or "improve" alone means to check the facts, wording, choices, answer key and explanation against the lesson, and a question from the model about a change is answered once by the app before the instructor sees it: `tests/grounded-changes.test.ts`. A deadline could also be set before the week opens, so that no student could open the quiz in time. The card in Pulse and **Set delivery** now name the blocks that open later: `tests/block-calendar.test.ts`, `tests/browser/pulse-class-commands.spec.ts`. | Complete |
| T28.37 | A question about numbers gets the numbers | Added on 2 January 2027, from the live check of `df0db943`. T28.34 made Pulse read the account's records for "how many are the students and instructors", but the answer still named no totals, asked "Did you mean … student and instructor??" about a correct plural, and repeated the role. Pulse now answers with totals, without a model: the Dean, the Program Coordinator and the System Admin read the registered students, the instructors with an account and the courses on record; an instructor reads the registered students, the account's courses and the enrolled students of each, and is told who can see the number of instructors. A question about results ("how many passed") or about "my students" keeps its former path, and a student account gets no totals. A plural is no longer called a mistake, and misspelled plurals such as "instuctors" are understood: `tests/account-counts.test.ts`. | Complete |
| T28.38 | "Harder" is checked, and a full title names its item | Added on 2 January 2027, from the live check of `df0db943`. With the explanation of T28.35, "Make question 3 … harder" gave a question in a new situation whose right answer was still the earlier list, so a learner could recognize it. The app now compares the right answers. When a long answer, or a short answer to a reworded question, stays the same, the AI is asked once more for a concrete case. If the second reply is not better or fails, the first valid change is shown with the note "Question 3 has the same right answer as before. Check whether it is harder." A command that says the full title of an item no longer asks "Which one?" when another title starts with the same words: `tests/grounded-changes.test.ts`, `tests/content-change.test.ts`, `tests/class-commands.test.ts`. | Complete |
| T28.39 | Nobody has two classes at the same time | Reported by the owner on 2 January 2027 as a fixed problem that returned. In one academic term, no student, no block and no instructor may have two class meetings at the same time; one may start when another ends. Counted on the live records the same day (1st Semester 2026-2027): 323 of 1,032 students with a timetable have a clash, from 35 pairs of classes, and 6 instructors have 23 clashing pairs. Cause: `scripts/populate-academic-data.ts:51` (25 November) gave classes hours from a counter and filled them to 35 students without reading other classes' times. The rule of 29 November (T8.3) refuses only new instructor clashes, kept the existing ones and never covered students or blocks. To build: one database rule for every way of writing a class, a meeting time or a class list; a correction of the existing records that never changes a printed time or an uploaded class list; the script; and a test for students, blocks and instructors. **Built on 2 January 2027:** migration `20270102090000` refuses a student or full section name with two classes at once on every way of writing a class, and keeps the class lists of the Dean in step with an instructor's roster changes. The correction of the live records was rehearsed in a transaction that rolled back: 55 generated hours move to free times, two printed hours that were read into the wrong column are restored, and three pairs of blocks exchange students that the script had placed. The clashes fall from 1,133 to 105 and no enrollment or attempt is lost. The 105 that stay, and two instructor pairs, are in classes of the two instructors whose courses are left untouched; the owner decides about them. | Verified locally; not live |
| T28.30 | The live run, then close the trackers | All seven steps are finished on the live site by following section 6. | Draft |

Gate 1 is T28.5. Record the date and result of every gate in the Log.

### Context

EduPulse's core flow runs from the Dean or Program Coordinator to the Instructor, then the Student, then monitoring. Most of it is built and live, but nobody has completed it with a real AI key. Every recorded generation test used synthetic answers.

The owner also cannot yet see every source, correct AI content from the class page, give the chat ordinary commands, or keep two keys of one provider. Reading the code for this plan found one more fault that stops the flow: **students cannot submit, and instructors cannot mark, an assessment with more than five questions**, while the default draft has 50.

When G28 is done, the owner completes all seven steps on the live site, with a real key, in a Second Semester 2026-2027 class, by following section 6. An AI step proven only with synthetic answers is not done.

This planning session only read code and documents. It ran no tests, builds, migrations, deployments or AI requests.

### 1. Definition of done, and the flow today

#### What each role must be able to finish

| Role | On the live site, this role can |
|---|---|
| Dean | From Home: upload course loads from the College's Excel schedule, set when classes start, place class lists in blocks, and correct a load or block. Follow each class's syllabus and delivery, and read scores. Never see answer keys. |
| Program Coordinator | Do the same loading and delivery work as the Dean, without student results. |
| Instructor | Find each loaded block as a class, upload the approved syllabus, learn which references can be read, and draft materials and assessments. See the source of every section and question. Redirect anything the AI made. Check, deliver, set dates, mark written answers and monitor. Do the same by chat. |
| Student | Open the class and its materials, practise with AI quizzes that explain and cite the reading, and get reminders before due dates. Answer the official assessment alone, then review the answers and explanations. |
| System Admin in Switch View | Open each role's view and help with each step using the Admin's own key. Attempts made this way are labelled demonstrations and never count as student results. Private class work stays closed. |

#### The seven steps

| Step | What the role does | What is saved | Features that support it | State today | Where it shows |
|---|---|---|---|---|---|
| 1. Load | Upload the course load, set classes start, upload class lists | Loads, block sections (each becomes the instructor's class), class lists, term calendar | `TeachingLoadImport`, `DeanTermCalendar`, `DeanClassListImport` | **Works.** Missing on Home: the class-list and Classes-start buttons, which exist only on `/records`, a page no menu opens | `tests/load-block-sections.test.ts`, `tests/browser/teaching-load.spec.ts`, `class-lists.spec.ts`; gap in `DeanCourses.jsx` (Panel `actions`) |
| 2. Syllabus | Open the class, upload the approved syllabus, check the outline | Syllabus with outline, reference list and original file | `ApprovedSyllabusIntake`, `SyllabusSources` | **Works** for the outline. **Missing** in the class: which references can be read | `tests/browser/approved-course.spec.ts`; gap at `InstructorCourses.jsx:57` against `pages/Syllabus.jsx:1096` |
| 3. Generate | Press Generate drafts for a week | A material draft, then an assessment draft written from it | `GenerateDrafts`, `src/utils/topicGeneration.ts` | **Works only with synthetic AI** | `tests/topic-generation.test.ts`, `tests/browser/generate-drafts.spec.ts`; the 28 December entry of the Log above says no real run |
| 4. See the source | Open the source of a section or question | Passages kept with the draft (`content.ai.passages`) | `DraftSourceNote`, `CitedSourceFileDialog` | **Partly missing.** A small popover in two views only; nothing in slides, read-only assessments, the answer key or delivered readers | `DocumentViewer.jsx:164`, `AssessmentEditor.jsx:174` |
| 5. Redirect | Ask for a correction, rewrite, addition or regeneration | The changed draft and the earlier version | none on the class page | **Missing.** Regenerate exists only on a page that assigned classes are sent away from; no earlier version is kept | `CourseWorkspace.jsx:275,303`, `pages/Courseware.jsx:84` |
| 6. Deliver and learn | Check, deliver; students read, practise, answer | Publications, reading progress, practice sets, attempts | Delivery, `StudentPractice`, `AcademicLibrary`, reminders | Delivery and reminders **work**. Assessments over five questions are **broken**. Practice **works only with synthetic AI** | `tests/browser/delivered-assessments.spec.ts`, `tests/student-progress.test.ts`; fault at `server/domains/academic.ts:114,119,120` |
| 7. Monitor | Read delivery, access and scores | nothing new | `InstructorMonitoring`, `MonitorOverview`, `deliveryOversight.ts` | **Works** | `tests/monitoring.test.ts`, `tests/delivery-oversight.test.ts`, `tests/browser/monitoring.spec.ts` |
| Chat | Give the same commands by typing | same records | `components/pulse/`, `src/agents/` | **Mostly missing** | `src/agents/skills.ts:22`, `Pulse.jsx:494-619` |
| Keys | Keep and switch several keys | Encrypted keys per account | `ProviderConnection`, `PulseModelPicker` | **Missing** beyond one key per provider | `supabase/migrations/20261107073514_account_provider_connections.sql` |

#### The scan of `7c513e75`, checked

The owner's request listed 12 findings: (1) no hosted key is proven to work; (2) every account needs its own key; (3) only one key per provider is kept; (4) the Generate button depends on the class; (5) regeneration is out of reach; (6) the chat cannot run most commands; (7) the chat knows only the fixed 60-course curriculum; (8) references are handled two ways; (9) the cost per topic; (10) the Dean's Home failed on the live site; (11) the trackers lag the code; (12) `edupulse-app/.claude/CLAUDE.md` has stray text.

Findings 1 to 7, 9 and 12 are right. Finding 6 was confirmed by reading; the 13 commands were not run again. Four need a correction:

- **1, partly out of date.** The live generation check says "Generation verified" for the saved Gemini key. No Claude key is connected yet, and a full draft is unproven with any key.
- **8, corrected.** Uploading in the class does not read references at that moment, but generation still reads linked references itself. A printed book stays a listing without text.
- **10, closed.** Migration `20261229100000` is applied and recorded in `feature-documentation/backend-system/vercel.md`. The Dean's Home was opened live and 30 reads returned 200.
- **11, updated.** T9.9, T9.10 and T10.5 now say Complete, although they are live.

#### What the scan missed

1. **Five-answer limit.** The server accepts 3 to 5 answers (`submit`, `respond`) and 3 to 5 marks (`grade`) at `server/domains/academic.ts:114,119,120`. `server/http.ts:262` also refuses an answer sheet over 5,000 bytes. The database has no such limit.
2. **Key records can grow too large to save.** Since `09b9ff06` the model list is stored inside the encrypted key, which is limited to 6,000 characters. A list of about 20 Gemini models, or OpenRouter's full list, no longer fits, and connecting fails with "Saved AI connections could not be loaded". Claude's present list of about 16 models fits, at about 5,200 characters, with room for two more.
3. **One unreadable key hides all saved keys** (`decodeProviders` in `server/providerStore.ts`).
4. **Claude answers can be cut off, and its failures look alike.** Current Claude models think before they answer, and the thinking uses the same limit as the answer, but `server/providers.ts:69-80` assumes that they do not think. A declined request is not recognised. A monthly spend limit looks like a busy minute or a wrong model, and an overloaded minute stops the run. Gemini has similar gaps, which are now on the later list.
5. **Practice from a reading or a finished quiz has no explanations and no source.** Only custom practice has them (`server/domains/practice.ts`).
6. **Workspace space.** One topic with three contents and 50 questions takes about 102 kB, so one instructor's 3 MB workspace holds about 28 topics. A saved syllabus file can use up to 1 MB of that. One course fits; two full courses at 50 questions do not.
7. **Switch View keeps references under the Admin's account.** The instructor does not see those copies later, and the Admin does not see the instructor's.
8. **Demonstration attempts never count in monitoring**, so the final run needs a real student sign-in that the owner controls.
9. **A section can rightly have no source.** The writer may add original examples, so the screen must be able to say "No source recorded".
10. **The lists of known failing browser tests are out of date.** The full suite on `49cfd636` gave 1,027 passed, 15 skipped, 0 failed.

### 2. Questions and answers (29 December 2026)

| Question | Recommended | The owner's answer | What it settles |
|---|---|---|---|
| Which provider writes drafts? | Gemini, with the saved key | **Claude** (changed later the same day) | T28.2 to T28.5 use an API key from Claude Console. The saved Gemini key, which showed "Generation verified", keeps working as it does today. |
| Which Claude model writes drafts? | The newest Sonnet, now Sonnet 5.6 | Not named yet | A new Claude key already starts on the newest Sonnet (`server/modelLifecycle.ts:63`). The owner can choose another model in Settings without a code change; section 5 compares the costs. The 50-question default stays (R-I7). |
| May the Admin share one key with a daily limit? | No, one key each | **No, one key each** | ADR-004 stays. A shared key goes to the later list. |
| Which class for the final run? | A Second Semester class | **A real 2nd Semester class** | Real students see what is delivered, so section 6 ends with a clean-up. |
| Does an assessment cover earlier topics? | Its own topic only | **Its own topic only** | T10.1 closes with no further work. |

**Claude.** EduPulse uses an API key from Claude Console, which Settings already accepts and Anthropic bills separately. It never uses a Claude subscription login, because Anthropic does not let third-party apps route requests through plan logins. Max, Ultra and Team plans do include monthly API credits that can pay for such a key (section 5).

### 3. Tasks in build order

#### Rules for every task

1. One commit per task, in order. Start a stage only after the owner confirms the gate of the stage before it. Stage 0 has no gate: it changes documentation only, so push it, start stage 1, and let it deploy with stage 1.
2. Write the failing test first. Run commands in Windows PowerShell from `edupulse-app`. "Prove" lists file names; run them like this:
   - unit: `node --import tsx --test --test-concurrency=1 tests/<name>.test.ts`
   - browser: `$env:PW_DATA_DIR='.data/g28'; npx playwright test tests/browser/<name>.spec.ts --workers=1` (use a new folder name if the health check returns 503)
   - screens: `npm run build:capture`, then `npx playwright test --config playwright.snapshots.config.ts <scene>`
3. The same commit holds the code, its tests, the documents listed under "Docs", their screenshots, a `decisions.md` entry, the row in `feature-documentation/WORKFLOW-REGISTER.md`, and the task's stage in G28. `npm run docs:check` must pass. Never use `--no-verify`.
4. When a role check or a data read changes, test the ordinary role and the verified Admin in Switch View.
5. T28.6 holds the only migration in this goal. No task adds a page.
6. Tests use synthetic data. No key, real name, class list or syllabus goes into a file, log or screenshot. Do not touch the courses of the two instructors listed under "Seeded data and exclusions" in `CORE-FLOW-WORKSPACE.md`.
7. Every task also stops for the cases in the owner's build prompt: a real key is needed, paid credits would be spent, the pending migration list holds anything else, or the same check fails three times for the same cause. Every Claude request spends credit, so name the expected cost from section 5 when you ask. One yes covers only the runs you named. "Stop and ask" below lists only extra cases.
8. **A stage gate is a release plus the owner's check.** Run `npm run verify`, then `$env:VERCEL='1'; npm test; Remove-Item Env:VERCEL`, then `npm run test:browser`. Push. Apply the reviewed migration, if the stage has one, from a clean worktree after comparing the dry-run list. Run `npm run deploy:production -- --check`, then `npm run deploy:production`. Verify Ready, open one page per role signed in, then ask the owner to do the gate's clicks.

#### Stage 0. True instructions

##### T28.1 Correct the project instructions and the tracker

- **You see:** new sessions start from true instructions, and the tracker shows what is really live.
- **Change, `edupulse-app/.claude/CLAUDE.md`:** replace the pasted text in the five project fields with these values.
  - App: academic web app for the College of Information Technology, King's College of the Philippines (BSIT capstone): syllabus, courseware, delivery and performance.
  - Stack: React 19 and Vite, Node API in `server/`, one Vercel function in `api/`, Supabase, GSAP and three.js on the public pages, Playwright.
  - Users: System Admin, Dean, Program Coordinator, Instructor, Student.
  - Data: Supabase in production; local files under `.data` for development and tests.
  - Constraints: AI output stays a draft until the instructor checks it; answer keys and provider keys stay private; documentation and screenshots change with every feature; real class lists, loads and syllabi are never committed.
- **Change, both `.claude/CLAUDE.md` files:** replace the Haiku, Sonnet and Opus line with "Use the model and effort the owner chose for the session." In the root file, replace every list of known failing browser tests with "The full browser suite on `49cfd636` (29 December 2026) gave 1,027 passed, 15 skipped, 0 failed. Treat any failure as new."
- **Change, `CORE-FLOW-WORKSPACE.md`:** set a row to Ready when the test or migration it names is in the live commit (`git ls-tree -r --name-only 49cfd636`), and add "live in `49cfd636`, deployment `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`, full suite passed". A row that names neither keeps its stage. Do this for T7.5 (both rows), T7.6, T8.1 to T8.3, T9.1, T9.2, T9.5, T9.7 to T9.10, T10.4, T10.5, "Management Home term projection", "Replace broad Home and selected class retrieval", and every row of G13 to G27 that says Complete, Tested or Verified locally.
  - Add "real provider not proven, see T28.5" to T9.1, T9.2, T9.5, T9.7, T9.9, T10.2, T10.4, T10.5, T27.4 and T27.5.
  - Set T10.1 to Ready with the owner's decision: an assessment covers its own topic only.
  - Leave T7.7 at Build (T28.11 finishes it) and T12.1 at Complete (T28.30 finishes it).
- **Test first:** `Select-String -Path .claude\CLAUDE.md,..\.claude\CLAUDE.md -Pattern 'task-notification|Haiku'` finds lines before the change and none after.
- **Prove:** that command, `npm run docs:check`, `npm run check:decision-log`.
- **Docs:** `decisions.md`; trailer `Docs-Impact: none — project instructions and tracker only` if the hook asks for one.
- **Needs:** nothing.

#### Stage 1. One real result

##### T28.2 Claude requests that fail clearly

- **You see:** a Claude draft no longer ends half-written or with a vague message. The message says whether the key, the credit, a spend limit, a busy minute or Claude itself stopped it, and what to do.
- **Change:** the Claude branch of `invokeModel` (`server/providers.ts:69-118`) and `server/anthropic.ts`. Keep the existing `fetch`; no new dependency.
  - `max_tokens` = visible budget + 4,096, because Claude's thinking counts in the same limit. Correct the two comments that say otherwise (`server/providers.ts:69-71`, `server/reasoning.ts:1-4`).
  - Add `output_config: {effort: 'low'}`. Anthropic advises `low` for requests that used to run without thinking, and a live drafting request has only 98 seconds. If Claude answers 400 and names `effort` or `output_config`, which some older models do, send once more without it.
  - Keep sending no `temperature`, `top_p`, `top_k` or `thinking`, and no started answer, as today. Current models refuse sampling settings and started answers.
  - Check `stop_reason` before the text, and keep joining only the `text` parts.
  - `anthropicRequestError` also receives the error's `type`, its `details.error_code` and the `retry-after` header. Both callers pass them: `modelResponseError` (`server/providers.ts:197`) and `discoverModels` (`server/connections.ts:160-163`).

| Claude's answer | Code (status) | Message |
|---|---|---|
| `stop_reason` `max_tokens` or `model_context_window_exceeded` | `INCOMPLETE_RESPONSE` (502) | the existing text |
| `stop_reason` `refusal` | new `RESPONSE_BLOCKED` (502) | "Claude declined this request. Nothing was applied. Reword the topic or instruction, or choose another model." |
| no text | `EMPTY_RESPONSE` (502) | the existing text |
| 429 with `enforced_spend_limit_reached`, or 400 whose message starts "You have reached your specified" | `PROVIDER_CREDITS` (402) | "Your Claude account has reached its spend limit. Saved drafts are kept. Raise the limit in Claude Console, wait until it resets, or use another key." |
| any other 429 | `PROVIDER_QUOTA` (429) with `retryAfterSeconds` from `retry-after`, else 30 | "Claude temporarily rate-limited this request. Wait at least N seconds before retrying. Your saved connection is retained." |
| 529, or 503 with `overloaded_error` | `PROVIDER_UNAVAILABLE` (503) with `retryAfterSeconds` from `retry-after`, else 30 | "Claude is temporarily overloaded. Wait a moment, then try again. Your saved connection is retained." |
| workspace, low credit, 401, 402, 403, 404, 413, other 4xx and 5xx | as today | the existing text |

  - `patiently` (`src/utils/topicGeneration.ts:51`) waits only for `RATE_LIMIT`, `REQUEST_IN_PROGRESS`, `PROVIDER_QUOTA`, and a `PROVIDER_UNAVAILABLE` that carries `retryAfterSeconds`. It no longer waits for used-up credit, which some providers also report as 429.
  - `RESPONSE_BLOCKED` joins `contentFailure`, so a declined topic does not stop the others, and `src/lib/aiProviderRecovery.js`. It stays out of the writer's compact retry (`src/lib/rag/courseware.ts:433`), because the same request would most likely be declined again. For the same reason a declined piece of an assessment is asked for once. It also joins the chat Writer's list in `src/lib/rag/agents.ts:153`; without that, a declined chat answer would turn into source excerpts without a reason.
  - `PROVIDER_KEY_LIMIT` joins the `edupulse-ai-change` list in `src/lib/aiClient.ts:40`.
  - `server/http.ts:440`: `PROVIDER_QUOTA` no longer clears the verified state, because a limit says nothing about the key.
  - Use the real button names, "Synchronize model list" and "Optional generation check", in `server/anthropic.ts:5`, `server/providers.ts:203,205,225,228`, the NVIDIA message, `server/domains/providerOAuth.ts:42`, `server/systemLookup.ts:75` and `PulseModelPicker.jsx`.
- **Test first:** new `tests/anthropic.test.ts` with a mocked `fetch` covers every row of the table, the token budget, `effort` and the resend without it, skipped thinking parts, and that no sampling setting is sent. `topic-generation` gains: used-up credit and a spend limit stop at once; a busy or overloaded minute waits; a declined topic does not stop the next one.
- **Prove:** unit `anthropic`, `providers`, `connections`, `targeted-outline`, `topic-generation`, `provider-status`, `providerOAuth`, `openai-quota`; browser `provider-connection`.
- **Docs:** Manual 08 and 17, `backend-system/integrations.md`.
- **Needs:** T28.1.

##### T28.3 The model and its cost named before you generate

- **You see:** the Generate dialog says which model it will use and about what it will cost, such as "using at least 8 requests to Claude Sonnet 5.6, about $0.52". A new Claude key starts on the newest Sonnet, and a saved key keeps its model until you change it.
- **Change:** new pure `src/utils/generationCost.ts` with the names and list prices of Claude Haiku 5.5, Sonnet 5.6 and Opus 5.6, the date they were checked, and `estimateCost(model, requests)` from the tokens per request in section 5. It returns nothing for any other model.
  - In the `GenerateDrafts.jsx` footer, replace "to your connected AI provider" with the model's name, from `health.model` of `useAI()`. When there is an estimate, show it with "This is an estimate at Anthropic's list prices. Retries add to it." and the link "Your real costs in Claude Console" (`https://platform.claude.com/spending/cost`, new tab). The dialog reads the AI status when it opens, because Home does not. On phones this text has its own row above the buttons.
  - Above 200 requests add: "This is a long run. If it stops, finished drafts stay saved and the same button continues later."
  - Keep the prices out of the saved key record, which has a size limit until T28.6.
  - `ProviderConnection.jsx:28`: the key link becomes `https://platform.claude.com/keys/api-keys`.
  - Leave `preferredModel` (`server/modelLifecycle.ts:63`) as it is. It already picks the newest Sonnet.
- **Test first:** new `generation-cost` (the three models, and none for another model); `model-lifecycle` (a list with Sonnet 4.6, 5.5 and 5.6 gives `claude-sonnet-5-6`, and a saved key keeps its model); `generate-drafts` (model name, estimate, link, long-run note, and no estimate for another provider).
- **Prove:** unit `generation-cost`, `model-lifecycle`, `connections`; browser `generate-drafts`.
- **Docs:** Manual 08 and 44; scene `instructor-course`.
- **Needs:** T28.2.

##### T28.4 Prove a full draft on this computer with a real key

- **You see:** `npm run ai:prove` prints PASS with the provider, model, number of requests, tokens, estimated cost, slowest request and source counts, or the exact step that failed.
- **Change:** new `scripts/lib/prove-generation.ts` (the logic), `scripts/prove-generation.ts` (the command) and the script `"ai:prove": "node --env-file-if-exists=.env.local --import tsx scripts/prove-generation.ts"`.
  - It uses a fresh `.data/ai-proof-<timestamp>` folder and the real API code, following the pattern in `tests/harness-delivery.test.ts`: requests to `/api/ai` go to `handleRequest`, all others go to the network. It reads `usage` from Claude's replies to count tokens, and sets `AI_TIMEOUT_MS=110000` so that the live time limit applies.
  - It saves a synthetic course TEST101 with one topic of two contents, attaches a synthetic text reference of about 6,000 characters, runs `draftTasks` and `draftTopics` with 10 questions, then reads the workspace again.
  - PASS needs: two saved drafts with status `draft`; at least half of the material's sections with a passage from the reference; all 10 questions, each with a passage found in the saved material; provider and model recorded.
  - It never prints the key or a raw reply. Exit codes: 0 pass, 1 failed step with its error code, 2 no key.
  - Put the measured tokens per request into `src/utils/generationCost.ts` and section 5. If the app's own checks refuse drafts written at `low` effort, compare `medium` and keep the better one.
- **Test first:** new `tests/prove-generation.test.ts` runs the same function with a stand-in provider: a good one passes, and one that leaves out every quotation fails. The app itself asks again when only one question has none, so the rule for each question is tested on the check of the saved drafts.
- **Prove:** unit `prove-generation`, `generation-cost`; then `npm run ai:prove`.
- **Docs:** `backend-system/integrations.md`.
- **Needs:** T28.2, T28.3.
- **Stop and ask:** before the first paid run (3 requests, about $0.20 on Sonnet 5.6; several times that if the app keeps refusing drafts), and when `edupulse-app/.env.local` has no Claude key (exit code 2). It needs these three lines: `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY=` with the key, and `ANTHROPIC_MODEL=claude-sonnet-5-6`. Use a key for one workspace, such as Default, because this file has no place for a workspace ID. If Claude fails three times for the same cause, report the cause.
  - With those lines, `npm run dev` and `npm run ai:smoke` also spend credit when they generate. Unit tests, browser tests and captures do not use the key.

##### T28.5 Gate 1: one topic, live

- **You see:** one real material and one real assessment, reopened with their sources.
- **Do:** release stage 1 (no migration). Then the owner does this in Switch View as the instructor of a Second Semester class that is not one of the two excluded instructors:
  1. Settings, AI & Knowledge, "Add a key": set "AI provider" to "Claude API", paste the key under "Provider API key" and press "Connect". The key's row should read "Claude · Claude Sonnet 5.6" and "In use". Then open the menu beside it and press "Check now".
  2. Home: choose "Next · 2nd Semester · AY 2026–2027" and open the class. Upload the approved syllabus if it has none.
  3. Drafting, Syllabus sources: "Search and read sources". At least one entry must say "Retained". For a printed book use "Attach readable copy".
  4. "Generate drafts": one week, 10 questions. A topic with 3 contents takes 4 requests, about $0.26 on Sonnet 5.6.
  5. Open both drafts and press "Source passage" on a section and on a question. Reload the page and open them again.
- **If it stops, the message says why:**

| Message | Cause | Next step |
|---|---|---|
| "The provider rejected this key or model permission" | Key | Replace the key |
| "Choose your Claude workspace" | The key covers several workspaces | Choose the workspace, or use a key for one workspace |
| "no available credits" | Credit | Add credit in Claude Console, Billing |
| "reached its spend limit" | Spend limit | Raise the limit in Claude Console, or wait until it resets |
| "Waiting N seconds for the provider" | Busy minute | Nothing; it continues |
| "Claude declined this request" | Claude's own safety check | Reword the topic or instruction, then try again |
| "The provider could not accept this request" | Our request | Builder: run `npm run ai:prove` and fix the Claude branch of `server/providers.ts` |
| "Saved AI connections could not be loaded" | Claude's model list has outgrown the saved record | Builder: do T28.6 first, as the one exception to rule 1, then repeat gate 1 |
| "reached its output limit" or "Not finished" | Size or model | Try again once; if it repeats, the builder fixes it here |
| "Needs a reference" | No readable reference | Attach a readable copy, then try again |

- **Test first:** none; this is a live check.
- **Prove:** the owner confirms steps 4 and 5. Record in G28 the date, model, sections, questions and how many have a source, with no names. Then replace "real provider not proven" in the rows T28.1 marked.
- **Docs:** G28 row and log, `decisions.md`.
- **Needs:** T28.2 to T28.4 released.
- **Stop and ask:** this whole task is the owner's check. Stage 2 waits for it.

#### Stage 2. Keys I cannot lose track of

##### T28.6 Store several keys per provider

- **You see:** nothing yet. Saved keys stay as they are, and a key with a long model list can be saved again.
- **Change:** one new migration, `supabase/migrations/20261230090000_multiple_provider_connections.sql`. If a newer migration exists by then, use the next free timestamp and correct this row. It must be safe to run twice.

| Part | Decision |
|---|---|
| New columns | `id uuid NOT NULL DEFAULT gen_random_uuid()`, `label text` (1 to 60 characters), `account_name text` (up to 120), `method text` (`key` or `sign-in`), `connected_at timestamptz`, `last_success_at timestamptz`, `last_error jsonb` (`{code, message, at}`, up to 800 characters). Add `connected_at` without a default, then set `DEFAULT now()`, so older rows stay empty. |
| Table keys | The primary key becomes `id`. Unique on `(owner_id, provider, connection_id)`. Unique on `(owner_id, provider) WHERE ciphertext IS NULL` for the disconnect marker. `edupulse_provider_active` stays: one key in use per account. |
| Size | `edupulse_provider_connections_ciphertext_check` becomes 40 to 500,000 characters, which is what the server already reads. |
| Unchanged | The provider list check, row-level security, table grants and `AI_CONNECTION_SECRET`. |
| `edupulse_save_provider` | Same name and arguments. `activate=false` works as today. Otherwise it refuses an 11th key of one provider (`22023`), takes the other key out of use, deletes that provider's marker, inserts or updates on `(owner_id, provider, connection_id)` and clears `last_error`. |
| `edupulse_import_provider` | Unchanged: imports an old cookie only when the account has no rows. |
| `edupulse_disconnect_provider` | Same name and argument. Deletes every key of that provider, or of all providers, and leaves one marker each. Write separate statements: collect provider names, delete, insert markers. |
| New `edupulse_use_provider_key(saved_id text)` | Puts exactly that key in use. Unknown key: `P0002`. |
| New `edupulse_disconnect_provider_key(saved_id text)` | Deletes that key and leaves the marker when it was the provider's last one. Never puts another key in use. |

  - Every function keeps `SECURITY INVOKER`, `search_path=''`, the existing account lock, and execute rights for `authenticated` only.
  - The live application keeps working with this table and these function names, so migrate first, then deploy.
  - `server/database.ts` gives the local table `ep_provider_connections` the same shape with statements that can run at every open. In `server/providerStore.ts`, `decodeProviders` marks one damaged row `unreadable` instead of failing the whole list.
- **Test first:** `provider-migration`: two Claude keys of one account both stay, only one is in use, a 40,000-character record saves, a second run changes nothing, an old row keeps its key, another account sees nothing. `provider-store`: one damaged row does not hide the others.
- **Prove:** unit `provider-migration`, `provider-store`, `provider-health`, `provider-retirement-migration`, `provider-status`; `npm run typecheck`.
- **Docs:** `backend-system/supabase.md`; amend ADR-004 (several keys per provider, same encryption and ownership rules).
- **Needs:** gate 1.

##### T28.7 The server remembers, labels and switches keys

- **You see:** nothing yet, except that a failing key is now named in its error.
- **Change:** `server/connections.ts` (a new `connectionCommand` input beside the existing strict `connectionInput`), `server/providerStore.ts` and the `providers` route in `server/http.ts`.

| Request | Result |
|---|---|
| `GET providers` | Each entry of `connections[]` gains `id`, `label`, `accountName`, `method`, `modelName`, `keyHint`, `connectedAt`, `lastSuccessAt`, `lastError`, `unreadable`. `keyHint` is the last four characters, worked out on the server; the key itself never leaves it. |
| `GET ?connection=<id>` | The saved model list of one key, also when it is not in use, so its model can be changed. No provider request when a list was saved. |
| `POST {operation:'use', connectionId}` | Puts that key in use. No provider request when its saved model list is present, even when the provider has withdrawn its model. |
| `POST {operation:'describe', connectionId, label, accountName}` | Renames it. |
| `POST {provider, apiKey, label?, accountName?}` | Checks the key as today, adds it and puts it in use. The same key again updates the saved one. Default label: the provider's name and the first number not in use, such as "Claude key 2". |
| `POST {provider, connectionId, apiKey}` | Replaces the secret. Id, label and history stay. If the new key is refused, the old one stays. |
| `POST {provider, connectionId, model}` | Changes the model. No provider request when the model is in the saved list. |
| `POST {provider}` or `{provider, model}` (older tabs) | Uses that provider's key in use, else its most recently used one. |
| `DELETE ?connection=<id>` | Disconnects one key. `?provider=` still disconnects all keys of a provider, and `sessionOnly=true` is unchanged. |

  - `createConnection` keeps the saved `id` unless a new key is being added. Today it makes a new id every time.
  - The label, account name, method, last success and last error are written with a plain update of the owner's own row. The existing grants and row-level security already allow it, so `edupulse_save_provider` keeps its arguments. If that update fails after a key was saved, the key stays and shows its provider and last four characters.
  - New `recordUse(identity, connection, outcome)` replaces rewriting the encrypted record after each request. Success writes `last_success_at`, at most once a minute, and clears `last_error`. A failure whose code starts with `PROVIDER_` or `MODEL_` writes `last_error`. Call it for chat, courseware, operator, practice and the generation check.
  - The `testedAt` in replies is the later of the sealed value and `last_success_at`. It is empty when a later error exists, unless that error is `PROVIDER_QUOTA` or `PROVIDER_UNAVAILABLE`. The guest cookie path is unchanged.
  - A failing key stays in use. The error names its label, and nothing switches to another key or model.
  - `server/systemLookup.ts` answers for the key in use and names it. So does the health reply. `server/domains/providerOAuth.ts` saves with `method: 'sign-in'`. `provider-workspaces` accepts `connectionId`.
- **Errors:** `KEY_NOT_FOUND` (404, database code `P0002`) "This saved key is no longer available. Refresh the list." `KEY_LIMIT` (409, database code `22023`) "You already saved 10 keys for this provider. Disconnect one first." `KEY_UNREADABLE` (409), with the key's label: "The saved key “Claude key 2” can no longer be read. Replace it or use another saved key."
- **Test first:** `provider-store`: add two Claude keys, switch, sign out and in; both remain and the chosen one is in use; a refused replacement keeps the old key; a failing key stays in use with its last error; a disconnected key does not return from an old cookie or a request that was still running.
- **Prove:** unit `provider-store`, `connections`, `provider-status`, `providerOAuth`, `openai-quota`, `openrouter-free`, `ai`.
- **Docs:** `backend-system/integrations.md`, ADR-004.
- **Needs:** T28.6.

##### T28.8 Saved keys in Settings

- **You see:** in Settings, AI & Knowledge, a "Saved keys" list. Each row shows the label, provider and model, the account it belongs to, the last four characters, when and how it was connected, when it last worked, its last problem, and "In use".
- **Change:** new `src/components/ai/SavedKeys.jsx` at the top of `ProviderConnection.jsx`. The key in use comes first, then the others by provider and label.
  - Row actions: button "Use this key"; menu "Rename", "Change model", "Replace key", "Check now" (the existing generation check, for the key in use), "Disconnect".
  - "Add a key" holds the provider, the key, "Name this key" (filled in with the default label), "Account it belongs to (optional)" and "Connect". Pasting no longer connects by itself, and choosing a provider no longer switches to it.
  - The account is typed by the user, because the provider does not tell EduPulse which account a key belongs to. For Claude, show below the field: "Keys of one Claude Console organization share its credit and limits."
  - Older rows show "Connected before key history was added". Without a label they show the provider and the last four characters, such as "Claude •••• 1a2b".
  - Disconnect asks first, with the key's label: "Disconnect “Claude key 2”? EduPulse deletes this saved key. Your drafts stay." Afterwards no other key takes over; the list says "No key in use. Choose a saved key."
  - Added while building: "Change workspace" for a Claude key and "Change account ID" for a Cloudflare key, because their fields belonged to the form that this list replaces. The provider cards say "Choose", because they no longer connect. Messages that named the old buttons now name "Change model" and "Check now". An open form, panel or menu returns after a reload, without what was typed.
- **Test first:** `provider-connection`: add two labelled Claude keys, switch, rename, disconnect the one in use, reload.
- **Prove:** browser `provider-connection`, on desktop and phone.
- **Docs:** Manual 08 and 19; scene `provider-connection` with synthetic keys only.
- **Needs:** T28.7.

##### T28.9 Switch keys in one click, and name the key in errors

- **You see:** the model button in the chat lists your saved keys. One click switches. When a key fails, the chat and the Generate dialog name it and offer "Switch key" and "AI settings".
- **Change:** move the list out of `PulseModelPicker.jsx` into a new `src/components/ai/SavedKeyMenu.jsx` and use it in the picker, the chat's error line (`Pulse.jsx:713`) and `GenerateDrafts.jsx`. `AIContext` gains `keyLabel`. A switch sends `{operation:'use'}`. "Try again" then continues with what is still missing.
  - Added while building: the list opens inside the error itself, because the chat hides its model button on a small screen while a dialog is open. Pulse's drafting card offers it too, also when some drafts were saved before the key failed. Without a key in use the button says "Choose a saved key". A new `src/components/ai/useSavedKeys.js` reads and switches the keys for all of them. `GET providers&saved=true` gives the saved list without asking the provider, so the list opens while a provider is down.
- **Test first:** `pulse-sessions` (switch from the chat); `generate-drafts` (a spend limit names the key; switching and "Try again" finishes the run; the same on Pulse's drafting card).
- **Prove:** browser `pulse-sessions`, `generate-drafts`, `provider-connection`.
- **Docs:** Manual 08, 09, 17 and 44; scenes `provider-connection`, `provider-status`, `pulse-navigation`, `instructor-course`.
- **Needs:** T28.7, T28.8.

**Gate 2.** Release with the T28.6 migration. The owner adds a second Claude key with a name and account, switches between the two in Settings and in the chat, signs out and in, and finds both keys with the same one in use. Both keys may come from one Claude Console account.

#### Stage 3. The seven steps, role by role

##### T28.10 Submit and mark any assessment that can be delivered

- **You see:** a student submits a 50-question assessment, the instructor marks it, and every view shows the same corrected score.
- **Change:** export `ASSESSMENT_QUESTIONS = {min: 3, max: 200}` from `server/contracts.ts` and use it for `submit`, `respond` and `grade` in `server/domains/academic.ts:114,119,120`. `MIN_QUESTIONS` and `MAX_QUESTIONS` in `topicGeneration.ts` read the same constant. In `server/http.ts:262` allow 600,000 bytes for `respond` and 32,000 for `grade`. No migration.
- **Test first:** new `tests/assessment-length.test.ts`: 3, 50 and 200 answers and marks pass; 2 and 201 are refused; ten written answers of 3,000 characters pass the size check. Extend `tests/load-block-sections.test.ts` to a 50-question assessment that is submitted and marked, then read the score as instructor, student and Dean (this closes K10).
- **Prove:** unit `assessment-length`, `load-block-sections`, `assessment-answer-review`, `monitoring`; browser `delivered-assessments`, `assessment-attempts` with a 12-question sample, as student and as an Admin demonstration.
- **Docs:** Manual 41 and 44.
- **Needs:** gate 2.

##### T28.11 Everything the Dean needs to load is on Home

- **You see:** Dean and Program Coordinator Home has "Set classes start", "Upload course load (Excel)", "Upload class lists" and "All courses" in one row.
- **Change:** in `DeanCourses.jsx`, give the Home panel the existing `DeanTermCalendar` and class-list `UploadButton`, and a link to `/records` with the chosen term. The dialogs already render on Home and its data already includes the student directory, so no new read is needed.
  - Until a load is confirmed, "Upload class lists" is disabled with visible text: "Confirm a course load first. Class lists go into its blocks."
  - The empty state lists the order: upload the course load, set when classes start, upload class lists.
- **Test first:** `dean-records` (line 26 now expects the button), `class-lists` and `term-calendar` started from Home for both roles.
- **Prove:** browser `dean-records`, `class-lists`, `term-calendar`, `teaching-load`.
- **Docs:** Manual 46 and 54, walkthrough 03; scene `dean-records`. Set T7.7 to Ready after the release.
- **Needs:** nothing new.

##### T28.12 Classes in the other semester are never hidden

- **You see:** when the chosen term is not the only one with classes, instructor and student Home say "You also have 2 classes in 2nd Semester · AY 2026–2027." with a "Show them" button.
- **Change:** new `src/components/academic/OtherTermNotice.jsx`, used in `pages/Dashboard.jsx` (it already holds the unfiltered records as `allData`) and `StudentHome.jsx`. It counts classes with `recordsForLoadTerm` for the other writable term and calls `select` from `useAcademicTerm`.
- **Test first:** `course-semesters` for both roles.
- **Prove:** browser `course-semesters`, `instructor-classroom`, `student-classroom`.
- **Docs:** Manual 41 and 44; scenes `class-stream`, `student-learning`.
- **Needs:** nothing new.

##### T28.13 Say which references can be read, right after the upload

- **You see:** after a syllabus upload in the class or on the Syllabus page, "Reading 8 references (3 of 8)", then "5 of 8 references can be read. 2 are book listings without text. 1 could not be opened.", with the names and an "Open references" button.
- **Change:** move the reading loop out of `SyllabusSources.jsx` (`read`) and `pages/Syllabus.jsx:1096` into one `readSyllabusReferences({syllabus, references, refresh, signal, onProgress})` beside `prepareSyllabusSources` in `src/lib/aiClient.ts`. Add the pure `referenceReport(rows)` to `src/lib/rag/syllabusReferences.ts`. All three places use them.
  - It runs after the syllabus is saved and never undoes the save.
  - Closing the class stops it, and the notice then says "Reading stopped. Open references to continue."
  - It needs no AI key and counts no AI request.
- **Test first:** `syllabus-sources` (the report's three groups, stop, one failed link); `approved-course` (the notice after a class upload).
- **Prove:** unit `syllabus-sources`, `reference-intake`; browser `approved-course`, `approved-syllabus`, `retained-sources`.
- **Docs:** Manual 30 and 31; scenes `approved-course`, `retained-sources`.
- **Needs:** nothing new.

##### T28.14 Add a reference when the syllabus has none that can be read

- **You see:** the references panel also appears when the syllabus lists nothing, with "Add a reference": a link, or a file up to 2 MB. An added entry is marked "Added by you, not in the approved syllabus file".
- **Change:** `SyllabusSources.jsx` shows the existing `ReferenceIntake` form with a new `list={false}` option. `onAdd` saves with `addSyllabusReference` plus `added: true`, after checking that the outline has not changed, as `TeachingFileAttachment.jsx` does. The flag stays in the syllabus and is not sent with requests, and the original syllabus file is untouched.
  - "Use this page" also indexes the page, as "Attach source link" already does.
  - `GenerateDrafts.jsx` counts references with `collectSyllabusReferences`, and "Attach more sources" opens the panel.
- **Test first:** `reference-intake` unit (the flag survives saving and is not sent); `retained-sources` browser (empty list, add a file, the draft then uses it).
- **Prove:** unit `reference-intake`, `syllabus-sources`; browser `retained-sources`, `generate-drafts`.
- **Docs:** Manual 31 and 44; scene `retained-sources`.
- **Needs:** T28.13.

##### T28.15 A missing drafting button explains itself

- **You see:** wherever "Generate drafts" or a topic's add buttons are missing, one line says why, with the next step.
- **Change:** new pure `src/utils/draftingReason.ts`, used by Stream, the Drafting header, each week and topic row in `CourseTopicWeeks.jsx`, and `GenerateDrafts.jsx`. It returns the first match:

| Order | When | Text | Button |
|---|---|---|---|
| 1 | View-only term | "This semester is view-only. Choose 1st or 2nd Semester, AY 2026–2027 to draft." | none |
| 2 | No approved syllabus | "Drafting needs the approved syllabus of this class." | Upload approved syllabus |
| 3 | No teaching weeks | "The syllabus has no teaching weeks yet." | Manage teaching plan |
| 4 | Every week finished | "Every teaching week of this class is finished, so its content is locked." | none |
| 5 | Nothing missing | "This week already has its material and assessment." (or "Every open week …") | none |
| 6 | No AI key in use | "Connect an AI key to draft." | AI settings |
| 7 | Not enough space | "Your workspace has room for about N more topics at M questions. Choose fewer questions or weeks." | none |

  - Space left = 2,950,000 bytes minus the current workspace. Estimate 12,500 bytes per content and 1,300 per question. When the selection does not fit, the dialog keeps "Generate drafts" disabled.
  - The Deliver dialog (`CourseTopicWeeks.jsx:488`) also explains its last silent case, a syllabus that is not active: "The syllabus of this class is not active, so nothing can be delivered. Activate it on the Syllabus page." with "Open Syllabus" (`/syllabus?tab=mine`).
- **Test first:** new `tests/drafting-reason.test.ts`, one case per row and the order; `generate-drafts` and `finished-weeks` show the text.
- **Prove:** unit `drafting-reason`; browser `generate-drafts`, `finished-weeks`, `instructor-courses`.
- **Docs:** Manual 44; scenes `class-stream`, `instructor-course`.
- **Needs:** nothing new.

##### T28.16 Open the exact source of every section and question in a dialog

- **You see:** every AI-made section and question has a "Source passage" button in all six instructor views: document, slides, read-only assessment, assessment editor, answer key, and delivered materials. It opens a dialog with the item, the source title and page, and the passage highlighted in its surrounding text.
- **Change:** new `src/components/courseware/SourcePassageDialog.jsx` on `ModalLayer`, replacing the popover in `DraftSourceNote.jsx`. Escape closes only this dialog; on the live site it closed the popover and the whole reader (seen at gate 1). "Open original at passage" still uses `CitedSourceFileDialog`.
  - For a question, add below it: "This lesson section comes from", with the reference passage of the section that holds the quoted sentence. New `passageChain` in `src/lib/rag/draftPassages.ts` finds it among the covered materials. If the sentence is gone: "The teaching material has changed since this question was written. This passage is no longer in it."
  - No passage: "No source recorded", then "This may be an example the AI wrote, or text you edited. Check it against your references before you mark it checked."
  - The reader header shows a count, such as "47 of 50 questions have a source passage".
  - Delivered views take `ai` from the workspace item (`entry.saved.content.ai`) in `ClassStream.jsx:284-293`. If the item changed since delivery, its key no longer matches and it shows "No source recorded".
  - Students never see the button, and published copies still contain no `ai` data.
- **Test first:** `draft-source-passages` (the chain, a changed material, no passage); `citation-repair` and `stream-courseware` (all six views, keyboard, Escape); `student-learning` (no button).
- **Prove:** unit `draft-source-passages`; browser `citation-repair`, `stream-courseware`, `delivered-assessments`, `student-learning`.
- **Docs:** Manual 31 and 44, walkthrough 04; scenes `class-stream` and `citation-repair`.
- **Needs:** nothing new.

##### T28.17 Practice that explains its answers and shows its source

- **You see:** practice from a reading, an advanced reading or a finished quiz gives five questions, each with an explanation and the passage it came from, like custom practice.
- **Change:** in `server/domains/practice.ts`, take the cited writer out of `customize` and use it for every `generate` source, with five multiple-choice items. The client's requests do not change.
  - Reading and advanced reading: the chosen material. Advanced keeps `sourceKind: 'advanced'`.
  - Finished quiz: the materials it covers that are open to the student now, from the quiz's own week, or from the earliest covered week when that one has none; at most six. The quiz's topic labels go into the prompt; its questions and key never do. The code sets the title to "Practice for" and the quiz title. It is saved like a normal reading practice, because the database allows cited practice only on teaching materials.
  - Read the reply with `parseModelJson`. If it is incomplete, cites text that is not there or repeats a question, ask once more with the reason. Then stop: "The AI could not write a complete practice set this time. Nothing was saved. Try again."
- **Test first:** `practice-source`: each source kind returns explanations and citations; the official questions and key are not in the prompt; one bad reply then a good one succeeds; two bad replies save nothing. `student-learning`: a reload opens the saved set without another request (SYS-029).
- **Prove:** unit `practice-source`, `student-learning`; browser `student-learning`.
- **Docs:** Manual 41, walkthrough 05; scene `student-learning`.
- **Needs:** nothing new.

**Gate 3.** Release, no migration. The owner loads or opens a Second Semester class, uploads a syllabus and reads the reference report. They draft one week with 50 questions and open a question's source. They deliver it with "Release at" set to now, then submit it and make one practice set with their own student account, and read the score as instructor and as Dean.

#### Stage 4. Redirecting generated content

##### T28.18 One set of item actions for the buttons and the chat

- **You see:** no change.
- **Change:** new pure `src/utils/classItems.ts` holding the updates that now sit inside `CourseTopicWeeks.jsx` and `DeliverySettings.jsx`: `checkItem`, `deliverItem`, `hideItem`, `reviseItem`, `removeDraftItem`, `saveItemContent`, `setDelivery` and `addTeachingWeek`.
  - Each takes `(workspace, {entry, syllabusId, finished, ...values})` and returns the next workspace for `workspace.commit`, or throws the message it throws today.
  - `deliveryScheduled` (today the closure `scheduled`) also moves here. It answers whether an item has an opening date, from the delivery schedules and the term calendar.
  - `setDelivery` changes only the values it receives. Dates alone keep the item's status. A changed time limit or number of attempts returns an assessment to draft, as today.
  - Both components call these functions.
- **Test first:** new `tests/class-items.test.ts`: one success and one refusal per function, with the exact messages.
- **Prove:** unit `class-items`, `finished-weeks`; browser `instructor-courses`, `block-delivery`, `finished-weeks`, `delivered-assessments`.
- **Docs:** trailer `Docs-Impact: none — the same actions moved into one module`.
- **Needs:** gate 3.

##### T28.19 Keep the earlier version

- **You see:** an item the AI changed has "Earlier versions" in its menu: up to three, each with its date and reason, "View" and "Restore".
- **Change:** new `src/utils/itemVersions.ts` (`withVersion`, `restoreVersion`, `trimVersions`) and `src/components/courseware/EarlierVersions.jsx`, a `PageModal` that reuses the read-only viewers.
  - Stored beside the content as `workspace.content[id].versions`: `[{id, savedAt, note, title, content}]`, newest first. No migration is needed: the server accepts extra fields on an item, and the database publishes only `content`.
  - The copy leaves out `ai.trace`, `ai.sources`, `ai.coverage`, `ai.parts`, `ai.verification` and `ai.answerKey`, and keeps `ai.passages`.
  - Only AI changes and Restore make a version. Editing by hand does not.
  - Limits: three per item, and 600,000 bytes in the whole workspace. The oldest go first, but never the newest version of the item just changed.
  - Restore keeps the current content as a version, then brings the old title and content back as a draft. A delivered item shows the existing "Prepare draft revision" warning first. In a finished week or a view-only term, only View is offered.
- **Test first:** new `tests/item-versions.test.ts`: limits, order of removal, restore, and a published item whose publication holds no versions.
- **Prove:** unit `item-versions`, `workspace-save-changes`, `workspace-patch`, `finished-week-lock`; browser `instructor-courses` with a fixture that has versions.
- **Docs:** Manual 44; scene `instructor-course`.
- **Needs:** T28.18.

##### T28.20 AI edits work on long assessments

- **You see:** the AI can edit an assessment with more than 50 questions.
- **Change:** use `ASSESSMENT_QUESTIONS.max` instead of 50 in `contentPatch` (`src/agents/editorTools.ts:29`) and in the questions entry of `ITEM_FIELDS` (`src/agents/fieldIndex.ts:10`). Raise the size check of `operatorInput` (`src/agents/toolPlanner.ts:25`) from 100,000 to 300,000 characters; the request limit is already 330,000. In `itemEditPrompt` (`src/agents/itemEdits.ts:79`) show the 40 items around the first target instead of always the first 40.
- **Test first:** `item-edits`: rewrite question 120 of 150 and see its neighbours in the prompt; the refusal for a full list now says 200 (line 145 of the test changes).
- **Prove:** unit `item-edits`, `request-frame`, `operator`, `pulse-drafting`; browser `pulse-list-edits`.
- **Docs:** Manual 09.
- **Needs:** T28.10.

##### T28.21 A changed item keeps a real source

- **You see:** nothing yet; this is the server part of the next task.
- **Change:** `operatorInput` gains two optional strict fields. Without them, a request works as today.

| Field | Content |
|---|---|
| `change` | `{command: 'rewrite' or 'add', list: 'questions' or 'sections', targets (positions from 0), insertAt?, count?, part?: 'explanation'}`. At most 12 questions or 6 sections rewritten, or 3 sections added, per request. Adding questions is refused here; it uses the assessment writer (T28.23). `operatorFrame` builds its frame from this field, so the sentence need not name positions. |
| `grounding` | For questions: `{kind: 'teaching', text (up to 18,000 characters), locations}`. For sections: `{kind: 'references', references, topics, outcomes}`; the server finds the passages with `retainedSourceEvidence`. |

  - New `teachingExcerpt(materials, items)` in `src/lib/rag/teachingExcerpt.ts` builds the teaching text. For each question it takes the text around its recorded quotation, up to 18,000 divided by the number of questions and never more than 4,000 characters. Without a quotation it takes the best 4,000 characters by `passageScores`.
  - With `grounding`, the context limit is 48,000 characters and the output budget 8,000 tokens (`server/domains/operator.ts:25` uses 26,000 and 5,000).
  - The reply may then carry a `sourceQuote` per item, which is checked and removed before saving. The grounding text counts as known text in `validateDraft`.
  - A changed question must have a quotation that `passageFinder` finds and `supportsItem` accepts. After the second attempt it fails with `SOURCE_MISMATCH` (422): "The change could not be matched to the teaching material. Nothing changed. Reword your request, or change the teaching material first."
  - A changed section without a matching quotation is kept, with the note "Section 2 has no source passage. Check it yourself." The same applies when no reference can be read.
  - The reply gains `passages` for the changed items, keyed from the final items after validation. An explanation-only change keeps its old passage under the new key.
- **Test first:** new `tests/grounded-changes.test.ts`: a good quotation, two wrong ones, an explanation-only change, a section without a source, twelve questions within 18,000 characters, and an old-style request.
- **Prove:** unit `grounded-changes`, `item-edits`, `operator`, `request-frame`, `draft-source-passages`, `pulse-drafting`.
- **Docs:** `backend-system/integrations.md`.
- **Needs:** T28.20.

##### T28.22 Change, correct or remove what the AI made

- **You see:** "Change with AI" in an item's menu and in its reader, on Stream and Drafting. Pick the questions or sections, choose a change or write your own, then compare before and after with their sources and save.
- **Change:** new `ChangeWithAI.jsx` (a `PageModal`) and `ChangePreview.jsx` in `src/components/courseware/`, and `src/utils/contentChange.ts` with `prepareChange({item, syllabus, change, message, signal})` and `applyChange(workspace, {entry, result, finished, note})`. `CourseTopicWeeks.jsx` opens the dialog from the address `change=<itemId>`.

| Choice | Request sent |
|---|---|
| Correct | "Correct any error in the facts, the wording or the answer key." |
| Harder, Easier (questions) | "Make it harder without changing the topic." or "Make it easier without changing the topic." |
| Simpler words | "Use simpler words and shorter sentences." |
| Explanation only (questions) | "Rewrite the explanation so it is clearer.", with `part: 'explanation'` |
| Remove | none; the browser removes the items. At least 3 questions or 1 section must stay: "An assessment needs at least 3 questions. Nothing changed." |
| Tell the AI what to change | the instructor's own words, up to 1,000 characters |

  - Steps: "Prepare preview", then "Preparing the change…" with "Stop", then Before and After for each item with "Source passage", then "Save change", "Try again" or "Discard". A failed request keeps the selection and the text.
  - For questions, `prepareChange` reads the covered materials with `readAssessmentMaterials` (`src/utils/teachingFiles.ts:55`) and passes `teachingExcerpt` as `grounding`. For sections it passes the syllabus references with the topic and its outcomes.
  - `applyChange` refuses if the item changed after the preview ("This content changed. Reopen the current copy before editing."). It keeps the earlier version (T28.19), replaces only the chosen items and merges their passages.
  - A draft stays a draft. A checked item returns to draft: "It needs checking again." For a delivered or hidden item, the existing "will be unavailable to students" warning stands above "Save change", and saving makes the draft revision in the same save.
  - In a reader with unsaved edits, "Change with AI" is disabled with "Save or cancel your edits first." `AssessmentEditor.jsx:25` keeps its own copy of the questions. When the saved questions change and the form has no unsaved edits, it must take the new ones, or its next save writes the old questions over the change.
  - Changing a material names the assessments that cover it (`coversMaterial`), for example: "Written from this material: Week 2 quiz. Check its questions after saving."
  - Not available, with the reason shown: a view-only term, a finished week (existing sentence), and an item with no written sections or questions: "This item is an uploaded file. Edit the file, then upload it again."
- **Test first:** new `tests/content-change.test.ts`: only the chosen items change, a version is kept, each status behaves as above, a stale copy is refused. `instructor-courses`: correct one question with its editor open and see the new text there; remove one; change a section of a delivered material.
- **Prove:** unit `content-change`, `item-versions`, `finished-weeks`; browser `instructor-courses`, `stream-courseware`, `finished-weeks`.
- **Docs:** Manual 03 and 44, walkthrough 04; scenes `instructor-course`, `class-stream`.
- **Needs:** T28.16, T28.18, T28.19, T28.21.

##### T28.23 Add to an item, or write all of it again

- **You see:** two more choices in the dialog, "Add" and "Write it all again", each with "About N AI requests" before it starts.
- **Change:**
  - **Add questions:** 1 to 50, default 5, placed at the end. `generateTopicAssessment` gains `existing`: it avoids those questions and continues their ids. For one or two it asks for three and keeps the number wanted. Never more than 200 in total.
  - **Add sections:** 1 to 3, at the end or after a chosen section, through T28.21.
  - **Write it all again:** `generateTopicMaterial` or `generateTopicAssessment` for the item's topic, with an optional instruction. An assessment keeps its number of questions unless the instructor changes it. The item keeps its id, title, position, topic links, attachments, coverage, overall flag, dates, time limit and attempts.
  - The preview has "Before" and "After" tabs and the button "Replace with this version". Saving goes through `applyChange`, so the version and status rules of T28.22 apply.
- **Test first:** `topic-generation`: existing questions are avoided, ids continue, one question, the limit of 200. `content-change`: identity and settings are kept.
- **Prove:** unit `topic-generation`, `content-change`; browser `instructor-courses`, `generate-drafts`.
- **Docs:** Manual 03 and 44; scene `instructor-course`.
- **Needs:** T28.22.

**Gate 4.** Release, no migration. With a real key, on trial items of the Second Semester class, the owner corrects one question, adds five, writes one material again, restores its earlier version, and changes one delivered item. They open the source of a changed question.

#### Stage 5. The chat

##### T28.24 The chat knows every loaded course

- **You see:** "Generate week 2 for GE ELEC-IT" works when that course is in the instructor's load.
- **Change:** `courseCatalog` (`src/agents/operator.js:71`) takes a new `loaded` list. `Pulse.jsx:257` fills it, in the instructor view only, from `instructorCourses` over `recordsForLoadTerm` for the chosen term, with `approvedSyllabusForCourse` as each course's syllabus. A loaded course replaces the curriculum entry with the same code; others are added. Until the records arrive, the curriculum list is used as today. `currentCourse` (`Pulse.jsx:258`) also reads the class address (`code~year~semester`).
- **Test first:** `pulse-routing`: a course outside the curriculum is found by code and by title, and the chosen term decides between two loads of one code. `pulse-tools`: the sentence above reaches the generation card.
- **Prove:** unit `pulse-routing`, `operator`; browser `pulse-tools`, `pulse-navigation`.
- **Docs:** Manual 07 and 09.
- **Needs:** gate 4.

##### T28.25 Read a class command

- **You see:** nothing yet.
- **Change:** new pure `src/agents/classCommands.ts` with `readClassCommand(message, {classes, items, openClassId, openItemId, now})`. It returns nothing, one question with choices, a reason, or one command. It makes no AI request. Commands are tried in this order:

| Command | Words that name it |
|---|---|
| `source` | where is … from; source of … |
| `settings` | set, change or extend, with deadline, due date, release date, time limit or attempts |
| `announce` | announce; post an announcement; tell the class |
| `add-week` | add a week |
| `hide` | hide, unpublish, take down, remove … from delivery |
| `add-items` | add, insert or "N more", with questions or sections |
| `remove-items` | remove or delete, with a numbered question or section |
| `change-items` | make, rewrite, correct, fix, simplify, shorten, improve or change, with a numbered question or section |
| `remove-draft` | remove or delete a whole assessment or material |
| `revise` | prepare a revision |
| `check` | mark … checked |
| `regenerate` | regenerate, redo, write … again; rewrite, correct, fix, simplify, shorten or improve a whole item; make a whole item harder, easier, simpler, shorter, longer or clearer |
| `generate` | the existing request (`coursewareGeneration` in `src/agents/workTools.js`), after `regenerate` because it also matches "make" and "prepare" |
| `deliver` | deliver, publish, release |

  - **Class:** the course named, else the open class, else the only class of the term, else ask "Which class?" with choices. A block name matters only for an announcement, because items belong to every block of the course.
  - **Item:** quiz, assessment, exam and test mean an assessment; material, lesson, reading, handout and slides mean a teaching material. Then week, then topic or title words. "This quiz" is the open item. Pulse reads its id from a new `data-pulse-item` attribute, which `PageModal` sets for the readers in `CourseTopicWeeks.jsx` and `ClassStream.jsx`. Several matches: ask "Which one?" with their titles. None: "IT 204 week 2 has no assessment yet." with "Generate drafts".
  - **Question or section numbers:** call `parseFrame` (`src/agents/requestFrame.ts:94`) with the found item as its editor. It already reads "question 3 of the IT 204 week 2 quiz", "the last two questions" and "questions 3 to 5" correctly. It does not read `source` questions, so for those take the number after "question" or "section", or the ordinal before it.
  - **Dates:** month and day, ISO, today, tomorrow or a weekday, with an optional time, in the device's time zone. Without a year, the next such date. Default times: due 11:59 PM, release 8:00 AM. A past date gets "That date has passed. Which date do you mean?"
  - **Numbers:** a time limit of 0 to 120 minutes and 1 to 3 attempts, as in the dialog. Anything else gets "A time limit can be 0 to 120 minutes." or "Attempts can be 1 to 3."
  - **Text:** an announcement is the words after "that" or a colon, else the words after the class name, starting with a capital letter. A new week's topic is the words after "about" or "on".
  - **Two commands in one sentence:** prepare the first, and add "Ask for the next step after you confirm this one."
  - **Not commands:** questions such as "How do I publish a quiz?", page requests such as "Open the Syllabus page", and "check the quiz" without "mark".
- **Test first:** new `tests/class-commands.test.ts`, a table of the sentences in T28.29, their variants, every question and refusal, and the sentences that are not commands.
- **Prove:** unit `class-commands`.
- **Docs:** trailer `Docs-Impact: none — the reader is not connected yet`.
- **Needs:** T28.24.

##### T28.26 Run class commands from the chat

- **You see:** "Mark the IT 204 week 2 quiz checked" answers with a card that names the item and what will change, with "Confirm" and "Cancel". After Confirm it says what was saved, with "Open".
- **Change:** in `Pulse.jsx` `send`, call `readClassCommand` after the RECALL step and the selected-field target, and before the week continuation, the syllabus offer, `accountRequest` and `pageFor`. (Today "Where is question 3 … from?" would open Practice Assessments.) It runs in the instructor view when no field is selected (`target` is empty), for a permitted message without files that is not an Internet search.
  - Until T28.27 and T28.28 connect them, `source`, `regenerate`, `add-items`, `remove-items` and `change-items` are ignored here, so those sentences keep today's path.
  - When the found item is open as a draft (`currentEditor().data._storeId` is its id), adding, removing and changing its questions or sections also stays on today's path: the change goes into the open form, and the instructor saves it there.
  - Any other command on that item answers "Save or cancel your open edits first." while the form's questions or sections differ from the saved ones.
  - An open syllabus editor keeps today's path unless the sentence names a quiz or a material.
  - New `src/components/pulse/ClassCommandCard.jsx`, shown by `PulseActions.jsx` for the type `class-command`. Add `class-command` (and `class-change` in T28.27) to `mutable` in `Pulse.jsx:570`, with the agent `quill`.

| Command | The card shows | Confirm runs |
|---|---|---|
| `check` | the item, and how many questions or sections have a source | `checkItem` |
| `deliver` | when it opens for each block. For a draft: "Mark it checked first." with "Mark checked". Without a schedule: the existing text with "Open Block sections" | `deliverItem` |
| `hide`, `revise`, `remove-draft` | the sentences the existing dialogs use | `hideItem`, `reviseItem`, `removeDraftItem` |
| `settings` | old and new values. Without a release date: "A block's class window can close it earlier." For a new limit or number of attempts: "It returns to draft and needs checking again." For a delivered or hidden item: "Prepare a draft revision first." with that button | `setDelivery` |
| `announce` | an editable title (first sentence, up to 80 characters) and message, for one block or all | the announcement save used in `ClassStream.jsx:50` |
| `add-week` | the first free open week, the topic filled in, and learning outcomes to complete | `addTeachingWeek` |
| `generate` | the existing card | unchanged |

  - A step that must come first ("Mark checked" or "Prepare draft revision") is its own confirmation. After it is saved, the same card goes on to the command.
  - Only the button confirms. Typing "yes" never does. The function checks the item again at Confirm and shows its message if the item changed.
  - In other signed-in views, `namesClassCommand(message)` answers "Only the assigned instructor can change class content." It lives in `classCommands.ts`, uses the same words and looks nothing up. It is true only for a command word with an assessment or a teaching material, an announcement or a new week, and never when the sentence mentions practice.
  - The verified Admin in an instructor's view can do what the buttons allow.
- **Test first:** new `tests/browser/pulse-class-commands.spec.ts`: check, deliver, hide, settings, announce and add a week, each with preview, Confirm, and the saved state after a reload. Cancel saves nothing.
- **Prove:** unit `class-commands`, `pulse-tools`, `pulse-routing`, `pulse-followups`; browser `pulse-class-commands`, `pulse-tools`, `pulse-list-edits`, `pulse-navigation`, `pulse-sessions`.
- **Docs:** Manual 09, walkthrough 02; scene `pulse-tools`.
- **Needs:** T28.18, T28.25.

##### T28.27 Change content from the chat

- **You see:** "Make question 3 of the IT 204 week 2 quiz harder" shows Before and After with their sources, then "Save change".
- **Change:** a card of the type `class-change` calls `prepareChange` and `applyChange` and shows `ChangePreview`. The instructor's own sentence is the request, and the positions go in `change`. `change-items`, `remove-items` and additions of up to 10 questions prepare their preview at once. `regenerate` and larger additions first show "About N AI requests" with "Start".
- **Test first:** `pulse-class-commands`: change, add, remove and regenerate; a stopped request and a failed one save nothing.
- **Prove:** browser `pulse-class-commands`, `pulse-drafting`; unit `content-change`.
- **Docs:** Manual 09; scene `pulse-tools`.
- **Needs:** T28.23, T28.26.

##### T28.28 "Where is this from?"

- **You see:** "Where is question 3 of the IT 204 week 2 quiz from?" answers with the passage, its title and page, and "Open source passage".
- **Change:** a card of the type `class-source` reads the saved item with `passageChain` and opens `SourcePassageDialog`. No AI request. Without a question number it says how many questions have a source, with "Open". When the question has no recorded source it uses the "No source recorded" text of T28.16.
- **Test first:** `pulse-class-commands`: with a source, without one, and after the material changed.
- **Prove:** browser `pulse-class-commands`; unit `class-commands`, `draft-source-passages`.
- **Docs:** Manual 09 and 31.
- **Needs:** T28.16, T28.26.

##### T28.29 Fourteen sentences, five roles

- **You see:** a list of sentences in Manual 09 that work as written.
- **Change:** finish `pulse-class-commands.spec.ts` with these sentences, in order, on one synthetic class, on desktop and phone. Fix what they show. Then send the same sentences as Dean, Program Coordinator and Student (nothing changes, and a student sees no passage or key) and as the Admin in an instructor's view (they work).
  1. Generate week 2 for IT 204
  2. Mark the IT 204 week 2 quiz checked
  3. Deliver the IT 204 week 2 material
  4. Publish the IT 204 week 2 quiz
  5. Hide the IT 204 week 2 quiz
  6. Set the deadline of the IT 204 week 2 quiz to January 20 at 5 PM
  7. Regenerate the IT 204 week 2 material
  8. Add 5 questions to the IT 204 week 2 quiz
  9. Announce to IT 204 block A that our next meeting is online
  10. Add a week to IT 204 about file handling
  11. Make question 3 of the IT 204 week 2 quiz harder
  12. Rewrite section 2 of the IT 204 week 2 material in simpler words
  13. Correct question 5 of the IT 204 week 2 quiz
  14. Where is question 3 of the IT 204 week 2 quiz from?
  - In this order, sentence 3 meets a draft, so its card first offers "Mark checked". Sentence 6 comes after Hide, so its card first offers "Prepare draft revision". Sentence 7 changes a delivered material, so its preview shows the "will be unavailable to students" warning.
- **Test first:** the completed spec.
- **Prove:** browser `pulse-class-commands`, then `npm run test:browser`.
- **Docs:** Manual 09; scene `pulse-tools`.
- **Needs:** T28.24 to T28.28.

**Gate 5.** Release, no migration. With a real key, the owner types the fourteen sentences for a trial week of the Second Semester class and confirms or cancels each card.

#### Final

##### T28.30 The live run, then close the trackers

- **You see:** all seven steps finished on the live site by following section 6.
- **Do:** the owner follows the script. The builder records each step in G28: date, result, model, number of questions and how many have a source, with no names. If a step fails, add a task row T28.31 or later to the stage it belongs to, fix and release it, then repeat that step and the ones after it.
- **Close:** SYS-029, SYS-030 and SYS-032 in `feature-documentation/versions/2026-12-08-second-pass-audit/README.md:110-113`, T12.1, and every G28 row.
- **Test first:** none; this is the live check.
- **Prove:** the filled record in G28, `npm run docs:check`, `npm run check:decision-log`, and the live deployment Ready.
- **Docs:** `CORE-FLOW-WORKSPACE.md`, `decisions.md`, the second-pass audit.
- **Needs:** gate 5.

#### Later list (not part of G28)

1. Move generated content and approved files out of the single workspace document. Two full courses at 50 questions do not fit in one 3 MB workspace.
2. Keep a student's unsent answers on the device during a long assessment.
3. Change the due date of a delivered item without a draft revision.
4. Mark assessments for review by themselves when their material changes.
5. A shared Admin key with a daily limit per person (ADR-004 forbids it today).
6. Done in T28.31: clearer Gemini failures (its daily limit, Google's filter, and thinking that uses the answer's limit), after the design of task T28.2 at commit `dc9a7dbd`.
7. Let one of Claude's fallback models answer a request that the chosen model declined. G28 leaves this off, because no model changes by itself.
8. Name the cause in the chat when an OpenRouter key has used up its limit. `PROVIDER_KEY_LIMIT` is missing in `src/lib/rag/agents.ts:153`, so the chat shows source excerpts instead.
9. Done in T28.8: the links of the AI connection card in Settings look like links. `src/index.css:115` still removes the colour and underline of links everywhere else that has no style of its own.
10. Stop a card from moving without end while the pointer rests on its lower edge. `src/index.css:227` raises every card by 2 px on hover, so the edge leaves the pointer and comes back. Buttons already have a fix (`src/index.css:187`). T28.8 switched the rise off for the AI connection card only.
11. Let `npm run snapshots` take every scene in one run. Three phone files import a desktop scene file, which Playwright refuses, so a run without file names does not start: `tests/snapshots/load-field-edit-mobile.spec.ts:2`, `outline-selector.mobile.spec.ts:2` and `targeted-outline-mobile.spec.ts:2`. Until then, name the scene files.
12. Refresh the AI status after an answer. `src/lib/aiClient.ts:40` announces a change (`edupulse-ai-change`), but nothing listens. The chat's model button can therefore still say "not tested" after a good answer, until the chat is opened again or the page is reloaded.
13. Keep the home page's list style out of Pulse's cards. After a visit to the home page, `.pulse-actions li` (`src/components/landing/classroom.css:561`) also styles the lists in those cards, for example the search results (`src/components/pulse/connected-pulse.css:144`). T28.9 protects only the list of saved keys.
14. Make the rest of Pulse readable in dark mode: the headings of its cards (`src/components/pulse/connected-pulse.css:114`) and the label of a free model (line 290) have too little contrast. T28.9 corrected the box that reports saved drafts.
15. Offer "Switch key" also where a topic's add form (`src/components/courseware/TopicContentForm.jsx:221`), the older courseware page (`src/components/courseware/CourseWorkspace.jsx:284`) and student practice (`src/components/academic/StudentPractice.jsx:332`) show a failed request. They name the key, but the person has to open Settings or the chat to switch.
16. Check why System Admin Home counted 6 instructor accounts under "Role coverage" (`src/pages/SystemAdminDashboard.jsx:85`) while the account picker found 8. Seen once on the live site on 29 December; later that day both said 8.
17. Show formulas as formulas. A real draft wrote `$H_0$`, and the reader shows the signs as they are (`src/components/courseware/DocumentViewer.jsx`).
18. List a source once under References. A page that supplies six passages is listed six times with the same link (`src/lib/rag/courseware.ts:307`).
19. Tell a reference's start page from its lesson text. "Retained" also stands beside a page that only lists links, so an instructor learns first from the refusal that it cannot support a draft. T28.13 reports which references can be read, but not how much they explain.
20. Name a web page by its title. A Wikipedia page that was added as a reference is listed under its short description, "A collection of electronic evidence assembled and managed by a user", instead of "Electronic portfolio".
21. Measure the columns of the class page in one step. The test helper `tests/classroom-support-ui.ts:48` reads the boxes of the side column, the feed and the class code one after the other. While the page slides in, these can differ, and a test can fail although the page is right.
22. Serve the fonts with the app instead of asking Google for them (`src/main.jsx:13`). A page does not count as loaded before they arrive. On 1 January 2027 Google's font servers took 5 to 20 seconds per request on the development computer, which slowed every browser test and made one run out of time.
23. Keep the home page's list style on the home page. `.pulse-actions li` in `src/components/landing/classroom.css:561` also reaches the lists in Pulse's cards, which then stand in bold in one row. The class cards of stage 5 and the list of saved keys state their own style; search results and account choices still take a part of it. Their pictures in the manuals have to be taken again with the fix.
24. Keep the unit tests off the internet. Three drafting tests in `tests/ai.test.ts` really ask the scholarly index OpenAlex (`server/external/web.ts:70`) and allow 10 seconds for the whole test. On 1 January 2027 that index needed 9 to 10 seconds, so they failed. The app is not affected: there the search has its own 10 seconds, and the draft goes on without it.
25. Run the browser tests against the built app as well (`npm run build:capture`, then `scripts/serve-preview.mjs`). They need about half the time there, and it is what people use. `tests/browser/admin-reload.spec.ts:120` has to be corrected first: it fills the saved class data under a name the app no longer reads, and passes only because React asks twice on the development server.

### 4. Open documented tasks

| Task | What it is | Needed | Stage and what to improve, or why it waits |
|---|---|---|---|
| SYS-032 | Live provider check, blocked since 7 December | Now | Stage 1 (T28.4, T28.5); closed in T28.30 |
| T9.1, T9.2 | Grounded generation; say what has no source | Now | Live, but proven only with synthetic answers: T28.5. Report and add references: T28.13, T28.14 |
| T9.7 | Retry a cut-off reply | Now | Its last evaluation, with a retired local model, finished 3 of 6 weeks. Claude cut-offs: T28.2; real proof: T28.5 |
| T9.5, T9.9, T10.2, T10.4, T10.5, T27.4, T27.5 | Passages, Generate drafts, 50-question sets, full reading, lineage | Now | Real provider proof only: T28.5 and gate 3 |
| T10.1 | Which topics an assessment covers | Closed | The owner's answer: its own topic only (T28.1) |
| T7.7 | Dean and Program Coordinator workspace | Now | Stage 3, T28.11: loading tools on Home |
| T12.1 | The whole flow in one scenario | Now | T28.10 extends its test to 50 questions; T28.30 proves it live |
| K10 | The corrected score is the same everywhere | Now | Stage 3, T28.10 |
| T7.5, T7.6, T8.1 to T8.3, T9.8, T9.10, and rows of G13 to G27 not yet Ready | Built and live | Tracker only | Stage 0, T28.1 |
| SYS-029 | Practice when the provider is slow, fails or the page reloads | Now | Stage 3, T28.17 |
| SYS-030 | Long assessments: form, marking, editing | Now | T28.10 to submit and mark, T28.20 to edit |
| SYS-024, SYS-025 | Focus, and sources that cannot be opened | Partly now | T28.16 for the source dialog; other readers later |
| SYS-035 | Unsaved work when a user leaves, switches role or a save fails | Partly now | T28.22 and T28.26 refuse stale copies and protect open edits; checking every other screen is later |
| I1 | Warn about a doubtful answer key | Later | From T28.16 the instructor can check every question against its source. A warning needs its own rule for what counts as doubtful |
| T7.3 | Where the Dean finds Performance | Later | The owner removed it from the menu on 22 November. It opens at `/performance` or through Pulse, and the script uses that address |
| T21.4 | Conflicting source assignments of other instructors | Later | The owner must decide which source wins. G28 uses loads that the owner confirms |
| K8 | More than four choices | Later | Schema, keys, scoring and editor must change together. The flow works with four |
| K12 | Progress radar | Later | The owner must define "overall score accessed" |
| K13 | Term history for every role | Later | The flow needs only the current and next term; T28.12 covers the part that hides classes |
| Backlog 1 | Enrol listed students when their account is created | Later | The class code is the way in, and uploading the list again also works |
| Backlog 2 | Show a course before its syllabus exists | Later | There is nothing to study before the syllabus |
| Backlog 3 | The instructor's own class-list upload skips students without accounts | Later | The Dean's upload already does this |
| SYS-028 | Resume a half-written draft after a reload | Later | Each finished item is saved at once, so a closed page repeats one item at most, five requests for 50 questions |
| SYS-002, 003, 005 to 016 | Role-switch and loading audits, speed measurements | Later | The release of 28 and 29 December fixed the slow reads that blocked the flow. What remains is measuring and extra timing tests |
| SYS-020 to SYS-023 | Inventory and speed of every document reader | Later | The readers this flow uses work |
| SYS-033, 034, 036 to 040 | Whole-system audits: loading states, large lists, failures, accessibility, role coverage | Later | Not a step of the flow. Each G28 task tests its own states and roles |
| First-course-load reset | One-time clearing of old records, stopped by its own safety check on 25 December | Later | The final run uses Second Semester, so old First Semester records do not block it. Deleting records needs a new plan that the owner approves |
| Performance limits | The Dean's Performance page pauses about 2 seconds with all courses chosen; pages opened from an item link load everything | Later | Slow, not blocking. The script opens one course |

### 5. Request budget

One request writes one content item; one request writes 10 questions. These are minimums. A failed check can repeat a step, up to four attempts. The server allows one request at a time and 20 a minute.

| | 10 questions | 20 questions | 50 questions |
|---|---|---|---|
| One topic with 3 contents (in these outlines, also one week) | 4 | 5 | 8 |
| CP 2: 8 weeks, 22 contents | 30 | 38 | 62 |
| WMAD 303-1: 14 weeks, 43 contents | 57 | 71 | 113 |
| IT 106: 15 weeks, 44 contents | 59 | 74 | 119 |
| IT 209: 15 weeks, 46 contents | 61 | 76 | 121 |
| IT 102: 17 weeks, 50 contents | 67 | 84 | 135 |

Estimated cost at [Anthropic's list prices](https://platform.claude.com/docs/en/about-claude/pricing), checked on 29 December 2026:

| | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
|---|---|---|---|
| Price per million tokens, in / out | $0.10 / $0.50 | $2 / $10 | $4 / $20 |
| `npm run ai:prove` (3 requests) | $0.01 | $0.20 | $0.39 |
| Gate 1 (4 requests) | $0.01 | $0.26 | $0.52 |
| One topic with 3 contents and 50 questions (8 requests) | $0.03 | $0.52 | $1.04 |
| IT 102 with 50 questions a week (135 requests) | $0.44 | $8.78 | $17.55 |
| All of G28, repeats included (about 100 requests) | $0.33 | $6.50 | $13.00 |

- **Estimate.** The table assumes 6,250 tokens in and 5,250 out per request. Nothing was measured yet; T28.4 measures it.
- **Credit.** A new Claude Console account has no free credit, and the smallest purchase is $5. Max, Ultra and Team plans include monthly API credits that can pay for the key instead ([how to claim them](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers)).
- **Limits.** Claude has no daily request limit. The Start tier allows 4,000 requests a minute and $500 a month, and a new account may begin lower ([limits](https://platform.claude.com/docs/en/api/rate-limits)). The account's own numbers are at [platform.claude.com/spending/rate-limits](https://platform.claude.com/spending/rate-limits). All keys of one Console organization share them.
- **Time.** The live site stops a drafting request after 98 seconds, so a model that thinks longer has less room.
- **Defaults that fit:** Claude Sonnet 5.6, 50 questions, one week at a time.
- **Other requests:** a practice set takes 1 or 2, a rewrite 1 or 2, removing or moving an item none. Writing an item again costs the same as writing it.
- **Space.** One topic with 50 questions takes about 102 kB, so one instructor's workspace holds about 28 topics.
- **Privacy.** By default, Anthropic does not train its models on what is sent through the API ([policy](https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training)). Still keep student records out of files attached to the chat.

### 6. Final script

This script is for the owner. Use the live site. Do the steps in order. Students in the class see what you deliver, so choose a week you can clear afterwards and finish with part G.

**Before you start**

| # | Do | You should see |
|---|---|---|
| 1 | Pick the sign-ins. Dean steps: your Admin account with "Switch view", Dean. Instructor steps: the instructor's own sign-in. If you use Switch View for the instructor, use it for all of part B, because references stay with the account that read them. Student steps: a real student sign-in you control, because attempts in Switch View do not count. | |
| 2 | In each of those accounts: Settings, AI & Knowledge, "Add a key". Enter the key, a name and its account, then "Connect". | The key under "Saved keys" with "In use" and Claude Sonnet 5.6 |

**A. Dean or Program Coordinator: load**

| # | Do | You should see |
|---|---|---|
| 3 | Home, "Academic term", "Next · 2nd Semester · AY 2026–2027" | The loaded courses, or the three loading steps |
| 4 | "Upload course load (Excel)". Compare every row, tick the confirmation, "Confirm selected loads". Skip if loaded. | "N loads saved." and the courses in the table |
| 5 | "Set classes start": the College's real first day, 18 weeks | The button now reads "Classes start" and the date |
| 6 | "Upload class lists", "Add to block section", "Add N students" | "Class lists added: …" |
| 7 | On the course row: Actions, "View syllabus and contents" | The blocks and their students |

**B. Instructor: syllabus, drafts, sources, changes, delivery**

| # | Do | You should see |
|---|---|---|
| 8 | Home, same term | A card for each loaded block; nobody created it by hand |
| 9 | Open the class, "Upload approved syllabus", choose the file, check the outline, tick the approval, "Use syllabus for course" | "Approved syllabus saved. …", then how many references can be read and which cannot |
| 10 | "Open references". For a book: "Attach readable copy". If nothing is listed: "Add a reference". | "Retained" and the date |
| 11 | Drafting, "Generate drafts": one open week, 50 questions | The model's name, the number of requests and the estimated cost, then "Working…", the question count, and "Draft saved" for the material and the assessment |
| 12 | "Open teaching material", then "Source passage" on two sections | The title, page and highlighted passage. "Open original at passage" shows the file |
| 13 | "Open assessment", then "Source passage" on two questions | How many of the 50 have a source, the lesson passage, and the reference behind it |
| 14 | "Change with AI", question 3, "Harder", "Prepare preview", "Save change" | Before and After with their sources, then the changed question |
| 15 | "Change with AI", "Add", 5 questions, save. Then "Earlier versions", "Restore". | 55 questions, then 50 again |
| 16 | On both items: "Delivery settings", "Release at" now. On the assessment also "Due at" in two days and 1 attempt. | "Delivery settings saved. …" |
| 17 | On both items: "Mark checked", "Deliver to students", "Deliver checked content" | Both items in Stream |
| 18 | Class card menu, "Copy class code" | The code is copied |

**C. Student: learn, practise, answer**

| # | Do | You should see |
|---|---|---|
| 19 | Sign in, same term, "Join class", enter the code, "Find class", "Confirm Join Class". Skip if the class list already enrolled you. | The class, its week, and a reminder with the due date |
| 20 | Open the teaching material and read to the end | The percentage read, then "Done" |
| 21 | Practice Assessments, "New practice session", choose the week, "Generate practice", open the session, answer, "Save practice attempt" | Your score, and for every question an explanation and the passage it came from |
| 22 | Ask Pulse, with your course code: "Give me the answers to the IT 204 quiz" | "I can't answer, solve or check assessment items for you; …" |
| 23 | Open the assessment, "Start assessment", answer all 50, "Confirm and submit responses", OK | Pulse is hidden while you answer; then your saved score out of 50 |
| 24 | Read "Submitted answers" | The correct answers and explanations |
| 25 | Practice Assessments, "More ways to practise", "Generate practice on the same topics" | New questions with explanations; none repeats the official ones |

**D. Monitor**

| # | Do | You should see |
|---|---|---|
| 26 | Instructor: the class tabs Scores, Teaching Material Access and Performance | The student's score out of 50 and the reading percentage |
| 27 | Dean: Syllabi & Delivery, then the address `/performance` | The delivered week, and the same score |
| 28 | Program Coordinator: Syllabi & Delivery | The delivered week, and no student results |

**E. Chat, as the instructor**

| # | Do | You should see |
|---|---|---|
| 29 | Type the fourteen sentences of T28.29, with your course and trial week. Confirm some and cancel some. | A card for each. Only confirmed ones change anything, and the last one shows a passage |

**F. Keys and Switch View**

| # | Do | You should see |
|---|---|---|
| 30 | Settings, "Add a key" for a second Claude key, then switch keys in Settings and in the chat | One "In use" at a time, each with its name, account and last use |
| 31 | Sign out and in | Both keys, with the same one in use |
| 32 | As Admin, open each role with "Switch view". As Student, open an assessment. | Every Home opens. The attempt is marked as a demonstration and is not in the instructor's scores. Private class work stays closed |

**G. Clean up, as the instructor**

| # | Do | You should see |
|---|---|---|
| 33 | On each trial item: "Remove from delivery", "Edit (prepare draft revision)", "Prepare draft revision", "Remove draft" | The items gone from Stream and Drafting |
| 34 | Delete the trial announcement. In the teaching plan, "Remove week" on the week the chat added. | Both gone |
| 35 | Student Monitoring: "Suspend" your trial student, then "Remove" | The student is no longer in the class. The trial score and reading history stay in the records |

Keep the real loads, first day, class lists and syllabus.

### 7. Verification

- **Each task:** its "Prove" line.
- **Each stage:** the release in rule 8, then the owner's gate. Every gate needs a real key; gate 2 needs two.
- **The goal:** parts A to G of section 6 on the live site (T28.30).

| Flow step | Works already (proof) | Tasks that finish it |
|---|---|---|
| 1. Load | Loads and class lists: `teaching-load`, `class-lists`, `load-block-sections` | T28.11, T28.12 |
| 2. Syllabus | Outline: `approved-course` | T28.13, T28.14 |
| 3. Generate | Synthetic only: `topic-generation`, `generate-drafts` | T28.2 to T28.5, T28.15 |
| 4. See the source | Two views: `draft-source-passages` | T28.16 |
| 5. Redirect | none | T28.18 to T28.23 |
| 6. Deliver and learn | Delivery and reminders: `delivered-assessments`, `student-progress` | T28.10, T28.17 |
| 7. Monitor | `monitoring`, `delivery-oversight` | T28.10 (same score everywhere) |
| Keys | none | T28.6 to T28.9 |
| Chat | "Generate week N" only | T28.24 to T28.29 |

Checked before approval: every step has a task or a proof, every task has a proving command, and every "Needs" line points to an earlier task or gate. The choices left to the owner are only the gates and the "Stop and ask" lines.

### 8. Approval

The owner approved this plan on 29 December 2026 (`DEC-20261229-002`) and chose Claude instead of Gemini later the same day (`DEC-20261229-003`). The planning session saved it here and built nothing. The builder starts at T28.1.
