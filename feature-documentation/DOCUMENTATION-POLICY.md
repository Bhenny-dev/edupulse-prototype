# Documentation policy

**Guides and pictures are paused.** The owner paused them on 2 January 2027 until the system is finished: the screens still change, and each round of pictures costs much time and many AI tokens. The System Manual, the System Walkthrough and their pictures were removed. They will be made again from the finished system.

[decisions.md](../decisions.md) is the required page: every edit reads it first and is recorded in it.

## While the pause lasts

- Do not write guides, take pictures or ask for them. `npm run build:capture` and `npm run snapshots` refuse to start.
- **Every edit, of any file,** gets one line under Recent changes in `decisions.md`: what changed, why, and how it was checked.
- **A rule the owner decides** gets one row there, with the test or migration that guards it.
- **A release** gets its line in [CORE-FLOW-WORKSPACE.md](CORE-FLOW-WORKSPACE.md), with the commit and the deployment.
- **Release steps and database notes** in [backend-system](backend-system/README.md) stay, because releases follow them. Correct a step that is no longer true.
- **Charts and reports** for the capstone paper go in `session-generated/<session>/`.

## What is checked

`npm run docs:check` runs on every commit (`.githooks/commit-msg`), at the start of `npm run verify` and in GitHub Actions. During the pause it checks that:

- every edit is recorded in `decisions.md`, every rule there names a guard that exists, and the page stays short;
- every link in this folder works, except in `archive`;
- the removed guide folders have not come back.

Never bypass the hook with `--no-verify` or by unsetting `core.hooksPath`.

## Ending the pause

Only the owner ends it. Then:

1. Remove `paused` from [doc-map.json](doc-map.json), set `enforcedSince` to that day and correct its folder names if the new guides use others.
2. In `decisions.md`, put back the rule "A change people can see carries its guide text and screenshots in the same commit", guarded by `tests/docs-impact.test.ts` and `tests/docs-captures.test.ts`.
3. Put back the full policy: `git show dc028df7:feature-documentation/DOCUMENTATION-POLICY.md`.
4. Take the pictures with the scripts in `edupulse-app/tests/snapshots/`, which are kept, and write the guides from them.

The removed guides stay readable in Git, for example `git show dc028df7:feature-documentation/system-manual/README.md`.
