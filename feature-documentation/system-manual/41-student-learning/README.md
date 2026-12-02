# 41 - Student courses, practice and Admin demonstrations

These screenshots use fictional student records, controlled provider/API responses and the production interface. Hosted database checks and saved aggregate records are reported separately. No image proves independent student achievement or paid inference.

## Open an enrolled course

![Course summaries and instructor-labelled card](01-course-cards.png)

**My Courses** starts with **Enrolled courses**, **Delivered materials**, **Delivered assessments** and **Materials opened**. **Search enrolled courses** matches course code, title or handling instructor. Cards show the course, instructor, recorded units/year/semester and delivery status. Only current authorized assignments appear; pending assignments do not expose draft files.

![Weekly topic cards in a selected course](02-delivered-course.png)

Select a course card. The **Stream** header shows your completion for work available in the Stream. Announcements and topic progress appear in one column. Use **Week** and **Show resources** to narrow the list. Select **Open** to see a topic's teaching materials and eligible assessments. Assessments appear after the materials they cover have been delivered to your class. An older assessment without linked materials needs a delivered teaching material in the same topic.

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

On **Practice Assessments**, choose a **Course**, **Week**, and **Assessment format**. Select up to six delivered **Teaching materials**, then choose **Generate practice**. Available formats are **Multiple choice**, **True or false**, and **Identification**. Generation uses the connected AI provider and the selected teaching. Find instructor assessments in the course’s **Stream** and official results under **Scores**.

![Practice course, week, format and material selection](22-practice-builder.png)

Answer all of the generated questions and select **Save practice attempt**. Identification answers are checked against the AI-generated accepted terms, with case and punctuation normalized. The result shows the practice score, correct and incorrect responses, expected answers, explanations, strengths, and areas to improve.

![A true-or-false practice attempt](04-practice-questions.png)
![Score and answer feedback after a practice attempt](23-practice-feedback.png)
![Practice feedback on a phone](24-phone-practice-feedback.png)

Open **Review result** in **Practice sessions** to revisit saved feedback. **Regenerate and retry** makes new questions from the session’s saved materials and format and adds the next attempt to the same history. If a source is no longer available in that version, start a new session with currently delivered materials. Reload restores an authorized practice or result dialog without generating or submitting again. Unsubmitted answers are cleared.

![Practice sessions with scores for two attempts](05-practice-improvement.png)

**Practice from a finished quiz** and **Mock quiz from advanced reading** create self-practice from those shortcuts. Previously saved practice sets can still be opened, and earlier scores without item-level feedback remain available in history.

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
