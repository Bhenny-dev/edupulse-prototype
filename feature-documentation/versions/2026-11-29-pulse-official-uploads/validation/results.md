# Validation

The browser scenarios use synthetic accounts and documents. Desktop and phone tests cover the Dean and Program Coordinator import, the instructor's assigned-block registration, the approved syllabus handoff, and verified Admin support with a directory of 2,100 students. The Admin case covers a temporary failure and retry, reopening the same subject, explicit confirmation and a revoked subject. The capture test for explanation-only edits uses the application operator with a synthetic model reply in the current assessment editor.

The targeted unit and database tests cover registrar formats, misspelled requests, explanation-only edits in a 60-question assessment, same-block learner isolation, scheduled releases and instructor handover. The linked Supabase migration history is current for this source release.

The broad browser run surfaced four `automatic-records.spec.ts` failures. The same four failed in a clean `origin/main` checkout at `7e25b8ab`. The affected-flow browser checks and screenshot runs are recorded separately from that baseline comparison.

Fourteen desktop and phone management and intake browser checks passed. Twelve further instructor checks covered assessment editing, delivery, trial attempts, uploaded teaching material and checked batches. Twelve capture scenarios passed on desktop and phone. All 42 written images were reviewed and their exact hashes checked against the successful capture. The repository's `docs:check` command reported the existing owner pause. [Capture run](../../../capture-runs/2026-11-29T02-31-07-253Z-2840d471.json)
