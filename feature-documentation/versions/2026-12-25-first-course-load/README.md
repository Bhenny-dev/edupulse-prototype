# First course-load start — 25 December 2026

Dean and Program Coordinator Home now starts from confirmed course loads. The course-loading region and its summary show only courses with a confirmed instructor assignment for the selected term. Before the first Excel upload is confirmed, Home shows an empty state and zero counts. The Course page retains catalog management and its filters.

The first-load flow accepts an explicitly reviewed workbook even when its course is not already in the catalog. Confirmation creates the missing course and assignment together. The UI change does not remove records by itself.

## Production reset

The owner authorized a one-time empty-start reset of academic data so the first upload can be tested. `edupulse-app/scripts/maintenance/one-time-course-start-reset-2026-12-25.sql` is a guarded operational script, not a migration or startup cleanup. It verifies the exact observed row counts and digests, preserves account identities, provider/chat settings, agent data and audit history, and saves a restricted recovery copy before clearing course-related records. Its rollback rehearsal completed and left no backup table or data changes. The production reset has not been applied.

The course-load screen change and its production reset/deployment are pending the complete release gate and available local disk space.
