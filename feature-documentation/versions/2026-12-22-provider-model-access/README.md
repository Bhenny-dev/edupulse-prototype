# Provider price labels and generation access — 22 December 2026

Provider catalogues can list models that a saved key cannot use or whose quota is exhausted. This update makes price hints and access status separate in Settings, Pulse and courseware recovery.

## Integrated changes

- Added model pricing hints for Gemini free-tier IDs, OpenRouter free variants and zero-priced routes, Hugging Face limited credits, Groq plan limits, Nous Portal pricing, and provider API pricing.
- Added a selected-model status in Pulse. **Not tested** means the catalogue and saved connection have not made a generation request. **Test selected model** sends one short request and records a time-bound success.
- Routed provider and model failures from Pulse and instructor courseware to AI settings while preserving the open draft and completed courseware parts.
- Mapped Gemini provider HTTP status and model errors to safe authentication, credit, quota, compatibility, prompt-size and availability messages. Failure details returned by the provider are not exposed to the browser.
- Added synthetic UI coverage for the model picker, Hermes price labels and courseware recovery; refreshed the affected manual and walkthrough captures.

Price hints do not prove that a user's key can call a model, what credits remain, or future availability. A real selected-model test is the account-specific access check and uses provider quota or credits. No database migration or provider credential was changed.

See [validation results](validation/results.md), [Manual 8](../../system-manual/08-ai-connections/README.md), [Manual 17](../../system-manual/17-pulse-navigation-and-provider-recovery/README.md) and the [backend provider notes](../../backend-system/README.md#provider-pricing-hints-and-access-checks).
