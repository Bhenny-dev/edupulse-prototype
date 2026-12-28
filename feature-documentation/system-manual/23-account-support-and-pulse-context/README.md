# 23 - Account support and Pulse context

The screenshots use synthetic account, academic and model transports. They show the real interface, not live student records, provider inference or Google authentication. Native SQL tests and a rolled-back hosted canary separately verify authorization, delivery and persistence.

## Select a person after choosing a role

Sign in as the verified System Admin. Open **Switch View** in the top bar, or **Switch view** in the account menu on a phone. Choose **Student**, **Instructor**, **Dean** or **Program Coordinator**. The console's **Open view** buttons open the same account picker.

![Searchable account picker with sample students](01-select-account.png)

**Search accounts** accepts a name, student number or email. Student accounts also have **Year level**, **Department** and **Program** filters. The result count reflects the filters; **Previous** and **Next** move through pages of up to 50 accounts. Loading shows a spinner, failures show **Retry**, and an unavailable account does not change the current view.

![Year and student-number filters narrow the sample results](02-filtered-account.png)

Choose a person's row to open their academic view. The top-bar account menu identifies the selected person and role. There is no bottom support indicator or return shortcut. To change views or return to the console, open **Account menu > Switch view** and select **System Admin** or another role. The admin's Google sign-in, AI provider connection, private conversations and knowledge library remain with the admin. An open Admin-owned Pulse thread can continue in the same tab across a selected-account view switch; its transcript remains private to the Admin. Each new academic read or permitted save still uses the selected account's current access rules and changes are attributed to the admin. A support switch discards pending academic responses for the prior view, refreshes through a separate pending-workspace cache, and turns any action card prepared in the prior view into a non-actionable note. The account-scope regression releases an old instructor read after a second instructor's records appear and verifies the first course stays hidden.

![Sample Admin · Student Home with Join Class](03-selected-student-view.png)

On Student Home, select **Join Class**. The dialog names the selected student. Enter the instructor’s code and choose **Find class**. Review the course, instructor, section and term, then choose **Confirm Join Class** to save the student’s membership. The Admin action is recorded. A reload restores the verified student’s dialog with an empty code field.

![Join Class form for the selected student in Admin support](20-student-join.png)

Support views can inspect released materials and assessment questions, but do not record student access, start attempts, submit responses or appeal as the student. This preserves actual student activity in instructor statistics. The selected person's password and sign-in session are never shared or replaced. Account profile and credential editing requires returning to the admin account.

Choose a named account. The former own-account role-view buttons are removed; retired placeholder accounts are not selectable.

![Solid dark account picker](04-dark-account-picker.png)

![Mobile account picker and filters](08-mobile-account-picker.png)

On smaller screens the account results scroll, and the filters and actions remain available within the dialog. Escape and **Close account selection** cancel selection without changing accounts.

## Ask about authorized account records

If you select another person while a view is loading, EduPulse cancels unfinished academic and workspace reads for the previous selection. The newly selected account still goes through account verification before its records appear.

Ask Pulse about courses, syllabi, rosters, released materials and saved activity. **Show my syllabi** reads the selected account's saved workspace summary. It lists up to 12 headings and reports the complete syllabus count. Questions spanning multiple academic topics may require additional authorized records. A failed data read is reported as unavailable. Source details identify live account records separately from public guidance and Internet sources.

![Pulse explains sample account records with a source citation](05-authorized-context.png)

![Selected instructor workspace summary in Pulse](33-pulse-workspace-summary.png)

A student can ask **What courses am I enrolled in?**. Pulse shows the authorized course and block entries with their academic terms and a link to Home. The same question in a verified Admin student view uses the selected student. The count excludes suspended entries.

![Pulse shows the selected student course and block](34-pulse-student-assigned-courses.png)

The source counts include all accessible paginated records. Any bounded list included in an answer is identified as a partial listing. A first-open record shows access, not completion or mastery; drafts and checked items are not published items.

## Ask a public question or chat naturally

Public factual questions can trigger web research without the phrase "search the web." Explicit document-only questions stay within the selected sources. Educational drafting can research the selected course even when the private library is empty. Public search uses the requested public topic, not recalled private transcripts, account identifiers or rosters. Missing search results are not claimed as verification.

![Public answer with its source details](06-public-reference.png)

Casual conversation does not require uploaded files. Pulse supports natural English, Tagalog and mixed-language replies according to the connected model; these controlled screenshots do not establish language accuracy for a real provider.

![Mixed Tagalog and English example](07-mixed-language.png)

## Shared agent memory

The agents already share a run state. Completed replies now add concise, durable handoffs with outcome and source provenance in Supabase. Handoffs are scoped to the signed-in owner, conversation and selected account; there is no institution-wide pool of private student information. They include concise executed stage/status labels and prior outcomes, not hidden reasoning, authorization, current grades or proof of an action.

Use **Conversations and memory** in the Pulse menu to reopen or delete a conversation and control **Automatic memory**. Disabling automatic memory stops handoff recall and saving. Deleting a conversation cascades to its handoffs. Recent handoffs are limited to three per prompt, retained as a bounded recent history per conversation/subject, and ignored after 30 days for recall. Non-sensitive saved preferences are still managed through the existing memory controls.

## Verify courseware delivery

An instructor reviews a draft, marks it checked, and explicitly publishes it from an active syllabus with an approved uploaded document and extracted outline. Enrolled students then receive release notices and can access released items; a future release date still gates access. Actual student material opens and saved assessment attempts feed instructor records. An unenrolled account cannot read or submit the item, and the Program Coordinator does not receive scores.

At the 8 November hosted audit there were 288 enrollments, 96 draft items, six checked items and zero publications, access events or attempts. The lack of activity is consistent with nothing being published. This release does not approve, publish, complete or grade those real records automatically. The hosted canary proved delivery using isolated test users and rolled every test record back.

Named-person questions first check registered profiles under existing directory permissions. Replies include only accessible name, student number, year, department and program, with bounded matching lists; they do not publish account credentials or search the Internet using retrieved private record content. Course-context replies include the recorded instructor name. A public-person question with no authorized directory match can continue to public research without claiming an EduPulse account exists.

Connected-provider generation uses the same authorized context and research boundaries as system chat. Conversation handoffs are saved and read on the server under owner/thread/subject scope; they are not verified business actions. If context retrieval is unavailable, the answer reports the limitation rather than inventing account records. Source details label record evidence as **Authorized account records**, separately from **Your library** and **Public web research**. Losing the admin session or role closes account selection and clears the selected subject.

## Keep keyboard control after a buddy handoff

After a buddy sends a request to Pulse, Tab and Shift+Tab keep focus inside the open office, even if the send control becomes disabled. Escape closes the office and returns to Pulse. Opening an account picker from a cross-role request closes the office first.

![Buddy handoff with keyboard focus on the office playback control](09-office-keyboard-handoff.png)

The [System Search extension](../24-system-first-search/README.md) answers ordinary record and help queries before provider resolution. It accepts name initials and small typos, shows clear suggestions and uses public Internet images only for labelled external results.

Named staff test accounts and their corrected role assignments are documented in [Manual 25](../25-staff-test-accounts/README.md). Their passwords remain private.

## Reload the selected account without returning to Dashboard

A browser refresh keeps the current URL, including its page and tab query, and restores the selected person after fresh authorization. The role and person's identifier are tab-local hints; the application verifies the admin session and resolves the selected account again before opening its records. The account menu still identifies that person; reloading does not add a bottom indicator. Reload does not choose another account, enter a support session again, generate content, publish, or record student work.

An academic snapshot can be reused for up to five minutes only when its authenticated actor, verified person, selected role and projection scope match. Earlier snapshots that did not identify the selected person are discarded. A cached snapshot speeds display only; every new read and permitted save still uses the current server authorization. Academic records stay hidden while the admin session or selected person is being verified.

![Selected student remains on Assessments after reload](10-reload-student.png)

![Selected instructor remains on My Syllabus after reload](11-reload-instructor.png)

![Selected Dean remains on Monitor after reload](12-reload-dean.png)

![Selected Program Coordinator remains on Monitor after reload](13-reload-associate_dean.png)

While verification is pending, **Restoring your session…** and skeletons appear on the requested URL. The prior person's private records are not rendered during this check.

![Session verification before the selected view reopens](14-reload-verifying.png)

If verification fails, **Could not restore your view** keeps the URL and saved choice. **Retry restoring view** repeats the read-only verification. **Return to System Admin** is available only after the current admin has been freshly verified; it explicitly clears the selected account and opens Dashboard. If the admin session itself cannot be verified, the alternative is **Sign out**. A removed account or changed role is not silently replaced by an own-account role view.

![Recoverable view restoration failure](15-reload-recovery.png)

![Selected student restored on a phone](16-mobile-reloaded-view.png)

![Phone recovery controls remain available](17-mobile-recovery.png)

The account menu, notifications, language menu, **Switch View**, search overlay and mobile navigation retain their open surface after authorized reload. Only the surface name is saved; search text, notifications and account results are read again. Escape or a close/destination action clears the saved surface. The desktop account menu is shown below after reload.

![Account menu remains open after reload](18-reloaded-account-popover.png)

An open **Choose student account** dialog also reopens after reload. Its role is retained, while its filters and result contents are loaded afresh. Selecting a person remains an explicit action. Closing the dialog clears this pending picker. Choosing **System Admin** in **Switch view**, or signing out, clears both the selected-account hint and pending picker.

![Account selection dialog restored without choosing a person](19-reloaded-account-selection.png)

These are controlled account-transport captures. They verify rendering and navigation; the native API and SQL tests separately check fresh authority, read-only resolution and absence of account-switch/business mutations. See the [reload release validation](../../versions/2026-11-10-admin-reload-restoration/validation/results.md).

### A second admin keeps its own support session

Either of the two designated, Google-verified admins can select an academic person through **Open view**. Reload retains that person's authorized page and tab using hints bound to the actual admin ID. Signing into the other admin account cannot reuse the former admin's selection, provider credentials or private history. Both admin accounts remain protected from selection as academic subjects and from ordinary role reassignment. [Second-admin desktop and phone captures](../../system-walkthrough/07-system-admin/README.md#two-designated-google-admins) show the same existing controls with two registered admins.

The active student directory is limited to **College of Information Technology**. The department selector contains only CIT, with year/program filtering retained. Non-CIT profiles and the four legacy role placeholders are retired from active use, with their records preserved. Student profile count after retirement is 417.

## Dashboard loading

Opening or reloading an instructor dashboard reads existing authorized records. **Refresh records** also performs a read; it does not resynchronize the workspace or create learner activity. Confirmed saves continue to update records.

![Instructor dashboard loaded without a startup synchronization command; synthetic account records](10-read-only-dashboard.png)

![Selected instructor support dashboard; synthetic read-only account view](11-support-dashboard.png)

## Admin student actions

The owner authorized manipulation of the selected student view, then removed the additional demonstration checkbox and yellow panel. A verified Admin now uses the selected student's material, assessment and practice actions directly. Actions retain the test flag and Admin actor in audit storage, without visible test indicators, and independent student work stays protected. Reload restores authorized navigation without replaying any action. [Manual 41](../41-student-learning/README.md#try-the-student-view-as-admin) shows the current course view and persistent account banner.


## Bottom support indicator removed - 15 November 2026

The persistent Viewing bar and its Return to System Admin shortcut have been removed from all selected academic views. The existing account menu and Switch view chooser remain the navigation controls on desktop and phones. The full account name is available on the account button and in its menu. Fresh subject verification, Admin attribution, allowed commands, view hints and explicit verification-failure recovery are unchanged. Earlier screenshots showing the bottom bar predate this cleanup; documentation recapture remains paused by the owner.

## Management records in an Admin view

A verified Admin can use the Dean or Program Coordinator's approved management actions after selecting the account. When a records request fails temporarily, **Retry connection** keeps the current role and account selected. [Dean and Program Coordinator examples](../36-dean-activity-records/README.md#open-as-system-admin).
