# 3 · Generate and review courseware

## Current assigned class and teaching-plan workflow

Instructors start on **Home**, which lists the courses and block sections assigned by the Dean or Program Coordinator. Open a class to review its **Stream**, progress, scores and class records. **Drafting** and **Manage teaching plan** use the same approved syllabus weeks, topics and sequence. Expand a topic to review the teaching-material and assessment order; assessments follow the materials they cover. Use **Open topic** in Stream to read the confirmed delivered subset in separate **Teaching materials** and **Assessments** tabs. [Manual 44](../44-instructor-course-workspace/README.md) documents syllabus intake, authoring, review, delivery, schedules and class progress.

Text, file and link authoring work without AI. Explicit generation uses the configured hosted provider and creates a draft for instructor review; it does not approve, check or deliver content. Generation and assessment drafting use readable source text from the selected topic's teaching materials. If an attached file or syllabus source has no readable text, the system requests a searchable copy instead of treating the image as evidence. The app does not download or run AI models on the device. Source links and passages remain inspectable from the saved material or assessment review.

Pulse also offers an explicit **Generate Week** action for a selected course and outline week. It drafts what each topic of the week still lacks: the teaching material first, then the assessment from that material. It saves private drafts and opens that class week in **Drafting** for review. **Generate drafts** in the class does the same without Pulse ([steps](../44-instructor-course-workspace/README.md#generate-drafts-for-a-week)). Both wait out a short outage of the AI provider and say when an assessment was saved with fewer questions than asked. See the [Pulse week proposal](../09-pulse-actions/README.md#prepare-a-week-of-courseware-instructors) and [Manual 26](../26-outline-driven-courseware/README.md#generate-a-whole-planned-week-with-pulse).

The courseware generation workspace checks the saved provider connection when opened. If the check is still running, the generation action waits for provider availability before extracting sources or requesting a draft.

The following screenshots use a synthetic account and controlled provider/database fixtures. They document the current route and visible controls; synthetic draft checks are fixture values, not measured model accuracy.

1. On **Home**, open a Dean-assigned course and block. The assigned class opens as a labelled class page.

   ![Instructor Home with an assigned class](01-assigned-class-home.png)

2. Choose **Drafting** on the class, then expand a week and topic. The ordered list shows the material, activity and assessment rows with their saved review states. Select **Generate teaching material with AI** to prepare a draft; the form shows its week/topic, title, instructions and **Advanced reading** option before **Generate draft**. Generation uses readable source text from the active syllabus and the selected topic's materials, including attached files. Review the generated draft's source details before checking or delivery. **Manage teaching plan** on Stream opens the same sequence in a focused view.

   ![Expanded teaching-plan topic and ordered items](02-weekly-outline-ready-to-generate.png)

   ![Hosted generation form with topic scope ready for review](03-generation-scope-review.png)

3. Close the plan and open the topic from Stream. The reader separates teaching materials from assessments and labels each item with its saved state. Item actions expose status-appropriate editing, checking, delivery and delivery-settings controls.

   ![Topic reader showing the teaching-material list](04-topic-reader-teaching-materials.png)

   ![AI draft lesson in its document reader](05-draft-document-view.png)

   After a deliberate reload, reopen the saved lesson from its assigned class to confirm it remains available. This synthetic screenshot shows the lesson reader after reload; it does not represent a live provider call.

   ![Saved lesson reopened after reload](05-reloaded-generated-lesson.png)

   ![Outline alignment and statement review](06-outline-alignment-check.png)

4. Review generated text, citations and answer keys before checking or delivery. Objective answer keys are checked against their explanations. Written responses remain instructor-marked. Students see delivered content only and do not receive instructor-only review traces or answer keys. See [Manual 44](../44-instructor-course-workspace/README.md), [Manual 26](../26-outline-driven-courseware/README.md) and [Manual 31](../31-retained-syllabus-sources/README.md) for authoring, source-grounded assessment and reference review.

Screenshots 12–16 show current class and item menus on desktop and mobile. They use fixture data and do not claim that a synthetic draft was saved to production.

![Assigned-class actions menu](12-course-actions-menu.png)

![Teaching-material actions menu](13-teaching-material-actions-menu.png)

![Item actions menu](14-item-actions-menu.png)

When the hosted provider is not connected, the generation form shows how to recover while keeping the assigned class open.

![Hosted-provider setup message in the generation form](09-generation-recovery.png)

If a listed model is unavailable to the saved account, courseware keeps the page open and retains any completed drafts. **Set up Pulse AI** returns to AI settings, where the menu of the key in use has **Change model** and **Check now**. Use them before you try again.

This model-access error is a controlled browser response; it demonstrates recovery and retained state, not a live provider request.

![Model-access failure with a route to AI settings](10-model-access-recovery.png)

The item editor keeps its complete section text visible while reviewing. The assessment editor keeps topic, response type, options and explanations available above its draft checks; written responses are not automatically graded.

![Synthetic material section growing with its text](07-edit-material-growing-field.png)

![Synthetic assessment explanation displayed in full](08-edit-assessment-growing-explanation.png)

The assessment editor keeps question, topic, answer and explanation controls above **AI draft review**. The checks remain available after the final question and **Add Question**.

![Synthetic assessment with review after the questions](10-assessment-review-at-end.png)

Student document and presentation views format emphasis without showing instructor-only draft evaluation. The same document formatting uses the current solid dark surfaces and text colors.

![Synthetic formatted document in dark mode](11-formatted-document-dark.png)

![Assigned class list on a phone](15-mobile-assigned-class-home.png)

![Teaching item actions on a phone](16-mobile-item-actions.png)
## Correct or reword a draft

**Change with AI** changes only the questions or sections you choose and shows them before and after, with their sources, before anything is saved. **Add** writes more questions or sections, and **Write it all again** replaces the whole text of an item. Follow [Change an item with AI](../44-instructor-course-workspace/README.md#change-an-item-with-ai).

## Revise through Pulse

**Guide this page** detects the foreground class dialog even when Home remains mounted underneath. Choose **Generate courseware from my outline** for a class-specific guide through the teaching plan, readable source context, instructor review and delivery.

![Pulse guidance focused on the assigned class and its teaching plan](17-pulse-courseware-guidance.png)

Pulse can help draft content from a selected topic and preserve source restrictions from the instructor. A saved draft still requires instructor review, checking and explicit delivery. [Manual 15](../15-backend-content-delivery/README.md) documents the prompt-to-save flow.

When an instructor opens a saved draft in a document, presentation or assessment editor, Pulse can propose a typed revision to its content. Compare the selected fields before **Confirm and save draft**. The saved receipt waits for the revision-checked database response. Published items and stale targets are protected. See [Manual 9](../09-pulse-actions/README.md#revise-content-or-class-list-records).

## Download a learning document

**Download PDF** in the document viewer exports the displayed sections, including current edits, with embedded fonts, margins and page numbers. Headings, bold and italic text, lists, tables, quotations and code in a section are laid out as formatted text, not printed as Markdown symbols. The download is a genuine PDF rather than a renamed text file or a print-dialog instruction. It does not save edits, change review status or publish the material. Pulse-generated responses have a separate **Download response as PDF** control.

## Map topics and schedule delivery

Open a saved assessment and map each question to the approved outline week using **Question ... syllabus topic**. Select multiple choice, fixed True/False choices or instructor-marked written responses. **Save Assessment** returns edits to Draft. Topic mastery uses graded, mapped responses only.

Choose **Delivery settings** from an item's three-dot menu to store release/deadline, duration and 1-3 allowed attempts. Review any changed assessment rules again before publication. A published future release stays hidden until its saved time. The panel warns when a deadline comes before the week opens for a block. See [Manual 13](../13-restored-account-sections/README.md) and the [mapping/delivery captures](../../system-walkthrough/09-restored-role-pages/README.md#baseline-workflows-restored-after-owner-confirmation).

Document export shows **Preparing PDF…** while the PDF is created. **Save** awaits its supplied callback, shows a spinner and retains the edited draft if that callback rejects. Workspace autosave remains a separate account operation. Delivery settings and academic save actions use spinners while pending; static three-dot menus still open immediately. See [Manual 19](../19-loading-and-saved-connections/README.md).

The [8 November delivery audit](../../versions/2026-11-08-pulse-context-and-account-support/validation/results.md) verifies that checked drafts stay hidden until publication, notices reach enrolled learners, saved access/assessment activity reaches instructors, and unenrolled students remain blocked. Admin student support previews are read-only for activity/assessments and never count as student completion.

## Return to loaded work

The Course page retains its selected course, expanded weeks and open document/presentation when you navigate away and return. Focus and reconnect do not replace it with a workspace skeleton. Browser Back and **Back to courses** retain their normal destinations. See [Manual 27](../27-cached-workspaces/README.md) for explicit refresh and state-isolation limits.

## Read the syllabus sources

Before generation, Section 7 books/links and the selected week's resources are prepared through **Syllabus sources**. Accessible links are retained once; later generations reuse the saved extraction. Attach readable book chapters where only metadata is available, or use **Add a reference** in that panel for a source that the syllabus does not list. New draft checks distinguish outline coverage from support by read source passages. Numbered **References** separate used passages from unread syllabus listings; **Review retained source** opens saved text, provenance and original download. Older drafts retain their historical check wording. See [Manual 31](../31-retained-syllabus-sources/README.md) for limits, refresh, private ownership and unavailable-source states.

Course generation also excludes catalog/search HTML that an earlier version had retained. Keeping the original for inspection does not make its listings teaching evidence. Use readable sources; see [reference intake](../35-reference-intake/README.md#older-retained-listings).

Teacher AI review data stays in the authoring workspace. Learner-facing publications omit private review traces, raw retrieval excerpts and answer-key review metadata; published instructional sections and bibliographic references remain. Question keys still live in private scoring storage.

## Validate and recover topic generation

The instructor selects one topic and material or assessment action in **Drafting**. The server validates the requested response and its topic/source scope; bounded repair can ask the hosted provider to correct an incomplete response. A passing check does not establish factual or teaching quality, so the instructor reviews the saved draft and its source passages before checking or delivery. **Source passage** on each section and question opens the recorded passage in a dialog; [Manual 44](../44-instructor-course-workspace/README.md#verify-the-sources-of-a-generated-draft) shows the steps.

An assessment has 3 to 200 questions. Students can submit and instructors can mark every length in this range. Long assessments arrive in validated question batches. The form reports the accepted count and skips duplicates. A later batch failure may save a **Partial assessment draft** when enough valid questions were already accepted. Review it and add or revise questions before checking and delivery. Explicitly stopping generation cancels that attempt; a deliberate reload restores the authorized view without starting inference or saving again. [Manual 44](../44-instructor-course-workspace/README.md#verify-the-sources-of-a-generated-draft) shows the current progress and partial-draft screens.

If generation finishes and saving fails, leave the topic form open and choose **Retry save**. The form keeps the generated draft and its original coverage. Retry saves those questions or teaching content without calling the model again. Closing the form after confirming discard, or reloading, clears the unsaved draft held by the form.

![Synthetic assessment form with the failed save message and Retry save](16-retry-generated-draft-save.png)


### Reference discovery before generation

Source preparation includes the actual references from every section in the selected week, plus the overall bibliography. Sections shared across weeks do not duplicate the same source. Outdated flattened weekly summaries cannot hide current section links or reintroduce removed links. Older outlines without sections keep their weekly resources. [The section-reference example](../31-retained-syllabus-sources/README.md#references-from-every-outline-section) shows readable and unavailable sources before generation. An upload of an approved syllabus already reports which references can be read.

**Syllabus sources** repairs wrapped citations for display and searches book titles as well as linked readings. **Search and read sources** retains sources one at a time and indexes readable text for private knowledge retrieval. Possible catalog matches remain metadata only and cannot support teaching citations. Review edition/year discrepancies and the original citation before using a match. See the [source review guide](../31-retained-syllabus-sources/README.md) for the current controls and screenshots. Generation reuses saved copies and preserves completed source reads if a later lookup fails.


A source reader or source menu can remain open after deliberate reload. Only navigation IDs are restored after a fresh source-list read; discovery, indexing and attachment actions are not repeated.
