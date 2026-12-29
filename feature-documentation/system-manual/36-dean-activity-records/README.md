# 36 - Manage instructor course loads

**Who** Dean and Program Coordinator, including an authorized System Admin support view.

## Open as System Admin

From **Role coverage**, find **Dean** or **Program Coordinator**, choose **Open view**, then select an account. The dashboard heading and account menu identify the selected view. Desktop also shows the Admin role label. **Assign course** and the instructor's saved loads are available in this view. If academic records temporarily fail to load, select **Retry connection** to keep working in the same view. Reload restores the selected account and dashboard.

| Screen | Desktop | Phone |
| --- | --- | --- |
| Admin in a Dean view | ![Dean Home opened by the System Admin](admin-dean-dashboard.png) | ![Dean Home opened by the System Admin, on a phone](mobile-admin-dean-dashboard.png) |
| Admin in a Program Coordinator view | ![Program Coordinator Home opened by the System Admin](admin-coordinator-dashboard.png) | ![Program Coordinator Home opened by the System Admin, on a phone](mobile-admin-coordinator-dashboard.png) |

## Assign and review courses from Dashboard

1. Open **Dashboard → Instructor course loads**. Select the **Academic term**. The summary counts instructors with loads, saved course loads, active syllabi and assigned class blocks for that term.
2. Search by instructor name or course code or title. Use **Load status** to find instructors with loads, without loads, or with an assigned course that has no recorded syllabus.
3. Choose **Assign course** beside an active instructor. Select **Course to assign**, enter the schedule and load details, and select **Load course** to save. Use **Edit load** below an assigned course to change its schedule or reassign it through the existing handover flow.
4. Choose **View course** to review the approved file, outline and teaching contents. **Delivery by block** lists the enrolled roster count, planned and released weeks, opened weeks, later openings and weeks without a class window. Each released week counts once per block. Two blocks opening the same week count as two block weeks in the dashboard row.

The list and detail use the same release and block-window rules. The list groups records by the assigned course before calculating its rows, including in verified Admin support. See the [staff delivery calculation benchmark](../../backend-system/performance-audit.md#staff-delivery-calculation).

| Screen | Desktop | Phone |
| --- | --- | --- |
| Dean Dashboard | ![Dean Home with the loading steps and the loaded course](01-dashboard.png) | ![Dean Home on a phone](mobile-01-dashboard.png) |
| Program Coordinator Dashboard | ![Program Coordinator Home with the loading steps and the loaded course](coordinator-dashboard.png) | ![Program Coordinator Home on a phone](mobile-coordinator-dashboard.png) |
| Program Coordinator instructor course loads | ![Program Coordinator course-load workspace](coordinator-course-delivery.png) | ![Program Coordinator course-load workspace on a phone](mobile-coordinator-course-delivery.png) |
| Program Coordinator Records shortcuts | ![Program Coordinator Records links to file import and the student directory](coordinator-records-tools.png) | ![Program Coordinator Records shortcuts on a phone](mobile-coordinator-records-tools.png) |
| Assign a course to the selected instructor | ![Course assignment](assign-course.png) | ![Course assignment on a phone](mobile-assign-course.png) |
| Review syllabus and block delivery | ![Course delivery detail](course-delivery.png) | ![Course delivery detail on a phone](mobile-course-delivery.png) |

**Syllabus & Delivery** and **Alerts** show term-wide oversight and recent activity. A released item can open on different dates for different blocks. Block delivery uses the saved class windows and the first scheduled class meeting when the term calendar supplies the dates. Assessment scores are available to the Dean within authorized Performance views.

For a Program Coordinator, **Course loading** opens the shared **Records** workspace. Its header links to **File Import** and **Student directory**. This keeps both supported screens reachable without adding a standalone **Students** item to main navigation.

The instructor list is alphabetical. In **View course**, the syllabus summary and **View uploaded file** sit above **Delivery by block** and the class rosters. Scroll the delivery table horizontally on a phone to see later columns. The delivery table also appears for recorded blocks when the syllabus is missing.

The selected term, filters and authorized course, assignment or reader view restore across reload. A course reassigned during the reload shows **Course load unavailable** for the former instructor's view. Unsaved schedule entries are cleared on reload, and saving always requires selecting **Load course** or **Save instructor**.

## Catalog and directories

- **Course catalog** opens **Course** for catalog records, Excel course-load intake, class-list uploads, schedules and per-course Actions. Unassigned courses appear in **Not yet loaded**. **Student directory** opens the roster workspace in the same term. [Course and class-list tasks](../46-course-load-workspace/README.md)
- **Instructor directory** opens **Instructors** for qualifications, account changes, and course-load and syllabus popovers. Select an instructor's name to open Dashboard filtered to their loads. Use **Show all instructors** to clear that selection.
- **Students** shows registered students, their recorded blocks and class membership. Select **Department** to reveal blocks grouped by year. Select a block to filter the same **Student list**. **Download CSV** exports the filtered list. The page header has **Course class lists** and, for the Dean, **View student performance**.

| Screen | Desktop | Phone |
| --- | --- | --- |
| Course | ![Course catalog and loads](02-course-records.png) | ![Course catalog on a phone](mobile-02-course-records.png) |
| Instructors | ![Instructor directory](05-instructors.png) | ![Instructor directory on a phone](mobile-05-instructors.png) |
| Students | ![Student directory](10-all-students.png) | ![Student directory on a phone](mobile-10-all-students.png) |
| Department sections by year | ![Department sections](07-students-by-year.png) | ![Department sections on a phone](mobile-07-students-by-year.png) |

Current and next terms include authorized management controls. Previous and all-term views are read-only. The images use synthetic accounts, schedules and academic records.

When assigning a course, enter the meeting days with its start and end time. A class may start at the minute another ends. An overlap keeps the assignment open for correction. To change a saved block, follow [Correct a class meeting](../46-course-load-workspace/README.md#correct-a-class-meeting).
