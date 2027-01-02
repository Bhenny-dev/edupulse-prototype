# 46 · Manage a course and inspect its teaching contents

**Who:** Dean and Program Coordinator, including a verified Admin support view. **Where:** **Course**.

The **Course** page combines the catalog and instructor loads in one table. **Search courses** and **All / Loaded / Not yet loaded** filter course records in the selected term. The Actions menu at the end of each row contains course edits, suspensions, load changes and class-list actions. **Home** shows only courses with a confirmed instructor load in the selected term; courses awaiting assignment remain on **Course**.

The sample Dean menu shows **Add instructor**, **View syllabus and contents**, load actions and course edits for a loaded course. The Program Coordinator's **Records → Courses** view lists authorized course records with **File Import** and **Student directory** shortcuts.

![Dean course-row Actions menu for a sample loaded course](dean-course-actions.png)
![Program Coordinator Records course view with import and directory shortcuts](associate_dean-records-course-view.png)

On **Home**, **Course loading** holds every step for a new term:

1. **Upload course load (Excel)** reads the College schedule and saves the loads you confirm.
2. **Set classes start** sets the first day of classes and the number of weeks. Once set, the button shows the date.
3. **Upload class lists** places the students in their blocks. It stays off until a course load is confirmed, because class lists go into its blocks.

**All courses** opens the full catalog of the chosen term. The cards above count confirmed courses, instructor loads, block sections and rostered students. Before the first confirmed import, the table is empty and lists the three steps. The reviewed Excel upload can add a course from its printed code and title when the course is not already recorded, then save the course and instructor assignment together. The table shows it after the server confirms the import. For catalog filters and other catalog controls, choose **All courses**.

Switch **Academic term** to load that term's course assignments and linked class lists. The loading state stays visible until the selected term is ready. The same scoped read applies when a System Admin opens a verified Dean or Program Coordinator view.

For a Program Coordinator, opening **Course loading** goes to the shared **Records** workspace. Use the header's **File Import** and **Student directory** links to open the supported import and directory pages.

![Dean Home with the three loading steps and All courses](dean-home-course-loading.png)
![Program Coordinator Home with the three loading steps and All courses](associate_dean-home-course-loading.png)

On **Course**, **Add Course** takes **Course code**, **Course title** and **Units**. **Academic term** supplies the semester and academic year. Editing updates title and units. The code stays fixed. The menu offers **Reactivate** and **Remove** after suspension.

In a Course row, choose **Actions → Add instructor** and complete the instructor and schedule fields. To start with the instructor selected, use **Dashboard → Instructor course loads → Assign course**. Existing loads can be edited from either page. The assignment becomes the instructor's course load. Use **Upload class lists** on Home or Course, or **Add block section** in the relevant load to manage class membership. The manual load and new block forms accept up to three meeting days, Monday through Saturday.

Pulse answers course-loading help with the current **Course** controls and a direct link in the active management view. [Course-loading help in Pulse](../24-system-first-search/README.md#course-loading-help).
**Academic term** supplies the semester and academic year automatically. No course year level or default-semester input is required. Year levels come from the registered students in instructor-confirmed class lists. Edit can rename the title or change units; the code stays fixed. Course cards retain their three-dot Edit/Suspend menu and offer Reactivate/Remove after suspension. Removal preserves the identity, original teaching files, assignments and learner history.

The **Instructors** page is an account table. Select an instructor's name to open **Home → Instructor course loads** filtered to that person. The filtered view lists their current assignments and delivery status; when no load is assigned, it shows **0 course loads** and **No courses assigned for this term**. The instructor filter returns on reload after the records are verified again. Clear it with **Show all instructors**.

The instructor row's **Actions** menu offers **Edit instructor**, **Suspend instructor**, and, after suspension, **Reactivate instructor** or **Remove instructor**. For an instructor with a course load, it also offers **View [course] syllabus and contents**, which opens the read-only course scan. Menu actions do not open that scan at the same time. Arrow keys navigate, Escape closes the menu and returns focus, and menus stay within the viewport on desktop and phone. Reload restores only current authorized record references and action dialogs, never unsaved form values or mutations.

The selected instructor's menu restores with its first action focused after a deliberate reload.

![Dean instructor-row Actions menu](dean-instructor-actions.png)
![Dean instructor menu restored with the first action focused](dean-instructor-dialog-actions.png)
![Program Coordinator instructor-row Actions menu](associate_dean-instructor-actions.png)
![Program Coordinator instructor menu restored with the first action focused](associate_dean-instructor-dialog-actions.png)

Select a card for its page modal, summaries and loaded instructors. **Add instructor** assigns the course to an active instructor in the selected semester. It has no block or student fields and does not enroll students. The instructor sees the assignment in Course, adds the approved syllabus, and opens **Block sections → Add block section**. Upload a class list or use **Choose individual students** to select registered students, including students from other blocks or departments. Confirmation verifies every official student identifier and the 35-student class limit. Home directory records remain unchanged. A class list may be confirmed before the syllabus; students see its course/instructor labels while awaiting content release.

**Academic term** is shared across Dashboard, Course, Instructors, Students and monitoring/performance views for the current account and role. Current is First Semester AY 2026–2027; Next is Second Semester AY 2026–2027. Only those periods expose authoring and CRUD controls. Previous, other recorded and All terms are view-only. The database also rejects writes to completed-term catalog, assignments, operational teaching files, class lists and learner records. Reload restores the selected term without repeating any save.

**View syllabus and contents** opens a separate read-only course scan. It uses the same matching course/term syllabus basis as the instructor workspace, preferring the active syllabus. It shows outline/material/assessment/published-item summaries, the extracted course outline and chronological weekly teaching contents, including saved drafts. An empty course says that no syllabus has been added. An outline without authored content shows the empty weekly state.

**View uploaded file** opens the actual approved PDF or DOCX retained by the instructor. It does not rebuild an imitation from extracted text. Teaching materials open in the existing read-only document reader; assessments show their questions and choices without answer keys or marking guides. Referenced teaching-file attachments use short-lived authorized downloads. Dean and Program Coordinator cannot edit, check, deliver, answer or mark the inspected content. Inspection does not record a learner open, reading progress, assessment session or attempt.

Reload restores the selected course, instructor scan and file/content reader after fresh authorization. Session view storage contains bounded record IDs only. Removed/reassigned loads and removed files/content are resolved again; the former response is not restored from storage. Close and Escape dismiss the top dialog and clear its saved reader reference. Switching roles/accounts keeps view references isolated. No assignment or learner command is replayed on reload.

See the [Instructor course loads guide](../36-dean-activity-records/README.md) for Dashboard, assignment, course delivery and directory screenshots.


## Continue a class with a replacement instructor

For the same course and academic term, **Edit → Instructor → Save instructor** gives the replacement independent teaching copies and continues its confirmed classes. The approved original file, extracted syllabus, materials, assessments, states and delivery windows are retained. Existing students keep recorded scores, attempts, reading/access history, dates and attribution. Private files remain immutable and use authorized downloads.

**Remove load** removes the course assignment and its confirmed classes from the instructor's teaching list and retains their teaching package. Adding an instructor later offers **Teaching package** when a retained package is available. Select that package to continue its actual classes, or start without an existing syllabus. An occupied class, unavailable instructor or stale assignment fails atomically. Another semester remains independent.

If the original instructor retains other blocks, their syllabus and teaching workspace remain unchanged. If the replacement already teaches another block of this course, the inherited block has its own bound syllabus and course card; existing content is not overwritten. Each card names its blocks. Owned repository drafts remain independent of teaching assignments.

The filtered instructor course-load view uses only assigned loads in the selected term. With no loads, it shows no course assignments even when the instructor owns repository drafts. Removing a load clears the teaching rows; reload rechecks current records.

![Dean instructor course loads after the selected instructor has no assigned courses](empty-instructor-loads.png)

Handover is atomic: invalid approved-file integrity, unavailable accounts, insufficient workspace/source capacity or another invalid record aborts the assignment and copies together. Unsaved local edits stay on their original device; the recipient's workspace revision advances so an older save must resolve the existing conflict recovery. Retained sources explicitly referenced by ID or source URL in the teaching package are copied with their provenance. Unavailable or unassociated source copies are not described as readable context. No paid inference, indexing, student-open event or assessment submission is triggered.

## Approved-load PDFs and terms

Course now accepts PDF through Upload course load, opening the same full page review used by Pulse attachments. Academic term switches current, next, previous, other recorded or unassigned terms. Instructor/course detail rows retain schedules, rooms, units, listed/computed hours, source headcounts and source filename/page. The instructor directory includes all original departments again. [Manual 47](../47-teaching-load-documents/README.md) describes review and confirmation; the supplied files were scanned without automatically reloading assignments.


## Approved previous-semester CIT loads - 18 November 2026

The owner explicitly authorized a maintenance import of the approved revised Second Semester AY 2025-2026 teaching-load document. Select **Academic term > Previous - 2nd Semester - AY 2025-2026** on Course or Instructors. The archived catalog contains 21 courses and 37 instructor-course assignments, retaining all 66 printed schedule rows from 12 instructor forms. Source subject suffixes remain source labels, not guessed home blocks or class lists. Printed headcounts do not enroll students.

Three absent staff identities were added as historical instructor accounts with sign-in disabled and no current assignment. Existing Instructor, Dean and Program Coordinator identities were reused, including their teaching rows, without changing live account roles, passwords, bans or current qualifications. Historical teacher cards identify themselves as **Historical teaching record**. The degree and master's indicator in that view come from that semester's approved form; returning to Current restores the current staff profile. Current profile edits cannot rewrite these archived degrees. Current sign-in dates are not presented as historical facts.

Open an instructor and expand **retained source schedule rows** for the printed course code/title, time/days, room, units, lecture/lab units, listed/computed hours, headcount, program, degree, source page and row. Instructor-form totals retain both printed and summed values. On one form the rows total 15 units while the printed footer says 18; both remain visible. Missing AM/PM remains as printed and does not establish a delivery schedule.

Previous semesters stay view-only for every normal application role. This owner-requested backfill is a privileged PostgreSQL maintenance operation with no JWT, not an enabled historical import/edit button or an exception for a client role. It creates no current/next load, class membership, syllabus, courseware or learner activity. [Validation](../../versions/2026-11-18-historical-cit-loads/validation/results.md).

### Manual instructor load details

Add/Edit instructor loading requires time range, day(s), units, lecture units, lab units, listed hours, room and program. Student number means the optional source headcount, not a student ID. The form computes schedule hours from the entered days/time. These values persist on the course assignment and remain visible in Course/Instructors load details; headcounts never enroll students. Existing reviewed document/grid imports remain compatible with their retained source rows.

Validation: full npm run verify passed, including 479 native tests, type checking, lint, production build and deployment routing/health checks. Four targeted Dean/Program Coordinator desktop/phone load-entry checks passed. Migration 20261118082233_instructor_load_details is applied. Original PDF/source schedules remain retained when manual metadata is saved.

## Correct a class meeting

In the course scan, find the block and choose **Edit meeting**. If the block has several meetings, select the one that needs correction. Enter the approved **Meeting days** and **Start and end time**, then choose **Save meeting**. If the instructor already teaches during that interval, the message names the conflicting class, day and time. Choose another interval. Reloading reopens the authorized block with its last saved times.

The same rule protects students and blocks. A new meeting time, a class list, a class code or a move to another block is refused when a student already has another class at that time. The message names the student numbers, the class, the day and the time, for example: “Schedule conflict. Student S-3 already has IT 101 A on Thursday from 8:00 AM to 10:00 AM. Choose a different time or block.” A full section name such as BSIT-1-1 is also one group, so it cannot have two classes at once even before its class list is uploaded. One class may start when another ends.

![Overlapping Tuesday classes in a sample block](class-meeting-conflict.png)

![Sample conflict and meeting fields on a phone](phone-class-meeting-conflict.png)

## Read the weekly calendar

Dean, Program Coordinator and verified Admin academic views open confirmed course meetings for the selected term. The calendar keeps recorded schedules, meeting details from the retained load rows, and classes without meeting times. If you open a registrar class-list review through Pulse while on Schedule, the matching roster and directory load when the review opens.

Open **Schedule** and select **Week**. Overlapping meetings stay side by side with enough space for the course code, block, time and room. On student and verified **Admin · Student** views, the seven-day calendar fits the available width without horizontal scrolling. The time labels stay in view. **Agenda** lists the same meetings in chronological order. Student views receive the meeting days, times and room from the enrolled block's saved course load; a class belongs in **No meeting time recorded** only if that load has no usable schedule. Use **Course type** to show **All courses**, **Major**, or **Minor (GE)**. The filter also updates Next class and the list of courses without meeting times. All courses includes institutional and unclassified courses. The selected week, view and course type return on reload. You can change the academic term and keep your course type selection.

![Wider weekly calendar with seven simultaneous sample classes](wide-week-calendar.png)

![Week view filtered to three general education meetings](filtered-ge-calendar.png)


On **Course**, use **Upload course load (Excel)** for the official workbook. Confirm the selected faculty-load rows and check the saved count or correction beside the review controls. [Excel course-load review](../47-teaching-load-documents/README.md#review-an-official-excel-schedule).
