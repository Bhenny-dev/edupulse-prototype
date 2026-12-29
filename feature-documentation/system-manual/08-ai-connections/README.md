# 8 - Connect educational generation

**Who:** every account: each admin, instructor and student connects a separate key of their own · **Where:** Settings → *AI & Knowledge* · Requirements FR-SET (as corrected 2026-09-16), NFR-AI-01/02, FR-RAG-05/06.

## What needs a connection

Ordinary Pulse greetings, application navigation and authorized record/content searches are system chat. They do not use a connected generation model as a fallback when no match is found. Connect a hosted provider for explicit educational drafting/revision. Local generative models are no longer supported. A saved connection never authorizes a record, approval or publication.

See [the current system-first chat and source dialog](../44-instructor-course-workspace/README.md#use-pulse-as-system-chat). In a selected Instructor course, manual teaching text, files, links, assessment authoring and source reading remain available without asking a generation model.

## Check the pipeline

On browser reload, connection health checks wait until the signed-in account and any selected admin person view have been verified. Restoration retains the current page and does not run generation or a model test. The provider connection still belongs to the actual signed-in account. See the [restoration and retry screens](../23-account-support-and-pulse-context/README.md#reload-the-selected-account-without-returning-to-dashboard); an unavailable verification step offers retry before the requested view and its connection controls reopen. The selected provider catalog syncs when Settings opens. A temporary catalog failure keeps the saved credential, model choice and last-known catalog and shows a recovery message.

**Agentic RAG pipeline** shows the hosted generation connection, PostgreSQL full-text/keyword search and the document sandbox. It does not run local OCR, embedding, reranking or generation models. The nine named agents start with the Guardian, which checks appropriate use before the others work. **Agent activity** shows the latest run for your signed-in account; it does not mark agents as operational just because a provider is connected. Agents that did not take part are labelled **Not in last run**. This account record contains agent names, result, step count and timing, not prompts, answers, credentials or source text. The System Admin console has its separately authorized school-wide aggregate ([System Walkthrough 07](../../system-walkthrough/07-system-admin/README.md)). Service status updates on page open and every minute while the page is visible; **Pipeline diagnostics** contains a manual refresh. Private Source Library status reads the signed-in account's document count. In Switch View, the connection and library count still belong to the signed-in administrator.

The pipeline reports hosted generation separately from deterministic document extraction and keyword search. Catalog discovery does not claim that a listed model can generate for your account or that quota is available. A real generation check remains optional. Synthetic credential UI captures below are labelled separately.

Ordinary academic startup leaves provider health idle. Opening Pulse, AI Settings or the courseware generation workspace checks the saved connection. Health refreshes use the last-known catalog. Opening Settings or choosing **Synchronize model list** refreshes the catalog. These reads do not send a generation request.

![Pipeline status](01-pipeline-status.png)

## Connect a provider

Use the **AI provider** selector or expand **Browse providers and access plans** for provider cards. Paste a key to start validation and catalog discovery; the main connection view shows the selected model and sync time. **Advanced settings and diagnostics** contains model overrides, catalog sync, Claude workspace tools, key replacement, optional generation check and disconnect. OpenRouter's authorized callback syncs its catalog automatically. During a temporary provider outage, Settings keeps the saved credential and last-known catalog so you can retry later.

1. In **Pulse AI connection**, open **AI provider**. The provider name gives an initial access hint. Check the selected model’s label for its current route or plan, then check the provider account before generating.
2. Paste your provider API key or token. EduPulse validates its format, securely requests a model catalog, saves the key encrypted to your account and selects a compatible default automatically. It does not send a test generation during setup. The pasted key stays only in the temporary input while that request runs; it is not written to browser storage. Cloudflare also needs the 32-character **Cloudflare account ID**; paste its token, enter the account ID and the connection finishes automatically. The credential is encrypted in your signed-in account database and never returned to application JavaScript. Without a saved connection, the form opens on Gemini and its free tier is clearly labelled. Selecting a saved provider restores it and synchronizes its model list.
3. The connected card shows the number of listed text models, the selected default and the last successful catalog sync. Catalog listing does not prove generation access or quota. The Nous Portal catalog is public and cannot verify a key; its card says **Catalog loaded · key unverified**. Current access notes:

| Provider | No-cost API path | Account and quota conditions |
| --- | --- | --- |
| Google Gemini | `gemini-3.5-flash-lite` and `gemini-3.8-flash` currently list standard text input/output at $0 | Free-tier project eligibility and per-model limits apply. Google's Free tier may use prompts and responses to improve its products; check school data policy before sending protected course or student content. Grounding tools may have separate pricing and availability. |
| Groq | `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and `qwen/qwen3.8-27b` are the supported text-generation models EduPulse lists under Free plan limits | Per-model request/token caps apply at organization level. Audio and moderation entries are excluded from EduPulse generation options; other supported catalogued models are labelled **Paid API or enterprise access**. Check the current Limits page. |
| OpenRouter | `:free` variants and the selectable `openrouter/free` router | The current Free plan cap is 20 requests/minute and 50 free-model requests/day; it rises to 1,000/day after at least $10 in credits. The router chooses an available free model; it does not fall back to a paid model. A negative account balance or an API-key limit can still block free models. Other $0 catalogue routes may need funded access. |
| Cohere | Trial keys can use listed chat models for free | Chat trial currently allows 20 requests/minute and 1,000 calls/month. Trial keys are for evaluation and proof-of-concept use, not live production delivery. Use a paid production key for live course use. |
| Cerebras | One-time $5 trial credits for new accounts; paid API after trial | A valid payment method is required. Credits expire after 30 days and do not renew. The trial is for development and evaluation; continuing use requires purchased credits. |
| SambaNova | `gpt-oss-120b` and `gemma-4-31B-it` | Free Tier applies with no payment method linked; each model has 20 requests/day and 200,000 tokens/day. All SambaCloud models are previews for evaluation and experimentation, not production use. |
| Cloudflare Workers AI | Models not listed as paid-only can use the shared free allocation | 10,000 neurons/account/day, resetting at 00:00 UTC. The model-specific paid list is marked **Paid plan required**. Workers Paid bills usage above the free allocation. |
| Nous Portal (Hermes) | Catalogue entries marked `:free` | Portal account access and rate limits apply. A different $0 model price does not guarantee free account access. |
| Hugging Face Inference | Some live provider routes may be listed at $0; Free accounts have no included monthly Inference Providers credits | Account access can vary and default routing can still choose a paid provider. Additional usage requires purchased credits or an eligible paid plan; custom provider keys are billed by that provider. |
| Public AI | New accounts get a one-time $2 starter balance; models have listed paid token rates | The credit does not renew. Calls can be routed to independent model providers. Public AI states that it has no data-processing agreements and advises against sending sensitive data. |
| NVIDIA NIM | Hosted API endpoints through the free NVIDIA Developer Program | Development, research, prototyping and testing only. NVIDIA says production services serving real users require an AI Enterprise license. Model access and rate limits vary; use synthetic data only. |
| OpenAI, Claude, DeepSeek | No free API tier is listed for these direct API connections | API pricing and account limits apply. A consumer chat subscription does not pay for API calls. |

SambaNova’s two free models have a limit of 20 requests per day per model, and all SambaCloud models are marked preview for evaluation only. Cloudflare applies its daily allocation across models; its current paid-only model list is reflected in each model label. Check provider access and quotas before larger requests. A listed model can still be inaccessible to your key or out of quota.

OpenRouter also includes a **Free Models Router** (`openrouter/free`) in the model list. Select it to let OpenRouter choose an available free model for each request. EduPulse does not add a paid fallback to this route. Its free-model request cap still applies; a busy or unavailable free route can fail. Individual `:free` variants remain available when listed.

![OpenRouter free model router and free variant labels](20-openrouter-free-model-router.png)

The scan also checked Mistral, Alibaba Cloud Model Studio, Cerebras, Public AI, NVIDIA NIM, AI Singapore's SEA-LION API and SiliconFlow. Mistral Free mode has no API usage. Alibaba's new-user free quota applies only to eligible models in the China (Beijing) region, requires identity verification, expires after 90 days and can convert to paid usage after exhaustion unless **Free Quota Only** is enabled; its Singapore region does not have this new-user quota, so it is not offered as a no-cost option here. Cerebras offers a one-time $5 trial after a verified payment method and expires after 30 days. Public AI gives new accounts a one-time $2 starter balance for its paid-per-token models. These are temporary credits, not recurring free-model access. NVIDIA NIM is connected as a free developer preview for prototyping, testing and evaluation; its developer access is not licensed for production. SEA-LION is rate-limited for proof-of-concept use. SiliconFlow documents limited launch promotions and a $1 credit, not a continuing free model plan.

![Groq free-plan caps and the selected model's account-specific limits](17-groq-free-plan-access.png)

![Hugging Face's potential zero-price route, monthly free-account credit and paid-routing warning](18-huggingface-temporary-route.png)

![Nous Portal model pricing labels distinguish a zero-priced route from account access](14-hermes-model-prices.png)

The following captures use synthetic catalog and provider responses. They show the SambaNova free request limit and Cloudflare's account ID, daily allocation and paid-model warning; they do not establish live access.

![SambaNova free-tier request limit and listed model](15-sambanova-free-tier.png)

![Cloudflare account ID, shared daily allocation and paid-plan model label](16-cloudflare-daily-allocation.png)

Cohere appears as **Cohere · free trial (evaluation only)**. Its chat model list is discovered from the Cohere API, and a model test sends one real request. The capture below uses synthetic responses. It documents the trial cap and production boundary, not live Cohere access.

![Cohere trial access is labelled for evaluation only, with request and monthly limits](19-cohere-free-trial-evaluation-only.png)

Cerebras is available through its own API. Its new-account credit needs a verified payment method, expires after 30 days and does not recur. The trial is for development and evaluation; the paid API remains available with purchased credits. The capture below uses synthetic responses.

![Cerebras one-time trial credit and paid API distinction](21-cerebras-one-time-trial.png)

Public AI's $2 starter balance applies to models with listed per-token prices. The API docs do not define a structured JSON response mode, so EduPulse asks for JSON in the prompt and validates the reply. Public AI says requests may be routed to independent model providers, has no data-processing agreements and advises against sending sensitive data. Connect it only when the school's data policy permits the request content. This capture uses synthetic responses.

![Public AI starter balance, listed model prices and privacy boundary](22-publicai-starter-credit.png)

NVIDIA NIM appears in the provider list as a free developer preview. Its hosted catalog is loaded from NVIDIA, and accepted inference requests are polled until they finish or time out. The Developer Program is for development, research and evaluation; do not use its free endpoints for live school services or real student data. The capture uses a synthetic key and response.

![NVIDIA NIM developer preview and production-use restriction](23-nvidia-developer-preview.png)

Provider pricing and limits can change. Check [Google AI Studio pricing](https://aistudio.google.com/docs/pricing) and [rate limits](https://aistudio.google.com/docs/rate-limits), [Groq rate limits](https://console.groq.com/docs/rate-limits), [OpenRouter free models](https://openrouter.ai/collections/free-models), [Cohere trial key limits](https://docs.cohere.com/v2/docs/rate-limits), [SambaNova rate limits](https://docs.sambanova.ai/docs/en/models/rate-limits), [Cloudflare Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Hugging Face Inference pricing](https://huggingface.co/docs/inference-providers/en/pricing), Cerebras [trial limits](https://inference-docs.cerebras.ai/support/rate-limits) and [pricing](https://www.cerebras.ai/pricing), Alibaba [new-user free quotas](https://help.aliyun.com/en/model-studio/new-free-quota) and [regional access](https://help.aliyun.com/en/model-studio/regions/), Public AI [API and starter credit](https://platform.publicai.co/docs), [API endpoint schema](https://platform.publicai.co/api/~schemas) and [Terms and Privacy](https://publicai.co/tc). For NVIDIA, see the [NIM Developer Program and production limits](https://docs.api.nvidia.com/nim/docs/product), [hosted LLM API reference](https://docs.api.nvidia.com/nim/reference/llm-apis), and [model status polling](https://docs.api.nvidia.com/nim/reference/qwen-qwen3-5-122b-a10b-statuspolling).

All 14 selectable API providers have a card and short access label inside **Browse providers and access plans**. The grid includes Groq, Hugging Face Inference, Cerebras, Public AI and NVIDIA NIM. The **AI provider** selector and returned catalog show model pricing hints. OpenRouter starts browser authorization. The account and provider pricing notes above still apply. Cloudflare also needs its account ID; Claude workspace controls are in Advanced settings. EduPulse does not select a billing workspace automatically. The Knowledge library panel is not part of settings; existing private sources remain available to Pulse.

After a successful save, **Saved provider credential** shows a fixed masked indicator. The key remains encrypted in the account database; it is not repopulated into an editable field. Reopening the same account restores the active provider and saved indicator. Each provider retains its own selected model; selecting another saved provider automatically restores its connection and model list. **Sign Out** clears the device session; **Disconnect provider** in **Advanced settings and diagnostics** removes that saved credential without selecting another. Manual model selection, catalog sync, key replacement, optional generation check and disconnect are grouped under **Advanced settings and diagnostics**. The returned catalog and price hint do not prove access or quota; pipeline status keeps generation untested until a real generation succeeds.

Ask Pulse a direct question such as **Are you connected with Gemini?** It checks the saved connection for the signed-in account and reports whether Gemini is saved, active and generation-tested. If the model has not been tested, Pulse directs you to **Optional generation check**. The reply uses System Search and does not make a Gemini request or use provider quota. In a System Admin support view, this connection check still reads the signed-in Admin's own provider account.

This illustration uses synthetic account and connection status; it does not verify live Gemini access.

![Pulse reports a saved active Gemini connection that has not been generation-tested](14-pulse-connection-status.png)

![Saved provider credential and active model](04-saved-provider-credential.png)

Open **Advanced settings and diagnostics**, choose **Manually select a model** if needed, then choose **Optional generation check** only when you want a live check that uses provider quota. A successful reply records **Last successful generation** and changes the pipeline badge to **Generation verified**. It confirms that the selected model answered for this connection at that time; it cannot guarantee later availability or remaining quota. Switching models, changing workspace or replacing the key clears prior verification. **Synchronize model list** refreshes the catalog without sending a generation request.

![Successful selected-model test](06-generation-verified.png)

If the provider rejects the selected model, the alert directs you to **Synchronize model list**, choose another model and use **Optional generation check**. All three are in Advanced settings. The message starts with the name of the saved key that failed, for example **Claude key 2:**, or with the provider and the key's last four characters when it has no name. The saved credential and last-known catalog remain available; the generation-verification mark is cleared. Used-up credit, a spend limit and a rate limit have separate messages. A rate limit or a short overload keeps the mark, because it says nothing about the key. [Manual 17](../17-pulse-navigation-and-provider-recovery/README.md#understand-a-claude-connection-failure) lists what each Claude message means. These errors are also reported from explicit Pulse educational generation, including drafts using readable sources. EduPulse does not automatically switch to another provider or paid model after a request fails.

![Model-access failure with the credential retained](07-model-access-error.png)

### The Claude model and what drafts cost

A new Claude key starts on the newest Sonnet model. A key you already saved keeps its model until you choose another one in **Advanced settings and diagnostics**.

Claude is billed for each use. [**Generate drafts**](../44-instructor-course-workspace/README.md#generate-drafts-for-a-week) therefore names the model and shows about what the run costs before it starts. One topic with 3 contents and 50 questions takes at least 8 requests, about $0.03 with Claude Haiku 5.5, $0.52 with Claude Sonnet 5.6 or $1.04 with Claude Opus 5.6. These amounts use Anthropic's list prices of 29 December 2026 and an assumed length for each request, so they are not your bill. Other models show no estimate. Your real costs are in [Claude Console](https://platform.claude.com/spending/cost).

### Models that think before they answer

Many models reason privately before they reply: most free OpenRouter models, OpenAI's reasoning models, Gemini's thinking models and current Claude models. That reasoning comes out of the same length limit as the reply. EduPulse gives it its own room on top of each reply's length, so a short first question no longer runs out before the answer starts. It also asks Claude to think briefly, so that a draft finishes within the time limit of a request. If an OpenRouter model still spends everything on reasoning, EduPulse asks it once more to answer without reasoning. When that is not possible, the alert reads *The model spent its output limit on hidden reasoning before it wrote an answer*. Nothing is applied: try again, ask for a smaller part, or choose another model.

Some OpenRouter models, such as **Cohere: North Mini Code (free)**, have no JSON mode and may write a sentence or a code block around a Pulse proposal or a lesson draft. EduPulse reads the complete proposal inside the reply and checks it as usual.

**Replace API key** opens an editable password field. A rejected replacement keeps that entry for retry and leaves the previously saved connection intact. **Keep saved credential** cancels replacement and clears the unsaved text.

![Rejected replacement preserves the saved connection and retry input](05-provider-replacement-error.png)

Screenshots 04–10 use synthetic provider responses and fake credentials in a preview persona. The account-retention captures in Manual 19 use synthetic signed-in account transport. The model list, saved-connection metadata, successful-generation state and failures are controlled UI fixtures; they do not establish live provider access or successful paid inference.

## Authorize an account in the browser

Choose **Connect** under **OpenRouter**. EduPulse redirects to OpenRouter, where you sign in and review authorization. After consent, you return to **AI & Knowledge**; EduPulse exchanges the one-use code on the server, saves an encrypted account-bound credential and loads available models. Canceling or failing authorization preserves the previous connection. OpenRouter usage follows your own account credits/limits, separate from ChatGPT or Claude subscriptions. Manage or revoke the issued key in OpenRouter's account settings; **Disconnect provider** removes that provider from your saved account connections and clears the device cookie.

The return uses `/auth/provider/openrouter`, separate from EduPulse sign-in. If authorization succeeds but the model catalog is temporarily unavailable, the new credential is still saved. **Synchronize model list** in **Advanced settings and diagnostics** finishes setup without a second authorization. If your EduPulse session has ended, a visible message asks you to sign in and reconnect.

An unsuccessful code exchange shows an alert in settings, including when you have no previously saved provider. Starting another connection or checking status clears the old authorization notice.

![OpenRouter remains selected when its authorization fails without a previous connection](10-authorization-error.png)

![Authorized credential retained while models need a retry](08-openrouter-catalog-retry.png)

On a phone, the compact connection cards wrap into two columns, with a single column on narrower screens. The same saved credential, model selection and testing controls remain available.

![OpenRouter connection on a phone](09-mobile-provider-connection.png)

The redirect, callback, expiry, identity binding and failure paths are regression-tested with synthetic transports. A real user's provider-consent flow has not been completed by the agent. [OpenRouter's official authorization guide](https://openrouter.ai/docs/guides/overview/auth/oauth) defines the protocol.

The owner confirmed that EduPulse has no approved hosted ChatGPT OAuth client. Direct **Continue with ChatGPT** therefore remains unavailable. [OpenAI's hosted-app requirements](https://developers.openai.com/siwc/token-sharing-open-source) require approval; [Claude's public authentication methods](https://platform.claude.com/docs/en/manage-claude/authentication) currently provide API keys and workload/native-app methods rather than consumer Claude sign-in for this web app. API keys and authorized OpenRouter models remain supported.

Keys are never shared between accounts. When the owner admin switches to another view, the account and its key stay the same. The hosted site has no shared server key: ordinary Pulse system chat remains available without a key. Explicit educational generation uses the connected personal provider; no on-device model or silent provider switch is available. Without a connected provider, system search and keyword retrieval-only replies remain available, while generation asks the user to connect a provider.

API-key saves, failed replacements and disconnects by a signed-in account are recorded in the system audit log, which the system admin sees in *Audit activity* ([System Walkthrough 07](../../system-walkthrough/07-system-admin/README.md)). The log records only the provider name, never the key.

![Free provider options](02-free-provider-options.png)

## Interrupted requests with a connected model

A saved/tested connection does not guarantee that every free-model request will finish. Pulse distinguishes provider authentication/quota failures from a browser connection interruption. The latter now explains that the server did not confirm the request and asks you to check the connection and retry, instead of showing the raw "Failed to fetch" text. No provider setting or model is changed automatically.

Whole-syllabus and course-outline preparation use small requests with one final review. A transient network/timeout failure retries the unfinished step once; repeated failure retains the prompt and leaves the form unchanged. **Stop response** cancels further steps. [Manual 9](../09-pulse-actions/README.md#slow-models-and-interrupted-connections) shows the preview and connection-recovery screens, with their synthetic validation limits.

## On-device models have been retired

EduPulse no longer uses on-device models for generation, OCR, embeddings or semantic reranking. The Settings page has no local-model selector, download, load or removal controls. The application clears the old WebLLM cache stores and saved model preference the next time the updated app opens in that browser. Saved Ollama provider connections and the old vector-search RPCs are removed by the accompanying database migration. Historical source rows and stored vectors remain intact; newly indexed sources use keyword search and the app does not query the legacy vectors. Searchable text extraction and keyword search continue to work without inference; scanned/image-only PDFs need a searchable copy.

The capture shows **Google Gemini · free tier on some models** selected in **AI provider**, with the **Provider API key** field empty. Pasting a valid key starts credential validation and model catalog discovery automatically. Manual model selection is under **Advanced settings and diagnostics** after the catalog is available. Historical captures and validation for the retired local-model feature remain in the dated release archive.

![Hosted provider setup with Gemini selected and no key entered](03-hosted-provider.png)

## Loading and account retention

[Manual 19](../19-loading-and-saved-connections/README.md) shows saved-provider restoration, model-test spinners, multiple reusable connections, disconnect safeguards and reduced-motion loading feedback. **ChatGPT plan** is a separate informational choice linking to the hosted-app approval requirements; it does not accept an OpenAI API key as a ChatGPT subscription login.

## A first request can be rejected

Listing a GPT-5.6 or other model does not establish available API credits. Pulse now distinguishes OpenAI credit-balance exhaustion, project/organization spend caps, approved usage limits and temporary throttling. Billing/usage errors need provider-side review; reconnecting a key does not restore credit. Valid Retry-After guidance is shown for temporary limits. The selected connection and failed prompt remain available, without automatic paid retries or model switches. See [Manual 17](../17-pulse-navigation-and-provider-recovery/README.md) for tested credit-recovery examples.

## Compact provider cards

All 14 selectable API providers have a card and short access label inside **Browse providers and access plans**. The grid includes Groq, Hugging Face Inference, Cerebras, Public AI and NVIDIA NIM. The **AI provider** selector and returned catalog show model pricing hints. OpenRouter starts browser authorization. The account and provider pricing notes above still apply. Cloudflare also needs its account ID; Claude workspace controls are in Advanced settings. EduPulse does not select a billing workspace automatically. The Knowledge library panel is not part of settings; existing private sources remain available to Pulse.

![Gemini connection form and compact provider cards](12-gemini-provider.png)

Monochrome provider marks adapt to dark mode, and the cards wrap on smaller screens.

![Compact provider cards in dark mode](13-provider-cards-dark.png)

These two captures use synthetic provider transport and preview data. They verify appearance and provider selection, not live Gemini credentials or paid inference.
