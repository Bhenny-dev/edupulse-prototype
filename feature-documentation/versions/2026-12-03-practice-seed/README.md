# Course-linked practice seed

One labelled sample session per eligible current-term student and course demonstrates progress charts, score review and exact teaching passages. The batch checks active confirmed student accounts and memberships, an open instructor assessment and an open teaching publication explicitly linked by the instructor. Three questions hide words in distinct stored teaching passages. It saves two simulated attempts through the practice grader, at 2/3 and 3/3, and labels the session. The batch does not call an AI provider, copy instructor questions or simulate official work.

Current scope is first semester, AY 2026–2027. Where the batch finds no open linked teaching source with three usable embedded passages, it reports the skip. Attachment-only sources still work through the ordinary practice generator when it can read them. Existing practice sessions and grades stay in place. The seeded session is read-only and does not establish a personal baseline.

## Run

From `edupulse-app`, target the linked EduPulse project. Apply the seed-label migration, then run `node scripts/seed-course-practice.mjs --plan`. To rehearse or apply, use `--rehearse` or `--apply`. An optional batch number from 0 to 7 limits any command to that batch. Before the migration, `--preflight` computes eligibility in a rolled-back transaction with the migration applied temporarily.

Each batch commits independently and identifies existing samples by student and course. Repeating the command skips existing samples. The script keeps diagnostic files and receipts under ignored `.data/course-practice-seed`. Release evidence reports aggregate counts only. Rehearsal rolls back its database changes.

[Validation evidence](validation/results.md)
