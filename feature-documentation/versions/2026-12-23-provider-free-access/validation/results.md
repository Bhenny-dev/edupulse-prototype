# Validation — 25 December 2026

## Provider access recheck

Current official documentation was checked for [Gemini free and paid tiers](https://aistudio.google.com/docs/pricing), [Groq model rate limits](https://console.groq.com/docs/rate-limits), [OpenRouter free variants and limits](https://openrouter.ai/collections/free-models), [Hugging Face monthly credits and routed pricing](https://huggingface.co/docs/inference-providers/en/pricing), [Cohere trial keys](https://docs.cohere.com/docs/rate-limits), [SambaNova free-tier and preview limits](https://docs.sambanova.ai/docs/en/models/rate-limits), [Cloudflare Workers AI daily allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Cerebras trial/rate limits](https://inference-docs.cerebras.ai/support/rate-limits), [Public AI starter credit and model pricing](https://platform.publicai.co/docs), and [NVIDIA NIM developer access](https://docs.api.nvidia.com/nim/docs/product).

The scan also rechecked [Mistral's API usage rules](https://docs.mistral.ai/admin/billing-usage/usage-limits/) and [Alibaba Cloud Model Studio free quotas](https://help.aliyun.com/en/model-studio/new-free-quota) with its [regional access rules](https://help.aliyun.com/en/model-studio/regions/). Mistral Free mode has no API usage. Alibaba's new-user free quota applies only to eligible China (Beijing) models, requires identity verification, expires after 90 days, and may switch to paid usage when exhausted unless **Free Quota Only** is enabled; Singapore has no such new-user quota. Neither is a free Singapore API route for EduPulse.

## Local checks

- `npm run docs:check`: **passed** after the 25 December documentation and capture review updates.
- `npx playwright test --config playwright.config.ts tests/browser/provider-connection.spec.ts --project=desktop --project=mobile`: **38 passed** in the provider browser run before the final Hermes model-order correction. Scenarios use synthetic provider responses; they do not establish live key, account, quota or response-quality access.
- `npx playwright test --config playwright.snapshots.config.ts tests/snapshots/provider-connection.spec.ts`: **13 passed** before the final Hermes ordering correction.
- `npm run build:capture` passed. The walkthrough capture suite passed **9/9** after the public agents scene was recaptured at its fully open state. Provider screenshots were opened and their exact hashes are recorded in `feature-documentation/capture-runs/image-review.json`.
- `node --import tsx --test --test-concurrency=1 tests/provider-deepseek-hermes.test.ts`: **5 passed** after restoring the Hermes-family model to the first position while keeping the free/paid pricing hints.
- The focused provider native suite (`connections`, model lifecycle, provider adapters, provider migrations and provider status) reported **37 passed, 1 failed**. The remaining failure was `ErrnoError 51` in the provider status persistence test.
- `npm run verify` ran the docs, lint and typecheck gates, then the 128-file native suite. Hermes ordering was corrected and its focused test now passes. Five other tests failed with `ErrnoError 51` while the C: drive had only **11 MB** free: syllabus sources, system lookup, targeted outline, conditional workspace and workspace persistence. The error appeared in filesystem-backed test cases. The full release gate has not yet reached build or deployment checks.
- This preliminary note predates the complete post-fix browser rerun recorded below.
- No live provider credentials were used. Model lists and generation replies in browser fixtures are synthetic.

## Deployment

The production database migrations, code push, Vercel deployment and Ready verification are complete. The completed `npm run verify` passed its docs, lint, typecheck, native tests, production build and deployment checks.

## Follow-up release-gate validation — 25 December 2026

- `npm run verify`: **passed**, including 128 native test files, the production build, documentation checks, lint, typecheck and deployment checks.
- Initial complete `npm run test:browser`: **980 passed, 14 skipped, 4 failed** across 998 cases. The provider/model chip test expected Gemini 3.5 Flash-Lite, while its current synthetic provider catalog and model lifecycle select Gemini 3.8 Flash. The desktop and mobile flat-icon test and the desktop delivered-assessment test hit a temporary Vite dynamic-import/server interruption.
- Corrected the provider chip regression to assert the current Gemini 3.8 Flash free-tier entry in `tests/browser/pulse-sessions.spec.ts`.
- Focused follow-up command `npm run test:browser -- --project=desktop --project=mobile --grep "student Stream submits choice|associate_dean pages use flat icons|provider and model chip switches"`: **6 passed**. This reran the assessment, flat-icon and provider chip scenarios on both projects with a fresh temporary data store.
- Complete `npm run test:browser` rerun after the assertion correction: **984 passed, 14 skipped, 0 failed** across 998 desktop and mobile cases. The 14 cases were skipped by configured project/test markers. Nonfatal GSAP missing-target and THREE extension warnings appeared; one React list-key warning appeared in Pulse. At the end of this 25 December rerun, the Vercel deployment and Ready verification were pending; the final release evidence below records their completion on 26 December.
- Provider model catalogs and generation replies in these browser fixtures are synthetic. They do not verify live provider key access, account eligibility, quota, or generated-response quality.
## Production database migration ? 25 December 2026

- Review checkout: clean detached worktree at pushed `main` commit `961a9f2a`.
- `supabase db push --linked --dry-run`: reported exactly four pending migrations, matching the four files added by that commit; no unrelated migration was listed.
- `supabase db push --linked --yes`: applied all four migrations successfully.
- The reviewed migrations extend the saved-provider constraint. No provider credential or academic record was changed by these migrations.
- Vercel production deployment and Ready verification are recorded below.
## Production deployment ? 25 December 2026

- Source: remote `main` commit `123217a2f022ebe4955f397659aee1f58b4a9eae`, deployed from the repository-pinned remote-main archive command.
- Deployment `dpl_uMY6ecSqpH1se7kBrQsmX6mV5MBQ`: **Ready**, production target, with deployment metadata matching that commit and `main`.
- Aliases: `edupulse-prototype.vercel.app` and `edupulse-prototype-bhennys-projects.vercel.app`.
- Canonical landing page and `/api/ai?action=health`: HTTP 200, version `0.4.0`. Anonymous health reports `provider: none`, `ready: false`, and a sign-in-required private-library message; no live user-key inference is claimed.
- Vercel error-only runtime log query for the previous hour: **0 entries**.

## Follow-up browser verification ? 26 December 2026

- `npm run verify`: **passed** after the final browser-test fixes, including docs:check, lint (existing warnings only), typecheck, all 131 native test files, production build and deployment checks.
- Full desktop/mobile `npm run test:browser`: **992 passed, 14 configured skips, 0 failures** across 1,006 cases.
- The rerun passed the previously failing private-history capacity setup, private-library upload setup and instructor assessment save/reload sequence. The suite kept the product limits unchanged.
- Browser provider fixtures are synthetic. They do not establish live key access, account eligibility, quota or response quality. The code push, reviewed production migration and Ready deployment are complete; exact evidence follows. The separate academic reset stopped on a changed protected auth.users digest before mutation and remains pending review.

## Final production release - 26 December 2026

- Source: pushed remote main commit 09b9ff065da534aeb5336b018595fdaecb2b8986.
- Clean-worktree migration dry-run: exactly 20261225130000_account_recent_agent_run.sql; it matched the migration in the reviewed commit. The migration was applied and confirmed in linked history.
- Vercel deployment: dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ, Ready, production target; canonical and project aliases assigned.
- Canonical landing page and /api/ai?action=health: HTTP 200. Anonymous health reports provider none and ready false; this is not evidence of live per-account provider access or generation.
- Full release evidence: npm run verify passed; desktop/mobile browser suite passed 992/1,006 with 14 configured skips and 0 failures.
- The academic reset was refused before mutation after the protected auth.users digest changed. No academic rows or storage objects were deleted. See first-course-load validation and DEC-20261226-003.
