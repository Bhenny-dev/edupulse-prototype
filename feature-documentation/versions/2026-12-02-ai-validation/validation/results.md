# AI validation results

**Run date:** 2026-12-02, continued 2026-12-03
**Environment:** isolated local Playwright/API instances with synthetic fixtures; no production writes or paid inference.

## Defects found and corrected

1. **Research wording diverted an editor request away from generation.** `requestGoal` selected the public-web route before recognizing an explicit educational authoring request. A syllabus request to complete the selected course and search for references therefore did not reach the editor/operator pipeline. Educational authoring now wins when the request actually asks to create or revise content; a standalone Internet search still uses the web route. Regression coverage is in `tests/request-goal.test.ts`.
2. **Courseware tried to read sources before checking model readiness.** With no connected provider, the builder could remain in “Reading sources” rather than promptly explaining setup was required. The Course Workspace now checks readiness before starting source reads or generation, refreshes an in-progress server health check, and distinguishes a loading on-device model from a missing provider. The browser test asserts that an unavailable model causes zero `courseware` generation requests and zero syllabus-source read requests, while keeping the recovery alert visible.

The readiness test's stale expected wording was updated to match the current health message (“Connect your own provider key … or use on-device AI”).

3. **Assessment-plan scoring split one assessment across isolated questions.** The Comparator selected the best single statement, so questions that collectively covered a plan could score as missing. Assessment format labels (for example, “A quiz about”) also diluted the content comparison. Coverage now checks the assessment as one draft and strips only a leading generic format label from its intent. A regression covers planned concepts distributed across separate questions.
4. **Small-model activity drafts exceeded the document-section limit.** A live retry returned 10 sections after an earlier too-short response. The mechanical repair now combines overflow sections, retaining every heading and body, before schema validation. A focused test confirms all text survives.
5. **JavaScript assessment prompts did not explicitly prohibit invalid `const` reassignment examples.** A live quiz asked for later values after assigning to a `const`, which stops execution. The assessment prompt now explicitly says to use `let` for reassignment and never mutate a `const`; the strict live gate checks answer-key consistency.
6. **Activity plans were not followed closely enough.** Broad syllabus runs showed generic activities replacing planned tasks. The Writer now receives the complete activity plan and is explicitly told to carry out every named action and deliverable.
7. **A structurally invalid retry could consume the only correction attempt.** A fresh live assessment first had duplicate options, then a key/explanation mismatch. The bounded courseware allowance is now four total attempts; a schema retry preserves the prior semantic correction feedback, and an objective assessment with unresolved key conflicts fails closed instead of being returned as a usable draft.
8. **Assessment plans needed explicit item-by-item adherence.** The assessment Writer now receives the complete normalized intent and must put each named concept, skill and deliverable into question text or response tasks. Regression tests cover the prompt, accumulated retry feedback, and rejection of a key that stays inconsistent.
9. **A truncated provider stream failed the whole part without another request.** The Ollama draft reader treats a stopped or empty stream as `INCOMPLETE_RESPONSE`, and that error escaped the Writer, so a part that merely ran out of output was recorded as failed even though a shorter answer would pass. A truncated or empty stream is now asked again once with a compact-answer instruction before the part is treated as failed; contract and coverage failures still use the existing four-attempt correction path. `tests/ai.test.ts` asserts the single retry and its compact instruction, and the live stored-syllabus run converted a previously truncated week into a completed one.
10. **Repeated choice options produced a vague correction.** The assessment schema rejects options that repeat after trimming case and whitespace, but its message said only “Options must be distinct”, without naming the collision. The Writer now adds the positions of each repeated choice (for example, “Question 1 repeats a choice at positions 1 and 2; make every option different.”) to the correction without echoing generated text. `tests/courseware.test.ts` asserts the named pair reaches the next request.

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

Latest focused rerun after the retry and assessment-plan changes: courseware, courseware-plan, item-edit and provider suites **61 passed, 0 failed**. `npm run typecheck` passed.

After the truncated-stream retry, `tests/ai.test.ts` passed **32/32** including the new single-retry test, and `tests/courseware.test.ts` with `tests/courseware-plan.test.ts` passed **32/32**. `npm run typecheck` passed.

### Browser black-box suites

The first desktop/mobile run had 4 failures among 38 cases: the two courseware-readiness cases and two operator-step cases. It also passed the provider-connection and component-edit suites. Those failures exposed the two routing/readiness defects above.

After the fixes:

- Provider connection UI: **20/20** desktop/mobile cases passed.
- Pulse component edit/generation UI: **10/10** passed before and again after the routing fix.
- Courseware readiness, bounded operator steps, and syllabus drafting: **10/10** passed.
- Across the targeted suites, all **40 distinct desktop/mobile cases** passed after the fixes.

The browser tests use the repository's controlled API/model fixtures. They verify UI routing, failure recovery, scoped edits, preserved neighboring values, draft review/save behavior, and reload; they do not call a real provider.

Final targeted retest: provider connection (20 cases), Pulse component editing (10) and courseware readiness (4) on desktop and mobile. A clean isolated run passed **34/34** in 6.2 minutes. The readiness seed previously discarded active sample syllabi without the saved suspension the lifecycle guard requires; it now suspends them first, matching `workflows.spec.ts`, so desktop and mobile can reseed the shared workspace safely. The earlier **37/38** core run remains historical evidence of that stale fixture, not a product defect.

A wider 46-case selection passed **37/46**. Its eight `outline-courseware.spec.ts` cases do not reach the builder: the instructor `/courseware?course=...` route redirects to the dashboard. A controlled rerun navigated through Home and opened an assigned class, but the current instructor Stream still had no `Week 5 actions` control; the old test expects week-level bulk regeneration, while the current Stream exposes topic-level generation. All eight rerun cases stopped at that obsolete control. Rewrite these tests for the current topic-level workflow before using them as release evidence; neither run is counted as a product-generation failure.

### Build, type, lint, documentation

- `npm run typecheck` — passed.
- `npm run lint` — passed with warnings (React refs/hook dependency and unused `_` parameters); no lint errors.
- `npm run build` — passed. Vite emitted the existing large-chunk advisory.
- `npm run docs:check` — exited successfully but reported that the documentation gate is paused by the owner since 2026-11-14. No screenshots or task guides were recaptured/edited under that pause; this version record preserves the AI-testing progress.
- `git diff --check` — passed.
- Latest `npm run lint` — exited successfully with the repository's existing warnings and no lint errors.

## Live local provider evidence (2026-12-02 to 2026-12-03)

**Environment:** portable Ollama 0.40.19 serving `127.0.0.1:11434`, model `qwen2.5:3b`, `AI_PROVIDER=ollama`, and a dedicated ignored `AI_DATA_DIR` per run. No hosted provider key was present or used. Everything in this section is real inference; the synthetic suites above are not counted here.

### Provider and edit harness

`npm run eval:harness` with label `opencode-qwen25-3b-2026-12-02-retry1` returned `status: "passed"` at `2026-12-02T02:44:10.073Z` (2 min 53 s).

| Stage | Live result |
| --- | --- |
| Operator step | Proposed `programOutcomes` in 24.2 s |
| Persistence | 4 outcomes reloaded from the saved workspace |
| Pulse component edit | Proposed `questions` in 3.1 s with `requiresConfirmation: true` |
| Courseware | 5 planned steps (`lesson-1` to `lesson-3`, `activity`, `assessment`), 1,437 material words, coverage 1.0 over six topic/outcome/activity/assessment items, 3/3 answer keys consistent, 3 items persisted in 143.5 s |

The first attempt hit an `INCOMPLETE_RESPONSE` on `lesson-3`. Replaying the exact request returned 794 tokens with `done_reason: "stop"` and parsed JSON, so the passing run above used the unchanged request on retry. This is a stochastic small-model completion limit, not a transport or credential failure. Do not change provider limits on a single occurrence.

### Strict stepwise live harness

The latest fully passing run used label `qwen25-3b-2026-12-02-qualityfix13`, finished at `2026-12-02T05:15:15.018Z`, against local `qwen2.5:3b` with a fresh ignored harness database and synthetic data. This run followed the complete activity/assessment plan prompts, four-attempt bounded correction, retained feedback after schema errors, and fail-closed answer-key validation.

| Gate | Result |
| --- | --- |
| Provider health | Ready on Ollama |
| Operator generation and persistence | `programOutcomes` generated; all 4 outcomes survived save/reload |
| Pulse component edit | `questions` edited with review confirmation; target and neighboring questions survived save/reload |
| Courseware sequence | All 5 planned steps completed: 3 lessons, activity, assessment |
| Lesson and plan coverage | 1,561 lesson words; all 6 topic/outcome/activity/assessment items covered (coverage 1.0; 106.8 s) |
| Assessment answer keys | 3/3 objective keys consistent with their explanations |
| Courseware persistence | Material, activity and assessment saved and reloaded |

The later strict attempts were preserved rather than overwritten: `...qualityfix10` exposed duplicate options followed by an inconsistent answer key; `...qualityfix11` demonstrated that unresolved keys now fail closed; `...qualityfix12` passed after retry feedback was retained; and `...qualityfix13` passed after the final assessment-plan instruction. Earlier `...qualityfix4` through `...qualityfix7` exposed plan-fit scoring, section limits, split-question coverage and an invalid JavaScript `const` reassignment. Do not count failed labels as passes. The final pass supports this synthetic scenario and model version only; it is not production-scale certification.

### Connection and retrieval smoke

`npm run ai:smoke` passed:

- Health: `ollama/qwen2.5:3b`, embeddings available, local vector database ready.
- RAG: `generated` with 1 cited private passage and 10 graph steps.
- Courseware: valid draft material, activity and assessment after one schema retry (`assessment.questions` arrived with fewer than three items, was repaired, then passed).

The smoke test previously asked “Which workbook is used by …”, which the router correctly answers with a system lookup (`retrieval`). It now asks for a short teaching summary so the test still exercises generation while requiring the synthetic private passage to be cited.

A separate fresh-store run with `AI_DATA_DIR=.data\ai-validation-smoke-qualityfix9` and `AI_SMOKE_COURSEWARE=true` also passed: health reported `ollama/qwen2.5:3b`, RAG generated with 1 cited synthetic passage and 10 graph steps, and stepwise courseware produced material, activity and assessment. The small model's first assessment had an out-of-range answer index; the schema retry corrected it. The smoke script removes its synthetic document in `finally`.

The latest smoke rerun used a fresh `.data\ai-validation-smoke-qualityfix12`: provider health passed, RAG generated with one cited synthetic passage and 10 graph steps, and live courseware generation produced material, activity and assessment after bounded schema retries. The final strict harness (`qualityfix13`) was run after the subsequent assessment-plan prompt change.

### Retrieval and governance evaluations

- `eval:rag` (`qwen2.5:3b`): hybrid+rerank hit@1 **0.879**, hit@3 **0.970**, hit@5 **1.000**, MRR@10 **0.927**; semantic+lexical verification accuracy **0.958**, F1 **0.960**.
- `eval:guardian`: decline detection **36/36** (precision and recall 1.0, zero false alarms). On the 662-row `deepset/prompt-injections` set, recall rose from **0.046** to **0.240** with zero false positives on 399 benign rows; no false alarms on 192 paragraphs from 9 real documents. This is an improvement, not full hostile-input coverage; the small model still misses many held-out injections.

### Courseware quality evaluation

`EVAL_MODEL=qwen2.5:3b EVAL_LABEL=opencode-qwen25-3b-2026-12-02 npm run eval:courseware` exercised the real stored syllabus rows. Results are recorded in `session-generated/2026-10-05-courseware-accuracy/evaluation-data/courseware-opencode-qwen25-3b-2026-12-02.json`.

The first run succeeded on 4 of 6 rows. Two rows ended with the retryable `INCOMPLETE_RESPONSE`. On the successful rows, topic and outcome coverage was **1.000** and mean full coverage was **1.000**. The script originally scored an assessment as zero even when the outline planned none; it now reports only planned activity/assessment steps and trims formatting noise from URLs, so the next label is directly comparable.

A fresh broad run, `EVAL_MODEL=qwen2.5:3b EVAL_LABEL=qwen25-3b-2026-12-02-qualityfix9 npm run eval:courseware`, completed only **2/6** rows. Four rows failed with local incomplete-draft errors or an assessment schema failure. Topic/outcome coverage was 1.000 on the two completed rows, but their activity-fit scores were **0.114** and **0.578**, and 3 invented URLs were detected. No assessments were planned in those two rows. This run is not a pass; the local model has not cleared broad syllabus quality testing, despite the separate strict synthetic harness pass.

After sending the complete activity and assessment plans, `qualityfix12` completed **3/6** rows. Successful rows had topic and outcome coverage **1.000** and mean full coverage **1.000**; activity-plan fit passed the evaluator threshold on **3/3** planned activities. Its only planned assessment scored **0.264**, five of five objective keys agreed with explanations, two of two listed resources were carried, and **2 invented URLs** remained. The other three rows ended with incomplete local drafts.

The final-prompt run `qualityfix13` again completed **3/6** rows. Successful rows retained topic/outcome coverage **1.000** and mean full coverage **1.000**, but mean reported coverage was **0.872**, activity-plan fit passed the threshold on **2/3**, and **2 invented URLs** remained. The dense assessment row failed before assessment scoring, so this run provides no assessment-plan result. These stochastic results do not meet broad quality acceptance; the new instruction has not demonstrated consistent improvement across stored syllabi.

The comparable final run, `EVAL_MODEL=qwen2.5:3b EVAL_LABEL=opencode-qwen25-3b-2026-12-03-final npm run eval:courseware`, completed **3/6** rows and is recorded in `session-generated/2026-10-05-courseware-accuracy/evaluation-data/courseware-opencode-qwen25-3b-2026-12-03-final.json`. Completed rows again had topic and outcome coverage **1.000** and mean full coverage **1.000**, mean reported coverage rose to **0.906**, and activity-plan fit passed on **3/3** planned activities (scores 0.42, 0.36 and 0.40). None of the completed rows planned an assessment, so assessment follow-through was not scored; **2 invented URLs** remained. Three rows failed with a retryable incomplete draft: two missed `activity.sections` on the first attempt and then returned an incomplete retry, while the dense week stopped incomplete. This confirms the plan-scoring change and improved activity fit, but it is still **not** a broad quality pass.

A follow-up run, `EVAL_MODEL=qwen2.5:3b EVAL_LABEL=opencode-qwen25-3b-2026-12-03-compactretry npm run eval:courseware`, tested the new transport retry and is recorded in `session-generated/2026-10-05-courseware-accuracy/evaluation-data/courseware-opencode-qwen25-3b-2026-12-03-compactretry.json`. It again completed **3/6** rows, with topic and outcome coverage **1.000**, mean full coverage **1.000**, mean reported coverage **0.872**, activity-plan fit **3/3**, and **4 invented URLs**. The retry did what it was added for: the dense IT 102 week that previously stopped with an incomplete draft now completed, and a truncated material stream was answered again. The remaining failures are different: one dense week reached the harness's ten-minute per-week limit, one week stopped incomplete, and one assessment exhausted all four attempts because the model kept repeating options. So the retry rescues truncated streams but does not make the small local model broadly reliable, and 3/6 remains the honest stored-syllabus result.

Two focused reruns then tested the named-collision correction on the same dense assessment week, using `EVAL_ONLY="IT 102:7"` and `EVAL_TIMEOUT_MS=900000`. The first run, `opencode-qwen25-3b-2026-12-04-targeted-it102w7`, still failed after all four attempts; the log shows repeated duplicate options on different question positions. A later diagnostic rerun, `opencode-qwen25-3b-2026-12-04-dupdebug`, completed the same week in 340 seconds with **5/5** objective keys consistent, **2/2** resources carried, **0 invented URLs**, activity-plan fit **0.961**, and assessment-plan fit **0.185**. This is **1/1** for a single targeted row, not a broad quality pass; it shows that the position-specific correction can help, while the identical week's earlier failure shows the local model remains stochastic. The diagnostic rerun used temporary console logging, which was removed before commit.

The initial local-model comparison, `EVAL_MODEL=qwen2.5:1.5b EVAL_LABEL=qwen25-1p5b-2026-12-02-followup npm run eval:courseware`, completed **0/6** rows. All six ended with `INCOMPLETE_RESPONSE`; one also produced a complete JSON object with fewer material sections than the schema requires. This run overlapped the browser suite, so resource contention was a confound.

The isolated comparison, `EVAL_MODEL=qwen2.5:1.5b EVAL_LABEL=qwen25-1p5b-2026-12-02-isolated npm run eval:courseware`, also completed **0/6** rows with `INCOMPLETE_RESPONSE`. One attempt returned complete JSON with more than eight material sections and failed the schema check. This confirms that the 1.5B model does not pass the broad evaluation even without concurrent browser work.

## Production deployment (2026-12-03 and 2026-12-04)

The reviewed commit `8b943e4e41e4a56ab81a53a854c503870060b3f0` was pushed to `main` and deployed from that exact remote archive with the project-local school-account sign-in. Vercel reported deployment `dpl_54BH8cEHBFurMS7Htq6JdsZvG24x` as **READY**; it lists `edupulse-prototype.vercel.app` and `edupulse-prototype-bhennys-projects.vercel.app` as aliases. The build log ends with “Deployment checks passed: built assets, API routing, serverless health and public retrieval.” The canonical alias served HTTP 200 for both the site and `/api/ai?action=health` after the deployment became Ready. This verifies the source build and public service, not a connected hosting provider or live inference.

The truncated-stream retry was then committed as `fc3b6a6d230378662ba4bdb9856ee7600e2332d5` and deployed from the same remote archive as `dpl_8kTjTyXoVWYecRQbksG7Mu6GMtzX`, which Vercel reported **READY** with both production aliases. Its build log again ends with the deployment-check pass, and the canonical alias answered HTTP 200 for the site and health endpoint at `2026-12-03T22:52:25Z`. That commit sits on the shared `main` after other agents' `e4de1d53` and `5b9e1e52`, so the deployment covers the whole reviewed remote state, not only this validation branch.

The named-collision correction was committed as `ad3f8b4fe68fb11fd6c39d319a700b2d51dfb951` and deployed from the remote `main` archive as `dpl_8w43ddpcPdD6o6tFbKYKxB4By52v`; Vercel reported **READY** with both production aliases. The linked migration list showed every local migration already applied, so no schema change was needed. The full release gate passed documentation, lint, typecheck, **627/627** native tests, production build and deployment checks.

### Current read-only production health check

At `2026-12-03T22:52:25.685Z`, the public health endpoint returned version `0.4.0`, `provider: "none"`, `model: null`, `ready: false`, and identity `public-guide` / `guest`. The private database reports that sign-in is required. CSP and `nosniff` headers were present. No production generation, account change or provider mutation was attempted. The payload still advertises `generationAttempts: 2`, but that value is a static pipeline description, not a build marker; the deployed courseware graph uses its own four-attempt internal budget. This deployment therefore carries the validation fixes, while production provider inference remains unverified.

## Prompt and contract changes made from live evidence

The live runs found correctness gaps that the synthetic suites did not expose, all fixed with regression coverage:

1. **A rewrite could drop unchanged fields.** `applyDirect`/the item-edit contract now accepts a partial rewrite and carries every omitted field from the current item, instead of rejecting the model output or blanking neighbors. Tests cover partial rewrites, ignored positional metadata and a repaired no-op.
2. **Assessment format words leaked into learning content.** `coursewarePlan` now strips the format prefix (“multiple choice quiz about…”) via `assessmentIntent`, so the assessment prompt contains the subject, not the delivery format. The true/false and multiple-choice tests assert both the format and the cleaned subject.
3. **A verb later in the sentence could outrank the actual command.** `parseFrame` selects the earliest command verb instead of the first array entry, so “add one and place it after question 2” stays an add. The full request-frame and operator suites pass.
4. **Assessment coverage could miss concepts distributed across questions.** The planned format is separated from content intent, and the complete generated assessment is compared against that intent rather than scoring each question in isolation.
5. **Overlong activity output could fail schema validation.** Excess sections are combined, preserving all headings and body text instead of dropping content.
6. **A JavaScript question could ask for output after an invalid `const` reassignment.** The Writer now explicitly avoids mutating `const` in executable examples, and the assessment answer-key regression asserts the rule is present in the prompt.
7. **Stored-syllabus activity fit was inconsistent.** The complete normalized activity plan is sent on every attempt, and the prompt requires each named action and deliverable rather than a generic replacement.
8. **An invalid assessment retry could discard the prior correction or return a wrong key.** The graph now keeps previous semantic feedback when a retry also fails schema validation, allows at most four attempts, and returns an explicit failure if an objective answer key still conflicts with its explanation.
9. **Assessment prompts did not require all planned skills to appear in the generated tasks.** The assessment writer now explicitly matches each planned concept, skill and deliverable in the question text or response task.

The connected model was also conditioned through prompts and validation rather than weight training: the writer requires “3 to 5, never fewer than 3” questions, exactly one correct answer, a complete answer key, the exact question topic, and valid JavaScript reassignment examples; validation retries with contract feedback up to the four-attempt bound, then fails closed.

## Model quality status

The local model passes the functional gates above, but quality is **not certified** at production scale. Remaining evidence limits:

- `qwen2.5:3b` can stop a long courseware step early (`INCOMPLETE_RESPONSE`); replay succeeded. Retry first; only change transport limits if failures repeat across requests.
- The strict harness enforces complete topic/outcome/plan coverage, answer-key agreement, and persistence for its synthetic scenario. `eval-courseware.ts` still reports comparative metrics over stored syllabus rows rather than a production acceptance certification.
- The four-attempt bound is a recovery allowance, not a quality guarantee. A retry that remains incomplete or has a contradictory objective answer key fails explicitly and preserves prior courseware.
- The final broad evaluation remained at 3/6. The latest `2026-12-03` label raised mean reported coverage to 0.906 and passed activity-plan fit on 3/3 planned activities, but completed no planned assessment row and still invented two URLs. Do not claim the broader generator passes.
- Two browser specs previously failed because their workspace seed discarded active sample syllabi without the saved suspension that the lifecycle guard requires. The readiness spec now suspends before replacing, matching `workflows.spec.ts`; the combined targeted desktop/mobile run then passed 34/34.
- The only other installed model, `qwen2.5:1.5b`, completed 0/6 in the isolated rerun. No higher-capacity local model or hosted provider key was available for further quality validation.
- The legacy outline browser test opens `/courseware?course=...`, which redirects instructors to Home. Navigating to the assigned class still leaves its expected week-level bulk action absent from the current Stream. Rewrite the test to exercise topic-level generation before treating those cases as release evidence.
- Injection recall is 0.240, not 1.0. The rule-based decline path is complete, but a small local model is not a substitute for a hosted guard model.
- No production browser was signed in, so no production account or provider mutation was tested.
- No model weights were fine-tuned. “Tuning” in this record means prompts, schemas, routing and validation rules changed from recorded evidence.

## Continuation steps

1. Use a local test account and a dedicated synthetic workspace. The validated setup is the portable Ollama 0.40.19 install under `%LOCALAPPDATA%\Programs\Ollama`, serving `127.0.0.1:11434` with `qwen2.5:3b` and `qwen2.5:1.5b`. Keep credentials in ignored local configuration; never put them in test evidence or source control. Keep `AI_API_URL` blank for the local-handler smoke path.
2. For the Ollama harness, confirm the service and model are available, then use a fresh label and data directory so concurrent runs do not overwrite each other:

   ```powershell
   Set-Location .\edupulse-app
   $env:AI_PROVIDER = 'ollama'
   $env:AI_DATA_DIR = '.data\ai-validation-harness-<run>'
   $env:OLLAMA_BASE_URL = 'http://127.0.0.1:11434'
   $env:OLLAMA_MODEL = 'qwen2.5:3b'
   $env:HARNESS_LABEL = '<run>'
   $env:HARNESS_COURSEWARE = 'true'
   npm run eval:harness
   ```

   The harness rejects Vercel execution, requires `AI_DATA_DIR` to contain `harness`, uses synthetic syllabus data, and exercises a local generation/save/reload path. It writes `.data/harness-evidence/<HARNESS_LABEL>.json` plus `-generations.json`. Its optional courseware run also writes only to that isolated local workspace.
3. For the broader syllabus/courseware evaluation, use a higher-capacity authorized local or hosted model when available and a **new** label so earlier evidence is not overwritten. The installed 1.5B model already failed 0/6; the 3B model has repeated incomplete rows:

   ```powershell
   $env:EVAL_MODEL = '<available-model>'
   $env:EVAL_LABEL = 'after-2026-12-02-<model-and-prompt-revision>'
   npm run eval:courseware
   ```

   Review its topic/outcome coverage, activity/assessment fit, answer-key consistency, source carryover, and invented URLs. Set acceptance thresholds before calling the result a quality pass. This script writes generated evaluation data under `feature-documentation/session-generated/2026-10-05-courseware-accuracy/evaluation-data/`. For a focused rerun, set `EVAL_ONLY` to comma-separated `course:week` rows (for example `IT 102:7,WMAD 303-1:7`); set `EVAL_TIMEOUT_MS` above the default `600000` when a dense week is expected to need longer than ten minutes for its parts.
4. Run `npm run ai:smoke` only with a configured local provider and the local API route. It adds a random synthetic source to the local workspace and removes it in `finally`; inspect the script before any rerun if cleanup evidence is missing.
5. Test component edits separately with a synthetic course: request one field, then a section, then the whole outline; confirm that only the requested scope changes, manually changed content is not overwritten, an instructor reviews/saves the draft, and the saved values survive reload. Capture the model, prompt revision, duration, failures, and output checks without recording provider credentials or real learner data.
6. If a repeatable failure appears, add a focused regression test first. Change prompts/contracts only against recorded evidence, rerun the affected unit and desktop/mobile browser suites, and append results here. Keep the System Manual and its screenshots in step with the affected screens in the same commit; the documentation policy is enforced again.
