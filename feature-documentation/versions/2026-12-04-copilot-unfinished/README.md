# 4 December Copilot continuation

This release finishes the outstanding changes in the Copilot working tree. It retries one empty or truncated courseware response with a compact instruction, adds the selected student's existing class-schedule projection to verified Admin support reads, and gives the compact Week calendar enough width to fit its recorded day columns. Staff-wide calendar sizing is unchanged.

Schedule reads still use `edupulse_student_class_schedule()` under the selected student's verified claims. The gateway returns only the student projection and restores the Admin identity and audit context. Phone users retain Agenda. Reload restores the selected account and schedule view without replaying the account-entry command.

The compact courseware retry applies only to `EMPTY_RESPONSE` and `INCOMPLETE_RESPONSE`, once per generation part. Contract correction retains its existing four-attempt bound. The stored-syllabus evaluation remains 3/6; this retry does not certify overall generator quality.

[Validation and release evidence](validation/results.md)
