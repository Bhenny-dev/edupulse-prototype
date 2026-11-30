# 30 November 2026: Source provenance and Admin student answer review

## Delivered behavior

Pulse's **Source reference** dialog labels its source type and recorded page/section. Built-in EduPulse product guidance explicitly says it is general help, has no attached-file location, and does not verify generated course content. Generated teaching and assessment items keep their existing **Source passage** citations, which show the exact excerpt matched against the syllabus reference or covered teaching file.

A verified Admin using the selected Student view can start and submit a labelled demonstration. The saved attempt is attributed to the submitting Admin and selected student. **Scores** immediately shows objective marks and answer feedback. For matching and other written formats, it shows the submitted response and published instructor marking guide while the score remains pending instructor marking. The instructor's separate in-form **Test attempt** stays local and unsaved.

Migration `20261130110000_admin_demonstration_answer_review.sql` extends the existing audited support gateway to accept feedback only for that Admin's saved, labelled attempt. It rechecks the selected student and exact published version, then calls the existing student feedback function under the selected student's claims. There is no direct answer-key grant or generic Admin feedback operation.

The Pulse drag-and-drop request in task T11.4 was already delivered in commit `e65b6a3a`; this release rechecks it on desktop and phone.

## Implementation and guide updates

- Source-reference dialog labels and explanations; built-in guide capture.
- Admin demo feedback routing, saved answer review, matching answer guide and migration.
- Student, instructor, Pulse and backend guides, the core-flow task rows and capture-run evidence.

The final local and hosted state, including the commit, migration receipt, deployment and Ready verification, is recorded in [validation results](validation/results.md).
