# First course-load start — 25 December 2026

Dean and Program Coordinator Home now starts from confirmed course loads. The course-loading region and its summary show only courses with a confirmed instructor assignment for the selected term. Before the first Excel upload is confirmed, Home shows an empty state and zero counts. The Course page retains catalog management and its filters.

The first-load flow accepts an explicitly reviewed workbook even when its course is not already in the catalog. Confirmation creates the missing course and assignment together. The UI change does not remove records by itself.

## Production release and reset status

The first-load UI is pushed and deployed. Commit 09b9ff065da534aeb5336b018595fdaecb2b8986 is on main; deployment dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ is Ready. Test and migration evidence is in [validation results](validation/results.md).

The owner authorized a one-time academic reset. Its guarded SQL stopped before backup-table creation or truncation because the protected auth.users digest changed. No academic rows or storage objects were deleted. Production still has 91 course rows, 546 publications and 8,815 assessment attempts. Home is ready for first-load testing, but production is not empty. Review the changed protected state and approve a newly scoped guarded reset plan before any digest is revised or another reset is attempted.
