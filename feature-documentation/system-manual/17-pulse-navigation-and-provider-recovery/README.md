# 17 · Pulse dashboard navigation and provider recovery

These examples use synthetic accounts, records and provider responses. They verify the interface and account-view handoff, not real Google sign-in or successful Anthropic generation.

## Open the requested dashboard

The owner System Admin can ask Pulse **open me the instructors dashboard**. Pulse first opens the account picker. Choose a named instructor account. The selected instructor's **Home** opens only after selection succeeds. The account and provider connection stay the same. Ordinary accounts cannot open a different role's dashboard by asking Pulse.

![Instructor view opened by name](01-instructor-view.png)

![Instructor view opened by name on a phone](mobile-01-instructor-view.png)

## Correct a destination in conversation

Ask **open the dean's dashboard**, then choose a named Dean account. If the role picker opened for the wrong role, correct it in the same conversation—for example, **no, not mine, the dean's**—then choose a named Dean account. The verified Admin-owned Pulse conversation stays open across the selected-account view switch. New academic reads still use the selected account's current authorization, and a proposal prepared in an earlier view cannot be confirmed in the new view. These navigation requests require no model call. The instructor capture uses a controlled workspace transport and shows an unconfirmed synchronization warning; it is not evidence of a successful hosted workspace load.

![Named Dean account opens its dashboard](02-role-correction.png)

![Named Dean account opens its dashboard on a phone](mobile-02-role-correction.png)

## Understand a Claude connection failure

In **Settings → AI & Knowledge**, connect an Anthropic API key from Claude Console and choose **Available model**. **Test selected model** sends a short generation request. Listing models confirms discovery; the test checks whether generation is available for the saved account.

If Anthropic rejects generation because the API balance is unavailable, Pulse explains **Your Anthropic API account has no available credits** and points to **Plans & Billing in Claude Console**. It retains the saved credential and model. Claude and Claude Code subscriptions use a separate balance. After resolving the provider account issue, use **Test selected model** again.

![API credit failure with the saved connection retained](03-anthropic-api-credits.png)

Input limits and response limits receive different messages. A provider failure never counts as completed content generation, approval or a saved academic edit.

## Select a Claude workspace

A key scoped to one workspace can leave **Claude workspace** blank. For an unscoped key, choose **Load Claude workspaces**, pick the intended name in **Available Claude workspaces**, then **Save workspace and load models**. Pulse does not pick a workspace automatically: the choice determines the API billing and data workspace. It preserves your saved credential and available model, and requires another **Test selected model** after the change.

If listing is unavailable, copy the workspace ID from Claude Console → Settings → Workspaces into **Claude workspace**. Keep the key's existing permissions. A rejected workspace/save leaves the previous connection intact. [Anthropic's authentication guide](https://platform.claude.com/docs/en/manage-claude/authentication) explains which keys need this choice.

![Workspace chosen by name and synthetic generation verified](04-claude-workspace.png)

This screenshot's successful test is a controlled UI response. Hosted provider verification is recorded separately in the release evidence.
