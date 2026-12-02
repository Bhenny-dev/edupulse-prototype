# 41 - Student courses, practice and Admin demonstrations

These screenshots use fictional student records, controlled provider/API responses and the production interface. Hosted database checks and saved aggregate records are reported separately. No image proves independent student achievement or paid inference.

## Open an enrolled course

![Course summaries and instructor-labelled card](01-course-cards.png)

**My Courses** starts with **Enrolled courses**, **Delivered materials**, **Delivered assessments** and **Materials opened**. **Search enrolled courses** matches course code, title or handling instructor. Cards show the course, instructor, recorded units/year/semester and delivery status. Only current authorized assignments appear; pending assignments do not expose draft files.

![Weekly topic cards in a selected course](02-delivered-course.png)

Select a course card. The class header shows your total completion. **Stream** displays class announcements and groups topics by week. Each topic shows your teaching material and assessment completion. Use **Week** and **Show resources** to narrow the list. The Stream lists work after its delivery starts, and the **Class assessments** panel lists pending assessments.

![Student Stream with a week announcement and topic reminder](12-placed-announcements.png)

Select **Open** beside a topic to see its **Teaching materials** and **Assessments** tabs. Use **Open material** to read the lesson. The **Assessments** tab shows each format, title and status, and identifies the material it covers when that relationship was recorded. Open or resume an assessment to answer it, or review a saved submission.

![Teaching materials and individual reading progress in the topic modal](18-topic-teaching-materials.png)

![Delivered assessments in the topic modal](19-topic-assessments.png)

![Student topic progress on a phone](20-student-stream-phone.png)

![Assessments in the phone topic modal](21-topic-assessments-phone.png)

![The material reader and automatic reading progress](03-material-reader.png)

Materials become readable in the separate dialog immediately while the explicit first-open record saves. Close using **Close material**, **Back**, or Escape to return to the same topic and tab. Browser Back from the material reader returns focus to its Open material button. A recording failure is shown without replacing the readable document with a pending screen. **Document** and **Presentation** remain available. Scroll through **Document** to update the reading bar. Close halfway to keep the percentage reached or close after reaching the end to mark the material **Done**. The course list shows the saved progress, which is also available when the reader reopens or reloads. A short document visible in full counts as done when closed.

The **Assessment** tab displays the questions in one scrollable page. Answer every question and select **Confirm and submit responses** to see **Scores**. **Scores** displays your saved raw score or **Score pending review**, your submitted answers, and any answer feedback for the published version. From the class **Scores** table, select a marked or pending assessment to open its saved attempt. **Close assessment** or Escape returns to the view that opened it. Reload restores the authorized topic and its selected tab, including an open reader. The server resumes an already started session, and unsaved responses are cleared.

An uploaded assessment opens the original assignment file. In **Your work and comments**, submit a file, a link, or a written response and confirm the saved submission. A question assessment may also include this area for supporting work alongside its question form. Uploaded teaching materials open in the original-file reader. Use **Download original** when the file requires a separate application.

## Practice Assessments

![Independent practice questions and instructor baseline](04-practice-questions.png)

The former Assessments navigation is **Practice Assessments**. Summary cards report instructor assessments taken, practice sets, practice attempts and practice average. Saved instructor assessment results provide the baseline; pending written results remain pending. Untaken delivered instructor assessments remain accessible.

In **Advanced reading practice**, choose **Reading material** and select **Generate advanced practice with AI**. Generation uses the current account's connected provider and reading already delivered to this enrollment, including later-week reading available before its instructor assessment. It creates new application questions; private or unreleased instructor assessment questions and keys are never read. Missing provider access or invalid model output shows an explicit error rather than invented questions. This generation is explicit and is never replayed on reload.

Answer every practice question and select **Save practice attempt**. Objective practice is scored on the server. Practice questions also open in a separate dialog, with all questions together. The saved set remains available after reload; unsaved responses do not restore. **Close practice** exits. A request identifier makes retries of the same submission idempotent.

![Saved practice history, progress bar and comparison](05-practice-improvement.png)

**Practice again** starts another independent attempt. History bars show every saved practice score and the page reports the latest difference from the marked instructor baseline for the same course/week when one exists. Different questions provide a practice comparison, not proof of equivalent difficulty or a replacement grade. Practice scores never overwrite instructor attempts, topic mastery or institutional grades.

![Course summaries on a phone](06-phone-courses.png)

## Dashboard and Performance

![Student dashboard using recorded scores](07-student-dashboard.png)
![Assessment history and material-open records](08-student-performance.png)

The dashboard average uses marked current-version instructor assessments, and mastered topics use saved mapped topic marks. Performance retains assessment history, raw scores, topic views and learning material access. Missing data remains explicit until an actual saved action exists. Test provenance remains in audit metadata rather than interface labels; they do not establish human comprehension or independent achievement.

The current administrative allocation caps Years 1-3 at ten subjects each. Year 4 has its five recorded curriculum subjects. Recorded year, units, class ownership and the 35-student block maximum are retained. This supersedes the earlier five-to-ten-class instructor cap; instructors can now handle more classes. Historical unselected syllabus content and activity remain retained.

## Try the student view as Admin

![Admin student course view before the bottom indicator was removed](09-admin-controls.png)

Select a student through the verified Admin account picker. The selected student learning pages provide material, assessment and practice actions directly; there is no additional checkbox or yellow demonstration panel. New opens, reading progress, assessment sessions/responses and practice attempts use the selected student's current enrollment and release rules, retain their test flag in storage and record the Admin actor, without a visible test badge. Real student work cannot be relabelled or replaced by a demonstration. Instructor attempt limits and marking still apply.

An Admin can start and submit an assessment from this student view. The response is saved as a labelled demonstration for the selected student. The **Scores** tab shows the saved objective score and published answers immediately. For matching and other written questions, it shows the saved response and any published expected answer or marking guide; the score remains pending until an instructor marks it. Reload reads that saved attempt without submitting again. An Admin demonstration does not create a learner mark.

![Admin student assessment demonstration with the saved score, submitted choice and published answer](15-admin-assessment-review.png)

A reload restores the authorized course or reader without recreating an action. **Account menu > Switch view > System Admin** exits; the bottom support indicator and its return shortcut are removed. Ordinary students cannot enable an Admin delegation by posting a subject or actor ID; live Admin and selected-account verification remains on the database boundary.

The owner-authorized data exercise covers one enrolled approved course per student in Weeks 1-3, plus allowed labelled retakes where needed for topic examples. All Weeks 4-5 assessments remain untouched for manual testing. Independent learner completion is never claimed. [Release validation](../../versions/2026-11-13-student-learning/validation/results.md) records the current aggregate evidence.

The routine **Records up to date** indicator and page-header **Export authorized records** / **Export** buttons have been removed across academic pages and signed-in dashboards. Loading/error/offline feedback and explicit **Refresh records** / **Retry connection** remain available when needed. Specific CSV downloads and the Settings workspace backup keep their existing purposes.

## Enter assessment responses

Select **Start assessment** to enable the answer controls. **Multiple choice** and **True or false** offer one selection per question. **Identification** uses a single-line answer. **Enumeration** takes one entry per line. **Essay** and **Follow-along / Step-by-step documentation guide or criteria** provide space for a written response.

For **Matching type**, select a numbered item under **Questions**, then a lettered item under **Answers**. A line joins their nodes. To change a match, select the question again and choose a different answer. Select the same pair again to remove its line. Use touch, a mouse, or Tab and Enter or Space. Link each question before submitting. Some older prompts use a response box where you enter one labelled pair per line.

![The Questions and Answers columns joined by two matching lines on a phone](14-matching-response-phone.png)

After **Confirm and submit responses**, open your **Answer review** to read the recorded feedback. Matching and other written responses remain pending until the instructor marks them. Reloading an in-progress assessment restores the authorized form and saved session. Unsaved links clear along with other unsaved responses.

## Content filters and complete assessment view

![Student Stream with weekly topic cards and personal completion bars](10-teaching-materials-tab.png)
![Personal scores by assessment with an average column](11-assessments-tab.png)
![Personal teaching material access by material](16-course-material-access.png)
![Personal access and average score in Performance](17-course-performance.png)
![All assessment questions together in a separate dialog](12-all-assessment-questions.png)
![Assessment dialog on a phone](13-phone-assessment-dialog.png)

Each tab keeps the course and instructor context. Dialogs use the existing focus and Escape behavior, keep the background page in place, and scroll within the viewport. A long assessment remains one continuous question list. The server remains responsible for active enrollment, release dates, time limits, attempt limits and marks.

**Scores** shows each opened assessment in its own column. Select an assessment title to open it and review any saved attempt. **Teaching Material Access** shows which delivered materials you opened. Select a title to open the reader and continue reading. **Performance** shows your overall material access and your average score from marked submissions.

## Consistent summary cards

My Courses, Practice Assessments, Performance and topic summaries use the same SummaryCard component as the dashboard and other role dashboards. Each card has a colored icon tile beside its value and label, with the shared spacing, type and responsive grid. Counts, score calculations and missing-result text keep their existing meanings. Student summary cards remain informational.

![Shared summary cards on student topic performance](14-topic-summary-cards.png)

Long textual summary values wrap inside their card on narrow screens, including Not attempted before any saved practice attempt.

Textual statuses use the shared small-text size while numeric values retain the normal summary-value size, keeping long status words readable beside icons.
