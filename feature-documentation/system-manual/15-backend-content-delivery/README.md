# 15 · Generate content and verify its save

**Who:** instructor. **Where:** My Syllabus → Pulse and Courseware. The syllabus screenshots use a controlled synthetic provider response; they show the current editor and save flow without making a live-inference claim. The native [provider-to-save integration test](../../../edupulse-app/tests/harness-delivery.test.ts) sends a controlled response through the real API, validation, editor adapter and revision-checked workspace persistence. Courseware images 4–5 use synthetic content for interface review. No screenshot establishes a live provider call, hosted authentication or universal model correctness. Historical courseware evidence is kept in the [2026-11-06 validation record](../../versions/2026-11-06-unified-courseware/validation/results.md).

1. In **My Syllabus**, open the saved **IT 104 — Research Methods** draft. Ask Pulse to complete one week of the course outline. Review the generated week and the follow-up proposal before saving. The capture uses a synthetic provider response; it shows that generated fields stay reviewable in the open form.

   ![Synthetic provider proposal for syllabus outline fields](01-synthetic-provider-proposal.png)

2. Review the proposed fields, close Pulse and choose **Save as Drafted** in the builder. The screenshot shows the saved outline after reload. Pulse’s **Apply to open form** action only updates the unsaved form; it is not a workspace save.

   ![Saved outline after an explicit save and reload](02-confirmed-save-and-reload.png)

3. The integration test checks that the confirmed outline survives a fresh workspace read. Generation does not check, approve, activate or publish a syllabus.

   The [My Syllabus guide](../30-approved-syllabus-intake/README.md) shows the saved-record selection. The screenshot and test fixture use synthetic content; they do not establish a hosted account save.

For an entire course, ask “Generate a syllabus for my selected course.” Pulse treats this as a whole-syllabus request even if another section had focus. It drafts the general sections, one teaching week at a time, and sourced references, then assembles one reviewable proposal. It validates all existing teaching weeks and preserves exam rows. Missing official grading rules remain pending; new policy and requirement text is marked as proposed for instructor review. References require supplied or retrieved metadata. Each generation stage gets at most one repair attempt. If a later stage fails, completed weekly previews remain available for review and explicit placement; the syllabus is not automatically saved. An explicit outline or outcomes request remains limited to that section.

Public research is available for educational drafts, including courseware with an empty library. “Without web research” disables external research in a Pulse request; source-only questions stay with their supplied/selected sources. Research failure is reported and does not turn original teaching content into a claimed verified answer. See [courseware review](../03-courseware-generation-and-review/README.md) and [validation evidence](../../versions/2026-10-29-backend-harness/validation/results.md).

4. In **Course**, choose an active syllabus using **Generate** when empty or **View** when content exists. Ask Pulse to generate week 1 with a worked JavaScript example, without web research. Review the selected course and week, then choose **Generate Week 1 drafts**. The Pulse request image retains the earlier synthetic active programming outline; it does not demonstrate institutional approval.

   ![Pulse courseware request and generation confirmation](06-pulse-courseware-request.png)

   Generation returns the item types required by the current outline. The native tests verify that a hosted-provider response is validated and saved through the workspace revision contract. The week 2 interface example below uses synthetic content to show the saved items and their **View** and three-dot actions.

   ![Synthetic saved courseware drafts in the combined workspace](04-persisted-courseware-drafts.png)

5. Reload, expand the week with **View**, then choose **View** for its material. The saved lesson remains available with its review evidence at the end. This current lesson is a synthetic display example requiring instructor review. Prompt preferences such as language and worked examples are passed through when generation starts from Pulse. Short placeholder responses are rejected before saving; the instructor still reviews teaching quality, factual accuracy and answer keys. The [Courseware manual](../03-courseware-generation-and-review/README.md) describes the combined menus and generation controls.

   ![Synthetic saved lesson opened after reload](05-reloaded-generated-lesson.png)

Coverage measures alignment with the outline, and answer-key checks compare the explanation with the marked option. Neither proves factual correctness. The earlier live audit found incorrect JavaScript statements despite high scores; review code, facts and answer keys before publishing. See the concrete defects in the [validation record](../../versions/2026-10-29-backend-harness/validation/results.md).

The bounded writer, acknowledged private checkpoints and complete-replacement contract are documented in [Manual 26](../26-outline-driven-courseware/README.md). Images 4–5 are controlled UI samples, not evidence of model-generated lessons. The native API/database test separately exercises a synthetic hosted-provider response; it does not call a live provider. Earlier model smoke evidence is historical and is not part of the current capture pipeline.

The current outline generator prepares one teaching week per step and displays completed weeks in the builder. A later failure retains that preview; explicit **Use** controls place unchanged rows without saving. See [Manual 34](../34-progressive-outlines/README.md). Reference intake now accepts links/files with source metadata and private indexing; see [Manual 35](../35-reference-intake/README.md).
