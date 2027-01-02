# Core flow workspace: Dean and Program Coordinator, Instructor, Student

The open work on the core flow: **Dean / Program Coordinator -> Instructor -> Student -> monitoring.** Finished goals (G1 to G27, and the finished tasks of G28 with their designs) are in the [archive](archive/core-flow-to-2027-01-02.md). Search it with a task number; do not read it whole. Rules that must stay true are in [decisions.md](../decisions.md).

## How work moves

| Stage | Meaning |
| --- | --- |
| Draft | Written, nothing built |
| Build | Being built |
| Complete | Built, and its own tests pass |
| Ready | Live: pushed, migrated and deployed, with the commit and deployment named |

1. A stage moves only with evidence: a test, a commit, a migration or a deployment. A button or a toast is not evidence.
2. A problem found on the way becomes a row or a backlog line. It is not fixed silently inside other work.
3. When a task is Ready, its row moves to the archive at the next release. This page holds open work only.

## Open tasks

| Task | Work | Evidence or what it waits for | Stage |
| --- | --- | --- | --- |
| T28.39 | Nobody has two classes at the same time | Reported by the owner on 2 January 2027 as a fixed problem that returned. In one academic term, no student, no block and no instructor may have two class meetings at the same time; one may start when another ends. Counted on the live records the same day (1st Semester 2026-2027): 323 of 1,032 students with a timetable have a clash, from 35 pairs of classes, and 6 instructors have 23 clashing pairs. Cause: `scripts/populate-academic-data.ts:51` (25 November) gave classes hours from a counter and filled them to 35 students without reading other classes' times. The rule of 29 November (T8.3) refuses only new instructor clashes, kept the existing ones and never covered students or blocks. To build: one database rule for every way of writing a class, a meeting time or a class list; a correction of the existing records that never changes a printed time or an uploaded class list; the script; and a test for students, blocks and instructors. **Built on 2 January 2027:** migration `20270102090000` refuses a student or full section name with two classes at once on every way of writing a class, and keeps the class lists of the Dean in step with an instructor's roster changes. The correction of the live records was rehearsed in a transaction that rolled back: 55 generated hours move to free times, two printed hours that were read into the wrong column are restored, and three pairs of blocks exchange students that the script had placed. The clashes fall from 1,133 to 105 and no enrollment or attempt is lost. The 105 that stay, and two instructor pairs, were in classes of the two instructors whose courses had been left untouched. With the owner's yes, these were solved the same day: three student groups of IT 101 and two of IT 203 changed blocks, and two generated hours of IT 203 moved to Wednesday. No clash is left, and no printed hour changed. Live in `1f4ca75c`, deployment `dpl_6iMJALm2y8wM4Rj4kAytZXGFJMNT`. | Ready |
| T28.40 | Clean-up of 2 January 2027: old copies, unused code and records removed, one page of rules, and tests chosen by change | The owner approved the plan on 2 January 2027. `npm run test:related`, `npm run test:hosted` and `tests/related-tests.test.ts`. Live in `dc028df7`, deployment `dpl_CRzk9VSrV3AchuUW7FrvmsWNQfaV`. | Ready |
| T28.4 | Prove a full draft on this computer with a real key | `npm run ai:prove` prints PASS with a real provider. The command is ready, and `tests/prove-generation.test.ts` checks it with a stand-in. The owner's key works, and Claude lists 16 models for it. Two real runs on 29 December stopped at the first request with `PROVIDER_CREDITS`, because the account has no API credit. Nothing was written and nothing was spent: **not proven**. | Build |
| T28.30 | The live run, then close the trackers | All seven steps are finished on the live site by following section 6. | Draft |
| T21.4 | Reconcile other instructors' conflicting source assignments and the missing instructor identity mapping. | Confirm source precedence and resolve overlapping course/block ownership before replacing earlier confirmed loads. Private audit records the differences; no replacements applied. | Draft |
| K8 | More than four choices in a multiple-choice question | The schema, keys, scoring and editor must change together. | Draft |
| K12 | Progress radar | The owner defines "overall score accessed". | Draft |
| K13 | Term history for every role | The flow needs only the current and next term. | Draft |
| I1 | Warn about a doubtful answer key | Needs a rule for what counts as doubtful. | Draft |

## Log

- 2027-01-02: The last schedule clashes are gone from the live records (T28.39), with the owner's yes: 105 student clashes and 2 instructor clashes became 0. Only script-placed students and generated hours moved. 2,988 enrollments and 8,815 attempts are unchanged. Earlier values: `edupulse_private.population_batches`, id `timetable-correction-2027-01-02-b`. Both corrections of the day had also linked only some blocks of five courses to their syllabus, which can show a course twice; that link was taken off again.
- 2027-01-02: T28.40, the clean-up, is **Ready**: commit `dc028df7` is live as `dpl_CRzk9VSrV3AchuUW7FrvmsWNQfaV`; no migration. `npm run verify` passed (157 files), `npm run test:hosted` passed (56 files), and of 76 browser tests 75 passed at once; the other ran out of its 30 seconds on a busy computer and passed twice alone.
- 2027-01-02: T28.39 and the Pulse icon fix are **Ready**: commit `1f4ca75c` is live as `dpl_6iMJALm2y8wM4Rj4kAytZXGFJMNT`, with migration `20270102090000` applied first. `npm run verify` and the hosted-mode tests passed (161 files each, 0 failed). 55 classes with generated hours were moved and 2 got their printed hours back: pairs of classes that clash for a student went from 1,133 to 105, all in classes the owner decides about, as are 2 instructor pairs. On the live site the icon keeps its place while the page scrolls.
- 2027-01-02: T28.36, T28.37 and T28.38 are **Ready**. Live in `684a94ee`, deployment `dpl_FVUUoh3Vx1TM3N3xC3sHGSKV4Faa`. Before that, `npm run verify` and the hosted-mode tests passed (160 test files each, 0 failed), and the affected browser tests passed on desktop and phone.
- 2027-01-02: This page was cut to the open work. Everything before is in the archive.

## Private data

The official samples in the owner's EduPulse folder (`Class List`, `Course Load`, `Syllabi`) hold real names and student numbers. Never commit them or copy their rows into tests. Tests build synthetic files.

The owner keeps the courses of Marielle Angela Fianza-Buya and Rogelio L. Guisdan out of seeding and corrections, to try uploads on them. `scripts/seed-courseware-pack.ts` refuses both accounts unless `--include-protected-owner` is passed.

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

## Backlog

- Students on an uploaded class list who have no EduPulse account yet are enrolled automatically when
  their account is created (today: upload the same list again).
- Students see a course they are listed in before the instructor's syllabus exists, marked as waiting for
  the syllabus (today the course appears with the syllabus; see the G1 design rule).
- The instructor's class list upload sets aside listed students who have no account instead of refusing
  the whole list (the Dean's upload already does).

### Found while working

1. Move generated content and approved files out of the single workspace document. Two full courses at 50 questions do not fit in one 3 MB workspace.
2. Keep a student's unsent answers on the device during a long assessment.
3. Change the due date of a delivered item without a draft revision.
4. Mark assessments for review by themselves when their material changes.
5. A shared Admin key with a daily limit per person (ADR-004 forbids it today).
6. Let one of Claude's fallback models answer a request that the chosen model declined. G28 leaves this off, because no model changes by itself.
7. Name the cause in the chat when an OpenRouter key has used up its limit. `PROVIDER_KEY_LIMIT` is missing in `src/lib/rag/agents.ts:153`, so the chat shows source excerpts instead.
8. Stop a card from moving without end while the pointer rests on its lower edge. `src/index.css:227` raises every card by 2 px on hover, so the edge leaves the pointer and comes back. Buttons already have a fix (`src/index.css:187`). T28.8 switched the rise off for the AI connection card only.
9. Let `npm run snapshots` take every scene in one run. Three phone files import a desktop scene file, which Playwright refuses, so a run without file names does not start: `tests/snapshots/load-field-edit-mobile.spec.ts:2`, `outline-selector.mobile.spec.ts:2` and `targeted-outline-mobile.spec.ts:2`. Until then, name the scene files.
10. Refresh the AI status after an answer. `src/lib/aiClient.ts:40` announces a change (`edupulse-ai-change`), but nothing listens. The chat's model button can therefore still say "not tested" after a good answer, until the chat is opened again or the page is reloaded.
11. Keep the home page's list style out of Pulse's cards. After a visit to the home page, `.pulse-actions li` (`src/components/landing/classroom.css:561`) also styles the lists in those cards, for example the search results (`src/components/pulse/connected-pulse.css:144`). T28.9 protects only the list of saved keys.
12. Make the rest of Pulse readable in dark mode: the headings of its cards (`src/components/pulse/connected-pulse.css:114`) and the label of a free model (line 290) have too little contrast. T28.9 corrected the box that reports saved drafts.
13. Offer "Switch key" also where a topic's add form (`src/components/courseware/TopicContentForm.jsx:221`), the older courseware page (`src/components/courseware/CourseWorkspace.jsx:284`) and student practice (`src/components/academic/StudentPractice.jsx:332`) show a failed request. They name the key, but the person has to open Settings or the chat to switch.
14. Check why System Admin Home counted 6 instructor accounts under "Role coverage" (`src/pages/SystemAdminDashboard.jsx:85`) while the account picker found 8. Seen once on the live site on 29 December; later that day both said 8.
15. Show formulas as formulas. A real draft wrote `$H_0$`, and the reader shows the signs as they are (`src/components/courseware/DocumentViewer.jsx`).
16. List a source once under References. A page that supplies six passages is listed six times with the same link (`src/lib/rag/courseware.ts:307`).
17. Tell a reference's start page from its lesson text. "Retained" also stands beside a page that only lists links, so an instructor learns first from the refusal that it cannot support a draft. T28.13 reports which references can be read, but not how much they explain.
18. Name a web page by its title. A Wikipedia page that was added as a reference is listed under its short description, "A collection of electronic evidence assembled and managed by a user", instead of "Electronic portfolio".
19. Measure the columns of the class page in one step. The test helper `tests/classroom-support-ui.ts:48` reads the boxes of the side column, the feed and the class code one after the other. While the page slides in, these can differ, and a test can fail although the page is right.
20. Serve the fonts with the app instead of asking Google for them (`src/main.jsx:13`). A page does not count as loaded before they arrive. On 1 January 2027 Google's font servers took 5 to 20 seconds per request on the development computer, which slowed every browser test and made one run out of time.
21. Keep the home page's list style on the home page. `.pulse-actions li` in `src/components/landing/classroom.css:561` also reaches the lists in Pulse's cards, which then stand in bold in one row. The class cards of stage 5 and the list of saved keys state their own style; search results and account choices still take a part of it. Their pictures in the manuals have to be taken again with the fix.
22. Run the browser tests against the built app as well (`npm run build:capture`, then `scripts/serve-preview.mjs`). They need about half the time there, and it is what people use. `tests/browser/admin-reload.spec.ts:120` has to be corrected first: it fills the saved class data under a name the app no longer reads, and passes only because React asks twice on the development server.
23. Give `tests/browser/class-lists.spec.ts:98` more time or split it. Alone it needs 23 to 25 of its 30 seconds, so it fails when the computer is busy.
24. Link every block when a class list is saved for one. `edupulse_private.register_instructor_class` (`supabase/migrations/20261118011308_instructor_course_assignment_classes.sql:219`) puts the syllabus link on that block and its course only, and `src/utils/instructorCourses.ts:24` lists a course by that link. Uploading one block's class list can therefore show the course twice on the instructor's Home. Found on 2 January 2027 by reading the code and the records; not yet shown in a test.

## Live run (T28.30)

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
