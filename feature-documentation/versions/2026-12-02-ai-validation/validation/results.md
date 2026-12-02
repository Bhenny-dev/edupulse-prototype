# AI validation results

**Run date:** 2026-12-02
**Environment:** isolated local Playwright/API instances with synthetic fixtures; no production writes or paid inference.

## Defects found and corrected

1. **Research wording diverted an editor request away from generation.** `requestGoal` selected the public-web route before recognizing an explicit educational authoring request. A syllabus request to complete the selected course and search for references therefore did not reach the editor/operator pipeline. Educational authoring now wins when the request actually asks to create or revise content; a standalone Internet search still uses the web route. Regression coverage is in `tests/request-goal.test.ts`.
2. **Courseware tried to read sources before checking model readiness.** With no connected provider, the builder could remain in “Reading sources” rather than promptly explaining setup was required. The Course Workspace now checks readiness before starting source reads or generation, refreshes an in-progress server health check, and distinguishes a loading on-device model from a missing provider. The browser test asserts that an unavailable model causes zero `courseware` generation requests and zero syllabus-source read requests, while keeping the recovery alert visible.

The readiness test's stale expected wording was updated to match the current health message (“Connect your own provider key … or use on-device AI”).

## Synthetic test evidence

### Unit and integration suites

Focused provider, retrieval, generation, and edit tests:

```powershell
Set-Location .\edupulse-app
node --import tsx --test --test-concurrency=1 `
  tests/connections.test.ts tests/ai.test.ts tests/providers.test.ts `
  tests/provider-status.test.ts tests/provider-store.test.ts tests/provider-migration.test.ts `
  tests/operator-steps.test.ts tests/item-edits.test.ts tests/pulse-drafting.test.ts `
  tests/courseware.test.ts tests/content.test.ts
```

**Result:** 107 passed, 0 failed.

After the fixes, the focused edit/operator checks passed **18/18**; adjacent course/workspace, voice-session, and routing checks passed **24/24**. These focused follow-ups overlap in a few shared tests and are not additive totals.

### Browser black-box suites

The first desktop/mobile run had 4 failures among 38 cases: the two courseware-readiness cases and two operator-step cases. It also passed the provider-connection and component-edit suites. Those failures exposed the two routing/readiness defects above.

After the fixes:

- Provider connection UI: **20/20** desktop/mobile cases passed.
- Pulse component edit/generation UI: **10/10** passed before and again after the routing fix.
- Courseware readiness, bounded operator steps, and syllabus drafting: **10/10** passed.
- Across the targeted suites, all **40 distinct desktop/mobile cases** passed after the fixes.

The browser tests use the repository's controlled API/model fixtures. They verify UI routing, failure recovery, scoped edits, preserved neighboring values, draft review/save behavior, and reload; they do not call a real provider.

### Build, type, lint, documentation

- `npm run typecheck` — passed.
- `npm run lint` — passed with warnings (React refs/hook dependency and unused `_` parameters); no lint errors.
- `npm run build` — passed. Vite emitted the existing large-chunk advisory.
- `npm run docs:check` — exited successfully but reported that the documentation gate is paused by the owner since 2026-11-14. No screenshots or task guides were recaptured/edited under that pause; this version record preserves the AI-testing progress.
- `git diff --check` — passed.

## Production deployment

Commit `20e34eaa6476b618d83da3277b135b020a28a90d` was deployed from the pushed remote `main` archive. Vercel reported deployment `dpl_8DSU5Yiz3me1HbfgXNCuvUzxxf2b` as **READY** with `edupulse-prototype.vercel.app` as its canonical production alias. The alias inspection resolved to that same READY deployment; the site and `/api/ai?action=health` both returned HTTP 200, with health version `0.4.0`. This verifies deployment and service health only; it does not verify a connected provider or live inference.

## Live provider and model quality status

No live provider test was possible: the environment contained no configured provider, model, API-key, or `AI_API_URL` setting; neither the Ollama executable nor its local HTTP service was available; and the production browser was not signed in. No key was requested, printed, committed, or used. No external inference or paid request was made.

The existing contracts and tests cover source-only restrictions, syllabus coverage, answer-key consistency, citation/provenance checks, schema validity, bounded retries, component scope, and review-before-save. Since no real model response was evaluated, no prompt changes were made and model output quality is **not certified**. `eval-courseware.ts` reports quality metrics but does not currently enforce minimum acceptance thresholds; define and document thresholds before treating a live evaluation as a pass. Do not call this model-weight fine-tuning.

## Continuation steps

1. Use a local test account and a dedicated synthetic workspace. Either configure a local provider connection in that account or install/run Ollama locally. Keep credentials in ignored local configuration; never put them in test evidence or source control. Keep `AI_API_URL` blank for the local-handler smoke path.
2. For the Ollama harness, first confirm the service and model are available. Review existing ignored `.data/harness-evidence/live.json` and `live-generations.json` because the harness writes those fixed filenames.

   ```powershell
   Set-Location .\edupulse-app
   $env:AI_PROVIDER = 'ollama'
   $env:AI_DATA_DIR = '.data\ai-validation-harness'
   $env:OLLAMA_BASE_URL = 'http://127.0.0.1:11434'
   $env:OLLAMA_MODEL = 'qwen2.5:3b'
   $env:HARNESS_COURSEWARE = 'true'
   npm run eval:harness
   ```

   The harness rejects Vercel execution, requires `AI_DATA_DIR` to contain `harness`, uses synthetic syllabus data, and exercises a local generation/save/reload path. Its optional courseware run also writes only to that isolated local workspace.
3. For the broader syllabus/courseware evaluation, select an installed model and a **new** label so earlier evidence is not overwritten:

   ```powershell
   $env:EVAL_MODEL = 'qwen2.5:1.5b'
   $env:EVAL_LABEL = 'after-2026-12-02-<model-and-prompt-revision>'
   npm run eval:courseware
   ```

   Review its topic/outcome coverage, activity/assessment fit, answer-key consistency, source carryover, and invented URLs. Set acceptance thresholds before calling the result a quality pass. This script writes generated evaluation data under `feature-documentation/session-generated/2026-10-05-courseware-accuracy/evaluation-data/`.
4. Run `npm run ai:smoke` only with a configured local provider and the local API route. It adds a random synthetic source to the local workspace and removes it in `finally`; inspect the script before any rerun if cleanup evidence is missing.
5. Test component edits separately with a synthetic course: request one field, then a section, then the whole outline; confirm that only the requested scope changes, manually changed content is not overwritten, an instructor reviews/saves the draft, and the saved values survive reload. Capture the model, prompt revision, duration, failures, and output checks without recording provider credentials or real learner data.
6. If a repeatable failure appears, add a focused regression test first. Change prompts/contracts only against recorded evidence, rerun the affected unit and desktop/mobile browser suites, and append results here. Keep system manuals/screenshots unchanged unless the owner resumes the paused documentation policy.
