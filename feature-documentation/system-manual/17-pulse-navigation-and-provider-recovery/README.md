# 17 · Pulse dashboard navigation and provider recovery

These examples use synthetic accounts, records and provider responses. They verify the interface and account-view handoff, not real Google sign-in or successful Anthropic generation.

## Switch keys and models in Pulse

The button below the message box names the key in use and its model. It also says **not tested** until a request with that key has succeeded. Press the button to open your saved keys. Each key shows its provider and model, the account you noted, and whether it was tested or its last request failed. One click puts another key in use and closes the menu. The keys are saved in your account, so they open also while a provider is down.

Below the keys are the models of the key in use. Choose one to change the model of that key. **Add or manage keys** opens [your saved keys in Settings](../08-ai-connections/README.md#your-saved-keys).

![Your saved keys with the one in use, and the models of that key with their price notes](05-provider-model-picker.png)

This screenshot uses synthetic keys and catalog replies. It shows labels and state only; it does not verify account access, live cost or provider quality.

On a phone or in a narrow window, the button is hidden while another dialog is open.

### Switch after a failed request

When the key in use fails, the chat names it and gives the cause, and your question stays in the message box. Press **Switch key**, choose another saved key, then send the question again. **AI settings** opens your saved keys in Settings instead.

![The chat names the key that reached its spend limit, and Switch key lists the saved keys](06-switch-key-in-chat.png)

If no key is in use, the button says **Choose a saved key**. EduPulse never switches by itself. [**Generate drafts**](../44-instructor-course-workspace/README.md#generate-drafts-for-a-week) and the [drafting card in Pulse](../09-pulse-actions/README.md#prepare-a-week-of-courseware-instructors) offer the same buttons and then continue with the drafts that are still missing.

### Read the price note of a model

The model list shows the provider's price or plan hint: for example, Gemini **Free tier**, Groq **Free plan limits**, OpenRouter **Free · capped** or **$0 model price**, Cohere **Free trial · evaluation only**, SambaNova **Free preview · 20 requests/day**, NVIDIA NIM **Free preview · developer testing only**, Cloudflare **Daily free allocation** or **Paid plan required**, Hugging Face **Potential $0 route**, Cerebras **One-time $5 trial credits**, Public AI **paid model rates and one-time $2 starter credit**, or paid API pricing. Cohere trial keys are not for live course delivery; SambaNova's and NVIDIA NIM's free previews are not licensed for production use. Google's Free tier may use prompts and responses to improve its products; check school data policy before sending protected course or student information. Cloudflare's daily allocation is shared across the account except for its model-specific paid-only list. Hugging Face Free accounts have no included monthly Inference Providers credits. A listed $0 route can still depend on account access, and default routing may choose a paid provider. Cerebras's trial credit is one-time and requires a verified payment method. Public AI's $2 starter credit applies to paid model rates and does not renew. Public AI states that it has no data-processing agreements and advises against sending sensitive data. These labels do not verify your account's access, remaining credits or rate limit.

The model in use shows **Not tested** until a request with that key has succeeded, and **Test passed** after that. **Check now** in Settings sends one real request for this and uses provider quota or credits. A successful test only confirms that the model answered for that key at that time; permissions, availability and limits can change.

## Open the requested dashboard

The owner System Admin can ask Pulse **open me the instructors dashboard**. Pulse first opens the account picker. Choose a named instructor account. The selected instructor's **Home** opens only after selection succeeds. The account and provider connection stay the same. Ordinary accounts cannot open a different role's dashboard by asking Pulse.

![Instructor view opened by name](01-instructor-view.png)

![Instructor view opened by name on a phone](mobile-01-instructor-view.png)

## Correct a destination in conversation

Ask **open the dean's dashboard**, then choose a named Dean account. If the role picker opened for the wrong role, correct it in the same conversation—for example, **no, not mine, the dean's**—then choose a named Dean account. The verified Admin-owned Pulse conversation stays open across the selected-account view switch. New academic reads still use the selected account's current authorization, and a proposal prepared in an earlier view cannot be confirmed in the new view. These navigation requests require no model call. The instructor capture uses a controlled workspace transport and shows an unconfirmed synchronization warning; it is not evidence of a successful hosted workspace load.

![Named Dean account opens its dashboard](02-role-correction.png)

![Named Dean account opens its dashboard on a phone](mobile-02-role-correction.png)

## Understand a Claude connection failure

In **Settings → AI & Knowledge**, add a key from Claude Console. **Check now** in the key's menu sends a short generation request. A model list confirms that the key is accepted; the check shows whether its account can generate.

If Anthropic rejects generation because the API balance is unavailable, Pulse explains **Your Anthropic API account has no available credits** and points to **Plans & Billing in Claude Console**. The key and its model stay saved, and the key's row keeps the reason under **Last problem**. Claude and Claude Code subscriptions use a separate balance. After resolving the provider account issue, use **Check now** again.

![A failed check for missing API credit: the key stays saved and in use](03-anthropic-api-credits.png)

Each other cause has its own message:

| The message begins with | What stopped the request | What to do |
| --- | --- | --- |
| **The provider rejected this key or model permission** | The key | Replace the key. |
| **Your Claude account has reached its spend limit** | A limit of the account, or one you set yourself | Raise the limit in Claude Console, wait until it resets, or use another key with **Switch key**. |
| **Claude temporarily rate-limited this request** | Too many requests in a short time | Wait the number of seconds shown. |
| **Claude is temporarily overloaded** | Claude's service is busy | Wait a moment, then try again. |
| **Claude declined this request** | Claude's own safety check | Reword the topic or instruction, or choose another model. |
| **The model reached its output limit** | The answer was cut off | Ask for a smaller section, or choose another model. |

**Generate drafts** waits by itself after a rate limit or an overload, up to two times for each request, and then continues. When Claude declines one topic, the run goes on with the next one. Used-up credit, a spend limit or a rejected key stops the run at once. Drafts that are already saved stay saved. After **Switch key**, **Try again** writes only what is still missing.

These messages were checked with synthetic replies, not with a real Claude request.

Input limits and response limits receive different messages. A provider failure never counts as completed content generation, approval or a saved academic edit.

## Select a Claude workspace

A key scoped to one workspace can leave **Claude workspace (optional)** blank. For any other key, open **Change workspace** in the key's menu, choose **Load Claude workspaces**, pick the intended name in **Available Claude workspaces**, then **Save workspace**. The same field is in **Add a key**. EduPulse does not pick a workspace automatically: the choice determines the API billing and data workspace. The key and its model stay as they are; use **Check now** again after the change.

If listing is unavailable, copy the workspace ID from Claude Console → Settings → Workspaces into **Claude workspace (optional)**. Keep the key's existing permissions. If the workspace is refused, the saved key stays as it was. [Anthropic's authentication guide](https://platform.claude.com/docs/en/manage-claude/authentication) explains which keys need this choice.

![A Claude workspace chosen by name in the Change workspace panel of a saved key](04-claude-workspace.png)

The workspaces in this screenshot are a controlled UI response. Hosted provider verification is recorded separately in the release evidence.
