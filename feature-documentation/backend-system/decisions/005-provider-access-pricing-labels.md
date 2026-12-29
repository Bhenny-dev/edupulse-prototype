# ADR-005: Provider access and pricing labels

**Status:** Accepted, 23 December 2026
**Scope:** Hosted model catalogues, account-specific tests, Pulse and educational generation

## Context

EduPulse supports multiple hosted inference APIs. A returned model list or a provider's `$0` token price does not establish that an account is eligible, has quota, or can invoke that model. The owner asked to scan for additional no-cost APIs and to make the distinction clear enough to diagnose model-selection and generation failures.

## Decision

- Label the model's documented access path separately from the user's account-specific access: free tier, capped plan, `$0` catalogue route, temporary promotion, paid API pricing, or unknown pricing.
- State the quota or eligibility condition alongside free labels where the provider documents it.
- Treat **Check now** in a saved key's menu (`Optional generation check` until T28.8 of G28) as the live, account-specific check. It sends one generation request and consumes the provider's quota or credits. A successful test does not guarantee later availability.
- Keep provider errors actionable and private. Preserve the selected prompt/draft and route recognized provider/model errors to AI settings. Never switch to a paid model or another provider silently.
- Keep Cohere trial access explicitly marked **evaluation only**. Its trial keys are free and limited, but are not suitable for production course delivery. A paid production key is required for live service.
- Use hosted providers only. Provider expansion does not restore on-device inference.

## Current provider inventory

| Provider | Documented no-cost path | Limits or status |
| --- | --- | --- |
| Google Gemini | Selected Flash models on eligible Free-tier projects | Project/model quotas apply. Google's Free tier may use prompts and responses to improve its products; check school data policy before sending protected course or student content. Grounding may cost separately. |
| Groq | `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and `qwen/qwen3.8-27b` are the supported text-generation models EduPulse lists under Free plan limits | Per-model request and token limits apply at organization level. Audio and moderation entries from Groq's Free-plan table are excluded from EduPulse generation options; other supported catalog models are marked **Paid API or enterprise access**. |
| OpenRouter | `:free` variants and `openrouter/free` | Current Free plan limit is 20 RPM and 50 free-model requests/day; the cap rises to 1,000/day after $10 in credits. `openrouter/free` selects among available free models. Other `$0` models may require funded access. |
| Cohere | Trial chat models | 20 requests/minute and 1,000 calls/month; evaluation and proof-of-concept use only. |
| Cerebras | One-time $5 trial after adding a verified payment method; paid API after the trial | Credit expires after 30 days and does not renew. Trial is for evaluation, not production. |
| Public AI | New accounts get one-time $2 starter credit for paid-per-token models | Credit does not recur. Models show catalog input/output rates. Public AI terms say it lacks data-processing agreements and advises against sensitive data. |
| NVIDIA NIM | Free hosted API access through the NVIDIA Developer Program | Prototyping, research, development and testing only. NVIDIA says production services serving real users require an AI Enterprise license. Model access and rate limits vary; use synthetic data only. |
| SambaNova | `gpt-oss-120b` and `gemma-4-31B-it` on its no-payment Free Tier | 20 requests/day per model and 200,000 tokens/day. SambaCloud models are for evaluation/experimentation, not production use. |
| Cloudflare Workers AI | Text models outside the documented paid-only list | Shared 10,000 neurons/account/day allocation; paid-only models are labelled. |
| Nous Portal | Models marked `:free` | Portal account and rate limits apply. |
| Hugging Face Inference | A live provider route may currently be listed at `$0` | Free accounts have no included monthly Inference Providers credits. **Potential $0 route** appears only when a live route is listed at $0; default routing can still choose a paid provider. |
| OpenAI API | None documented for the direct API | API usage is billed. |
| Anthropic API | None documented for the direct API | API usage is billed. |
| DeepSeek API | None documented for the direct API | API usage is billed. |

Do not add an API to the recurring free-model list unless current official documentation supports the claim. Mistral's Free mode does not include API calls. Alibaba Cloud Model Studio's new-user free quota is limited to eligible models in China (Beijing), requires identity verification, expires after 90 days, and can convert to paid usage after exhaustion unless **Free Quota Only** is enabled; the Singapore region has no such quota. It is not a no-cost option for the school's nearby Singapore-region route. Cerebras and Public AI are enabled as clearly labelled temporary-credit options: Cerebras requires a verified payment method and its $5 credit expires after 30 days; Public AI provides a one-time $2 starter balance for its paid-per-token models. Neither is a recurring free tier. NVIDIA NIM is enabled as a free developer preview, explicitly restricted to testing and evaluation; it must not be presented as production access. AI Singapore's SEA-LION endpoint remains excluded because it is rate-limited for proof-of-concept use. SiliconFlow documents a $1 credit and temporary launch promotions. Those do not provide a verified recurring free production path.

## Provider-pricing recheck ?  25 December 2026

The official Cloudflare pricing page still lists 10,000 free neurons per account/day and identifies the paid-plan model set reflected in the implementation, including `@cf/deepseek-ai/deepseek-v4.1-flash-1214`. The official Mistral usage page says Free mode includes no API usage; Cerebras describes its $5 trial as requiring a verified payment method and expiring after 30 days. Public AI's current API docs confirm a one-time $2 starter balance and priced model routes. Its terms say no data-processing agreements are available, requests may be sent to independent model providers, and sensitive data should not be sent. The Public AI API schema lists chat-completion fields but does not document response_format; EduPulse therefore uses prompt-constrained JSON and validates structured outputs. NVIDIA's FAQ confirms free Developer Program access to hosted NIM endpoints for development and testing, and requires NVIDIA AI Enterprise licensing for production. Its model catalog is loaded from `/v1/models`; account-specific inference is verified only through the explicit test, and accepted HTTP 202 completions are polled at the provider's documented status endpoint.

The Hugging Face pricing page currently lists no included monthly Inference Providers credits for Free users; paid plans include credits under their stated terms. A model may still expose a live route marked $0, but that does not establish account eligibility or make the default router select that route. Groq's current Free Plan Limits table includes safety and audio endpoints as well as the three chat-generation models exposed by EduPulse; the app filters audio and moderation models from its generation list. Alibaba Cloud Model Studio's current docs limit new-user free quotas to eligible China (Beijing) models. They require identity verification, expire after 90 days, and may bill automatically when exhausted unless **Free Quota Only** is enabled. The Singapore regional docs state that Singapore has no new-user free quota.

## Verification

Provider catalogue, native request/response and migration tests cover the server path. Browser checks cover settings labels, Pulse model selection, model-test status and mobile layout. Screenshot captures are synthetic and do not prove live provider account access. Current sources include Google AI Studio [pricing](https://aistudio.google.com/docs/pricing), Groq [rate limits](https://console.groq.com/docs/rate-limits), OpenRouter's [free models](https://openrouter.ai/collections/free-models) and [rate limits](https://openrouter.ai/docs/api_reference/limits), Hugging Face [pricing](https://huggingface.co/docs/inference-providers/en/pricing), Cohere [trial limits](https://docs.cohere.com/v2/docs/rate-limits), SambaNova [rate limits](https://docs.sambanova.ai/docs/en/models/rate-limits), and Cloudflare [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), Public AI [API docs](https://platform.publicai.co/docs), [API schema](https://platform.publicai.co/api/~schemas) and [Terms and Privacy](https://publicai.co/tc). Additional official checks include Cerebras [rate limits and trial terms](https://inference-docs.cerebras.ai/support/rate-limits), Mistral [usage limits](https://docs.mistral.ai/admin/billing-usage/usage-limits/), NVIDIA's [NIM API Catalog FAQ](https://docs.api.nvidia.com/nim/docs/product), [LLM API](https://docs.api.nvidia.com/nim/reference/llm-apis) and [status polling](https://docs.api.nvidia.com/nim/reference/qwen-qwen3-5-122b-a10b-statuspolling), and AI Singapore's [SEA-LION API guidance](https://sea-lion.ai/try-sea-lion/). See [provider manual](../../system-manual/08-ai-connections/README.md), [backend implementation](../README.md#provider-pricing-hints-and-access-checks) and [release validation](../../versions/2026-12-23-provider-free-access/validation/results.md).
