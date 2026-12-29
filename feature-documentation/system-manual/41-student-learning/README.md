# 41 - Student courses, practice and Admin demonstrations

These screenshots use fictional student records, controlled provider/API responses and the production interface. Hosted database checks and saved aggregate records are reported separately. No image proves independent student achievement or paid inference.

## Open an enrolled course

![Course summaries and instructor-labelled card](01-course-cards.png)

**Home** shows **Enrolled courses**, **Delivered materials**, **Delivered assessments** and **Materials opened** for the selected term. Use **Find a class** to search by course, instructor or section. Course cards show the instructor, recorded meeting details when available, and your progress. Open a course to find its announcements and assessments in **Stream**, or use the **Assessments** alert button on Home to find unanswered work.

Home lists the classes of one semester. When the other open semester also has classes, Home says how many, for example **You also have 1 class in 2nd Semester · AY 2026–2027.** Choose **Show it** to switch **Academic term**. Classes you joined by code are counted too.

![Student Home names the class of the other semester](36-other-semester.png)

![The same line on a phone](37-other-semester-phone.png)

![Weekly topic cards in a selected course](02-delivered-course.png)

Select a course card. In **Stream**, **Upcoming** sits to the left of the announcements and weekly topic feed on desktop, and below the feed on phones. It shows up to four dates, soonest first: scheduled teaching week openings and upcoming deadlines for unfinished assessments available in this class. Dates use Philippine time. Use **Week** and **Show resources** to narrow the feed. Topic cards show your teaching material and assessment progress. Select **Open** to see the delivered content. Assessments appear after the materials they cover have been delivered to your class. An older assessment without linked materials needs a delivered teaching material in the same topic.

![Student Stream with Upcoming on the left and a week announcement and topic reminder on the right](12-placed-announcements.png)

Select **Open** beside a topic to see its **Teaching materials** and **Assessments** tabs. Use **Open material** to read the lesson. The **Assessments** tab shows each format, title and status, and identifies the material it covers when that relationship was recorded. Open or resume an assessment to answer it, or review a saved submission.

![Teaching materials and individual reading progress in the topic modal](18-topic-teaching-materials.png)

![Delivered assessments in the topic modal](19-topic-assessments.png)

![Student topic progress with Upcoming below the feed on a phone](20-student-stream-phone.png)

![Assessments in the phone topic modal](21-topic-assessments-phone.png)

![The material reader and automatic reading progress](03-material-reader.png)

Materials become readable in the separate dialog immediately while the explicit first-open record saves. Close using **Close material**, **Back**, or Escape to return to the same topic and tab. Browser Back from the material reader returns keyboard focus to its **Open material** button on desktop and phone. The focus restore checks the next animation frames because mobile browser history can clear focus just after the first return. A recording failure is shown without replacing the readable document with a pending screen. **Document** and **Presentation** remain available. Scroll through **Document** to update the reading bar. Close halfway to keep the percentage reached or close after reaching the end to mark the material **Done**. The course list shows the saved progress, which is also available when the reader reopens or reloads. A short document visible in full counts as done when closed.

![Student topic after Browser Back, with keyboard focus returned to Open material](03-material-reader-focus-return.png)

![Phone topic after Browser Back, with keyboard focus returned to Open material](03-material-reader-focus-return-phone.png)

The **Assessment** tab displays the questions in one scrollable page. Answer every question and select **Confirm and submit responses** to see **Scores**. **Scores** displays your saved raw score or **Score pending review**, your submitted answers, and any answer feedback for the published version. From the class **Scores** table, select a marked or pending assessment to open its saved attempt. **Close assessment** or Escape returns to the view that opened it. Reload restores the authorized topic and its selected tab, including an open reader. The server resumes an already started session, and unsaved responses are cleared.

An uploaded assessment opens the original assignment file. In **Your work and comments**, submit a file, a link, or a written response and confirm the saved submission. A question assessment may also include this area for supporting work alongside its question form. Uploaded teaching materials open in the original-file reader. Use **Download original** when the file requires a separate application.

## Schedule

![Admin-selected student Schedule with recorded class meeting times](32-admin-student-schedule.png)
![Admin-selected student Schedule on a phone](33-admin-student-schedule-phone.png)

Open **Schedule** to see each enrolled block's meeting days, times and room from its saved course load in **Week** or **Agenda**. Verified **Admin · Student** support uses the same selected student's authorized schedule; it does not omit recorded meetings. The seven-day Week calendar fits the available width without horizontal scrolling. A class appears under **No meeting time recorded** only when its saved load has no usable day/time.

## Practice Assessments

Open a course card on **Practice Assessments**. Choose **Generate your first practice assessment** to begin, or choose **New practice session** if the course has saved sessions. Choose a **Week**, then choose a **Topic** when topics with available materials are listed. Keep **All topics in this week** for the whole week. Select up to six **Teaching materials** individually, or choose **Select all listed materials** when the list has six or fewer. A change of week or topic clears the earlier selection. Choose the **Assessment format** and **Number of questions** (3–10), then select **Generate practice**. The connected AI provider uses the selected teaching for multiple-choice, true-or-false or identification questions.

![Practice course cards](25-practice-course-cards.png)
![Week, topic, format, item count and material selection inside a course](22-practice-builder.png)
![A selected topic narrows the available teaching materials in the desktop practice builder](34-practice-topic-scope.png)
![Week, topic, format and teaching materials in the phone practice builder](35-practice-topic-scope-phone.png)

Answer all questions and select **Save practice attempt**. The system grades against the AI-generated key, including accepted terms for identification. The result shows the score, your answer, the expected answer, and an explanation. Select **View source for question** to open a popover that highlights the verified passage and names its section or file location.

![A true-or-false practice attempt](04-practice-questions.png)
![Score and answer feedback after a practice attempt](23-practice-feedback.png)
![Practice feedback on a phone](24-phone-practice-feedback.png)
![Highlighted teaching material passage in the reference popover](26-practice-reference.png)
![Teaching material reference on a phone](28-phone-practice-reference.png)

Select **Open session** to see its progress chart and prior attempts. Choose **Review result** for a saved answer review or **Regenerate and retry** for fresh questions with the same materials, format, and item count. The course chart uses the earliest scored practice as its baseline and shows later scores in order. The topic bars count correct answers and the strengths board uses a 75% cutoff. Related Stream assessments show the student's recorded official score when available and give a recommendation based on shared teaching materials.

![Session progress chart after two scored attempts](05-practice-improvement.png)
![Progress across the selected course](27-practice-course-progress.png)
![Related Stream assessments and study recommendations](29-practice-recommendations.png)

Find two more ways under **More ways to practise** for the selected course:

- **Practice from a finished quiz** writes five new questions on the topics of a quiz you already submitted. It uses the teaching materials that quiz covers and never repeats an official question.
- **Mock quiz from advanced reading** writes five questions from a reading your instructor marked as advanced.

Both explain every answer and offer **View source for question**, like the practice you build yourself. If the AI cannot write a complete set, EduPulse says so, saves nothing and keeps your choice, so you can try again.

![Practice from a finished quiz: every answer has an explanation and a source](38-finished-quiz-practice.png)

Older scores remain in history. Reload restores an authorized course, session, result or reference without regenerating or submitting. Unsubmitted answers clear on reload. Official assessments and grades stay in **Stream** and **Scores**.

An eligible course can show **Sample session available**. Open the course and choose **Open session** beside a **Seeded sample** to see two scored examples, its progress line, and the highlighted passages in **Review result**. When you have no personal results, **Sample course progress** shows the example trend separately. Use **Generate your first practice assessment** or **New practice session** to record your own progress.

![Sample course progress separate from the personal baseline](30-seeded-practice-course.png)
![Seeded session with a saved example progress line](31-seeded-practice-session.png)

![Course summaries on a phone](06-phone-courses.png)

## Performance
![Assessment history and material-open records](08-student-performance.png)

**Performance** shows marked assessments, saved topic marks, and learning material access. Missing data remains explicit until an actual saved action exists. Test provenance remains in audit metadata rather than interface labels; they do not establish human comprehension or independent achievement.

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

Select **Start assessment** to enable the answer controls. **Multiple choice** and **True or false** offer one selection per question. **Identification** uses a single-line answer. **Enumeration** takes one entry per line. **Essay** and **Follow-along / Step-by-step documentation guide or criteria** provide space for a written response. An assessment has 3 to 200 questions on one continuous page. A written answer can have up to 4,000 characters, and all answers are sent together when you confirm.

For **Matching type**, select a numbered item under **Questions**, then a lettered item under **Answers**. A line joins their nodes. To change a match, select the question again and choose a different answer. Select the same pair again to remove its line. Use touch, a mouse, or Tab and Enter or Space. Link each question before submitting. Some older prompts use a response box where you enter one labelled pair per line.

![The Questions and Answers columns joined by two matching lines on a phone](14-matching-response-phone.png)

After **Confirm and submit responses**, open your **Answer review** to read the recorded feedback. Matching and other written responses remain pending until the instructor marks them. Reloading an in-progress assessment restores the authorized form and saved session. Unsaved links clear along with other unsaved responses.

## Content filters and complete assessment view

![Student Stream with weekly topic cards and personal completion bars](10-teaching-materials-tab.png)
![Personal scores by assessment with an average column](11-assessments-tab.png)
![Personal teaching material access by material](16-course-material-access.png)
![Overall course progress, material access and average score in Performance](17-course-performance.png)
![Performance progress and result summary on a phone](22-course-performance-phone.png)
![All assessment questions together in a separate dialog](12-all-assessment-questions.png)
![Assessment dialog on a phone](13-phone-assessment-dialog.png)

Each tab keeps the course and instructor context. Dialogs use the existing focus and Escape behavior, keep the background page in place, and scroll within the viewport. A long assessment remains one continuous question list. The server remains responsible for active enrollment, release dates, time limits, attempt limits and marks.

**Scores** shows each opened assessment in its own column. Select an assessment title to open it and review any saved attempt. **Teaching Material Access** shows which delivered materials you opened. Select a title to open the reader and continue reading. **Performance** starts with **Overall course progress**, a percentage and the count of delivered items completed. Your material access and your average score from marked submissions follow. The course progress denominator includes delivered course items only; with no delivered items, it shows 0% and **No delivered items yet**.

## Consistent summary cards

My Courses, Practice Assessments, Performance and topic summaries use the same SummaryCard component as the dashboard and other role dashboards. Each card has a colored icon tile beside its value and label, with the shared spacing, type and responsive grid. Counts, score calculations and missing-result text keep their existing meanings. Student summary cards remain informational.

![Shared summary cards on student topic performance](14-topic-summary-cards.png)

Long textual summary values wrap inside their card on narrow screens, including Not attempted before any saved practice attempt.

Textual statuses use the shared small-text size while numeric values retain the normal summary-value size, keeping long status words readable beside icons.
