# Documentation policy (strict)

Enforcement resumed on 3 December 2026. Freshness is measured from the restart date. Existing screenshots and guides remain subject to link, route and image integrity checks.

Before changing a workflow, read the standing rules in [decisions.md](../decisions.md), then the row of that workflow in the [workflow register](WORKFLOW-REGISTER.md) and the manual it links. A change to a flow updates its row and guides in the same commit.

**Every change to a feature updates its screenshots and documentation in the same commit.** That means:
* **Replace** screenshots that no longer match the screen.
* **Edit** guide text that no longer describes what is on the screen.
* **Remove** screenshots, scenes and sections for screens or controls that no longer exist.
* **Insert** new ones for new pages, tabs, modals, popovers, components and flows.

The capture pipeline (`edupulse-app/tests/snapshots/`) changes together with the interface it captures. Together, the screenshot pipeline, the [System Manual](system-manual/README.md), the [System Walkthrough](system-walkthrough/README.md) and the [Backend System](backend-system/README.md) must always describe the code on `main`.

This rule was set by the project owner on 2026-10-04 and applies to every contributor and coding agent. It is enforced automatically (see *Enforcement*).

## What to update

| Change | Update in the same commit |
| --- | --- |
| A rule the owner decides | One row in [`decisions.md`](../decisions.md) with the test or migration that guards it. |
| Every edit, of any file | One line under Recent changes in [`decisions.md`](../decisions.md): what changed, why, and how it was checked. The exemption trailer does not excuse it. |
| A page, tab, modal, popover, component, label, text or style that users see | Recapture the affected scenes. Edit the matching section of `system-walkthrough/<role>/README.md` and every `system-manual/<task>/README.md` step that shows it. |
| A new page, route, tab or flow | Add capture scenes (`walkthrough.spec.ts` for screens, `manual.spec.ts` or `capture.spec.ts` for task steps) and the guide sections that describe them. Every route must be captured or listed with a reason in [`doc-map.json`](doc-map.json). |
| A removed screen or control | Remove its scene, its PNG and its guide section; renumber the guide text if needed. |
| A changed workflow (steps, order, rules, who can do it) | Rewrite the System Manual steps and the walkthrough description. |
| Server, API, database, authentication or deployment | `backend-system/` (README, `supabase.md`, `vercel.md`). |
| The capture pipeline itself | Rerun the affected captures and commit their output. |
| A release | The task row and log in [CORE-FLOW-WORKSPACE.md](CORE-FLOW-WORKSPACE.md), with the commit and deployment. |
| Generated charts and figures | `session-generated/<session>/`. These are never placed in the screenshot folders. |

## How to update

1. In `edupulse-app`, run `npm run snapshots`. It builds `dist-capture` (the production build plus preview personas) and captures every scene. To capture part of the app, run `npm run build:capture`, then `CI=1 npx playwright test --config playwright.snapshots.config.ts <spec> -g "<test name>"`. Run the whole `walkthrough.spec.ts`, because it rewrites `capture-manifest.json`.
2. Find what changed (`git status` lists rewritten PNGs) and open every changed or new image. Many PNGs change only because of dates or times; the guide text changes when what a user sees or does has changed.
3. Edit the guides. Describe only what is visible. Write button, tab and field names in **bold**, exactly as on screen. Label sample data as sample data. Screenshots and text must never contain secrets, personal email addresses or real student records.
4. Run `npm run docs:check`, then commit the code, screenshots and guides together.

Dean records, Instructor Student Monitoring and signed-in Student Home have dedicated task captures that also write walkthrough images. Run `dean-records.spec.ts`, `monitoring.spec.ts` or `role-restoration.spec.ts` when those views change. Each writes the route it captured into the walkthrough manifest. A full walkthrough run retains those task entries while their images exist.

Some screens cannot be captured automatically:
* the owner admin's view switching, which needs the owner's Google session;
* the Supabase and Vercel dashboards.

Describe them in text, and list any manual screenshots in `backend-system/`.

## Enforcement

| Where | What runs | Blocks |
| --- | --- | --- |
| Every commit | `.githooks/commit-msg` → `scripts/docs-check.mjs --commit`. Installed by `npm install` (`prepare`) or `npm run hooks:install`. | An edit not recorded in `decisions.md`, a rule without an existing guard, a code change without matching documentation under [`doc-map.json`](doc-map.json), and any integrity failure |
| Release gate | `npm run verify` begins with `npm run docs:check`: standing rules, integrity, route coverage and freshness | A release with a rule that lost its guard, or documentation older than its code |
| GitHub Actions | `docs-check.mjs --range <before>..<after>` | A push or pull request that changes code without matching documentation |
| Vercel builds | Skipped. The root `.vercelignore` keeps documentation out of the upload, so the gates above must pass before pushing. | — |

What the check verifies:
* Every link and image in `feature-documentation` resolves.
* Every screenshot in `system-manual/` and `system-walkthrough/` is described by a guide, so none is left orphaned.
* The last capture runs reported no page errors and no Content-Security-Policy violations, and every walkthrough scene succeeded.
* Every route in `src/App.jsx` has a walkthrough screenshot, or a stated reason in `doc-map.json` → `routesNotCaptured`.
* No code area changed after `enforcedSince` is newer than its documentation (freshness).

As of 24 October 2026, CI checks impact for **each commit**, as well as the whole push. A later documentation-only commit does not repair an undocumented feature commit. Manual workflow dispatch checks the selected commit; a new-branch zero-base push checks the reachable history. The source map also covers specifications, dependencies, build configuration, CI and documentation enforcement.

Snapshot invocations write [capture-run evidence](capture-runs/README.md), including mobile/task suite status, unselected suites, build mode, source digest and written-image hashes. Changed screenshots need matching successful capture evidence and an exact-hash visual-review attestation in `capture-runs/image-review.json`. Record agent and human reviewers accurately. These offline checks do not replace human semantic review or authenticated production validation.

**Exemption.** A commit that has no visible or documented effect must say so with a reasoned trailer:

```
Docs-Impact: none — <at least 15 characters explaining why>
```

Typical examples are a test-only change, a refactor with identical output, or a comment. Exempt commits are left out of the freshness check, so the reason must be true.

**Never bypass the hook** with `--no-verify` or by unsetting `core.hooksPath`. If the check is wrong, fix `doc-map.json` or `scripts/docs-check.mjs` in the same commit and explain why.

Captures use fictional records and controlled replies. They prove how the interface looks and behaves. They never prove a hosted sign-in, a real provider's quality or a real student's work, so no guide may claim that from a picture. A fixture that a capture uses belongs in the source digest (`scripts/lib/capture-source.mjs`). Notes on each suite until 2 January 2027 are in the [archive](archive/capture-provenance-to-2027-01-02.md).
