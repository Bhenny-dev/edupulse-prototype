# Pulse launcher modal stability — 26 December 2026

Pulse now keeps its usual responsive launcher size when a dialog opens. The launcher moves to the reserved bottom-right edge area, and the existing collision handling can reposition it if it would cover an active dialog control. Modal state no longer changes the dock or mascot dimensions.

The desktop and phone teaching-plan captures cover the dialog close control and launcher placement. See [Manual 44](../../system-manual/44-instructor-course-workspace/README.md), [Pulse guidance](../../system-manual/07-pulse-guidance/README.md), and the [Pulse dock workflow](../../WORKFLOW-REGISTER.md).

This release changes presentation and capture coverage only. It adds no API, data or database migration.

See [validation and release status](validation/results.md) for test evidence and production verification.
