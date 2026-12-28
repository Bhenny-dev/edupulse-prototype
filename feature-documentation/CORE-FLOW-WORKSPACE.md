# Core flow workspace: Dean and Program Coordinator, Instructor, Student

One shared plan for the core academic flow of EduPulse:
**Dean / Program Coordinator -> Instructor -> Student -> monitoring.**
Everyone who works on this flow (Claude, Codex, the owner) reads this file first, works one goal at a
time and updates the task rows and the log **in the same commit** as the work.

4 December: Dean and Program Coordinator Home Course loading header cleanup is **Complete**. Both role captures verify Excel upload is the sole header action, with row Actions still available. Catalog controls remain on Course. See [Manual 46](system-manual/46-course-load-workspace/README.md).

4 December: The isolated [CIT Weeks 1 and 2 demo](system-manual/56-academic-population/cit-week-demo.md) is **Complete**. It uses reviewed AY 2025–2026 outlines as labelled historical references for a 2026–2027 sample. The local smoke check covers source links, completion and scored practice. The production academic data is unchanged.

- Owner request: 18 November 2026. The owner's original wording governs; the refined prompt the owner
  supplied with it is used where it states the same goal more precisely.
- Live site: https://edupulse-prototype.vercel.app (a push to `main` deploys).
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
| Management Home term projection | Read one term for Dean, Program Coordinator, and verified Admin support. Preserve legacy roster and catalog relationships, Excel review and read-only history. | `tests/management-home.test.ts`, `tests/browser/dean-records.spec.ts`, and the shared management support scene. Production verification pending. | Build |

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
| Replace broad Home and selected class retrieval with scoped projections | Draft | [Role and contract matrix](backend-system/performance-audit.md#proposed-demand-driven-contracts). |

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
| T7.5 | Dean and Program Coordinator start on instructor course loads. Assign or edit a course within the current academic term, check syllabus and delivery per instructor, and open the authorized course scan. Course, Instructors and Students link to the relevant workflows. | Both role tests in `dean-management.spec.ts` pass on desktop and phone, including explicit save, reload and course handover invalidation. The desktop and phone capture suites pass. | Ready (`606da020`) |
| T7.6 | Verified Admin can open both management dashboards. Bounded reads preserve the selected role, reports and existing course-load actions. Reload and retry keep the account selected. | `support-delivery.test.ts`, `support-subject.test.ts`, desktop and phone `account-support.spec.ts` and production rollback probe | Complete |
| T7.7 | Give Dean and Program Coordinator the five-page Home, Schedule, Syllabi & Delivery, Instructors and Students workspace. Home's Course loading table contains only courses with confirmed instructor loads for the selected term. Its first-load state is empty, and a reviewed Excel upload can create a missing course and assignment together after explicit confirmation; catalog controls remain on Course. Schedule aggregates the authorized term's instructor/block load records; Syllabi & Delivery groups courses by term and shows aggregate assessment participation, material access and combined progress. Instructor loading remains available from Home and Instructors. Keep verified Admin support access and reload restoration. | `dean-records.spec.ts` and `teaching-load.spec.ts` passed 26/26 desktop/mobile checks; targeted Home capture passed 18/18. Full release gate and production reset pending. | Build |

- 2026-11-28: Recorded Admin role access as a standing requirement in AGENTS.md. A production read verified the account before the oversized academic request. The paged replacement was replayed inside a rollback-only probe for both management roles.
- 2026-11-30: T7.7 reached Ready after `npm run verify` passed all 603 tests, deployment checks passed, and the affected Dean/Coordinator browser coverage passed on desktop and mobile, including selected-term calendar reloads and verified Admin support reloads. Screenshot and guide updates remain deferred under the owner's paused documentation policy.
  - 2026-12-25: Correct Home to list confirmed instructor loads only. The first-load state and Excel-import path pass the focused desktop/mobile browser checks; Home screenshots and guides now show the empty state. Stage remains Build until the full release gate and the guarded production reset/deployment are complete.
  - 2026-12-25: Full `npm run verify` reached native tests but 7 unrelated filesystem-backed cases failed with PGlite `ENOSPC` while C: had about 3 MB free. The browser-focused course-load checks and all 18 targeted captures remain green. Release and production reset stay pending until free space allows a complete gate.


### G8. Instructor change continuity (R-D3)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T8.1 | After a handover the new instructor sees the courseware and can add files; the former instructor cannot open the block; scores and access are unchanged. Proven in the database: the replacement reads the copied publications, the transferred score, access, schedules and the inherited private file; the former instructor reads the block roster before the handover and neither the roster nor the transferred score after it | `load-handover.test.ts` (new before/after assertions for the former instructor); `instructor-handover.spec.ts` covers the Dean's assignment and removal in the browser | Tested |
| T8.2 | The former instructor keeps a read-only copy of their syllabus on the Syllabus page. R-D3 asks only that they keep a copy and cannot open the block, so the copy stays editable (locking it would also lock an instructor who still teaches another block of that course); the replacement gets an independent copy marked `handedOverFrom` | `load-handover.test.ts` (syllabus `s1` stays in the former instructor's workspace) | Tested |
| T8.3 | Prevent overlapping instructor assignments, imports and transfers. Allow adjacent meetings and let management correct individual blocks. | `instructor-timetable.test.ts`, `class-schedule.test.ts` and `dean-block-sections.spec.ts` | Complete |

### G9. Source-grounded material generation (R-I6, R-C3)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T9.1 | Generation reads only the course's references and attached files (extracted, chunked, indexed); the web only when asked. Topic generation already sent `research:'sources'` (outline rows with sections); rows without sections defaulted to `'auto'`, which researched the public web unless told not to. `buildCourseInput` now sends `'sources'` unless the request explicitly asks for the web (`explicitWebRequest`), honouring R-C3 | `courseware-research.test.ts` (no request and a teaching instruction stay on sources; an explicit internet request opens the web), `courseware.test.ts` (`'sources'` never calls web search) | Tested |
| T9.2 | Coverage check before generation names uncovered topics and offers "Attach more sources" and "Generate from what is available". When a topic has no readable reference (`SOURCE_REQUIRED`) or no matching saved passage (`SOURCE_NOT_READY`), the topic form now names the topic and the reason and offers both choices instead of a dead end (R-I6). "Attach more sources" closes the form at the course references; "Generate from what is available" retries with `allowLimitedSources` (contract, `aiClient.ts`, `courseware.ts`), and the draft carries a limited-sources warning and stays unpublished. The form's two checkboxes now sit beside their labels | `courseware.test.ts` (confirmed request drafts and warns; unconfirmed still refuses), `instructor-courses.spec.ts` (choice shown, no flag until asked, saved draft warns) on desktop and phone; rendered notice reviewed. Gate on the shared tree: 582 of 583 (the one failure is `academic-restoration.test.ts` account guidance, caused by Codex's uncommitted `guidance.js`), build passes. Not deployed while T7.4 is held | Tested |
| T9.3 | "Where is this from?" opens the extracted text at the cited passage, highlighted, with the original file. Built as `SourcePassageInspector` in the document viewer: select a generated passage, "Find source for selection" locates it in the retained sources (`syllabus-sources` `locate`), and the popover shows the quote, the source text with the match highlighted, and "Open retained copy". Its old spec (`outline-selection-context.spec.ts`) used the removed per-week Course page and fails on `main`; a replacement runs on the current class page | `instructor-courses.spec.ts` (quote bound to the request, highlighted match, retained original offered) on desktop and phone | Ready (`0cf8503f`, live in production `29374387`) |
| T9.4 | Unreachable cited sources: candidate links to open; on request the page text is extracted, cleaned and attached to that reference for review. A reference with no readable text (unreadable link, or catalog record only) gets "Find other pages" in its Syllabus sources menu: source operation `candidates` searches the public web for the title and authors (never Wikipedia, never the unreadable link) and lists up to five pages with Open and "Use this page"; `attach-link` downloads the chosen page, refuses catalog or search listings, and retains its extracted text under the same citation for review (the syllabus citation is unchanged) | `reference-discovery.test.ts` (fixed search and download: candidates filtered, listing refused, chosen page retained, reviewable and used as evidence), `instructor-courses.spec.ts` (menu, list, Use this page) on desktop and phone; rendered list reviewed | Ready (`d266b7ef`, live in production `29374387`) |

| T9.5 | Accept instructor-supplied source URLs, clean HTML publication text and show the verified reference quotation on each generated section. | `courseware.test.ts`, `draft-source-passages.test.ts`, desktop and phone source-passage captures | Complete |
| T9.6 | Source dialogs identify the actual source type and recorded page/section. Built-in EduPulse product guidance is labelled general help and cannot be mistaken for an attached course reference. Generated section/item **Source passage** notes remain exact excerpts matched to the supplied reference or covered teaching file; no generic description stands in for a quotation | `instructor-courses.spec.ts` (account origin and section label; exact source passages); `system-search.spec.ts` (product guide is not course evidence); `draft-passages-scenes.ts` desktop/phone | Ready (`9812c89e`; deployment `dpl_FvVikaX79xkqcYwbbVYXtn5BYkmU` READY; canonical alias HTTP 200) |
| T9.7 | If a provider stream is empty or truncated, retry that generation part once with a compact instruction before treating it as failed. Keep contract repair bounded to its existing four attempts and do not retry unrelated provider errors. | `tests/ai.test.ts` (one compact retry, followed by the next part); stored-syllabus evaluation `2026-12-03-compactretry.json` (3/6 completed; retry rescued a dense truncated week; remaining quality limits recorded) | Complete |
| T9.8 | Retire all on-device model inference: Ollama, browser generation, OCR, embeddings and semantic reranking. Keep account-connected hosted generation, deterministic text extraction, PostgreSQL full-text/keyword retrieval, exact source citations and the legacy-data boundary. Refuse image-only/textless files clearly; clear the former browser model cache. | `npm run verify` passed with the provider-retirement migration, cache cleanup, reference intake, keyword retrieval, image/PDF rejection and deploy-asset checks; the 22 December full browser gate passed 962 cases with 14 skips. Host-level Ollama and ignored model files remain because automatic review rejected their removal; no alternate deletion path was used. Commit `bf5fe664` is pushed and its sole pending migration was applied from a clean worktree. | Tested |
| T9.9 | **Generate drafts** for a week, or for every unfinished week, in Drafting and Stream; the topic form and Pulse use the same steps. Each topic's material is written from the outline topic and its matching reference passages, and saved before its assessment is written | `topic-generation.test.ts`, `generation-harness.test.ts`, `generate-drafts.spec.ts`, `pulse-research.spec.ts` | Complete |
| T9.10 | Finished weeks are read-only in the interface and the database, so later drafts stay consistent with what was taught | `finished-weeks.test.ts`, `finished-week-lock.test.ts`, `finished-weeks.spec.ts` | Complete |

### G10. Assessment generation from preceding materials (R-I7)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T10.1 | Collect every material before the assessment (by week and order) from stored extracted text. Built in G24: a topic assessment reads the teaching text and saved uploads of the materials it covers (since the previous assessment, or every material in the topic for an overall assessment), in teaching order | `courseware-plan.test.ts`, `instructor-courses.spec.ts` (G24 cases) | Tested within the topic; whether "all materials before" should span earlier topics is an owner decision |
| T10.2 | Generate 50 or more multiple-choice items in validated batches: four options, one correct, explanation, topic and source; duplicates removed; partial results kept on failure. The publish projection refused assessments outside 3 to 5 questions, so even courseware-pack drafts (one question per marking point) could not be published: migration `20261127120000` raises the bound to 3 to 200 and the editor's add-question cap matches. Topic AI assessments take "Number of questions" (default 50, up to 200) and are built in checked batches of up to 10 (`questionCount` in the contract, prompt and `repairDraft`); each batch is told the existing stems, duplicate stems are dropped, ids are renumbered, and a failed batch keeps the items already checked with a warning naming how many were made | `student-learning.test.ts` (50 items publish with keys private, 201 refused; fails without the migration), `courseware-plan.test.ts` (exact count in the prompt, 10 validated, 11 refused, single assessments keep 3 to 5), `instructor-courses.spec.ts` (12 requested gives batches 10 and 3 with 12 unique ids; a failed batch keeps 10 with the warning) on desktop and phone | Ready (`29374387`, live in production `29374387`) |
| T10.3 | Pulse offers an explanation-only preview in the saved draft assessment editor. The request can name a question or use the selected explanation field. Applying or saving the proposed wording retains the question, choices, key and format-specific fields | `item-edits.test.ts` covers the named item, selected field, repair, and a matching item in a 60-question assessment. The desktop and phone capture suites exercise the current instructor assessment editor | Ready (`606da020`) |

| T10.4 | Bring the covered teaching passage, filename or section into each generated question and show field-level progress for instructor edits. | `instructor-courses.spec.ts`, `draft-source-passages.test.ts`, desktop and phone assessment captures | Complete |
| T10.5 | Read the covered materials in full. Only the first 18,000 characters reached the model before; long materials are now divided into windows and the questions are spread over them. One bad question no longer discards its batch | `generation-harness.test.ts`, `topic-generation.test.ts` | Complete |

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
| T13.1 | Home for instructors and students in the top bar and in Pulse (Dean, Program Coordinator and System Admin keep Dashboard). Instructor Home (`classroom/InstructorHome.jsx`) has one card per assigned course with its blocks, student counts and syllabus status, and Create class. The Course station reopens the class last opened in the tab, otherwise Home | `tests/browser/instructor-classroom.spec.ts` (desktop and mobile), `tests/operator.test.ts`, the updated instructor specs | Complete |
| T13.2 | Class space (`courseware/InstructorCourses.jsx`): banner with code, title, term, blocks and syllabus status; tabs Announcements, Teaching Materials & Assessments, Class List, Scores; Syllabus and Block sections as class actions. Old `?view=` links and `week`, `item`, `publication`, `add` links open the right tab; an unknown course says so with Back to Home | instructor-classroom spec; block-delivery, instructor-courses, courseware-pack, term-calendar, syllabus-repository, supporting-spec, approved-syllabus-original | Complete |
| T13.3 | Class codes, migration `20261123120000_class_codes_and_announcements.sql`: one code per block section, 7 characters without I, L, O, 0 or 1; create, replace, turn off; a block the load does not list yet is added as Add block section already allows. A student looks a code up, then joins through `register_instructor_class`, as the Dean's `block.add` does: never moved from another block of the course, at most 35, joins logged for the Class List. Academic operations `class-code` (instructor) and `class-join` (student); support views cannot use either | `tests/class-codes.test.ts` (PGlite), `tests/classroom-commands.test.ts` | Complete |
| T13.4 | A join changes the instructor's workspace revision. A newer copy that differs only in the class lists now merges into pending edits and into confirmed commits (`utils/workspaceRoster.ts`, `WorkspaceContext.jsx`) instead of a save conflict; any other change still raises the conflict | `tests/classroom-utils.test.ts` | Complete |
| T13.5 | Weeks collapse and expand (Expand all, Collapse all, kept for the tab); each week counts its teaching materials, assessments and announcements and lists the announcements filed under it; a linked week is always shown | instructor-classroom spec | Complete |
| T13.6 | Announcements (`classroom/ClassStream.jsx`): post, edit, delete; all block sections or one; optional week; up to 10 links. Students read those of their own enrolled block (`edupulse_class_announcements`), none while suspended | PGlite announcement test, instructor-classroom spec | Complete |
| T13.7 | Class List per block: the existing roster (suspend, remove, add students) once the course exists, the confirmed class list before; the block's code and who joined with it. Scores per block with the existing assessment score view (EduPulse scores, not official grades) | instructor-classroom spec | Complete |
| T13.8 | Provider links on drafts, link materials and announcements: recognized providers, Open with the provider, a privacy-enhanced YouTube player on request (CSP `frame-src` allows `www.youtube-nocookie.com`). The instructor handover copies file paths only, and the Dean's course inspection keeps links | `tests/classroom-utils.test.ts`, PGlite patch assertions, instructor-classroom spec | Complete |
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
| T14.4 | Home has no floating "To review" or "Upcoming" shortcuts. Class Scores and Stream provide the respective review and date views; an already-restored panel URL remains reloadable | `instructor-classroom.spec.ts`; Home capture | Complete |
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
| T15.1 | Migration `20261125010000_automatic_class_codes.sql`: a trigger on the institutional records issues a code the moment a class (block section) record is created, whoever creates it (Dean load import, Dean block.add, instructor add); a changed instructor retires the old code and issues a fresh one; a deleted class retires its code; classes already loaded are given codes by `backfill_class_codes()`. Codes stay globally unique (`class_codes.code` UNIQUE, never reused). A turned-off code is not remade by an ordinary update. Issuing never blocks a load. The instructor's create returns the automatic code | `tests/class-codes.test.ts` (PGlite: automatic codes, uniqueness, join by code, turned-off stays off, handover, backfill) | Complete |
| T15.2 | The class page fills the area under the 64px top bar (the bar stays usable) and, with Pulse open, ends where the panel starts; below 1200px it leaves room for the bottom-docked panel; phones keep the full-screen page modal | `instructor-classroom.spec.ts` geometry test | Complete |
| T15.3 | Owner correction: constrain the class-code sidebar and wrap its actions so it cannot cover the announcement feed. Admin instructor support reads class codes, joins and announcements and can use code/announcement controls through the audited gateway. Code display/confirmation restore only from fresh authorized class data, without replaying writes. Supersedes T13.3's account-only instructor restriction. | `tests/class-codes.test.ts`, `tests/classroom-commands.test.ts`; desktop/mobile `tests/browser/classroom-support.spec.ts`; captures in Manual 44. Migration `20261125013623` applied and remote history confirmed; source `d96d85c0` pushed. Deployment in progress. | Complete |

Historical G15 limitation: Dean views do not list class codes. G18 subsequently removed instructor Create class and new-block creation, and G19 replaced best-effort code issuance with atomic management loading. The current behavior and production evidence are recorded in those later entries.

- 2026-11-25: Codex corrected sidebar intrinsic-width overflow and added Admin instructor classroom support. Native support tests verify code replacement/post persistence, actor audit attribution, cross-instructor isolation, revoked-subject rejection and claim restoration. `npm run verify` passed (554 tests); `VERCEL=1 npm test` passed (555, including the final view-hint regression); 17 distinct browser cases passed and one desktop-only case skipped on phones. Desktop/phone captures use fictional accounts. Production migration applied and remote history confirmed. Push/deployment in progress; no Ready claim.
- 2026-11-25: To review and Upcoming moved off Home's page (they sat after the class cards) to two circle buttons on the left edge of Home, with a count badge each (bottom-left on phones). Each opens its own page modal under the top bar (`classroom/HomePanels.jsx`, URL `?panel=review|upcoming`): To review lists waiting written responses by class and assessment with Open Scores; Upcoming lists every saved due date and week opening, each opening its class. Closing returns focus to the circle. Spec: `instructor-classroom.spec.ts` (circle buttons).
## 25 November 2026 - Approved-only course outline correction

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T15.4 | Course modal selects an attested approved retained teaching syllabus independently of repository drafts; no repeated intake or draft-editing action alongside its outline. Draft-only classes retain approved intake without rendering a draft outline. Remove the weekly instruction paragraph and source-retention footer; preserve controls and backend limits. | `instructor-courses.test.ts` approved-selection regression; `approved-course.spec.ts` desktop/phone approved/active/draft/reload checks; two reviewed Manual 44 captures. 29 browser cases passed; isolated unit gate 555/556 with the sole external-web timeout passing on rerun; build and deployment checks passed. No migration. | Complete |

- Owner correction supersedes the earlier pre-approval draft-outline display in Course. No inferred approval, automatic activation, schema change or academic mutation is introduced. Unrelated schedule work remains outside this release.

## 25 November 2026 - Claude: Schedule page (G16)

Owner request (25 November): add a Schedule station to the top bar for instructors and students: a calendar of the class schedules a student is enrolled in or an instructor teaches. (The same message asked to separate the Syllabus page from the class Syllabus view; see the next entry.)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T16.1 | Migration `20261125030000_student_class_schedule.sql` returns only meeting days, times and room for the student's enrolled or joined classes. Migration `20261203223600_admin_student_schedule.sql` adds that same projection to the verified Admin support read while the selected student's claims are active. The gateway does not expose institutional load rows and restores Admin claims/audit behavior. The compact Week grid fits without horizontal scrolling; phones use Agenda. A read failure remains visible as `scheduleError`. | `tests/class-codes.test.ts` (PGlite direct/delegated reads and claim restoration); desktop and mobile Admin student Schedule captures (reload restores the selected account without replay) | Complete |
| T16.2 | `/schedule` (`pages/Schedule.jsx`, top-bar Schedule for instructors and students, after Home): a week calendar with real dates, previous/next week and Today, a Next class line, an Agenda view (default on phones), overlapping meetings side by side, and classes with no recorded day and time listed apart. The URL restores the Major or Minor (GE) course filter with the selected week and view. A meeting opens its class page over Home. `utils/classSchedule.ts` | `tests/class-schedule.test.ts`, `tests/browser/schedule.spec.ts` (instructor, student, empty) | Complete |

Not done: the calendar shows the weekly class meetings, not due dates or week openings (those stay in Home's Upcoming page); Dean and Program Coordinator have no Schedule.

### G16 (continued): the Syllabus page and the class Syllabus view are separate

Owner request (25 November): the Syllabus page saves every syllabus uploaded, shows shared syllabi and creates drafts; the Syllabus button in the class presents only the instructor's originally uploaded file and the course outline extracted from it, which is the reference for the sections built in Teaching Materials & Assessments. The two connect by links only.

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T16.3 | Syllabus page (My Syllabus): an Upload syllabi intake saves each approved PDF or DOCX automatically. It becomes the class's approved syllabus (Active) when its course code is loaded to the instructor for the selected semester and the class has none; otherwise it is kept as Approved - Uploaded and links to the class when the course is loaded. The old `?upload=approved` link still opens it focused | `tests/browser/class-syllabus.spec.ts`, `approved-syllabus.spec.ts`, `approved-syllabus-original.spec.ts` | Complete |
| T16.4 | Class Syllabus view (`classroom/ClassSyllabus.jsx`, `?view=class-syllabus`, the banner Syllabus button): the uploaded file (View uploaded file in a page over the class, Download) or a matched historical PDF (View original file in a page modal, Download original PDF), with the saved outline shown separately, with "Manage syllabi in Syllabus" and an Open Teaching Materials & Assessments button. A class with no approved syllabus says so and links to the Syllabus page. The class no longer has an upload, a shared-syllabus picker or a draft link: Announcements' Next step and Teaching Materials point to the Syllabus page | `class-syllabus.spec.ts`, `instructor-courses.spec.ts`, `supporting-spec.spec.ts` | Complete |
| T16.5 | Rendered review of Home, Schedule (desktop and phone), the Syllabus page and the class Syllabus view, with four fixes: the class card button also carried the legacy `instructor-course-card` class, whose centred, padded flex rules shrink-wrapped the banner (each card now spans its banner and body across the card); the Schedule "Next class" line is one text span (its comma no longer wraps to a new line); the Syllabus page intake clears its review once saved, so the same copy cannot be saved twice; "Manage syllabi in Syllabus" is a visible secondary button and the class tabs scroll in one line on phones | `instructor-classroom.spec.ts` (banner and body span the card), `class-syllabus.spec.ts` (Save syllabus gone after saving); 43 browser cases passed on desktop and phone | Complete |
| T16.6 | Owner correction: the Schedule meeting cards drop the coloured left stripe on a pale fill. A meeting is now a framed card like a Home class card: a solid header band across the top holds the centred course code and block (stacked in narrow side-by-side lanes), with solid 3px edges on the left, right and bottom and a plain body for the time and room. The colour is the course's own tone (`classTone`, the same as its Home card, not the code length) with fixed edge colours that keep 4.5:1 contrast for the white header text in light and dark mode. An hour is 66px so a one-hour class shows its time and room in full | `schedule.spec.ts` (edge widths, full-width header, centred code); rendered light and dark captures reviewed | Complete |
| T16.7 | Owner request: one class card holds one block section. Home lists one card per block of every loaded course (`classOf` narrows the course to its block), so a course loaded with blocks A and B is two cards. The class opens as `/dashboard?course=<id>&block=<block>` and every tab (Announcements, Teaching Materials, Class List with Add students for irregular students, Scores, Block section) reads only that block; a link without a valid block lands on the course's first block. The card menu has one code, one invitation link and Block section (singular); announcements post to the open block with no block picker. `Schedule` meetings open their own block | `instructor-classroom.spec.ts`, `term-calendar.spec.ts` (two cards, one block per class), `supporting-spec.spec.ts`, block-delivery, course-semesters; Home and Class List renders reviewed | Complete |
## 25 November 2026 - Flat interface icons (G17)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T17.1 | Audit role routes and replace shared raised glass icons with flat outline tiles; flatten upload-state icons, Home shortcut buttons and public information badges. Preserve all actions, labels, roles and view references. | `flat-icons.spec.ts`: five roles and public routes on desktop/phone, both themes and reload. `flat-icons-support.spec.ts`: four Admin support subjects and 3:1 glyph contrast in both themes. 22 browser cases passed; 11 reviewed role/dark/phone/public/upload captures; isolated release gate passed 561 tests, with final lint/typecheck and browser audit on latest source. | Complete |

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
| T23.1 | Show active publications and scoped announcements in instructor Stream, with read-only readers and legacy links. Keep week reordering in the teaching tab. | `instructor-classroom.spec.ts` checks both viewports, legacy URL, draft exclusion and reader reload. | Complete |
| T23.2 | Save placements before or inside weeks or topics, and show them in the student weekly list. | `class-codes.test.ts` verifies persistence and block scope. Instructor and student browser checks verify placement and reload. Manual 41 and 44 captures reviewed. | Complete |
| T23.3 | Add, edit, reorder and remove empty teaching weeks. Keep the reference outline in Syllabus and preserve delivered work, exam slots and history. | `instructor-classroom.spec.ts`, `instructor-courses.test.ts` and Manual 44 captures. | Complete |

The published readings, assessments and saved schedules remain the delivery sources. Announcements stay anchored to the saved calendar week. A missing topic falls back to that week.

## 27 November 2026 - Teaching sequence and assessment grounding (G24)

| Task | Work | Acceptance | Stage |
|---|---|---|---|
| T24.1 | Keep covered materials ahead of their assessments across drafting, Stream and the student list. Use a deterministic fallback for older publications and preserve existing grades. | `instructor-courses.test.ts` and instructor/student browser cases reproduce assessments with earlier IDs and contradictory or missing order metadata. | Complete |
| T24.2 | Read the covered teaching text and its saved uploads before an explicit AI topic assessment. Save a linked draft for review and prevent file reads or inference on reload. | `courseware-plan.test.ts` and desktop and phone `instructor-courses.spec.ts` verify source boundaries, saved uploads and draft persistence. | Complete |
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
| T26.1 | Open the published form from both instructor class tabs and use the same controls for all seven response formats. | Desktop and phone cases in delivered-assessments.spec.ts submit both choice types and every written format. | Complete |
| T26.2 | Show the exact published key, current block student scores and individual response review. Preserve grade confirmation and authorized reload. | block-delivery.test.ts and delivered-assessments.spec.ts check ownership, role support, pending and zero results, version scope, marking and reload. | Complete |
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
| K10 Essay review consistency | 23 Nov spec | Partial: pending review and marking exist | Verify the corrected score is the same in every view |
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
| T13.10 | Combine student announcements and weekly work in **Stream**. In **Performance**, show **Overall course progress** and its percentage over delivered course items first, then personal material access and marked average score. Keep the progress bar inside Performance, not above the tabs. Move saved scores and answers into the assessment page. | `student-classroom.spec.ts` (28 desktop/phone cases), `class-stream.spec.ts` and its phone companion; `npm run verify` passed with 626 native tests and production build. | Complete |
| T13.11 | Deliver all seven Week 1 formats across current loads. Keep current publications, keys, attempts and schedule constraints. | Eight rehearsed and applied batches added 179 publications for 27 courses. The linked audit confirms all seven formats in each course and a second plan proposes zero inserts. | Complete |
| T13.14 | Put the shared **Upcoming** card on the left of the student Stream, with announcements and topic progress in the right column. Stack the card after the feed on phones. | The new `student-classroom.spec.ts` scenario passed on desktop and phone with the authorized class's future dates, assessment eligibility and read-only reload. Five targeted capture cases passed. | Complete |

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
| T13.12 | Start Instructor and Student Stream on the week and topic list. Open topic work and restore authorized topic and reader state. | The native suite passed. The instructor/student classroom browser suites passed 49 checks with one existing mobile skip, and topic-work reload/recovery checks passed 4/4 desktop and phone. | Complete |
| T13.13 | Add AI entry points, draft removal, and submission bins after a material or for the whole topic. Keep the overall assessment last and reuse private file and link submissions. | Topic-work browser checks passed 4/4: instructor draft/revision/reload and student file/link submission, private/class comments, and no replay after reload. | Complete |
| T7.5 | Show score and material access matrices for the selected block, with personal views for students. Show the two overall rates in Performance. | Score, material-access and performance captures exist for instructor and student views; the classroom browser suites passed desktop and phone navigation/restoration, with 49 checks passed. | Complete |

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
| Stream courseware | Existing weekly Stream with course progress and contextual edit, add and remove actions. The teaching plan, syllabus intake and original deep links remain reachable from Stream. | `stream-courseware.spec.ts`, desktop and phone captures | Complete |

## 2 December 2026 - Stream topics and uploaded assessments

| Task | Acceptance | Evidence | Stage |
| --- | --- | --- | --- |
| Topic page and original uploads | Stream groups topics by week with participation and opens a topic page with separate material and assessment tabs. Uploaded materials open their originals. Uploaded assessments include a submission bin. Question assessments can opt in. | Desktop and phone Stream captures, `stream-courseware.spec.ts` and `topic-work.spec.ts` | Verified locally |

## 2 December 2026 - Student Stream topics

| Task | Acceptance | Evidence | Stage |
| --- | --- | --- | --- |
| Student topic navigation | The Student Home Stream shows delivered topics in week cards with personal progress. The topic modal opens materials and assessments, and reload restores navigation without recording another open or submission. | Student classroom and delivery browser tests, desktop and phone topic captures | Verified locally |
| Stream assessment eligibility | The feed uses one column. Linked assessments wait for the delivery of their source materials, and unlinked assessments need delivered teaching in their own topic. The Stream excludes unavailable assessments from its progress bars. | Release gate, student classroom, block delivery, delivered assessments and learning browser checks on desktop and phone | Tested |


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
| T27.2 | Prevent Admin academic cache reuse across selected subjects. | Cache v2 scopes actor, subject, role and authorized projection; v1 is discarded. Admin reload browser regression passed desktop and phone; `admin-reload.spec.ts` passed 32 cases in this pass. | Complete |
| T27.3 | Open retained and cited originals in a viewport-sized reader with citation, download, focus and source-recovery behavior intact. | Desktop/phone source-reader and citation checks cover exact original PDF highlight, download, focus return, 200/503/404 recovery and reload. Independent teaching-file download failure releases only its own control and leaves sibling downloads enabled (2/2 desktop/phone). The retained-source close/focus fix and Pulse-perch reset passed focused desktop/phone coverage. Snapshot run `2026-12-22T06-55-23-551Z-700dc27d` passed all six retained-source desktop/phone scenes; all 11 changed source screenshots were opened, visually reviewed and hash-recorded. The full browser gate passed 962 cases with 14 expected skips. See [validation results](versions/2026-12-08-second-pass-audit/validation/results.md). | Tested |
| T27.4 | Verify syllabus-source and uploaded-file lineage into teaching material and covered assessments. | Current `npm run verify` passed 603 native tests, including readable-source selection, uploaded-material extraction, materials-first assessment lineage and legacy ordering. `outline-sources.spec.ts` passed 10/10 desktop/phone cases, including source explanation context, attachment reload, seven response formats and separate section assessment preservation. Hosted inference was unavailable; model quality is not certified. | Verified locally |
| T27.5 | Verify publication to student learning, scored attempts, progress, staff monitoring and selected-context practice. | Current native verification passed all 603 tests; focused 32-case desktop/phone browser coverage passed delivery, student attempts, practice scope/source, official-grade separation and monitoring paths. See validation results. | Verified locally |
| T27.6 | Complete integrated role/viewport regression, documentation captures and release gates. | Focused routing passed 13 cases with one expected skip. The 22 December `npm run verify` passed documentation, lint, both type-check projects, all 128 native test files, production build and deployment checks. Full `npm run test:browser` passed 962 of 976 cases with 14 expected skips. Targeted snapshots passed 6/6 and all 11 changed source images were opened, visually reviewed and hash-recorded. The reviewed migration is applied. Remote `main` commit `e06dc3415dbd1f5079d4256c76451e30886d7534` deployed as `dpl_4eU5NHmVSRE1fKuQQkbwH9gsDqmY`, status **Ready**; the canonical home and health endpoint both returned HTTP 200. Health reports no hosted provider connected. Earlier browser failure totals and recovery history are in [validation results](versions/2026-12-08-second-pass-audit/validation/results.md). | Complete |
| T27.7 | Retry an instructor's generated draft save without regenerating. | Desktop and phone checks confirm that the retry sends the same generated assessment and that reload replays neither generation nor saves. The focused desktop capture shows the failed save and **Retry save**. Saving compatible intermediate topic batches across reload is separate work. | Tested |
| T27.8 | Let students choose a week, one topic within it, or specific materials for practice. | `student-learning.spec.ts` passed desktop and phone: topic changes clear material choices, hidden or future content stays absent, the generation command contains only the selected publication version, and reload reopens the saved session without another generation. Desktop and phone practice-builder captures passed and were visually reviewed. The fixture uses controlled academic and provider transport; it does not prove live inference. | Tested |
| T27.9 | Keep selected source quotes and lookup results bound while enabling a second source-basis lookup from the open phone popover. | The updated action is available inside the popover. The selected passage changes only after confirmation; the prior quote/result remains visible until then. Four focused browser specs passed 17/17 on desktop and 17/17 on phone. The targeted snapshot run passed 8/8, all 16 changed images were reviewed and hash-recorded, and `npm run docs:check` passed. | Tested |
| T27.10 | Recover stale instructor course links after verifying the current teaching load. | Desktop and phone coverage checks the unavailable explanation, authorized Admin support, retry after a temporary failure, restoration without a write and unobstructed dialog text. Manual 44 records both viewports. | Tested |
| T27.11 | Return focus from a restored Class Code popover to the current enlarge control. | Focus waits for the class modal to become visible again after Escape or close. Eight browser cases passed across ordinary Instructor and verified Admin, both themes and both viewports. The capture suite also checks focus after reload and decodes the QR directly from each saved popover screenshot. | Tested |

21 December 2026. Verification passed all 128 native files after each file was given a fresh Node process. The subsequent browser run was interrupted at desktop case 453 of 974. Follow-up work recovered the class code focus behavior and verified the Dean and Coordinator delivery views and delivered assessments on desktop and phone. The working candidate includes the five newer commits from remote `main` that affect Pulse. The [validation record](versions/2026-12-08-second-pass-audit/validation/results.md) records the evidence for the final integration and release.
