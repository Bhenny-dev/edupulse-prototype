# 7 · Get guidance from Pulse on any part of a page

**Who:** every role · **Where:** the Pulse character at the lower right of every page · Requirements FR-GUIDE-01–10.

Pulse explains the exact component you point it at — a field, card, table or page section — using what is actually on the screen: the control's label, its type, whether it is required, what it currently holds and the hint text around it. It never reads passwords or other sensitive values aloud.

## Conversation and situational help

With a connected hosted model, type a greeting or a situational question in **Ask Pulse**. Follow-up questions retain the recent exchange. Document summaries, comparisons and institutional questions use source evidence; general replies are not verified institutional policy. Without a connected model, a greeting still receives the built-in welcome. A situational question with no accessible system match reports that no matching content was found; it does not claim to have generated advice.

![Pulse answering a greeting without documents](06-general-conversation.png)

![Pulse reporting no matching system content for a presentation question without a connected model](07-situational-exchange.png)

Your provider connection belongs to your signed-in account. The system admin can reuse it while switching role views; another signed-in user or a guest cannot inherit it.

Opening Pulse checks the saved connection. In these examples the composer shows **Set up Pulse AI** while the assistant can still answer a greeting or search authorized system content.

## Drag Pulse onto a component

1. Press and drag the Pulse character. While you drag, the component under it is outlined and a label names it (here *Help with Course · dropdown*); the character remains avatar-only; the separate drag hint names the target.

   ![Dragging over a component](01-dragging-over-component.png)

2. Release. On wide screens the page and Pulse occupy separate columns; the mascot returns when the panel closes. A compact chip names the selected component. Type a request immediately, or open **Pulse options → Guide selected component** to reveal its walkthrough choices. **Exit focused help** clears the selection.

   ![Focused component brief](02-focused-component-brief.png)

## Follow a section tour

3. The tour goes through the section's visible controls in order (*Step 1 of 4 · Walk me through Course Information*). When a step needs input, **Next step** stays disabled and Pulse says what to do (*Fill in Course to continue*). **Show me where** scrolls to and highlights the control.

   ![Tour waits for input](03-section-tour-waits-for-input.png)

4. As soon as the value changes, the step updates from the live page. Here the course was chosen, so the next control, **Course Title**, is described as *Text field · Filled · required* (it auto-filled from the curriculum). **Finish walkthrough** ends the tour.

   ![Tour moves to the next control](04-section-tour-next-control.png)

## When Pulse cannot help with a drop

5. Dropping Pulse outside the page content (on the top bar or empty space) is refused with a reason: *Drop me on a field, card, table or section inside the page.* Pulse shakes, shows a worried face and returns to its dock. Password fields are refused (*I don’t read password fields*), and areas that belong to another role are refused with a message naming the area.

   ![Drop rejected with a reason](05-drop-rejected-with-reason.png)

## Other ways to start guidance

You can also say *Guide me through this page* or *Can you redirect me to where I can start building my syllabus?* Pulse opens the authorized page and starts the existing interactive guide when requested. Conversation history survives view switching within the same owner account. **Pulse options → Conversations and memory** opens archive and preference controls; [Manual 9](../09-pulse-actions/README.md#private-conversations-and-reusable-preferences) describes saving, recall and deletion.

* **Click** Pulse, open **Pulse options** and choose **Guide this page** to tour the main area of the current page.
* Rest the pointer on a form control and click **Ask Pulse about this**.
* With the keyboard, focus any control and press **Alt+P**.
* On a touch screen, press and drag Pulse with your finger; it behaves the same way.

Pulse stays in its bottom-right corner while you scroll. A control that the page can scroll passes under it: scroll a little further to press it. Every page leaves room below its last control for that. The dock moves to a nearby clear area only while it would cover a control that cannot be scrolled out from under it, such as a button in a fixed bar or on a page too short to scroll, and it returns as soon as the corner is clear. A control that is cut off by its own box and cannot be seen does not move it. It uses the visible content width and height, including on phones where scrollbars make the outer window dimensions larger. Opening a fullscreen courseware reader clears a page-relative perch before the dock checks the reader's controls. Tapping the avatar always opens the assistant. The [instructor syllabus guide](../36-instructor-syllabi/README.md#my-syllabus-actions) covers the suspend and delete actions on desktop and phone.

To have Pulse **do** something for you (register a class list, file a material under a course, search records, generate a week of courseware or open a page), see [System Manual 9](../09-pulse-actions/README.md). Instructors can name any course of their confirmed loads, by code or by title. Ask *How many students and instructors are there?* to get the totals your role can see. A Dean, Program Coordinator or System Admin gets the registered students, the instructors with an account and the courses on record. An instructor gets the registered students, the courses of the account and the enrolled students of each course. These answers come from the records, not from an AI model.

*Changed in v0.4.0:* tour steps are rebuilt from the live page every time they are shown, so a field filled during the tour is no longer described as “Empty”; the required-field asterisk is no longer read as part of a field's name; and the panel always opens on the side away from Pulse so the two never overlap.

## Meet the office crew

Choose **Pulse options → Workspace buddies** in Pulse for [Workspace buddies](../11-workspace-buddies/README.md). Pip can hand an authorized navigation request back to the real page guide. Exact greetings answer locally; more complex requests show **Thinking…** or **Still working…** while pending. The office does not bypass the tool preview or save confirmation.

On narrower screens, focused help uses a shorter bottom panel; close it to inspect the full page. The outline table scrolls horizontally within its card. The selected component stays outlined without dimming the rest of the editor. Plain greetings retain their local quick response; requests that include work use the action or model route.

Form grids shrink with the available editor width when Pulse opens, so course information fields stay clear of the assistant. Wider outline tables retain their own horizontal scrolling.

## Dialogs and the avatar launcher

The launcher is the Pulse avatar alone, with a keyboard focus ring and an accessible name. Opening a dialog moves the avatar to the reserved bottom-right edge area without changing its normal responsive size, and keeps it outside the dialog's action area. If Pulse is open, dialogs use a separate desktop column or a scrollable area above the assistant on smaller screens. A second dialog temporarily hides the first; **Escape** closes the top dialog. See [the current layout examples](../12-interface-and-loading/README.md).

Account guidance now describes confirmed shared imports/loading, saved topic results and enrolled publication, with role-specific follow-up actions. Preview personas retain sample warnings. Authenticated Records and Course Loading expose their page targets again; Dean guidance cannot mark results and Program Coordinator guidance excludes scores. See the [account Pulse capture](../../system-walkthrough/09-restored-role-pages/README.md#pulse-account-guidance).


## Draft the selected field

Instructors can select an editable field or section and ask Pulse to draft or improve it for the selected course. The proposal lists the selected values for review before applying or saving. Exact field edits preserve neighboring outcomes, weeks and questions. Explicit requests for all fields select the full editable form. See [Manual 14](../14-pulse-and-outline-workspace/README.md).

## Authorized context and agent continuity

Pulse can answer from live authorized course, syllabus, roster and activity records, use public references for factual Internet questions, and chat naturally without a private document. Completed-run handoffs are scoped to the owner, conversation and selected account, with source provenance and memory opt-out. See [Manual 23](../23-account-support-and-pulse-context/README.md) for current captures, limits and delivery evidence.


**November 11, 2026 ? outline source explanation.** In an instructor teaching document or assessment, select a passage and choose **Find source for selection**. The source-basis popover searches owned retained copies and highlights a real matching sentence, distinguishing exact wording from a related passage. **Explain in Pulse** supplies the selected generated passage and actual source excerpt to chat for explanation. It does not claim every generated detail is supported. Reload restores the read-only lookup; explanation requires an explicit click. See the desktop and phone captures in [Manual 31](../31-retained-syllabus-sources/README.md). Pulse workflow help now describes the single Contents field, shared week sections, two courseware groups and seven assessment formats; it no longer instructs users to choose teaching materials from the retired dropdown.

## Assessment record labels

Staff guidance opens **Dashboard** for instructor assignment and delivery review and **Course** for the catalog and class lists. [Instructor course-load workflow](../36-dean-activity-records/README.md)
