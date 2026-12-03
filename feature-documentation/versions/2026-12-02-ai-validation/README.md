# EduPulse AI integration validation

**Status:** fresh live local Ollama runs pass provider health, cited retrieval, operator generation and save/reload, Pulse component editing, and the strict five-step courseware harness. The final strict run also passes after assessment-plan prompt and retry fixes. A truncated or empty provider stream is now asked again once in fewer words before a part is failed. The broader stored-syllabus evaluation remains uncertified (3/6 rows in each of the last three runs); do not treat the synthetic harness pass as broad quality certification.

The changes and evidence in this continuation were pushed to `main` as `8b943e4e` and deployed to production on 2026-12-03. The truncated-stream retry followed as `fc3b6a6d` and is also deployed and Ready. The live inference evidence itself remains local and synthetic; the deployment verifies the source build and public service, not hosted provider inference.

This record is a continuation point for testing provider setup, courseware generation, and Pulse component edits. It distinguishes simulated provider/model responses from actual inference; a green fixture test is not evidence that a provider key, quota, network route, or model is working. The live run used a local Ollama model, not a hosted key.

## Scope

- Provider setup, model discovery, verification, and failure recovery.
- Courseware generation readiness and syllabus drafting.
- Pulse edits scoped to a field or section, including review, neighboring-field preservation, and save/reload.
- Safe continuation into a local Ollama or authorized local-account evaluation.

The code fixes found by the tests are described in [validation/results.md](validation/results.md). Feature behavior is documented in [System Manual 3](../../system-manual/03-courseware-generation-and-review/README.md), [System Manual 8](../../system-manual/08-ai-connections/README.md), [System Manual 14](../../system-manual/14-pulse-and-outline-workspace/README.md), and [ADR-004](../../backend-system/decisions/004-account-provider-retention.md).

## Important limits

- No hosted provider key was configured or used. The live run used a portable Ollama server at `127.0.0.1:11434` with `qwen2.5:3b` (and `qwen2.5:1.5b` installed for comparison).
- The production browser had no signed-in account. No production generation, account mutation, or provider change was attempted.
- Commit `8b943e4e` was deployed as `dpl_54BH8cEHBFurMS7Htq6JdsZvG24x`, and `fc3b6a6d` as `dpl_8kTjTyXoVWYecRQbksG7Mu6GMtzX`; both are Ready on `edupulse-prototype.vercel.app`. The deployment builds passed their serverless health and public-retrieval checks. The latest read-only health response still reports `provider: none`, `ready: false`, and guest identity, so no production provider connection or inference was tested.
- Provider, model, and browser proposals in the synthetic suites are fixtures. The separate live harness, smoke test and evaluations are identified as such in [validation/results.md](validation/results.md).
- The live model is not certified for quality at production scale. `qwen2.5:3b` occasionally ends a long courseware step with `INCOMPLETE_RESPONSE`; the same request succeeds on replay. Retry before treating one failure as a provider regression.
- The separate broad stored-syllabus evaluation is still uncertified: the latest `qwen2.5:3b` label completed 3/6 rows with repeated incomplete drafts and two invented URLs, though topic/outcome coverage stayed 1.000 and activity-plan fit passed 3/3. `qwen2.5:1.5b` completed 0/6 even in an isolated rerun. See [validation/results.md](validation/results.md).
- Latest strict synthetic end-to-end harness pass: `qwen25-3b-2026-12-02-qualityfix13`; earlier failed and passing labels remain preserved in [validation/results.md](validation/results.md).
- Final targeted desktop/mobile browser run passed provider setup (20), Pulse component edits (10) and courseware readiness (4): **34/34** in a clean isolated data directory. The readiness seed now suspends active sample syllabi before replacing them, as the lifecycle guard requires, so both viewports can share the workspace. The legacy outline-generation browser tests still expect a week-level bulk action absent from the current instructor Stream; after navigating through Home, all eight cases stopped at that obsolete control. Rewrite these tests for the current topic-level generation flow before treating them as release evidence.
- No model weights were fine-tuned. "Tuning" here means evidence-led adjustment of EduPulse prompts, schemas, routing, and validation rules.

Read [validation/results.md](validation/results.md) before resuming so later runs can be compared without overwriting earlier evidence.
