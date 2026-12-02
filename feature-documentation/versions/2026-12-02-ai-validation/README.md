# EduPulse AI integration validation

**Status:** synthetic unit and browser coverage passes after two defects were fixed. Live-provider inference and model-quality evaluation remain blocked until an authorized local provider is available.

This record is a continuation point for testing provider setup, courseware generation, and Pulse component edits. It distinguishes simulated provider/model responses from actual inference; a green fixture test is not evidence that a provider key, quota, network route, or model is working.

## Scope

- Provider setup, model discovery, verification, and failure recovery.
- Courseware generation readiness and syllabus drafting.
- Pulse edits scoped to a field or section, including review, neighboring-field preservation, and save/reload.
- Safe continuation into a local Ollama or authorized local-account evaluation.

The code fixes found by the tests are described in [validation/results.md](validation/results.md). Feature behavior is documented in [System Manual 3](../../system-manual/03-courseware-generation-and-review/README.md), [System Manual 8](../../system-manual/08-ai-connections/README.md), [System Manual 14](../../system-manual/14-pulse-and-outline-workspace/README.md), and [ADR-004](../../backend-system/decisions/004-account-provider-retention.md).

## Important limits

- No provider/model/key variables were configured in `.env.local`; the presence-only check did not print their values.
- Ollama was not installed or listening on `127.0.0.1:11434`.
- The production browser had no signed-in account. No production generation, account mutation, or provider change was attempted.
- Provider, model, and browser proposals in the passing tests are synthetic. Do not describe this run as live inference or as a quality certification.
- No model weights were fine-tuned. “Tuning” here means future evidence-led adjustment of EduPulse prompts, schemas, routing, and validation rules.

Read [validation/results.md](validation/results.md) before resuming so later runs can be compared without overwriting earlier evidence.
