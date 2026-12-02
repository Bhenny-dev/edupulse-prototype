# Workbook course-load confirmation

The Dean and Program Coordinator use one review for faculty assignments. Matching timetable cells can fill missing schedule details with a sheet and row. Timetable-only classes stay outside the import selection. Optional fields use the workbook values when present.

A single request commits the selected assignments, new catalog rows and confirmation receipt. Conflicting schedules identify the affected source row, and an unchanged retry returns the existing receipt.

## Verification

- The local official Excel workbook contains 55 faculty assignments. Its 72 unmatched timetable classes remain outside the selection. The faculty sheet lacks the four optional columns shown blank in the report. Two rooms remain blank after timetable matching.
- Parser and database regressions cover optional columns, workbook-only row selection, conflict rollback and verified Admin delegation. A synthetic 55-row import and duplicate retry passed against the linked database in under six seconds, with its eight-second authenticated statement timeout enforced. The enclosing transaction rolled back all probe records.
- The actual workbook was read without assigning its classes. At inspection, the database had no saved load records tagged with the workbook filename.
- Apply migration `20261202020054` before deploying the matching application. [Manual and captures](../system-manual/47-teaching-load-documents/README.md#review-an-official-excel-schedule).
