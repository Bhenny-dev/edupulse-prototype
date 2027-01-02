# 02 · Shared interface

Icons across role pages now use flat outline glyphs with softly tinted surfaces. The shared treatment also covers summary cards, management headings/dialogs, upload states and Home shortcut buttons. Labels, actions and reload behavior remain unchanged. [All-role examples and audit](../../system-manual/53-flat-interface-icons/README.md).

The shared public sign-in form provides an eye-shaped **Show password / Hide password** control with a visible keyboard focus ring and a 44-pixel touch target. **Sign in with Google** includes its Google mark even when disabled. The [sign-in guide](../../system-manual/01-getting-started/README.md#password-visibility-and-google-icon) documents both icons and the pending state; the authentication flow is unchanged.

Browser refresh keeps the current route/query and restores supported view references after authorization. Header account, notification, role, search and mobile-navigation surfaces retain their visibility; close/Escape clears it. Language and theme choices live in Settings. Search text and private result payloads are not saved as view hints. Selected course readers retain their slide, while business actions remain explicit. The phone header keeps the account menu within the viewport at 390 px and 320 px widths. [Manual 23](../../system-manual/23-account-support-and-pulse-context/README.md#reload-the-selected-account-without-returning-to-dashboard) shows restored popovers and recovery; [Manual 27](../../system-manual/27-cached-workspaces/README.md) shows the reloaded presentation.

Controls every signed-in role has. Shown here as the Instructor; the Dean and Student see the same tools with their own navigation tabs and notifications.

The owner System Admin can ask Pulse to open a named role dashboard and correct that destination in conversation. Ordinary accounts keep their assigned role. [Manual 17](../../system-manual/17-pulse-navigation-and-provider-recovery/README.md) shows the synthetic owner-view handoff and the retained Anthropic connection after an API-credit failure.

## Top bar and global tools

### 1. Top bar

![Top bar](01-top-bar.png)

Left to right: logo (returns to the dashboard), the role's main tabs, the **Search pages and settings** field, **Notifications**, the role badge and the account menu. Either designated Google admin can switch views. The breadcrumb remains below the bar. Theme and language controls are in **Settings → Appearance**. **Help & Support** and **Keyboard Shortcuts** are Settings tabs. Workspace backup and conditional save recovery are in **Settings → Data & Privacy**. On phones up to 480 px, the wordmark collapses and the account control remains inside the visible header at 320 px and 390 px widths. With Pulse open on desktop, the full-height assistant occupies the right rail and the top bar narrows with the workspace. Main navigation labels remain visible whenever the header's own content width has room, with link padding scaling proportionally to that width; when the bar narrows further (for example on a smaller desktop with Pulse open), only the labels retract to icon-only links while every destination remains labelled for screen readers, and the labels return as soon as the header widens again. There is no page-wide workspace save banner. On reload, a matching workspace revision lets the page reuse the academic records it has just read. **Refresh workspace and records** remains available for an explicit update. Opening an authorized publication or answer review fetches the selected record. Confirmed academic changes still refresh their records.

*Changed in v0.4.0:* icon-only buttons now have spoken names for screen readers (“Notifications, 2 unread”, “Account menu”, “Open menu / Close menu”), and the breadcrumb is a labelled navigation landmark.

**Skip to main content**, the first Tab stop on every page (it stays hidden until focused), moves focus to the page content. *Changed on 29 October 2026:* it used to open the Not Found page instead, and its white text now sits on a darker blue that reaches the 4.5:1 contrast minimum.

### 2. Search field (Ctrl+K)

![Search field with results](02-search-overlay.png)

The persistent search field finds authorized page and Settings destinations, including syllabi, courses, courseware items, monitoring pages and class lists. Press **Enter** to open the first match; **Ctrl+K** focuses the field. **Escape** clears the transient query while leaving the search field in place. Search text is not stored.

### 3. Keyboard Shortcuts in Settings (?)

![Keyboard Shortcuts Settings tab](03-settings-keyboard-shortcuts.png)

**Settings → Keyboard Shortcuts** lists search, Pulse focus, opening this tab, Escape and Tab navigation. **Planned shortcuts** separates the unconnected navigation chords and export/save/undo bindings. Press **?** outside a form control to open this tab.

### 4. Language setting

![Language setting](04-language-menu.png)

In **Settings → Appearance**, switches interface text between **English** and **Filipino**. The top bar has no duplicate language control.

### 5. Notifications dropdown

![Notifications dropdown](05-notifications-dropdown.png)

The three most recent notices for the role (warnings in amber, information in blue; read items are dimmed). Category switches in Settings filter this list and the Notifications page while preserving read state. Email and weekly digest are unavailable until a delivery service is connected. **View All** opens the Notifications page.

On Dean and Program Coordinator Home, the academic term filters the Course loading table and its summary cards. The Notifications dropdown continues to include eligible notices across terms, including in a verified Admin view of either role.

*Changed in v0.4.0:* the dropdown, the badge and the Notifications page read one shared list, so the badge always equals the page's *Unread* count, and **Mark All Read** clears the badge (it previously showed a fixed “3”).

### 6. Account menu

![Account menu](06-account-menu.png)

Name, email and role, then **Settings** and **Sign Out**. The admin account's email address is not displayed.

### 7. Role badge and admin view switching

Every account sees its role as a badge in the top bar (see image 1, *Instructor*). Roles are assigned by the administrator, and the two designated Google admin accounts can change what they see:
* After signing in with Google, either admin account sees a button labelled *Admin · <current view>* where other accounts see the badge.
* The button opens the **Switch View** popover, which offers **System Admin**, **Dean**, **Program Coordinator**, **Instructor** and **Student**. On a phone, where the top-bar button is hidden, the account menu has a **Switch view** entry that opens the same popover.
* The popover explains: “You remain signed in as the admin. Your AI key and saved data stay with this account.”

Other roles cannot switch. The [second-admin captures](../07-system-admin/README.md#two-designated-google-admins) use synthetic account transport; actual Google consent is completed in the account holder's browser.

*Changed after v0.4.0:* the preview role switcher was removed. It used to let any preview session jump between Dean, Program Coordinator, Instructor and Student.

## Pages every role has

### 8. Notifications page

![Notifications page](08-notifications-page.png)

Filter tabs (**All**, **Unread (n)** and one tab per category such as *Courseware*, *Unopened Material*, *Missing Assessment*, *Syllabus Status*). Unread notices have a blue background and dot; click one to mark it read, or use **Mark All Read**. Settings category switches apply to both the dropdown and page without clearing read state. Links open the authorized course item. Account notices retain authorized read receipts; current-record reminders use device read state.

### 9. Help & Support in Settings

![Help and support](09-help-and-support.png)

**Getting Started** explains the five-step business flow (Load Courses → Build & Approve the Syllabus → Generate Courseware → Students Open & Answer → Monitor Students). **Contact Support** lists the IT Help Desk, office hours and quick links. The frequently asked questions follow below the visible area. **How do I connect AI?** says that each account adds its own provider keys under **Add a key** in Settings → AI & Knowledge, that several keys can be saved and switched, and that ChatGPT and Claude subscriptions do not include API usage.

### 10–14. Settings

| Tab | Screenshot | What it holds |
| --- | --- | --- |
| Account | ![Settings · Account](10-settings-account.png) | Full name, email (not shown for the admin account), department, role (read-only) and password (disabled in preview mode); **Save Changes** |
| Appearance | ![Settings · Appearance](11-settings-appearance.png) | **Dark Mode**, **Font Size** (Small, Medium, Large) and **Language** |
| Notifications | ![Settings · Notifications](12-settings-notifications.png) | In-app category switches apply to the notification dropdown and page. Email and weekly digest remain unavailable while delivery is not connected. |
| AI & Knowledge | ![Settings · AI & Knowledge](13-settings-ai-and-knowledge.png) | **New in v0.4.0** — see below |
| Data & Privacy | ![Settings · Data & Privacy](14-settings-data-and-privacy.png) | **Export My Data**, **Export workspace backup**, **Refresh workspace and records**, conditional save recovery and the account-deletion policy |
| Help & Support | Image 9 above | Getting started, contacts and frequently asked questions |
| Keyboard Shortcuts | Image 3 above | Working shortcuts and a separate planned list |

Every save, automatic or by a button, sends only what changed. Failed saves show **Workspace save** with **Retry save** in this tab. Conflicts offer **Load latest after export**, enabled after exporting the pending workspace. [Manual 14](../../system-manual/14-pulse-and-outline-workspace/README.md#save-recovery-without-a-page-wide-banner) shows both synthetic recovery states and the clear page outside Settings.

A Settings address with an unknown or unavailable tab, such as an old bookmark, opens **Account** instead of an empty page.

**AI & Knowledge** has two main cards:

The connection card starts with **Saved keys**. Without a saved key, as in image 13, the form **Add a key** is open: the provider, **Browse providers and access plans** with the provider cards, the key, its name and the account it belongs to. **Connect** checks the key, loads its models and puts it in use. Generation access remains untested until a real request succeeds. The pipeline separates hosted generation from source retrieval and reports actual agent activity from the latest account run; agents not in that run are labelled **Not in last run**. The menu of each saved key renames it, changes its model, replaces it, checks it or disconnects it. [Manual 8](../../system-manual/08-ai-connections/README.md#your-saved-keys) shows the list with several keys, provider authorization, recovery and the hosted ChatGPT approval requirement.

1. **Pulse AI connection:** the keys saved in your account, one of them in use, and the form that adds another. EduPulse loads the provider's models and selects a default without a setup generation request. Each account connects its own keys, and the hosted site has no shared key. A model list does not prove generation access or quota; **Check now** in a key's menu sends one short request and spends provider quota. Local generative models were retired on 12 December 2026. Details: [System Manual 8](../../system-manual/08-ai-connections/README.md).
2. **Agentic RAG pipeline:** status for hosted generation, PostgreSQL full-text/keyword retrieval, sandboxed text extraction and the latest account-scoped agent run. Service status refreshes on opening and at one-minute intervals while visible. Agents absent from the latest run are not presented as ready. On-device generation, OCR, embedding and semantic-reranking models have been retired. Existing vector data is retained for compatibility but is not queried or regenerated. The nine agents remain Guardian, Planner, Researcher, Ranker, Comparator, Writer, Verifier, Corrector and Librarian.

The former **Knowledge library** upload and indexed-document panel is removed from settings. Existing private sources remain available through Pulse attachments and syllabus reference intake; see [System Manual 4](../../system-manual/04-knowledge-library/README.md).

### 15. Dark mode

![Dark mode](15-dark-mode.png)

The whole interface switches to a dark palette from **Settings → Appearance**. A *Theme updated* toast confirms the change.

*Changed in v0.4.0:* the dashboard's *Getting Started* card now has a dark background in dark mode; before, its heading was white text on a white card.

## Pulse, the AI assistant (New in v0.4.0)

### 16. Pulse dock

![Pulse dock](16-pulse-dock.png)

The mascot sits bottom-right on every page (80 px with 24 px right and 20 px bottom gaps on desktop, 48 px with 10 px and 12 px on phones). Its eyes follow the pointer. It stays there while the page scrolls. It moves aside only for a control that cannot be scrolled out from under it, such as one in a fixed bar or on a page too short to scroll, and then returns to its bottom-right position. **Click** to open the panel; **drag** it onto any field, card, table or section for help with exactly that component (see [System Manual 7](../../system-manual/07-pulse-guidance/README.md)).

The weekly calendar remains keyboard-scrollable. An empty part of the calendar does not move the launcher. A meeting button under the corner can be scrolled clear of it.

### 17. Pulse panel

![Pulse panel](17-pulse-panel.png)

The header contains **Pulse**, **Pulse options** and **Close Pulse**. At desktop widths, the expanded panel fills a full-height right rail and the top bar narrows into the remaining workspace. Tablets and phones keep the bottom-panel layout. The empty conversation asks **What would you like help with?**. Open **Pulse options** for new conversation, history/memory, page or selected-component guidance, workspace buddies and AI settings. The button below the message box says **Set up Pulse AI** until a key is connected. After that it names the saved key in use and its model, and opens the list of saved keys, where one click switches. When a key fails, the chat names it and offers **Switch key** ([Manual 17](../../system-manual/17-pulse-navigation-and-provider-recovery/README.md#switch-keys-and-models-in-pulse)). Generated syllabus edits go directly into validated draft fields, with optional Review changes and separate Save as Drafted. File imports, roster and courseware actions retain their review/confirmation controls. Dragging the avatar, the hover help badge and **Alt+P** still select a component.


### 18. “Ask Pulse about this” hover badge

![Dwell help badge](18-pulse-dwell-help.png)

Resting the pointer on a form control (here *Course* in the Syllabus Builder) shows a small **Ask Pulse about this** badge; clicking it opens Pulse focused on that control.

## Pulse tools and private context ? 25 October 2026

**Pulse options → Conversations and memory** opens archive and preference controls. Natural-language redirects open role-authorized pages; precise edits produce selected-field previews. In the instructor view, class commands such as *Publish the IT 204 week 2 quiz* show a card that saves only after **Confirm** ([steps](../../system-manual/09-pulse-actions/README.md#manage-a-class-by-typing-instructors)). See [Manual 9](../../system-manual/09-pulse-actions/README.md) for source import, confirmed edits, archive controls, preferences and installed tools. The new [field and outline guide](../../system-manual/14-pulse-and-outline-workspace/README.md) includes native file drops and whole-section targeting.


## Workspace buddies

Open **Pulse options → Workspace buddies**. The optional 3D office is the same cosy studio as the agent workspace on the public landing page, with six named desks, name tags, domain-specific conversations, real request/review states, a pause control and reduced-motion support. Mobile users scroll from the office to the buddy chat. See [the illustrated office guide](../../system-manual/11-workspace-buddies/README.md).

## Focused conversation layout and source context

At wide desktop widths, opening Pulse reserves a separate column beside the workspace; the mascot returns when it closes. Focused help highlights the selected section without dimming the editor. The selected-component chip names the target without technical descriptions. Saving failures remain visible when a conversation has unsaved messages. Attachments remain usable for follow-up questions and can be removed. Generated replies offer **Response actions → Download response as PDF**. Verification indicators are under **Verification details**. Connected buddy conversations use the selected persona and recent exchange; an unavailable model is labelled as an offline role guide.

When private conversation history cannot save, Pulse keeps the exchange on screen and shows **Chat not saved** with **Retry history save**. [Manual 9](../../system-manual/09-pulse-actions/README.md#private-conversations-and-reusable-preferences) shows the capacity recovery state.

## Dialog spacing, page tabs and loading feedback

Page-specific views use the tabs inside the page, with no duplicate left sidebar. Pulse opens from its avatar without a name pill. Dialogs share screen space with Pulse on desktop and stack above it on narrow displays; nested dialogs show one active surface at a time. Pending academic records display skeleton cards and table rows; short requests use spinners and file scanning uses an indeterminate bar. Reduced-motion preferences stop these animations. See [the illustrated interface guide](../../system-manual/12-interface-and-loading/README.md).

## Page, view and dialog transitions, 28 October 2026

Moving between top-bar sections fades the new page in as it rises slightly into place. Moving within a section (another page tab or editor item) keeps the page's state. When a page tab swaps its view, the new view fades in the same way. Dialogs rise in while the backdrop fades in its tint and blur; on phones, full-screen dialogs slide up like a sheet. Notifications and account dropdowns open from their buttons, and search results appear below the persistent search field. These are entrance effects only: every screenshot in this walkthrough shows the settled screen, which is unchanged. With *reduce motion* turned on in the operating system they are switched off (NFR-ACC-04).

## Account notices and solid dark surfaces, 28 October 2026

Authenticated notifications now derive from authorized records instead of an empty placeholder feed. Read state is scoped to the account/role on this device. Appearance uses solid dark body/cards/primary controls with readable semantic and muted text. Laptop navigation compacts to preserve route access. See the [current account notices, charts and mobile captures](../09-restored-role-pages/README.md). The existing preview notifications remain labelled demonstration data.

## Account notices and current theme

The [current account screenshots](../09-restored-role-pages/README.md) supplement the preview scenes above. Academic publication, marking, appeal, correction and instructor reminder notices and read receipts persist to the recipient account; future releases remain hidden. Account-scoped category switches apply to both in-app surfaces without clearing read state. Academic notices retain authorized account read receipts; current-record reminders additionally keep device read state. In-app delivery is implemented; email/push delivery is not. Mark-read failures remain visible. Feedback uses unique toast IDs, including when multiple saves complete together.

Signed-in charts, dialogs and page surfaces use the existing solid dark palette. Page tabs and desktop/mobile route access remain without duplicate left navigation.

[Generate content and verify its save](../../system-manual/15-backend-content-delivery/README.md) documents the generation workflow, existing Pulse confirmation card, persisted receipt and reloaded syllabus. The backend harness changes do not change the restored header, settings, charts or layout.

Provisioned students also see read-only **Student number**, **Year level** and **Program** under Settings Account. The [student account capture](../../system-manual/16-student-directory/04-student-account-fields.png) uses a synthetic account; official directory records are maintained through administrative provisioning.

## Loading and provider retention, 7 November 2026

Saved provider keys and selected models now survive sign-out under the same account. **ChatGPT plan** and **OpenAI API** are separate choices; the former links to OpenAI hosted-app approval requirements. Initial account/connection/list reads use skeletons, pending actions use spinners, and Pulse uses animated dots. Notifications wait for their record request before showing an empty state. Static popovers open immediately. [Manual 19](../../system-manual/19-loading-and-saved-connections/README.md) contains the current captures and surface-by-surface audit.

The academic dashboard can load before provider health is checked. Opening Pulse or AI Settings starts the connection check. **Data & Privacy** can keep a clean workspace open after an authorized revision check confirms the saved copy is current. Each page loads the records it shows. The top bar shows **Saved** after an automatic save, and editing a draft leaves the records on the page in place. Results that are still loading or unavailable appear as a loading line, **…** or **—** with a retry, never as zero.

## Account support and contextual Pulse, 8 November 2026

The existing role chooser now leads to a searchable account dialog. A selected account is identified through its existing account menu; use **Switch view > System Admin** to exit, with no bottom indicator or return shortcut; the admin keeps their own AI connection. Pulse source details distinguish authorized account records from public references and remembered outcomes. [Manual 23](../../system-manual/23-account-support-and-pulse-context/README.md) shows the picker in light, dark and mobile layouts and the three conversation types.

During support restoration, academic records remain hidden until the admin session and selected person are verified. A reusable academic snapshot is scoped to that actor, person, role and projection; an older unscoped snapshot is discarded. The server continues to authorize each read and permitted save. See [Manual 23](../../system-manual/23-account-support-and-pulse-context/README.md#reload-the-selected-account-without-returning-to-dashboard).

## System Search and public images

Pulse now shows **System search · No AI credits used** for simple quoted local answers. Approximate name or keyword matches can begin **Did you mean**. Public fallback is labelled **Internet suggestions**, with source-linked thumbnails and **Image credits** when the API provides images. The existing theme, compact verification controls and role boundaries remain. See [Manual 24 and its desktop/mobile captures](../../system-manual/24-system-first-search/README.md).

The existing account picker now includes registered named staff. [Manual 25](../../system-manual/25-staff-test-accounts/README.md) shows instructor surname searches and the corrected Dean and Program Coordinator selections with controlled transports.

## Planned courseware save receipts

Pulse's explicit whole-week courseware action uses the approved outline and saves the generated sequence into the shared course workspace. For signed-in instructors, the receipt opens the selected class and week in **Drafting** for review. The public role preview keeps a separate sample Course workspace with its own week menus. The authenticated topic workflow and its source requirements are documented in [Manual 44](../../system-manual/44-instructor-course-workspace/README.md) and [Manual 26](../../system-manual/26-outline-driven-courseware/README.md).

## Cached account views

[Manual 27](../../system-manual/27-cached-workspaces/README.md) supersedes timer/focus reload guidance: loaded work stays visible until a deliberate refresh or an authorized readback after the current user's mutation. **Data & Privacy** offers a safe manual refresh. The refreshed privacy capture uses a synthetic signed-in instructor and contains no credentials or real student records.

## Current Monitor guidance

Pulse and Dashboard links open **Syllabi & Delivery**. The course totals follow the selected academic term, including when a System Admin opens a Dean or Program Coordinator view. Old syllabus/delivery links resolve to the combined view without an extra browser-history entry. Guidance retains offline review and the Program Coordinator score restriction. See [Manual 29](../../system-manual/29-combined-oversight/README.md).

## Named people and person follow-ups

Self questions such as **do you know me?** and **kilala mo ba ako?** now show the verified username, role and role functions directly. A support view identifies both the signed-in admin and the selected account. Guests are asked to sign in; these phrases do not become public searches. [Manual 24](../../system-manual/24-system-first-search/README.md) shows the desktop/mobile answer.

Pulse recognizes direct questions such as **Is there a user named Bhenny?** and corrections such as **No, there is a student named Bhenny** or **No, I mean Bhenny**. It rechecks the named person through the currently authorized directory and can suggest a close spelling even when the first letter differs. These questions do not use public search or model inference. Pulse also retains an unambiguous recent person for **him**, **her**, **siya**, **niya**, and short **on fb?** questions, checks the accessible record again, and offers a correctly named manual search link when no Facebook profile is verified. Explicit new topics stay separate. [Manual 24](../../system-manual/24-system-first-search/README.md#find-a-registered-person) contains the current desktop/mobile name-correction views; the follow-up views are [here](../../system-manual/24-system-first-search/README.md#keep-the-person-in-follow-up-questions).

## Acknowledged generation progress

In the signed-in class workflow, assessment generation reports validated question batches. **Stop generation** keeps form entries and does not save an unfinished request; after a later batch fails, a valid partial set can save as a draft for review. The public Course preview separately demonstrates per-part week checkpoints and **Resume**. Reload never starts AI work in either path. [Topic-form progress](../../system-manual/44-instructor-course-workspace/README.md#add-an-assessment-after-the-relevant-materials) and [preview recovery](../../system-manual/26-outline-driven-courseware/README.md#synthetic-instructor-preview) show the distinct layouts.

The topic authoring dialog asks before discarding an active generation or unsaved form entries. The close control is disabled while a draft save awaits its result. The [instructor workflow](../../system-manual/44-instructor-course-workspace/README.md#add-an-assessment-after-the-relevant-materials) shows the confirmation and progress on desktop and phone.


## Dean activity navigation

The Dean and Program Coordinator open **Dashboard** for instructor course loads. It also contains **Syllabus & Delivery** and **Alerts**. **Course** opens the catalog and class-list workspace. **Instructors** opens account and qualification records. [Staff course-load guide](../../system-manual/36-dean-activity-records/README.md)

## Conditional horizontal scrolling

Shared academic tables and charts use available container width. Short phone tables no longer reserve a 420-pixel minimum, and charts retain their measured width without forcing a minimum. Horizontal scrolling appears only for genuinely wider content. All five roles retain their existing data permissions. [Manual 36](../../system-manual/36-instructor-syllabi/README.md) shows the related instructor controls and cross-role layout verification.

System Admin account selection requires a named registered person. The former **Use my own student/instructor/program coordinator/dean view** shortcuts are removed. A legacy subjectless hint is cleared; named authorized support views retain their route and selected person after reload.

## Combined instructor monitoring

Instructor navigation now has Dashboard, Syllabus, Course and Student Monitoring. Its former Performance link redirects to the combined class workspace. Student and Dean performance remain authorized. Restored nested class/student dialogs keep the child above the parent with keyboard focus. Closing a dialog that lies over another one returns the focus to the control that opened it. See [Manual 37](../../system-manual/37-instructor-monitoring/README.md).

Pulse content reviews show changed outline fields by week and section. Existing review, cancel, form-placement and explicit save controls remain. [Targeted outline examples](../../system-manual/38-targeted-outline-edits/README.md) show the shared-section preview.


The role formerly labelled Associate Dean is displayed as **Program Coordinator** in badges, account selection and role guidance. Existing accounts keep the same role and access.

### System Admin monitoring navigation

The System Admin top bar now contains **Dashboard**, **Dean**, **Program Coordinator**, **Instructor**, and **Student**. These four role stations open monitoring tabs and retain the admin identity; named-person support remains an explicit account-picker action. On a phone, these links appear under **Open menu**. The selected role/tab survives browser reload through its URL; navigating between monitoring tabs reuses loaded reads. See [desktop and phone role monitoring captures](../07-system-admin/README.md#role-monitoring-stations).

Academic dashboards load with authorized reads on entry and reload. **Refresh records**, when updates are available, also reads without replaying a workspace synchronization write. Confirmed saves retain their normal projection and readback.

Switching accounts cancels outstanding Academic and Workspace reads for the previous view. The new view obtains its records after the selected account is verified. The [performance audit](../../backend-system/performance-audit.md) records the scope and verification of this change.

Student navigation now names **Practice Assessments**. A selected Admin student view offers learner actions directly without a demonstration checkbox or yellow panel; new actions remain labelled and audited. Academic headers omit the routine ready indicator and export button. The [current student guide](../../system-manual/41-student-learning/README.md) shows the updated navigation, course cards, phone layout and support controls.

Instructor monitoring uses the dashboard summary-card component and compact three-dot action menus. Within a class dialog, Escape closes an open action menu and returns focus to its trigger without dismissing the class. Tab dismisses the menu for onward keyboard navigation. A subsequent Escape closes the dialog. Authorized class, tab, filters and menu references restore after reload without replaying membership edits or exports. See [the roster action menu and delivery-status captures](../../system-manual/37-instructor-monitoring/README.md).

### Authenticated footer removal - 18 November 2026

Signed-in pages for every role no longer render the shared branding/provider/Support/copyright footer. The public landing footer remains. AI provider settings and Help remain available through Settings; no provider connection or role permission changes. Older screenshots showing the authenticated footer are historical during the owner pause.
