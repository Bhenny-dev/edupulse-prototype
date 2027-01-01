# 27 - Keep loaded work and refresh when ready

**Who:** signed-in academic roles. **Where:** Instructor **Home**, assigned class readers and **Settings → Data & Privacy**.

1. Opening an account or a different support subject loads its authorized records. Returning to the browser tab preserves the current workspace; focus, visibility, reconnect and timers do not reload it. From Instructor **Home**, open an assigned class, a topic and a material. Browser Back returns to Home; reopening the same class restores its selected reader and presentation position. Explicit **Close class and return to Home** and browser Back still honor their destinations. The presentation's **Edit** action uses the same readable header styling as **Back**. This sample returns to slide **2 / 2** of **Variables lesson**.

   ![Retained course presentation after leaving and returning](01-retained-reader.png)

2. To deliberately revalidate, open **Data & Privacy** and choose **Refresh workspace and records**. The button is disabled while a load, save, pending edit or conflict requires attention. A manual refresh retains the mounted page and uses existing revision/conflict checks. **Export workspace backup**, save retry and **Load latest after export** recovery remain available where applicable.

   With a clean saved copy in this account and view, manual refresh or browser reload can check the revision before downloading a full workspace. A matching revision keeps the existing document. In a verified Admin support view, the same check runs against the selected person's workspace through the support gateway. First loads, pending local drafts, and an explicit **Load latest after export** continue to request the workspace document.

   ![Manual workspace and records refresh in Settings](02-manual-refresh.png)

3. When another tab announces a saved change, the loaded records remain visible with **Updates available**. Choose **Refresh records** when ready. The signal contains no names, records, credentials or command payloads, and is scoped to the account's channel. Storage notices likewise do not apply another tab's workspace automatically.

   ![Account update notice with an explicit Refresh records action](03-updates-available.png)

4. During an authorized refresh, **Updating records…** uses a spinner while the existing dashboard remains visible. First identity loads still use skeletons. Offline/error states retain the loaded snapshot; failed reads require **Retry connection** or a manual refresh. A failed mutation is never resubmitted automatically.

   ![Manual read in progress with cached dashboard retained](04-manual-read-pending.png)

Student document/presentation readers also retain their open material and view mode when returning through navigation. Restoring a reader does not record another material-open action. Assessment sessions, answers and submissions are not automatically restored or replayed; their existing explicit start/submit controls remain. View preferences store identifiers and UI state, not extra copies of material, secrets or assessment answers, and are isolated by account, role and support subject.

A full browser reload now retains the selected course, expanded weeks, selected items, reader/document mode, slide position and delivery dialog reference in this tab. Fresh authorization and current content availability are still required before a reader or delivery dialog can reopen. Explicit close/back actions update the retained preference. Saved workspace drafts retain their existing account-specific device journal. The sample below returns to **2 / 2** after a browser reload, rather than restarting the presentation.

![Open course presentation and slide restored after browser reload](05-reloaded-reader.png)

Changes save automatically while you work. Every save sends only the items you changed, also one by a button such as **Save change** or **Mark checked**, so it finishes on a slow connection too. If a save runs out of time, your change stays open and the same button tries again. Editing a draft does not reload your class records. Publishing, changing a syllabus or changing a class list still updates them.

Admin-selected person views and header surfaces follow the [account restoration steps](../23-account-support-and-pulse-context/README.md#reload-the-selected-account-without-returning-to-dashboard). Restoring a view does not replay generation, delivery, submission or assessment-start actions. If view-hint storage is unavailable, those references remain in memory and may be lost on reload.

These captures use controlled sample accounts, workspaces and records. Browser tests count requests, preserve reader/slide state, exercise stale-response role isolation and confirm no extra writes or student material-open event on reader return. They do not establish hosted student activity or paid inference. See [validation](../../versions/2026-11-09-cached-workspaces/validation/results.md).


## Reduced routine status text - 15 November 2026

Academic page headers no longer show the generic Workspace needs attention label. Actual workspace/save errors, backup, Retry save and conflict recovery remain in Settings > Data & Privacy. An error is not relabelled as a pending save. Offline, record-read/retry and conflict safeguards retain their existing behavior. The routine Refresh shared syllabi control is also removed; shared-list failures retain an explicit error/retry action.
