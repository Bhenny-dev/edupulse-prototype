# 14 · Pulse field actions and the Course Outline workspace

Instructors draft and revise selected syllabus or courseware fields. Every role can attach references, ask questions and open Help or keyboard guidance from Settings. These captures use preview academic data. Generated-edit captures use a labelled synthetic model response to test direct draft placement and optional review; they do not establish live model quality or hosted persistence.

## A clean conversation

Open the Pulse avatar. The panel starts with **What would you like help with?**, the attachment control and the message box. **Pulse options** contains **New conversation**, **Conversations and memory**, **Guide this page**, **Workspace buddies** and **AI settings**. Selecting a component changes the guide entry to **Guide selected component**. These controls appear when requested.

![Clean Pulse panel](01-clean-pulse.png)

## Draft or improve a field

Select a course, then drag the Pulse avatar onto an editable field or section. You can also click **Ask Pulse about this**, or focus the field and press **Alt+P**. Type a specific request, such as “Draft this field using the selected Research Methods course.” Pulse keeps the selected field in scope. A request for all fields fills the selected section and preserves other syllabus sections; name the whole syllabus to broaden the request to the full form.

Generated syllabus wording goes directly into the selected draft field after validation. Optional **Review changes** displays Before and Now values. **Save as Drafted** saves explicitly and keeps the builder open. File imports and other content editors retain their own preview/confirmation controls. A target changed during generation rejects that chunk while preserving manual work; an explicit Week 2 request overrides a previously selected Week 1 field.

![Direct selected-field edit with optional review](02-component-edit-preview.png)

Only the first outcome changes in this example. The neighboring outcome stays intact. The same boundaries preserve other outline weeks, document sections and assessment questions, including question types, topic mappings and author answer settings.

![Selected outcome applied while its neighbor is preserved](03-field-applied.png)

When Pulse is dropped on **Course Outline**, asking it to generate all fields fills the selected outline, including its learning outcome, contents, activities, assessment details and assessment type. Other syllabus sections stay unchanged.

![All editable fields in the selected Course Outline are populated](17-generated-outline-fields.png)

## Drop references into chat

Drop files onto the open panel or the closed Pulse avatar, or use **Attach reference**. Pulse accepts up to three files per message through its existing document reader. Dropping attaches the files and keeps the unsent prompt; press **Send** to make a request. It does not import, save or publish data by itself. Remove an attachment with its chip's remove control. An invalid batch leaves earlier attachments intact.

![File drop area](04-file-drop.png)

![Extracted attachment beside the unsent prompt](05-attached-files.png)

Unsupported files show an error and leave earlier attachments intact. The error uses readable theme colors in dark mode.

![Readable attachment error in dark Pulse](16-dark-file-error.png)

Source links remain accessible in answers. **Verification details** contains evidence indicators; **Response actions** contains revision and PDF controls when available. Drafts and source excerpts retain their labels. Optional indicators do not certify correctness.

## Manage the Course Outline

**Outline term** selects all weeks, Midterm or Finals. **Outline week** narrows the visible rows without deleting their contents. **Expand outline** provides more editing space; **Close expanded outline** or **Escape** restores the page. The outline is one table for both terms, with a **Midterm** (Weeks 1–9) and a **Finals** (Weeks 10–18) row heading. On a desktop it is wider than the page column, so every column shows without scrolling sideways, its column headings stay under the top bar as the page scrolls, and each text field grows to show its whole entry. In the expanded view and on narrower windows the table scrolls within its own region and keeps the column headings visible.

![Expanded Course Outline workspace](06-wide-outline.png)

Move teaching content with the row's drag grip or **Move week earlier/later** buttons. Week numbers stay in calendar order, content and resources move together, and examination slots at weeks 9 and 18 remain fixed. Teaching materials and assessment types retain their categorized selectors and removable selections. Open a selector with **Enter** or **Space**; **Escape** closes it before closing the expanded editor.

![One selected outline week](07-filtered-outline-week.png)

![Outline with solid dark theme surfaces](11-dark-outline.png)

## Help, shortcuts and backups in Settings

Open **Settings → Help & Support** for getting started, contacts and frequently asked questions. The former `/help` address redirects here.

![Help & Support Settings tab](08-settings-help.png)

**Settings → Keyboard Shortcuts** lists working shortcuts. **?** opens this tab when focus is outside a form control. Unconnected shortcuts are labelled separately under **Planned shortcuts**.

![Keyboard Shortcuts Settings tab](09-settings-keyboard-shortcuts.png)

Use **Settings → Data & Privacy → Export workspace backup** to download the owner workspace as JSON. **Export My Data** remains a separate profile export.

![Backup controls in Data & Privacy](10-backup-settings.png)

### Save recovery without a page-wide banner

The page-wide workspace save banner is removed, including its error and conflict states. Pending edits remain in the device journal. The synthetic failed-save example below shows the Courseware page without the banner; it does not establish hosted connectivity.

![Courseware after a synthetic failed save, without a page-wide banner](11-no-save-banner.png)

Open **Settings → Data & Privacy** to check a failed save. **Workspace save** shows the error and **Retry save**. **Export workspace backup** above it downloads the pending workspace as JSON. A successful retry removes the recovery section; it does not display a new page-wide notice.

![Save error and retry in Settings using synthetic workspace transport](12-save-recovery-settings.png)

If a newer saved workspace conflicts with pending edits, export the backup first. **Load latest after export** stays disabled until that export, then loads the saved copy in place of the pending workspace. Review the backup before replacing work. The screenshot uses a synthetic revision conflict.

![Backup-gated conflict recovery in Settings using synthetic workspace transport](13-conflict-recovery-settings.png)

## Smaller screens

Pulse keeps its compact bottom panel. Close it to use the full page. The outline scrolls horizontally inside the editor rather than widening the page, and Settings tabs remain reachable across roles.

![Mobile clean Pulse](12-mobile-clean-pulse.png)

![Mobile selected-field proposal](13-mobile-field-proposal.png)

![Mobile Course Outline](14-mobile-outline.png)

![Mobile Settings shortcuts](15-mobile-settings.png)

## Categorized selector panels

The [current outline guide](../28-outline-selectors/README.md) shows multiple/shared week sections and seven assessment types. Contents is one multiline field per section, and the teaching-material selector is removed. Pulse targeting follows the selected section. Existing saved notes and examination weeks are preserved.

For individual outline sections, name the week and section or target an editable field. The content review lists changed fields instead of presenting untouched weeks as replacements. See [targeted outline edits](../38-targeted-outline-edits/README.md).
