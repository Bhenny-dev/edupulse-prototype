# 9 · Ask Pulse to do it: register a class list, file a material, search, generate, open a page

**Who:** Dean and Program Coordinator (registrar lists), instructors (class lists, approved syllabi and generation), students and instructors (materials), all roles (search and navigation). Open the Pulse panel from any page. Requirements FR-GUIDE-31–36.

Pulse can act on what you ask, not only answer it. It reads your message and up to four files you attach in one message, then shows an **action card** that says exactly what it will do. Generated edits to an open Syllabus Builder are validated and placed directly in draft fields. Saving, checking and approval remain separate. File imports, class-list changes and courseware writes keep their confirmation cards; **Cancel** leaves those records unchanged. Searches and page changes only read or navigate, so they happen at once.

Pulse first matches familiar requests with fixed rules. Other requests can use the connected hosted provider to propose one typed tool; its output must pass the same field, role and target checks. A provider without a JSON mode may wrap its proposal in a sentence or a code block; Pulse reads the complete proposal inside the reply and checks it the same way. Conversational text cannot execute code or change a record. Generated syllabus placement updates only the open draft form; other mutation cards require confirmation. Saved-result receipts wait for the database response. A preview-device receipt explicitly says no cloud save was made.

`PULSE-ACT-001` links this task to `tests/operator.test.ts` and `tests/browser/pulse-actions.spec.ts`. Role-scoped navigation is also exercised by `AUTH-001` in `tests/browser/access.spec.ts`: **Performance** remains available to Dean/student views; instructor performance requests open **Student Monitoring → Assessment Scores**, and Pulse declines it for Program Coordinator and the admin console view. Server courseware generation rechecks the verified role (`AUTH-002`); a role named in a message or request body grants no permission. **Undo** preserves a class list changed after confirmation and displays a notice instead of overwriting newer work. Command-completion guidance follows real saved results, not a model's claim of success.

The class list in these screenshots is sample data: invented names with `example.edu` addresses, not real student records.

## Review an official upload

1. Attach a registrar **Class List** `.xls` in Pulse and ask to add it to its block. The Dean and Program Coordinator select **Review block matches**. Check **Add to block section**, the proposed match and the number of students, then select **Add** with the displayed count. After a reload, the **Class lists** dialog asks you to upload the files again. Recheck the match before confirming.
2. Instructors choose an **Assigned block** on the registrar card and select **Register** with the displayed count. Only blocks assigned to the selected instructor for the file's course and term are offered. Existing memberships are kept. Each enrolled row must match an active student account by its student number.
3. Attach an approved PDF or DOCX syllabus in Pulse and ask to upload it. Select **Review in the approved syllabus intake**. In **My Syllabus**, check the extracted outline, confirm that this is the approved copy and select **Save syllabus**. If the browser reloads before saving, choose the file again from the intake. [Approved syllabus intake](../30-approved-syllabus-intake/README.md)

| Screen | Desktop | Phone |
| --- | --- | --- |
| Registrar list offer | ![Registrar list in Pulse](registrar-list-card.png) | ![Registrar list in Pulse on a phone](mobile-registrar-list-card.png) |
| Matched block | ![Class-list review](registrar-block-review.png) | ![Class-list review on a phone](mobile-registrar-block-review.png) |
| Reopen after reload | ![Class lists on reload](registrar-reload.png) | ![Class lists on a phone after reload](mobile-registrar-reload.png) |
| Instructor block selection | ![Assigned block selection](instructor-registrar-card.png) | ![Assigned block selection on a phone](mobile-instructor-registrar-card.png) |
| Approved syllabus offer | ![Syllabus card in Pulse](approved-syllabus-card.png) | ![Syllabus card in Pulse on a phone](mobile-approved-syllabus-card.png) |
| Approved copy preview | ![My Syllabus upload review](approved-syllabus-review.png) | ![My Syllabus upload review on a phone](mobile-approved-syllabus-review.png) |

## Revise an assessment explanation

Open the assessment editor and ask Pulse to elaborate the explanation of a specific question. Review the proposed wording and choose **Apply to open form** or **Confirm and save draft**. An explanation-only request preserves the question, choices and answer key. The example uses a synthetic model reply.

| Desktop | Phone |
| --- | --- |
| ![Assessment explanation proposal](assessment-explanation-proposal.png) | ![Assessment explanation proposal on a phone](mobile-assessment-explanation-proposal.png) |

## Register a class list (instructors)

1. Open Pulse and attach the EduSuite class list with the paper clip: CSV, Excel (`.xlsx`), PDF, Word (`.docx`) or text, one student per row with a **Name** column (or **Last Name** and **First Name**). Pulse reads it in the same sandbox as the knowledge library. The file chip under the message box confirms it is a class list and counts the students (*class list, 6 students*). Type what you want, for example *Register these students in my course*, and send.

   ![Class list attached](01-attach-class-list.png)

2. The card **Register students from *file*** shows how the file was read (*6 students found (comma-separated table)*), the **Course** and **Block section** (detected from the file name, a course column or the first lines; change them if needed), the first five students (*and 1 more*) and what will change. Here it is a new class list: *This adds a new class list for IT 102 · BSIT-1B to Student Monitoring → Students*. For a course and block you already registered, the card says instead how many students are new and how many are already listed. Rows without a name are reported, never guessed, and duplicate rows are merged. Press **Register *n* students** to confirm, or **Cancel**.

   ![Register card](02-register-card.png)

3. Pulse saves the class list to your workspace and opens **Student Monitoring → Students**, where its course memberships appear in the Students table. The card now says what was registered and from which file, with **Open course students** and **Undo**. **Undo** removes this registration, or restores the earlier list if it was merged. Your message lists the file under **Attached:** because only the action used it; files that Pulse reads to answer a question are listed under **References:**.

   ![Registered in My Courses](03-registered-in-my-courses.png)

   The **My Courses** tab's own upload area uses the same reader, so a file uploaded there is registered the same way: real names from the file, merged by student ID, email or name ([System Walkthrough, instructor](../../system-walkthrough/04-instructor/README.md#24-syllabus)).

4. Ask about a student, for example *Is Dario Mendoza registered?* Pulse searches your registered class lists, courses, courseware and knowledge library and lists each match with the record it came from (**Source:** the class list file) and **Open** to go to it. With a class list attached, the same question searches the attached list.

   ![Search results](04-search-results.png)

## File a material under a course (students and instructors)

5. Attach a handout, notes or slides and ask *Which course is this for?* (or *save this to IT 209*). Pulse ranks courses by deterministic keyword matches between the file and course titles, descriptions, program outcomes and syllabus topics. The card says which words matched, where they appear (for example, *“flexbox” (Week 3 topics)*) and how strong the match is (**Named in the file**, **Strong match** or **Possible match**; here three courses are offered as possible matches). Your own courses are marked **Your course**. Pick another course from **Another course** if needed and check the **Title**.

   ![Course suggestion with reasons](05-material-course-suggestion.png)

6. Press **Add to library under *course*** to index it in your knowledge library. Its title starts with the course code (*WMAD 302 · css layout notes* in this sample), so later answers about that course find and cite it. The card says how many passages were indexed and that Pulse cites the file by title (and by page, for files that have pages). The card offers **Ask about it** and **Make a study guide** (a cited draft). The former link to the settings library is removed with that panel.

   ![Material added](06-material-added.png)

   This synthetic workspace sample confirms the indexed document record. Searchable text is indexed for deterministic PostgreSQL full-text and keyword retrieval. Its **Chat not saved** notice and **Retry history save** action describe a separate conversation-history failure; the screenshot does not establish saved chat history.

   If you attach a material without a message, Pulse offers the same card plus **Summarize it**, **Make a study guide** and **Make practice questions**, all quoting and citing the file. If you ask a question about the file instead, Pulse answers first and offers to file it underneath the answer.

## Prepare a week of courseware (instructors)

Courseware now has one course list and weekly workspace. Pulse's page guidance opens that list; existing course/week links also remain valid. After a saved generation, use **View** to inspect the item, then its three-dot menu for review, publication or delivery settings. The [combined workspace guide](../03-courseware-generation-and-review/README.md) shows these controls and distinguishes its synthetic UI captures from earlier real model evidence.

7. Ask, for example, *Generate week 1 materials for IT 102 with a worked JavaScript example, without web research*. The card shows the course's active syllabus and its **Course Outline** week, including **Topics**, **Learning outcomes**, and any planned activities and assessments. This capture uses a synthetic active outline with no previous week drafts. The original prompt and its research restriction reach the generation API. The **Week** list leaves out finished weeks and marks the weeks that already have content. The card says how many teaching materials and assessments the week still lacks. Keep **Teaching materials**, **Assessments** or both. **Generate Week *n* drafts** writes each missing teaching material from the topic and its readable references, then up to 50 questions from that material. Everything is saved as drafts for your review and nothing already saved is replaced. Pulse then opens the week in the class. If no reference can be used, the card offers **Generate from what is available**. If the AI key fails, the card names it and offers [**Switch key**](../17-pulse-navigation-and-provider-recovery/README.md#switch-after-a-failed-request); drafts that were already saved stay, and the card then continues with what is still missing. **Draft in chat instead** writes a draft in the conversation without saving it. A course without an active syllabus cannot be generated; the card says why and opens **My Syllabus**. Explicit generation uses the connected hosted provider; [Manual 15](../15-backend-content-delivery/README.md) follows the request through persistence and reload.

Pulse knows every course in your confirmed loads of the chosen **Academic term**, by code and by title, also electives outside the BSIT curriculum, such as *Generate week 2 for GE ELEC-IT*. If two semesters load the same code, the chosen term decides.

When the request names courseware, materials, a lesson, activity or assessment, Pulse keeps it in this courseware flow even if it also says “week.” Requests to draft syllabus fields continue through the editable-syllabus workflow.

   ![Generate a week from the outline](07-generate-week-source.png)

If the AI provider stops before the assessment has all its questions, Pulse keeps the questions that are ready and says how many there are, for example 10 of 50. Open the assessment and choose **Change with AI**, then **Add**, to write the rest.

## Manage a class by typing (instructors)

Type what you want done in one of your classes. Pulse answers with a card that names the item and what will change. Nothing is saved until you press **Confirm** on the card; typing *yes* does not confirm it.

![Pulse prepares the delivery of a checked assessment and waits for Confirm](22-class-command-deliver.png)

| Say, for example | The card does |
| --- | --- |
| *Mark the IT 204 week 2 quiz checked* | Marks the draft as checked. |
| *Publish the IT 204 week 2 quiz* | Shows when it opens for each block, then delivers it. A draft offers **Mark checked** first. |
| *Hide the IT 204 week 2 quiz* | Removes it from delivery. Scores and reading history stay. |
| *Set the deadline of the IT 204 week 2 quiz to January 20 at 5 PM* | Shows the old and new date. Release date, time limit and attempts work the same way. The card warns when the deadline comes before the week opens for a block. |
| *Prepare a revision of the IT 204 week 2 material* | Takes a delivered item back to draft. |
| *Remove the IT 204 week 2 quiz* | Removes the draft. |
| *Announce to IT 204 block A that our next meeting is online* | Fills in the title and message for you to edit, for one block or all. |
| *Add a week to IT 204 about file handling* | Takes the first free open week. Add the learning outcomes, then confirm. |

![An announcement filled in from one sentence](24-class-command-announcement.png)

![The delivery card on a phone](23-class-command-deliver-phone.png)

### Change questions and sections from the chat

Say what should change, for example *Make question 3 of the IT 204 week 2 quiz harder*, *Rewrite section 2 of the IT 204 week 2 material in simpler words*, *Add 5 questions to the IT 204 week 2 quiz* or *Remove question 5 of the IT 204 week 2 quiz*. The card shows **Before** and **After** with their sources. Choose **Save change**, **Try again** or **Discard**. A harder question asks students to use the lesson, not only to repeat it. When the right answer is still the earlier one, Pulse asks the AI once more, and the card tells you if it stays the same. *Correct question 5* is enough: Pulse checks its facts, wording, choices, answer key and explanation against the lesson.

![A question before and after a change asked for in the chat](25-class-change.png)

![The same card on a phone](26-class-change-phone.png)

*Regenerate the IT 204 week 2 material* writes the whole item again. The card first says about how many AI requests that needs and waits for **Start**. **Compare before and after** opens both texts, and **Replace with this version** saves the new one. You may close Pulse while it writes. The rules for sources, checking and earlier versions are those of [Change an item with AI](../44-instructor-course-workspace/README.md#change-an-item-with-ai).

### Ask where something comes from

Ask *Where is question 3 of the IT 204 week 2 quiz from?* Pulse shows the passage kept with that question, its title and place, and the lesson section it was written from. **Open source passage** opens it in its surrounding text. Without a number, Pulse says how many questions or sections have a source. This needs no AI key.

![The passage behind question 2](27-where-is-this-from.png)

If nothing was recorded, or the lesson has changed since, the card says so. Check that question yourself.

### A whole week by typing

These sentences work as written, with your own course and week. Used in this order, they take a new week from the first draft to a corrected quiz:

1. *Generate week 2 for IT 204*
2. *Mark the IT 204 week 2 quiz checked*
3. *Deliver the IT 204 week 2 material*
4. *Publish the IT 204 week 2 quiz*
5. *Hide the IT 204 week 2 quiz*
6. *Set the deadline of the IT 204 week 2 quiz to January 20 at 5 PM*
7. *Regenerate the IT 204 week 2 material*
8. *Add 5 questions to the IT 204 week 2 quiz*
9. *Announce to IT 204 block A that our next meeting is online*
10. *Add a week to IT 204 about file handling*
11. *Make question 3 of the IT 204 week 2 quiz harder*
12. *Rewrite section 2 of the IT 204 week 2 material in simpler words*
13. *Correct question 5 of the IT 204 week 2 quiz*
14. *Where is question 3 of the IT 204 week 2 quiz from?*

Sentences 1, 7, 8, 11, 12 and 13 use your connected AI provider. The others need no AI key.

### Good to know

- Name the course, or open the class first. If more than one class fits, Pulse asks which one.
- *This quiz* means the one that is open. Save or cancel its open edits first.
- A delivery card says when the week opens. Four or more blocks with the same time are named together, such as *All 17 blocks open Mon, Feb 15, 8:00 AM*.
- A step that must come first, such as **Mark checked** or **Prepare draft revision**, has its own button. The same card then continues.
- Pulse asks when a date has passed or an hour has no AM or PM. A time limit can be 0 to 120 minutes, and attempts 1 to 3.
- With two requests in one sentence, Pulse prepares the first and reminds you of the next.
- Only the assigned instructor, or the verified System Admin in that instructor's view, can use these commands. In other views Pulse says so and changes nothing.

## Use the class-list uploader directly

In **Student Monitoring**, open the relevant course block, expand **Add students to this block**, then expand **Import an EduSuite class list**. The uploader reads CSV, Excel `.xls` and `.xlsx`, PDF, Word `.docx` and text class lists. Review the students, course and block before **Register Course**. If a replacement file is refused, click **Try Again** and select the corrected file. The same filename can be selected again.

![Unsupported class-list replacement with Try Again](08-class-list-upload-error.png)

## Open a page

If you confirm another registration for the same class and then undo the earlier action, Pulse preserves the newer changes and shows the notice below. Undo the later action first if you intend to restore the earlier state.

![Undo preserves a later confirmed registration](09-undo-preserves-newer-registration.png)

Ask *Take me to the scoring sheet*, *Open my courses* or *Open AI settings* Pulse opens the page and says so (*Opened Student Monitoring.*). It opens only pages your role can use; otherwise it says the page is not available for your role.

## Answers that cite your own records

When your message names a course that has a syllabus in your workspace (for example *What does IT 102 cover in week 3?*), Pulse adds that syllabus to the references it searches, and the answer cites it like any other source. Files you added under a course are found by the course code in their title.

## Import selected syllabus sections from a PDF or Word file

Attach a searchable PDF or `.docx` and ask *Import the course outline from this syllabus*. Pulse recognizes syllabus structure and offers **Import syllabus sections**. Open the intended **Syllabus Builder**, then choose **Prepare edit preview**. Only sections actually extracted from the source are offered; unreadable or absent content is not invented. Image-only or textless PDFs need a searchable copy before upload.

Choose **Course for this syllabus**, select the fields, and compare **Before** with **Proposed**. **How to integrate sections** offers replacement or addition. Replacement replaces the selected list; addition preserves existing items and combines matching outline weeks. Course identity and description remain fixed curriculum data; approval, signatures, checked status and publication are never imported as permissions.

![PDF outline source and selected-field preview](10-pdf-section-preview.png)

**Apply to open form** changes the mounted form only. **Confirm and save draft** saves an instructor draft after validation and waits for persistence. A page or record changed after the preview requires **Refresh preview**. **Cancel edit** leaves the record unchanged. The screenshot below shows application to the form, not a database save.

![Section applied to the open form with an explicit save instruction](11-section-applied.png)

## Revise content or class-list records

Open a syllabus builder, lecture/activity document, presentation or assessment editor. Ask for a precise change, such as *Revise the program outcomes to emphasize worked examples*. In Syllabus Builder, Pulse directly fills the requested editable draft fields and offers optional **Review changes** with Before and Now text. Other content editors retain their review and confirmation cards. Published courseware is protected; open a draft version first. Title changes require **Confirm and save draft**.

![Generated outcome placed with optional review](14-generated-edit-preview.png)

A proposed revision may name only the fields it changes. Every field it leaves out keeps the saved wording exactly, so an explanation-only request does not rewrite the question, choices or answer key. The review card shows the fields that actually change; a proposal that copies the current wording without a real change is corrected once and then rejected, and position or order metadata inside a proposed value is ignored. Ids and items outside the selected targets are never accepted.

Name the item by its position, such as *question 120* or *the last two questions*. This works for assessments of up to 200 questions and lessons of up to 100 sections, and for every question format, including the multiple-choice and true or false questions that came with a courseware pack. A list that is already full takes no more items, and Pulse says so.

This capture uses a synthetic model response to demonstrate direct draft placement and optional review; it is not an inference-quality evaluation. Model schema, field scope and forged-role rejection are tested separately in `tests/pulse-tools.test.ts`.

For a class list, ask *Remove student B102 from the IT 102 class list* or attach an updated export. **Review class-list changes** requires an owned class list and exact selected rows for removal or field edits. **Roster operation** offers merge, replacement, removal and field update. Review **Preview roster changes**, then **Confirm roster changes**. Replacement removes old rows absent from the file. A changed roster invalidates the preview; no model-generated student identities are inserted.

## Private conversations and reusable preferences

Pulse loads account history when you open its panel. A conversation already in progress can finish saving after you close the panel.

Open **Pulse options → Conversations and memory**. Chats are stored under the signed-in account; local development uses its local database. **New conversation** keeps saved chats available in history. Select a title to reopen its most recent 100 messages; older stored text remains searchable through explicit recall. **Archive**, **Restore**, and **Delete** control history. Deleting a source conversation also removes memories derived from it. Restored action cards are plain transcripts and cannot execute again.

If a conversation cannot be saved, Pulse keeps the exchange visible and shows **Chat not saved** with **Retry history save**. A full history at 100 conversations needs an older conversation removed before saving can succeed. Use the retry after clearing space, then confirm the saved status before assuming the exchange is in account history.

Under **Saved preferences**, automatic saving recognizes non-sensitive response preferences stated by you, such as concise bullet points or a preferred language. Review individual entries with their source label, use **Forget**, disable automatic saving, or enter **Remember a preference** and choose **Save memory**. Files and model answers are not promoted into reusable memory. Credentials and sensitive student records are rejected as memories; obvious pasted credentials are redacted before archival. At 100 preferences, remove an old entry before saving another. A full 500-message thread continues in a new stored thread; older history stays available. Account history holds up to 100 threads.

![Saved preference and automatic-memory controls](12-private-memory.png)

![Pulse keeps the conversation visible and offers Retry history save after a history-capacity failure](21-private-history-save-retry.png)

Ask *Recall our previous discussion about programming* to retrieve attributed excerpts from your own saved conversations. These excerpts describe prior statements, not the current state of a record. Missing matches are reported explicitly. Recent conversation context uses at most 12 turns within a 30,000-character prompt budget; larger target edits require a smaller section. Hosted generation applies the server-side prompt and output budgets; no browser model window is configured.

**Installed Pulse skills & tools** lists the Navigator, Guide, Syllabus, Registrar, Writer and Memory capabilities. They use a fixed application registry, validated patches and existing database authorization. Public research uses bounded search APIs; arbitrary shell, script and arbitrary-URL fetch tools are not exposed.

![Versioned application skills and execution boundaries](13-installed-tools.png)

`PULSE-TOOLS-001` maps these flows to `tests/pulse-tools.test.ts`, `tests/browser/pulse-tools.spec.ts`, and `tests/snapshots/pulse-tools.spec.ts`. Browser coverage includes real PDF extraction, stale targets, confirmed roster removal, private recall, and database failure/retry. Provider generation is synthetic only in the generated-edit browser/capture cases; no paid inference result is implied.

## Correct the selected section using its page source

A syllabus accepted through the page uploader is available to Pulse while its builder remains mounted. An explicit source import can restore a selected section; a request to draft or improve a selected editable field directly places validated draft wording instead. Select the intended section with drag-and-drop or **Alt+P** and ask, for example, *Make it more accurate to the uploaded file*. Pulse maps this request to that section and prepares a source import; it does not answer with unrelated upload instructions. Choose **Prepare edit preview**, compare the before/proposed fields, and select **Apply to open form** or the separate save confirmation. Unrelated fields stay unchanged and stale previews are rejected.

![Focused source correction beside the editable page; synthetic PDF sample](15-focused-page-source.png)

Chat attachments remain available for follow-up questions until removed or the conversation changes. Newly attached files replace the prior follow-up source set. The current editor is also supplied as bounded context, distinct from the imported source. Archive transcripts do not retain raw file bytes or turn old proposals into executable actions.

A request to create learning materials from a supplied outline drafts a response instead of treating the syllabus as a request to import program outcomes. **Response actions → Download response as PDF** exports a generated response and its listed sources. This draft is not automatically saved or published as courseware; the existing approved-outline generation and review workflow still applies.

The PDF lays out the response's formatting rather than printing Markdown symbols: headings, bold and italic text, bulleted and numbered lists (including nested items), tables with a shaded header row, quotations with a gold bar, and code. Citation numbers stay small beside the text, and the sources are listed once at the end.

On mobile, focused Pulse is a shorter panel. The page remains scrollable above it, and the mascot is hidden while the panel is open. Close Pulse to use the whole screen. Institutional context is also an editable, source-backed section; a confirmed patch merges only the named institution fields and does not update global defaults.

![Mobile focused source correction](16-mobile-focused-source.png)

### Hosted availability

Pulse actions require a healthy hosted API. The release process checks native server startup as well as the preview, confirmation and save behavior shown above; a build that passes local tests alone is not treated as proof that hosted actions are available.

## Generate a syllabus from the selected course

Select the curriculum course in **Syllabus Builder** or open your saved draft with **Edit in Builder**. Ask Pulse to generate the requested section or week. Validated syllabus content is placed into the open fields directly, with no separate chat confirmation. An empty library does not prevent original educational drafting. Unknown institutional grading rules stay pending; references require supplied/retrieved metadata rather than invented books or URLs.

![Direct course-aware draft and optional change review](17-course-aware-syllabus-draft.png)

**Review changes** opens Before and Now values after placement. **Sources** lists supplied research links. These are synthetic model/research UI captures; they do not establish live provider accuracy. Provider web research may have separate billing; keyless public research is limited to readable abstracts indexed by OpenAlex. Wikipedia is excluded. File-only requests retain their source restrictions.

**Save as Drafted** saves and keeps the current syllabus open in the builder. **Mark as Checked**, offline approval, approved-file acknowledgment, activation and publication remain explicit separate actions. Generated content cannot perform them. File-import and courseware confirmation controls remain unchanged.

## Slow models and interrupted connections

Full outlines use one teaching week per validated step. Completed chunks appear directly in the fields, and the **draft weeks placed; continuing...** indicator reports progress. The failed or incomplete chunk is rejected; earlier completed chunks remain in the mounted form. Save them explicitly before a full reload. **Stop response** cancels further inference without discarding placed draft fields.

![Completed Philippine Popular Culture draft after step recovery](19-bounded-course-preview.png)

A connection/timeout interruption retries its current step once. A continuing failure preserves the user prompt and available draft fields, reports the failure, and leaves the builder open. Saved changes remain revision checked. No response or reload implies a save, checking, approval or publication.

![Connection failure with the prompt retained](20-connection-recovery.png)

When the AI provider itself refuses a request, Pulse names the saved key and the cause above the message box and keeps your text. **Switch key** lists your saved keys right there: choose another one, then send your text again. **AI settings** opens them in Settings. This covers a rejected key, used-up credit, a spend limit, a rate limit and a request that Claude declined. A declined request is not sent again by itself: reword it, or choose another model. [Manual 17](../17-pulse-navigation-and-provider-recovery/README.md#understand-a-claude-connection-failure) lists each Claude message and what to do. These messages were checked with synthetic replies.

**Week 2 then** inherits the active syllabus outline task in this conversation. An explicit week overrides a stale selected field. **Complete remaining weeks** fills unfinished teaching weeks while preserving completed weeks and exams. The latest receipt offers the next unfinished week and optional review. Outside a mounted builder, **Open editable syllabus** selects an owned saved target first. See [Manual 42](../42-editable-syllabus-workspace/README.md).

Reference edits retain supplied citation metadata. Validation checks the retrieved source title and retained bibliographic details as well as its URL and body text, so an exact source title is not rejected simply because it is absent from the passage body. New references enter through links/files in [Manual 35](../35-reference-intake/README.md). Generated placement is direct in Syllabus Builder; saving remains explicit.

Instructor monitoring now selects a year-level course/block card before displaying the class tabs. [Manual 37](../37-instructor-monitoring/README.md) shows roster editing, saved suspension before removal, scoped analytics and sequential reading confirmations.
