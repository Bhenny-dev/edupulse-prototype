# Validation — 22–23 December 2026

## Completed local checks

- `npm run docs:check` passed after the provider, Pulse and courseware captures were refreshed and reviewed.
- `npm run verify` passed again on 23 December after the final regression-fixture corrections: documentation check, lint, frontend and server TypeScript checks, all 128 native test files, production build and deployment checks.
- `tests/provider-deepseek-hermes.test.ts` passed all 5 cases, including Hermes free, zero-priced, paid and unknown-price classification.
- `npm run snapshots -- tests/snapshots/provider-connection.spec.ts` passed all 6 desktop scenes, including the new Hermes price-label scene. The provider and courseware snapshot run also passed 9/9 earlier in the turn.
- Targeted Pulse, courseware recovery and model-setup browser checks passed 36/36 across desktop and phone.

## Full browser gate

`npm run test:browser` completed its 978 desktop and mobile cases with **924 passed, 40 failed and 14 skipped** in 3.2 hours. The run accumulated browser timeouts across unrelated role, upload, animation and workspace workflows; its last failures included `ENOSPC` while closing browser contexts and writing traces. The aggregate run is not a clean release-gate pass.

Most provider and generation failures from the long run were rerun in isolation and passed:

- Hermes free, zero-price and portal-price options: **1/1 desktop and 1/1 mobile passed** after correcting the fixture assertion to check the available options rather than expect the third option to be selected by default.
- Outline generation, interrupted resume, direct outline progress and Pulse private-history save/recall: **4/4 desktop passed**.
- Student material matching and library confirmation: **1/1 desktop and 1/1 mobile passed**.
- Generated-assessment save retry, OpenRouter consent, Pulse private-history save/recall and student material matching: **4/4 mobile passed**.

The mobile project also passed the desktop failures for staged outline generation and recovery, courseware save/review, record retry, and class loading. Several other failures remain outside the provider/model task and should be reviewed before treating the complete browser gate as green.

The lower-load cross-surface matrix selected **78 desktop and phone cases**. It initially passed 75/78; the three failures were isolated to a sample syllabus being sent through the real account-save API and a sharing test checking a restored dialog before the opening screen had settled. The first fixture now seeds a saved draft (the API correctly rejects sample data for account workspaces); the sharing test waits for the restored page and dialog. The final focused desktop/phone rerun passed **4/4**, and each of the 78 selected scenarios now has a successful run.

## Live provider access limit

All new catalog and failure fixtures are synthetic and contain no API credentials. They verify labels, routing and safe errors, not an external account's live access, price or quota. Account-specific access is confirmed only when the owner chooses **Test selected model** in Settings; that request uses provider quota or credits.

## Deployment

Pending a clean full-browser release-gate verification. No live provider credential was used in this validation. The 78-case matrix and focused provider/generation checks passed, but they do not replace the failed 978-case aggregate run; production deployment is therefore not recorded as verified.
