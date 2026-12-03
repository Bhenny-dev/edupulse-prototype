# Course-linked practice validation

The linked preflight found 1,198 eligible and 1,790 ineligible student-course enrollments under the current-term rules. A rolled-back write rehearsal graded 136 sample sessions and skipped 204 enrollments in one batch. The database regression checks verified ordinary scoring, private keys, saved citations and the write boundary for marked sample sessions.

The desktop and phone browser checks passed for sample chart restoration, source review, a separate personal baseline, and generation and retry of a personal practice session. The canonical deployment passed the sample chart and reference checks on both viewports. The browser and manual images use synthetic records.

Production release `33f4cc28` became Ready as `dpl_BqEMdxtqYMi84sXG8XjTXjhSdNAA`. Migration `20261203143123` was applied. The linked batch wrote 1,198 sessions for 417 students across 14 courses, with 2,396 graded examples. All sessions have the two expected scores and their assessment links. The 1,790 ineligible enrollments were skipped. A linked read-only check confirmed that a student could see their own sample and feedback and could not read another student's rows.

A repeat of production batch 0 skipped all 136 existing samples and created zero. The documentation gate passed on the clean release checkout.

The initial linked push also applied an unrelated Admin student-schedule migration from the working tree, `20261203223600`. It adds schedule data to the Admin student response. Use the clean-checkout comparison in the [Vercel runbook](../../../backend-system/vercel.md) before subsequent production migration writes.
