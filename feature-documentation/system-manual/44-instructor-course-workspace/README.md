# 44 · Teach from the assigned course workspace

**Who:** a verified instructor, including a verified System Admin instructor support view. **Where:** **Home** and **Pulse**.

## Find a class in the other semester

**Home** lists the classes of the chosen **Academic term**. When the other open semester also has classes, Home says how many, for example **You also have 2 classes in 2nd Semester · AY 2026–2027.** Choose **Show them** to switch the term. Each block counts as one class, as on the cards.

![Instructor Home names two classes of the other semester](60-other-semester.png)

## Class codes and announcements in an Admin support view

Open a loaded class from the cards on **Home**. Its centered course title and description appear in the highlighted course panel, with the selected block and term details underneath. The centered section bar uses a clear active indicator; **Syllabus** appears there when an approved file is available. Home has no floating **To review** or **Upcoming** shortcuts. A saved link to either panel still opens the panel and shows its list. **Stream** shows **Class Code** and **Upcoming** beside the delivered work and announcements on desktop. On a phone, the sidebar follows the feed. The class sections include **Stream**, **Drafting**, **Scores**, **Teaching Material Access**, **Class List**, **Performance** and, when available, **Syllabus**.

![Centered course identity and class section bar with the Syllabus tab](06-class-workspace.png)

![The course identity and section bar wrap cleanly on a phone](07-mobile-course.png)

A System Admin viewing a selected instructor sees the same active class codes as that instructor. The **Class Code** card shows only the code and an enlarge icon. Select it to open the code, QR and **Invitation link**, with **Copy code**, **Copy link** and the existing code-management menu inside the popover. Codes are generated when management loads the class; this card does not ask the instructor to create a block or a code. [Manual 55](../55-class-code-invitations/README.md) shows the current popover in both themes and on a phone.

![Sample Admin instructor view with the class code beside Stream](12-admin-class-codes.png)

On a phone, scroll past the announcement feed to **Class Code**. The sample below shows the code and its controls contained within the card.

![Sample Admin instructor view: class code and controls on a phone](13-admin-class-codes-phone.png)

Reload restores the authorized class, selected tab, code display and pending code confirmation. It reads the latest active code and never repeats a replacement, code creation or announcement write. Codes themselves and unsaved announcement text are not navigation hints. These screenshots use fictional accounts and controlled UI responses; database tests separately check authorization and persistence.

The signed-in Instructor navigation is **Home**, **Schedule**, **Syllabus** and **Student Monitoring**. **Home** opens the assigned class. The standalone **Syllabus** repository holds syllabus drafts, shared copies and PDF building. Former Course URLs reopen the class and legacy Announcements links open **Stream**. [Syllabus repository guide](../45-syllabus-repository/README.md).

## Deliver and announce in Stream

**Stream** starts with the latest week that has opened for the selected block. Each card shows the topic title above its week number. Topics in the same week share a card. Each topic shows the block's teaching material opens and assessment submissions, including uploaded work and responses awaiting marking. Select **Open** beside the topic to open its page modal.

Use **Teaching materials** or **Assessments** inside the topic. The item menu beside **Open** contains the available editing, removal and delivery actions. Delivered work can be withdrawn or revised while preserving student history. **Manage teaching plan** opens the shared course outline and syllabus sources. If the latest delivery could not be verified, select **Retry**.

![Instructor Stream showing topic titles and participation by week](16-stream.png)

![Teaching materials in the topic modal with the item menu open](33-stream-item-actions.png)

![Topic summary and its Open button on a phone](34-stream-progress-phone.png)

![Assessments tab in the topic page modal](21-shared-teaching-plan.png)

1. Choose **Announce something to your class** for a class announcement. To start from a specific week or topic, choose **Announce** beside its heading.
2. For a weekly announcement, choose a **Week** and optionally a **Topic**. In **Placement**, choose whether the post appears before the heading or inside the selected week or topic.
3. Enter a **Title**, **Announcement** and any provider links, then select **Post**. Use the post menu to edit its placement or delete the post.

![Announcement composer with Week 1, a topic and Before the topic selected](18-announcement-placement.png)

Students see posts scoped to their membership in **Stream**, with week- or topic-linked posts in place. Instructor and student views share the same announcement card, including the megaphone icon, title, author/date, placement, body and links; instructor-only post actions stay on the instructor card. If a topic moves out of the posted week, its announcement appears at that week until the instructor updates its placement. Reload restores the authorized reader or composer location. A new announcement's unsaved text starts blank after reload, and posting requires selecting **Post**.

![Instructor Stream starting at Week 2 on a phone](17-stream-phone.png)

## Review the assigned courses and students

The dashboard uses the same summary-card component as the other academic roles. **Courses loaded** counts the current Dean-recorded course assignments, **Students handled** counts distinct active enrolled learners in those courses, and **Teaching materials delivered** counts their available non-assessment publications. **Assessment average** uses current-version marked assessment results from those enrolled students. Missing marks remain missing, and a genuine score of zero remains zero. Scripted/Admin demonstration rows do not become independent learner results.

![Assigned-course dashboard with the shared summary-card design](01-dashboard.png)

**My courses and block sections** names the course and its loaded blocks. Select a course card or **Open courses**. The **Course** list includes only courses assigned to this instructor by the Dean, including assignments that do not yet have a syllabus. **Search loaded courses** filters by course or block. An old or unassigned course link is checked against the current instructor load. If it is not assigned, Home opens a **Class unavailable** page modal with an explanation and **Back to Home**; the link never displays another instructor's content. Reload restores that explanation and the URL. A temporary verification failure leaves the original link in place and offers **Retry course access**.

![An unassigned course link explains that the class is not in the instructor's current teaching load](47-class-unavailable.png)

![The unassigned course explanation and Back to Home control on a phone](mobile-47-class-unavailable.png)

Each **Open course** block card retains its exact assigned-class reference through tab changes and reloads, including when the load contains both a course-level assignment and a block row. A legacy course link still resolves through its authorized course alias. The instructor's ordinary view and a verified Admin instructor support view are checked for the selected block and reload without replaying an academic write.

When an older **Courseware** link names an active syllabus for one of your currently assigned courses, EduPulse verifies the current load and opens that class's **Drafting** tab at the requested week. A link that explicitly requests a supported class tab, such as **Stream**, keeps that tab and a valid selected block. A cited `item` or `publication` reference continues through that redirect and opens its authorized read-only reader. If verification is still loading or fails, the link stays in place and offers retry. Unassigned or pre-approval syllabi remain available in the Courseware library for review.

Older **Review**, **Review drafts** and **Block section** Courseware links for an assigned class now all open **Block section** after the current load is verified. This resolves the former `view=review`, `view=drafts` and `view=blocks` routes; the removed review workspace is not restored. A valid block selection survives the redirect.

![Only the instructor's loaded courses, including one awaiting a syllabus](02-courses.png)

## Continue an inherited class

A same-class instructor switch can provide a continued teaching copy, labelled **Continued from** inside the selected course. Its approved syllabus, teaching files, delivered content, weekly window and the block's existing student history remain available. The copy is independent of the former instructor's remaining blocks. Multiple teaching bases for the same course keep separate block-labelled cards and stable reload references. A removed load leaves the teaching list; keeping a repository file or an old local registration does not restore it.

## Add the approved syllabus for a loaded course

1. Open an assigned course. When no approved, unsuspended retained syllabus is available, choose **Upload approved syllabus** in **Stream** to open **Upload syllabi**. A repository draft is not the course's teaching outline. Drop an approved PDF or DOCX, or activate the browse area. The retained approved-file limit is 750 KB; this is separate from the teaching-file limit below.
2. Review the extracted course identity, weekly contents and warnings. **View syllabus** and the retained original allow comparison. The uploaded course code must match the selected loaded course. Text extraction does not verify signatures or invent missing weekly mappings; image-only pages need a searchable copy.
3. Confirm the approved-copy acknowledgment and choose **Use syllabus for course**. Wait for the revision-checked save. The retained original and extracted outline are saved; use the source panel for explicit reference reading/indexing. An unread or inaccessible source remains disclosed.
4. The upload area disappears after save. The **Syllabus** tab appears in the centered class section bar only when the class has its approved uploaded file, and opens that original and its extracted outline. Personal drafts and shared copies remain on the separate **Syllabus** page.

The course selects an attested retained syllabus with **Approved — Uploaded** or **Active** status, within its assigned course, term and teaching basis. Its extracted weekly outline appears without another upload area or **Continue editing draft** link. A newer repository draft does not replace that approved teaching copy. Use **Syllabus** for draft editing and approval preparation. If only a draft exists, the course offers approved intake and does not display that draft's outline. Delivery still requires activation; approval and publication remain separate. When the syllabus is not active, the **Deliver** dialog says so, and **Open Syllabus** goes to the Syllabus page.

![The Deliver dialog of a class whose syllabus is not active](64-syllabus-not-active.png)

![Approved course outline without repeated intake or draft-editing controls](14-approved-course-outline.png)

![Approved course outline on a phone](15-approved-course-outline-phone.png)

The weekly controls retain **Expand all**, **Collapse all**, **Show**, move actions and topic authoring. The introductory week-help paragraph and source-retention footer are removed. Source status, review, upload and refresh controls remain available. These captures use fictional records and controlled responses.

## Work through weeks and topics

The **Drafting** tab shows the approved outline and its saved teaching plan for the selected class. It uses the same weeks, topics and order as **Manage teaching plan** on Stream. Stream contains the confirmed delivered subset; Drafting contains the private and checked work instructors prepare. The selected tab and authorized class restore after reload.

Open a topic in **Drafting** to add or edit its teaching material. **Generate teaching material with AI** opens the generation form for that topic. Use **Edit draft** or **Remove draft** on saved drafts and checked items. To remove delivered work from student view, select **Remove from delivery** and confirm. To edit it, select **Prepare draft revision**.

### Generate drafts for a week

**Generate drafts** is at the top of **Drafting**, beside **Manage teaching plan** on **Stream**, and on each unfinished week that still lacks a teaching material or an assessment. All three open the same dialog.

1. Choose a **Week**, or **All weeks that are not finished**.
2. Keep **Teaching materials**, **Assessments** or both. Set **Questions per assessment** (3 to 200, 50 by default) and, if needed, one **Assessment type** for every topic. The usual choice follows the type the syllabus states for each topic.
3. Add **Instructions** if you want a particular emphasis, then read **Topics to draft**. It lists what each topic still needs.
4. Read the lines at the bottom of the dialog. They say how many drafts will be written, with which model and saved key, and the smallest number of requests that takes. For the current Claude models they also show about what the run costs. This is an estimate, and retries add to it. **Your real costs in Claude Console** opens your actual spending in a new tab. Above 200 requests the dialog says that this is a long run.
5. Select **Generate drafts**.

![Generate drafts with the chosen week, the model, the saved key, the number of requests and the estimated cost](54-generate-drafts.png)

![The same dialog on a phone](55-generate-drafts-phone.png)

EduPulse works through the topics in order. It writes a topic's teaching material from the syllabus topic and the readable references, saves it, and then writes the assessment from the teaching materials the assessment covers. Each draft is saved as soon as it passes the checks. Content you already have is never replaced, and nothing is checked or delivered for you.

![Two saved drafts with buttons to open the teaching material and the assessment](56-generate-drafts-saved.png)

**Saved in part** means that the assessment ended before it had all its questions. The line below the topic says how many it has, for example 10 of 50. Open it and choose **Change with AI**, then **Add**, to write the rest.

- **Stop generation** ends the run. Drafts already saved stay.
- **Try again** asks only for what is still missing after an error.
- If the AI key fails, the run stops, and the message names the key and the cause. Press **Switch key**, choose another saved key, then **Try again**. **AI settings** opens your saved keys in Settings instead.
- A topic without a usable reference shows **Needs a reference**. Choose **Attach more sources** (**Add a reference** when the syllabus lists none) to go to **Syllabus sources**, or **Generate from what is available** to draft it from the outline and the context at hand. That draft is marked as having limited sources.

![A run that stopped at a spend limit: the message names the key, and Switch key lists the saved keys](59-generate-drafts-switch-key.png)

### When Generate drafts is not offered

Where the button is missing, one line says why:

| The line says | What to do |
|---|---|
| This semester is view-only. | Choose 1st or 2nd Semester, AY 2026–2027 on Home. |
| Drafting needs the approved syllabus of this class. | Choose **Upload approved syllabus**. |
| The syllabus has no teaching weeks yet. | Choose **Add teaching week** in **Drafting**. |
| Every teaching week of this class is finished, so its content is locked. | Nothing. You can still open and deliver what is there. |
| This week (or every open week) already has its material and assessment. | Nothing. Edit the drafts, or add another item inside a topic. |
| Connect an AI key to draft. | Choose **Choose a saved key**, or **AI settings** to add one. |

![Drafting when every open week already has its material and assessment](61-nothing-left-to-draft.png)

![The same line on a phone](62-nothing-left-to-draft-phone.png)

A week keeps its button when only the AI key is missing. The dialog then says so, and **Generate drafts** stays disabled until a key is in use.

![Generate drafts without an AI key in use](63-connect-an-ai-key.png)

The dialog also says when the drafts would not fit in your workspace, for example "Your workspace has room for about 3 more topics at 50 questions. Choose fewer questions or weeks." The number is an estimate.

A topic without a teaching material says **Add a teaching material first**, because an assessment is written from the materials it covers.

### Finished weeks

A week is finished when a later week has opened for any of the class's blocks. The last week finishes at its closing time, if one is set. The opening dates are in **Block section**.

Finished weeks carry a **Finished** label and start collapsed in **Drafting**. You can still open and read their topics, mark a saved item as checked, deliver it or remove it from delivery. You can no longer edit the week, move it, add to it, generate for it or revise its content. Other weeks cannot be moved into its place. This keeps later drafts consistent with what the class was taught.

![Week 1 marked Finished beside the running week in Drafting](57-finished-weeks.png)

![A finished week on a phone](58-finished-weeks-phone.png)

A topic shared by a finished week and a later one is also locked, because editing it would change both. When you revise the whole syllabus, the finished weeks must stay the same; EduPulse refuses the save and names the weeks that changed.

**Drafting** starts from the approved outline and lists the current teaching plan chronologically. Open a topic to see its **Contents**, **Learning outcomes**, **Teaching-learning activities**, teaching materials and assessments. A topic corresponds to the outline's saved section. A week may have several sections, and a section can cover multiple weeks. **Manage teaching plan** from Stream opens the same plan as a focused view. When the plan modal opens, Pulse moves to the reserved bottom-right edge area so the close control remains clear on desktop and phone, including landscape. Its launcher keeps the same size when the modal opens; collision avoidance repositions it only when an active modal control would be covered.

![Manage teaching plan with its close control clear of the Pulse launcher on desktop](53-desktop-plan-close-control.png)

![Manage teaching plan with its close control clear of the Pulse launcher in phone portrait](50-mobile-plan-close-control.png)

![Manage teaching plan with its close control clear of the Pulse launcher in phone landscape](51-landscape-plan-close-control.png)

![A weekly topic with teaching materials, assessment coverage and progress pills](03-weeks-topics.png)

The quick-context pills show **Materials accessed** and **Assessment average**. Access is the proportion of currently enrolled students who opened the available materials; opening is not proof of finishing or understanding. The score pill uses marked current-version attempts, not pending written responses, revoked memberships or earlier publication versions. **Not delivered** and **No scores yet** are honest states, not fabricated zeros.

### Add teaching content

Choose **Add teaching material**. The extracted activity or topic text is shown as context and as the field placeholder. Set a **Title**, then select **Add as**:

| Option | What to add |
| --- | --- |
| **Write teaching content** | Instructor-written text in **Teaching content** |
| **Upload files** | Original **Teaching files**, up to 4 MB each |
| **Add a link** | A complete HTTP/HTTPS **Resource link**, with explanatory teaching text where needed |
| **Generate content with AI** | Explicit **Generation instructions**, followed by **Generate draft** |

Select **Advanced reading (students can take a mock quiz from it)** when this delivered reading should also be available as a source for student mock quizzes.

![Teaching-material form with the extracted activity as context](04-material-form.png)

**Save material draft** creates a private draft and opens it in a separate reader. Teaching files are stored privately as original bytes, with no extraction during upload or save. The reader opens the file from storage. An added link opens its original address.

The form heading names the week and topic. **Generate draft** checks AI availability before reading sources. The initiating button shows what is happening as the form prepares sources, generates material and saves the draft. A provider or source error leaves the form open with your entries so you can address the issue and try again.

### Read and attach files in the page modal

**Open** displays a page-sized reader with a padded course-content heading, week/type context and a persistent close button. The document scrolls beneath that header; long titles and controls wrap on a phone. The reader uses larger teaching text and one document action toolbar. **Edit**, **Print** and **Download PDF** remain available where applicable. The reader displays original PDFs, DOCX, PPTX, images, the first worksheet from Excel files, and text, code or HTML as source. Use **Download original** to open files whose format needs a separate application or to see a workbook's other sheets or embedded charts.

![Original HTML teaching file open as source](36-original-teaching-file.png)

If a saved original cannot be opened, the reader reports the preview failure and keeps the extracted teaching text available. The original file's download action stays visible for another attempt.

![A phone reader keeps extracted teaching text available after the original file preview fails](52-original-file-fallback-phone.png)

![Delivered teaching material opened from the teaching tab](11-page-reader.png)

![Delivered material reader on a phone](12-mobile-page-reader.png)

In **Stream**, open a topic and choose **Open** beside a delivered teaching material. Choose **Document** for the complete reading or **Presentation** for its slide view. These published versions stay read-only. The current reader, selected view and slide position are restored after reload only after the account and block access are verified. A reload does not record learner activity, save edits or publish anything.

![Delivered teaching material in the instructor Stream reader](43-stream-reader-document.png)
![The same delivered material in Presentation view](44-stream-reader-presentation.png)
![Presentation view on a phone](45-stream-presentation-phone.png)

The planning reader also offers both views for authored materials. Save or cancel a draft edit before changing views. Its selected view and slide position restore after reload only after authorization checks; reload never saves unsaved changes. Admin support views remain protected.

For an owned draft or checked material/assessment, **Attach file** opens the file chooser. Any file type up to 4 MB is supported. Choosing a file stages it locally; **Save attachment** uploads and saves it explicitly. A new attachment returns checked content to Draft for review while keeping its questions, teaching text, topic association and existing files. An instructor may also prepare private file-backed content before syllabus activation; approval and delivery remain separate required steps.

Pending local edits do not disable the file chooser. If a current save or a workspace conflict prevents persistence, the selected file remains visible with an explanation. Resolve the existing save recovery in Settings before retrying. Downloads run independently: while one original file is preparing, the other attachment buttons remain available; a failed request restores only its own button. Published/hidden content remains protected: **Prepare draft revision** is available from its normal reader, then attachment/editing happens in that draft. Read-only citation previews do not offer that authoring action.

![One original-file download is preparing while its sibling remains available](46-independent-file-downloads.png)

![Independent original-file download progress on a phone](mobile-46-independent-file-downloads.png)

The same reader layout is used for student course materials/assessments and practice sets, Admin-selected academic views, approved-syllabus previews and Dean/Program Coordinator course scans. Students and management can download files permitted by their current course access; their reader does not gain instructor upload/edit controls. Existing block opening/closing times, private file policies, score history and no-write reload remain in force. A reload restores an authorized reader, never a selected unsaved file, upload, download or assessment submission.

### Add an assessment after the relevant materials

Open a topic's **Assessments** tab. Use **Add assessment** to choose a teaching material, select a custom set of materials, or add an overall assessment. You can save multiple assessments with different selected sets. The overall assessment uses all topic materials and appears last.

Choose **Upload assessment files** to add original instructions or questions as a file. The submission bin is included automatically. For system questions, use **Include a submission bin** if students can also submit supporting files, links or written work. Students can choose or drop files, paste or drop a web link, or enter written work in an open bin. The upload limit is 30 files of up to 4 MB each.

![Upload assessment files with an included submission bin](35-upload-assessment.png)

An extracted assessment type preselects **Assessment type**. When generating without a specified type, leave **Choose automatically from the teaching content** or explicitly select Multiple choice, True or false, Enumeration, Identification, Essay, Matching type, or the single combined **Follow-along / Step-by-step documentation guide or criteria**. Manual authoring uses **Multiple choice (default)** when no type is selected. **Write assessment questions** opens the question editor; complete the question text and required choices, then **Save Assessment**. An incomplete assessment remains unsaved. Written formats retain instructor marking; they do not acquire automatic official grades.

To use AI, choose **Generate content with AI** from **Add as**. Review the topic and covered material names, choose the assessment type, enter 3 to 200 questions and select **Generate draft**. The assessment uses readable text from the whole of those materials, including supported uploads attached to a material. A long material is read in parts, and the questions are spread across the parts. To use a link, add readable teaching text or upload a readable copy. If the covered materials have no readable text, the form asks you to add a readable source before generation.

![Overall assessment form listing the covered lesson and AI source guidance](20-ai-assessment-sources.png)

The progress bar counts unique questions after each batch passes the generation checks. The status shows the current batch and counts any exact duplicates removed. **Saving draft…** appears while the workspace confirms the save.

![Assessment generation on desktop with 10 of 20 questions validated](37-ai-assessment-progress.png)
![Assessment generation actions and progress on a phone](38-ai-assessment-progress-phone.png)

**Stop generation** stops the current request before the form saves a draft and keeps your form entries. Closing the form via its close button, backdrop or Escape during generation opens a choice. Select **Keep working** to leave the request running or **Stop and close** to discard this attempt. When the save starts, wait for its result. Closing a form with unsaved entries asks you to confirm discarding them.

![Desktop choice to continue generation or stop and close](39-ai-assessment-stop.png)
![The same stop and close choice on a phone](40-ai-assessment-stop-phone.png)

If a later batch fails and there are at least three valid questions, the form can save them. After a confirmed save, the reader shows **Partial assessment draft** and the requested and saved counts near the title. Review the questions, answers and scoring criteria and add any questions still needed before checking and delivering. Reload can reopen an authorized form or saved draft without restarting the provider request or saving again. Form entries and in-flight batches are temporary.

![Saved partial assessment draft showing 10 of 20 requested questions](41-partial-assessment.png)
![Saved partial assessment draft on a phone](42-partial-assessment-phone.png)

### Check and deliver from the topic

Choose **Block section** from the class header to manage its calendar. Former review links open **Block section**. Draft authoring, review and delivery are available in the topic's **Teaching materials** and **Assessments** tabs.

Open and review an item, then **Mark checked**. **Deliver to students** opens a separate dialog. For assessments, **Assessment settings** retains allowed attempts and the time limit; changing these rules returns the item to Draft for checking again. **Set delivery** lets you specify an opening and optional closing. It warns when the closing comes before the week opens for a block, because students there could not open the item in time. With no manual opening, delivery uses the topic week in the class calendar and its block schedule. **Deliver checked content** requires an active approved syllabus. The server rechecks the current load, schedule and checked-before-publication rules. A block without a matching saved schedule cannot access a new scheduled publication.

Delivered or hidden content keeps its published questions and teaching text protected. **Prepare draft revision** explains withdrawal and requires confirmation; it returns the item to Draft for editing/checking/redelivery while retaining recorded assessment scores and reading history. **Remove from delivery** withdraws the delivered item without deleting that history. Week moves retain the same protections below.

### Change an item with AI

Use **Change with AI** to correct or reword what the AI wrote, or what you wrote yourself. It stands in the actions menu of a material or assessment, beside it in **Drafting**, and in its reader.

1. Choose the change: **Correct**, **Harder**, **Easier**, **Simpler words**, **Explanation only**, **Remove**, or **Tell the AI what to change** in your own words. Sections have no **Harder**, **Easier** or **Explanation only**. **Harder** asks for a question that applies, compares or explains the lesson, with new choices; **Easier** asks for one fact in plain words.
2. Tick the questions or sections. One change takes up to 12 questions or 6 sections. The line at the bottom says about how many AI requests it needs; **Remove** needs none.
3. Choose **Prepare preview**. **Stop** ends the request, and your choices stay.
4. Compare **Before** and **After**. Press **Source passage** below each to see where it comes from. A changed question always has a passage from the teaching material it covers. A section without one is named, so you can check it yourself.
5. Choose **Save change**. The item is a draft again and needs checking. The text it had stays under **Earlier versions**. **Try again** asks for another answer, and **Discard** keeps the item as it is.

![Question 2 chosen to be made harder](68-change-with-ai.png)

![Question 2 before and after the change, each with its source](70-change-before-and-after.png)

![The choices on a phone](69-change-with-ai-phone.png)

![Before and after on a phone](71-change-before-and-after-phone.png)

Two more choices write new text instead of changing single items:

- **Add** writes 1 to 50 new questions after the saved ones, or 1 to 3 new sections at the end or after a section you choose. New questions never repeat the saved ones. An assessment holds up to 200 questions.
- **Write it all again** replaces the whole text. An assessment is written from the teaching materials it covers, a lesson from the references of the syllabus. Compare the two with **Before** and **After**, then choose **Replace with this version**. Title, files, dates and limits stay.

Both take optional instructions, such as *Use an example from a small store*, and name the number of AI requests first.

![Five questions to add, with an instruction](72-add-questions.png)

![A lesson written again, with the saved text one click away](73-write-it-all-again.png)

![A lesson written again on a phone](74-write-it-all-again-phone.png)

If no matching reference is found for a lesson, the dialog offers **Generate from what is available**.

Keep in mind:

- A delivered item will be unavailable to students until you check and deliver it again. The dialog says so above **Save change**.
- After a change to a teaching material, the dialog names the assessments that were written from it. Check their questions.
- Save or cancel open edits in the editor first. **Cancel edits** brings back the saved text.
- An uploaded file cannot be changed here. Edit the file and upload it again. A finished week does not offer the change.

### Read or restore an earlier version

When the AI changes a teaching material or an assessment, EduPulse keeps the text it had. Up to three versions stay with each item.

1. Open the item's actions menu, or its topic in **Drafting**, and choose **Earlier versions**. The entry appears only when a version exists.
2. Each version shows its date and the change that followed it. Choose **View** to read it with its sources.
3. Choose **Restore** to bring it back as a draft. The text it replaces becomes a version itself, so you can go back again. Dates, time limit, attempts and attached files stay as they are now.
4. A delivered item asks first, because it will be unavailable to students until you check and deliver it again.

![Two earlier versions of an assessment, each with View and Restore](65-earlier-versions.png)

![An earlier version open for reading](67-earlier-version-open.png)

![Earlier versions on a phone](66-earlier-versions-phone.png)

Editing by hand keeps no version. In a finished week and in a view-only semester you can read versions but not restore them. Students never receive them.

### Open a delivered assessment and review scores

From a **Stream** topic, select **Assessments** and choose **Open** on a delivered question assessment. **Assessment form** lets you try the same controls students use. In a **Matching type** question with numbered questions and lettered answers, select one node from each column to draw a link. Select the question again to choose a new answer or select the same pair again to remove the link. Select **Check my answers** to check objective responses locally. Matching responses require instructor marking. Test responses, links and test scores stay in the form for that session and clear when you reload.

In the topic's **Assessments** tab, delivered assessment headings show the question format and their assessment titles appear below. Material, assessment, announcement and attachment cards use distinct accents. Current loaded courses include all seven Week 1 formats after their teaching material.

![Instructor testing the delivered form with multiple choice and true or false selections](22-delivered-assessment-form.png)
![Instructor test attempt with the question and answer nodes joined by matching lines](28-delivered-matching-form.png)

Select **Answer key** for the published version's correct choices and any saved explanations or written marking guides. If the key cannot be loaded, choose **Retry answer key**.

![Published answer key with correct choices and an identification marking guide](23-delivered-answer-key.png)

Select **Student scores** to see the selected block's latest submitted attempt for this version. **Raw score** and **Percentage** show marked results, including a genuine zero. **Awaiting marking**, **Started** and **No submission** identify students without a final score. Scripted demonstrations are excluded from this roster view. Choose **Review responses** for one student, read the submitted answers, set the points of every question, up to 200, and enter a **Review reason**. **Confirm reviewed marks** saves the change and updates the student's score.

![The selected block with a recorded zero, a pending submission and students without a submitted result](24-delivered-assessment-scores.png)

Reload restores the authorized assessment, its selected view and any authorized response review. In-progress test responses, unsaved marks and review reasons start fresh.

## Read the class results

**Scores** has one column per opened assessment and a final **Average score** column. The average uses the latest marked attempts for the current assessment version. A zero is shown as a score, while missing and pending work have separate labels. Use the review tools below the table to mark written responses.

Opening a class loads that class's student activity. **Loading student activity...** appears until it arrives. If it cannot be loaded, choose **Retry loading student activity**. Moving between the tabs of the same class does not load it again.

![The per-assessment score table for one class block](30-class-score-matrix.png)

**Teaching Material Access** shows the recorded first open for each material. Each student has an access rate at the right. The footer shows the active class rate by material and the overall rate in the bottom right.

![The material access table and class average](31-class-access-matrix.png)

**Performance** shows overall material access and average score for the selected block.

![The two class performance totals](32-class-performance.png)

## Schedule delivery by block section

1. Open **Block sections**. Shared summary cards show assigned blocks, outline weeks, total scheduled block-weeks and weeks with an optional closing time. Each card names an actual assigned block and its current active roster count.
2. Select a block to open its page-sized **Delivery schedule** dialog. Dates and times use **Philippine time (Asia/Manila)**, regardless of the device timezone.
3. In **Weekly class pattern**, choose the first outlined week's class date and required class start. For example, Friday 20 November 2026 at **07:30**. Add **10:00** as the close if desired, then choose **Fill weekly dates**. This fills one date every seven days by the actual week number; examination slots and gaps keep their chronological dates.
4. Review the table and adjust individual dates for holidays or class changes. Every week needs a date and opening time. A closing time is optional and must follow the opening on the same day. Leaving it blank keeps that week's content available after opening.
5. Choose **Save delivery schedule** explicitly. Filling the pattern or reloading does not save. A stale save reports a conflict and keeps the entered form available; close/reopen the block to read the current saved revision before retrying. Unsaved date edits are not restored after a reload.
6. Return to **Manage teaching plan** and deliver checked content. The saved per-block windows govern newly delivered teaching materials and assessments for that week. Separate blocks can have different dates and times.

![Block section with class delivery scheduling and a link back to Stream](08-block-sections.png)

![Saved weekly delivery settings](09-block-schedule.png)

![Weekly class pattern on a phone](10-mobile-block-schedule.png)

Students can see scheduled item titles and their own saved results outside a class window, but cannot read the locked teaching text, download its files, begin/submit an assessment or confirm reading. Availability is rechecked on an explicit open. Closing is exclusive: at 10:00 a 10:00 close has taken effect. The assessment's own duration/attempt rules still apply within the class window. A saved no-close window stays open after its start. Existing publications retain their previous delivery settings until explicitly revised/redelivered; saving a block calendar does not rewrite old content or scores.

### Move teaching weeks

**Manage teaching plan** opens the weekly planning dialog from **Stream**. Select **Add teaching week**, choose an unused week, enter a **Topic title** and **Learning outcomes**, and choose **Save teaching week**. **Edit week** lets you update the title, outcomes and activities. An edited shared topic applies to its covered weeks. **Remove week** removes an empty teaching week after confirmation. Weeks with saved work and examination slots are protected. Open **Syllabus** in the class header to see the original uploaded file and extracted outline.

![Add teaching week dialog](19-add-teaching-week.png)

Drag a week by its handle, or use its labelled **Move week … up/down** buttons. Move the complete teaching scope rather than editing the week number. The displayed week slots stay chronological and examination weeks keep their scheduled slots. Topic IDs and their associated teaching content move together.

If delivered or hidden items would move, a confirmation explains that affected content will return to Draft and be unavailable to students until reviewed and delivered again. **Move weeks and prepare drafts** performs the explicit revision-checked save. Cancel or reload does not perform the move. Recorded assessment scores and history are retained.

## Read the syllabus sources at the end

**Syllabus sources** follows the complete weekly sequence. It collects the overall bibliography and references in the actual outline sections, deduplicating shared sections. The panel distinguishes readable retained text, unread/unavailable sources and catalog-only metadata. A catalog match identifies a work; it does not supply a book's full contents or verify an edition.

![Syllabus sources after the weekly sequence](05-sources.png)

After you upload the approved syllabus, EduPulse reads its references and says which of them can be read. When it lists none, use [**Add a reference**](../31-retained-syllabus-sources/README.md#add-a-reference-in-the-class) in the panel. Use **Search and read sources** to read and index actual accessible reference copies. For the same link or book, open its source menu and choose **Attach readable copy** to add the matching readable PDF, DOCX, HTML, TXT or Markdown copy, up to 2 MB. Check the work and edition. This retained copy is the context for that citation; it is not a different substitute source. Existing saved copies can support later generation without a repeated download. **Search or read again** is an explicit refresh, and unread references cannot substantiate generated claims.

**View** opens the retained reading, provenance and original-copy download. Retained text is private to the actual account; shared syllabi do not automatically share its private source files. Keep a usable course file separate from the cited source copy when their roles differ. [Manual 31](../31-retained-syllabus-sources/README.md) covers reading limits, versioning, citation inspection and source selection.

## Use Pulse as system chat

Ordinary greetings, application questions, record searches and navigation use system rules and currently authorized EduPulse content. Keyword and bounded spelling matching do not rewrite IDs or authorize a record change. A miss offers clearer keywords or a target; it does not silently invoke a connected text model or search the Internet. A suggested navigation correction offers a button for confirmation. Explicit educational drafting or revision uses the connected hosted provider; web research requires an explicit request outside those authoring workflows.

Click a system-answer citation to open **Source reference**. Indexed citations check the saved passage against current access and open the retained original when available. Other record citations recheck the saved question and show an authorized page link. A built-in **EduPulse product guide** citation identifies general help. For generated items, **Source passage** opens the words matched to a syllabus reference or to the teaching material. Teaching-material links open a read-only reader. Citation navigation makes no learner or assessment record changes.

![Current authorized source in a separate dialog with confirmed navigation](06-source-popover.png)

Source navigation stores bounded IDs and, for indexed citations, quotation offsets. Reload checks the original again and restores the reader at its citation. Ephemeral attachments need to be attached again if their bytes are unavailable. **Retry source** repeats the read after a temporary failure.

## Phone and reload behavior

The same cards, topic controls and dialogs fit a phone. A keyboard alternative accompanies dragging. The selected course/tab, block schedule dialog, expanded topics, current reader, source dialog and unfinished action location restore only after fresh account and record checks. Unsaved form text and assessment answers are not navigation hints. Focus, timers and reconnects do not involuntarily reload a loaded workspace.

When a generated topic draft cannot be saved, leave its form open and use **Retry save**. It submits the draft already prepared for the selected topic. See the [failed save example](../03-courseware-generation-and-review/README.md#validate-and-recover-topic-generation).

![Assigned course and topic controls on a phone](07-mobile-course.png)

These captures use fictional academic records and controlled transport to exercise the real interface. They do not prove hosted sign-in, external approval, arbitrary-file extraction quality, protected-book access, paid inference quality or independent student achievement. The release validation records native/API/database and production checks separately.


[Manual 54](../54-management-loaded-classes/README.md) shows current automatic classes, existing-class enrollment, invitation links and direct approved-file intake. Instructors no longer create classes or add block sections.
Open a saved draft assessment in **Manage teaching plan** to ask Pulse to elaborate a question's explanation. Review the proposal before applying it to the form or saving the draft. [Assessment explanation steps](../09-pulse-actions/README.md#revise-an-assessment-explanation)

## Back-to-back classes

**Schedule** shows each class at its recorded time. In this sample Monday timetable, IT 102 ends at 8:15 AM and IT 201 begins at 8:15 AM. Choose **Agenda** to read the same meetings as a list. **Course type** narrows either view to **Major** or **Minor (GE)**. **All courses** restores the complete timetable.

![Two consecutive Monday classes in Week view](adjacent-class-meetings.png)

![Consecutive classes in the phone agenda](phone-adjacent-class-meetings.png)

## Verify the sources of a generated draft

1. Open **Manage teaching plan** and expand **Syllabus sources**. Open the actions for a reference. Use **Attach readable copy** for a local file or **Attach source link** to paste a public URL. Choose **Read and attach link** to save the readable text under the original citation. **Search and read sources** checks the listed citations. **Find other pages** lets you review a suggested alternative for an unreadable reference.
2. Open the generated teaching material. The line under its title says how many sections have a source passage. Press **Source passage** below a section. The dialog highlights the exact words that passed source-text matching, inside their surrounding text, with the title of the reference and its page or section when available. It stays open through a reload; **Escape** closes only this dialog.
3. Open a generated assessment draft and press **Source passage** beside a question number. The dialog names the lesson or uploaded file the question was written from. **This lesson section comes from** below it shows the reference behind that lesson section. A topic assessment covers the materials since the previous assessment. An overall assessment covers the topic.
4. Read what the dialog says when there is no passage:
   - **No source recorded**: the AI may have written its own example, or the text was edited after it was generated. Check it against your references before you mark it checked.
   - **The teaching material has changed since this question was written**: the quoted sentence is no longer in the lesson. Check the question again.
5. Choose **Open original at passage** when the dialog names a saved reference or an original teaching file. The original PDF opens at the matching words. Use **Download original** to inspect the retained file outside EduPulse. The dialog can reopen at the cited location after a reload.
6. Find the same button on each slide in **Presentation**, in the read-only view of an assessment, in the **Answer key** of a delivered assessment and in delivered teaching materials. Students never see it.
7. To change a question format, select the question for Pulse and ask for the desired format. Review the proposed edit, then apply or save it. A selected field shows a working outline while its edit is generated. The instructor reviews the draft before delivery.

![Attach a public source URL to a citation](attach-source-url.png)

![Attach a source URL on a phone](phone-attach-source-url.png)

![Highlighted reference passage in a sample teaching section](teaching-source-passage.png)

![Teaching source on a phone](phone-teaching-source-passage.png)

![The source button on a slide](slide-source-passage.png)

![The lesson text behind a sample question, and the reference behind that lesson section](assessment-source-passage.png)

![Assessment source on a phone](phone-assessment-source-passage.png)

![An assessment citation opens a full-page original teaching PDF and highlights the supporting words](assessment-original-source.png)

![The same original assessment source is readable on a phone](phone-assessment-original-source.png)
