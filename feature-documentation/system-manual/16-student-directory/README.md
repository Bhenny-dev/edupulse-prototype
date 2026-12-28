# 16 · Student accounts and course rosters

The [IT course seed](../18-it-course-seed/README.md) records the owner-authorized first/second-year IT enrollment batch. It preserves official identities and keeps student activity separate from generated teaching drafts.

Student accounts are provisioned from the official list. Each account has a name, student number, year level, department and program. Directory membership does not enroll a student in a course. The instructor selects the students for a course and block; only published, released materials from an active approved syllabus become available to enrolled students.

The examples below use synthetic student profiles and a synthetic authenticated session. They demonstrate the interface and saved-workspace handoff, not real student records or a hosted sign-in.

### Unified Students page - 18 November 2026

**Students** is one page for the complete authorized student directory across all departments. There are no Student list / Blocks / Sections tabs. The summary cards precede **Search students**, **Department**, **Year level**, **Block section** and **Status** filters. With **All departments** selected, the table includes every matching department; no section cards are shown yet.

Choose a department to display its section cards grouped by recorded year. Choose a card to filter the same Student list table, or use the Block section selector. Changing department or year clears the previous block filter. Search matches name, student number or email; the filters combine. **Clear filters** restores the full directory. Pagination shows 25 students per page; **Download CSV** exports the complete filtered set, including matches on other pages, with spreadsheet-formula escaping.

The directory opens first. Results for the students on the current page follow, so their result columns show **…** for a moment. If results cannot be loaded, the columns show **—** and a message offers **Retry**. A dash never means zero.

Department, year, block, search, status and page remain in the URL across reload. Student details recheck the current authorized records before restoration; withdrawn records show **Record unavailable**. Filtering and reload issue no account, enrollment or learner-activity writes. Current/next semester account/import actions and previous-semester viewing restrictions remain. Instructor class-list selection and students' own home-block summaries are unchanged.

The directory screenshots below show a class-scoped selection and the saved roster. The unified directory and its URL restoration have desktop and phone browser coverage. [Release and validation](../../versions/2026-11-18-unified-students/README.md).

## 1. Find students for an instructor class

From Instructor **Home**, open the assigned class and choose **Class List → Add students to this block → Choose students**. You can also add students to an existing class in Student Monitoring. Confirm the class list in the selected current/next semester. Search by name or student number, and filter by **Year level**, **Department** and **Program**. **Previous students** and **Next students** page through matches. Selections remain while filters or pages change.

![Filter the official directory](01-directory-filters.png)

## 2. Select the course roster

Select each student and check **Selected students**. In this class-scoped flow, **Course for selected students** is disabled and **Block section** is read-only; both are already set to the open class. Use **Remove** to correct a selection. Up to 35 students can belong to a course block.

![Select a student for the fixed course and block](02-student-selection.png)

Press **Register selected students**. The button waits for the revision-checked workspace save. A failed save retains the selection and displays its error; it does not report success. Registering the same student again merges the roster without duplication. Expand **Import an EduSuite class list** below the directory for the existing file-upload workflow.

## 3. Verify the saved roster

After a successful save, the **Students** table shows the saved course memberships. Filter by course or block and use the pagination controls for larger rosters. Reloading retains the roster. When its matching syllabus is active and reviewed materials are published and released, the selected student can access them. Other registered students cannot access that course merely because they are in the directory.

![Roster retained after reload](03-saved-roster.png)

## 4. Student account fields

In **Settings → Account**, a provisioned student sees **Student number**, **Year level** and **Program** alongside their name, login email and department. The identity fields are read-only. Changing a profile display field does not change the official directory or grant access to another course. Initial credentials are distributed privately by the administrator; screenshots and documentation never contain passwords.

![Student Settings account page with imported fields](04-student-account-fields.png)

Provisioning is a server-side administrative operation. It creates EduPulse sign-in accounts; it does not create Gmail mailboxes or send invitation emails. Existing unrelated accounts are never overwritten, and reruns retain existing account passwords.

Saved members can be moved between blocks or removed through their three-dot menu. These edits affect course access, preserve official profiles and past attempts, and survive later shared imports or automatic sync. [Manual 21](../21-automatic-records-and-course-rosters/README.md) illustrates those confirmations.

The active student directory again includes all six original departments. The department selector starts with **All departments**, retaining year/program filtering. On 17 November the 1,869 preserved non-CIT students were reactivated, bringing the active directory to 2,286. Four legacy role placeholders remain retired. Restoring accounts does not invent course enrollments. See [Manual 47](../47-teaching-load-documents/README.md).

Inside a selected monitoring class, course/block fields are locked to that class. The same registered-account search and explicit save are retained. Use the outer registration control to create another confirmed class membership. See [Manual 37](../37-instructor-monitoring/README.md).


### Department home blocks - 18 November 2026

The current directory includes all six departments and groups home blocks by program and recorded year, independently of course enrollment. Use Department to narrow the unified Students list and reveal its section cards. Department selection stays in the URL on reload. A block card shows its actual directory members even when it has no courses. The 2027-x-xxxx intake is Year 1; other IDs retain their recorded year. The owner-confirmed allocation places 2,286 existing active students into 109 blocks of at most 35. It creates no teaching load, course enrollment or learner activity.

The sample Business filter shows the BSA-1A block and one registered student in the Dean and Program Coordinator views. The Dean view also shows the read-only student-performance shortcut.

![Dean student directory filtered to a sample Business home block](dean-home-blocks.png)
![Program Coordinator student directory filtered to the same sample home block](associate_dean-home-blocks.png)

The student Dashboard shows its own recorded home block and size before any syllabus or course is assigned. Individual registered students, including students from other blocks/departments, remain selectable by the assigned instructor. No nationality is inferred from IDs or names.
