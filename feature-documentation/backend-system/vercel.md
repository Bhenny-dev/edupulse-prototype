# Vercel configuration

## Pulse mascot bottom-right placement release — 27 December 2026

Pushed `main` commit `c02b2fdf0b9e5728ca5c41c97fd6ff84b6546bbb` was deployed from the repository-pinned remote-main archive. Vercel deployment `dpl_BPjoTiWQT4DPgkf5NY6NumnE8Gd8` is **Ready** for production, carries `githubCommitSha=c02b2fdf0b9e5728ca5c41c97fd6ff84b6546bbb` / `githubCommitRef=main`, and executed in Singapore (`sin1`, confirmed by `X-Vercel-Id`). The canonical alias `edupulse-prototype.vercel.app` and project alias `edupulse-prototype-bhennys-projects.vercel.app` were assigned. Both the canonical landing page and `/api/ai?action=health` returned HTTP 200; anonymous health reports version `0.4.0`, `provider: none`, and `ready: false`.

The linked migration dry-run from a clean detached worktree at the same commit reported the remote database up to date. No migration was pending or applied. Full local test evidence is recorded in [DEC-20261227-007](../../decisions.md#dec-20261227-007---restore-the-pulse-mascot-to-its-bottom-right-home-after-collisions-clear).

## Pulse launcher modal-stability release — 26 December 2026

Pushed `main` commit `048817b637d130c71971f4e6355183f67735cf87` was deployed from the repository-pinned remote-main archive. Vercel deployment `dpl_4cGzNakvEtPoFDMnZbHdQU2B9rxt` is **Ready** for production and carries that commit. The canonical alias `edupulse-prototype.vercel.app` and project alias `edupulse-prototype-bhennys-projects.vercel.app` were assigned. Both the canonical landing page and `/api/ai?action=health` returned HTTP 200; anonymous health reports version `0.4.0`, `provider: none`, and `ready: false`.

The linked migration dry-run from a clean detached worktree at the same commit reported the remote database up to date. No migration was pending or applied. Full local test evidence and its two isolated browser-run failures are recorded in the [Pulse launcher validation](../versions/2026-12-26-pulse-launcher/validation/results.md).

## Hosted provider access and second-pass release ? 25 December 2026

Pushed remote `main` commit `123217a2f022ebe4955f397659aee1f58b4a9eae` was deployed from the remote-main archive by the repository-pinned EduPulse CLI command. Vercel deployment `dpl_uMY6ecSqpH1se7kBrQsmX6mV5MBQ` is **Ready**, targets production, and carries the deployment metadata for that exact commit and branch `main`. The canonical alias `edupulse-prototype.vercel.app` and the project alias `edupulse-prototype-bhennys-projects.vercel.app` were assigned.

The production landing page and `/api/ai?action=health` both returned HTTP 200; health reports version `0.4.0`. Its anonymous result reports `provider: none` and `ready: false`; the private library check requires sign-in. No shared provider or live per-account provider request was used to verify this release. Provider access labels and model responses were covered with synthetic fixtures, so key eligibility, user quota and response quality remain unverified. The Vercel runtime error query for this deployment returned 0 error entries in the previous hour.

The CLI preflight verified project `edupulse-prototype`, its `edupulse-app` root, and the project-pinned account scope `bhennys-projects`. The Vercel connector available to this session is scoped to `bhenny-benlor-d-riveras-projects` and lists SOAMS/CMS; it does not list EduPulse. Use the EduPulse project-local school-account CLI configuration for deployment and do not use the connector scope for EduPulse changes.

The matching four production migrations were reviewed and applied from the clean pushed worktree; see [Supabase migration evidence](supabase.md#hosted-provider-access-migrations--25-december-2026).

## Second-pass course workflow and hosted-only AI — 22 December 2026

Remote `main` commit `e06dc3415dbd1f5079d4256c76451e30886d7534` deployed from the remote archive as `dpl_4eU5NHmVSRE1fKuQQkbwH9gsDqmY`. Vercel reported **Ready** and assigned the canonical alias `edupulse-prototype.vercel.app`. The canonical home and `/api/ai?action=health` both returned HTTP 200; health reports version `0.4.0`, `provider: none`, `ready: false`, so no hosted provider is connected and live inference is unavailable. The clean-worktree linked migration review listed only `20261213065108_retire_ollama_provider.sql`; it was applied and confirmed before this deployment. No Vercel project settings, environment variables or billing were changed. Full verification limits and local-model cleanup status are in the [second-pass validation](../versions/2026-12-08-second-pass-audit/validation/results.md) and [hosted-generation record](../versions/2026-12-12-hosted-generation/validation/results.md).

## Bounded operator requests, 7 November 2026

The configured `api/ai.ts` maximum duration remains 120 seconds. Whole-syllabus/outline drafting is split across requests: research initializes the task, then one harness stage runs per step. The operator adapter starts an 85-second signal before body intake and the handler caps model work at 70 seconds; existing bounded lease cleanup can finish before the platform cutoff. Response errors retain typed timeout/network categories. No new environment variable, deployment-duration increase, background worker or database migration is required. [ADR-003](decisions/003-bounded-syllabus-drafting.md) and the [release validation](../versions/2026-11-07-bounded-syllabus-drafting/validation/results.md) separate local/synthetic checks from hosted and live-provider evidence.

## Provider connection recovery — 25 October 2026

Runtime `d0a3334` is deployed as `dpl_D5P46nad2EfN8izWsFoGPKHPQrZW` and promoted to [EduPulse](https://edupulse-prototype.vercel.app). The strict remote gate passed all 116 tests; 69 local browser tests passed, with 13 optional cases skipped. Hosted synthetic sign-in, authorization start/state/origin checks, dedicated callback session restoration and visible failure recovery passed. Provider completion was mocked at the external consent boundary; paid inference is untested. The temporary account was deleted, its old token rejected, and temporary shares revoked. [Validation](../versions/2026-10-25-provider-connections/validation/results.md) records the evidence and limits.

## Completion release — 24 October 2026

Runtime `74191de` was deployed as `dpl_ErDYEqzWkjxiE26ChmFX9um8S5Pu` and promoted to [edupulse-prototype.vercel.app](https://edupulse-prototype.vercel.app). Vercel passed its strict install, 110-test gate, build and serverless checks. Hosted synthetic API/account checks, five authenticated browser tests, PDF/Word imports, security headers and OpenRouter authorization start passed. Synthetic users were deleted, stale tokens rejected and temporary shares closed. [Release validation](../versions/2026-10-24-audit-integration/validation/results.md) records source/deployment evidence and provider-consent limits. The dated observations below preserve the install-failure history.

## Deployment reconciliation — 24 October 2026

The scoped Vercel CLI confirmed that the latest October 8 deployments remain **Error**, while an earlier deployment is **Ready**. Build logs for `edupulse-prototype-gld4eumgd-bhenny-benlor-d-riveras-projects.vercel.app` identify source `5e7d956` and `npm ci` failure: `Missing: @napi-rs/canvas@1.0.10 from lock file`. A current local clean install also reproduced inconsistent canvas platform entries. The repaired lockfile is part of this local candidate; PDF.js/Zod/Vite/source-map security updates were checked separately. See the [candidate validation record](../versions/2026-10-24-audit-integration/validation/results.md) for final local results.

The connector could list the project but denied deployment-list access (403); the scoped CLI fallback supplied the build evidence. The first completion deployment (`dpl_84yZvLxrPEZwNaQcKyWKeyFz89zB`, source `5afbd0c`) exposed a second install gap: the lockfile contained canvas platform packages but lacked their `@napi-rs/canvas@1.0.13` parent entry. Local npm 11 accepted the tree; Vercel's newer npm rejected it. Canvas is now explicitly pinned as a development dependency for the PDF capture renderer, with its complete npm-generated lock entry. The release validation records the subsequent build and hosted checks. [npm ci](https://docs.npmjs.com/cli/commands/npm-ci/) intentionally rejects inconsistent lockfiles; the install command remains strict. The older production statements below are dated historical observations.

**Project:** `edupulse-prototype` (team `bhennys-projects`) · **Production:** https://edupulse-prototype.vercel.app · **Root directory:** `edupulse-app`

The settings below come from the repository (`edupulse-app/vercel.json`, `.vercelignore`, `scripts/check-deployment.ts`), the authenticated Vercel REST API, and live HTTP checks of production. The Claude Vercel connector returned *403 — re-authenticate to this scope* on 2026-10-02; the REST API was available on 2026-10-03.

## Build

| Setting | Value | Why |
| --- | --- | --- |
| Build command | `npm run build && npm run deployment:check` | Vercel builds the static and serverless assets and runs the deployment checks. Local and GitHub verification run the broader test gates. |
| Output | `dist/` (Vite) | Static app with PDF.js assets for selectable-text extraction and original-file previews. No OCR worker, OCR model, ONNX runtime or inference weights are bundled. |
| Ignored on upload | `.data`, `.env.local`, `node_modules`, `test-results`, `supabase/.temp`, `models/` | Local databases, secrets and legacy model files never leave the machine. The application build does not fetch models. |

## Function

| Setting | Value |
| --- | --- |
| Function | `api/ai.ts` (the single API endpoint) on Fluid Compute, Node.js runtime |
| `maxDuration` | 120 s (the API itself stops AI work at 110 s and returns a clear timeout message) |
| Function region | `sin1` (Singapore), configured in `vercel.json` to match the linked Supabase project's `ap-southeast-1` region. The remote-main archive command passes the reviewed value to Vercel explicitly. Verify the function region on the Ready deployment. |
| `includeFiles` | No model weights or ONNX runtime are packaged. |

## Routing and headers

* **Rewrite:** every path except `/api/...` serves `index.html`, including the dedicated `/auth/provider/openrouter` provider return address. Screen navigation uses the SPA hash, for example `/#/settings?tab=ai-provider`. External provider return codes are separated from Supabase sign-in detection.
* **Headers on every route:**

| Header | Value |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), geolocation=(), payment=(), usb=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |

`'wasm-unsafe-eval'` permits PDF.js preview decoders while the policy blocks JavaScript `eval`. The deployment check verifies that the decoder is served as WebAssembly. The retired OCR worker URL may return a 404 or the same HTML shell as Home under the SPA rewrite. The check rejects any other response at that URL. The capture logs record policy violations separately.

## Environment variables

Names only; values stay in the Vercel dashboard and are never written to the repository or this document.

| Variable | Needed for |
| --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Sign-in and browser-side Supabase client (public by design) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | API access to Supabase as the signed-in user |
| `SUPABASE_JWKS_URL` | Configured in Vercel but currently unused; the API validates tokens through Supabase `auth.getUser` |
| `AI_CONNECTION_SECRET` | 64 hex characters; encrypts personal provider keys into the connection cookie. Without it, connecting a provider on the hosted site is refused. |
| `AI_PROVIDER`, hosted provider keys and matching `*_MODEL` | Explicitly configured hosted provider for local development only; hosted accounts use their own encrypted account connections. Guests without a connection receive retrieval-only excerpts, never an on-device fallback. |

The Vercel REST API lists the five Supabase variables above and two separate `AI_CONNECTION_SECRET` entries, scoped to production and preview. Both secrets are write-only (`type: sensitive`, `visibility: secret`); their values were generated independently and never entered into the repository. The production deployment was rebuilt after they were added. No server-wide generation provider is configured, so hosted guest sessions use retrieval. A personal provider connection with a valid key has not been tested end to end on production.

## Deployment check

`scripts/check-deployment.ts` runs inside every build and fails the deployment unless:

* the function limit is at least 120 s for bounded hosted-provider requests; no model weights or local inference runtime are packaged;
* the strict CSP is configured and the SPA rewrite does not capture `/api/ai`;
* the production bundle contains no preview sign-in personas (they exist only in development and in the documentation capture build, `npm run build:capture` → `dist-capture`);
* in the built serverless handler: health returns 200 with PostgreSQL keyword search available, a chat request runs hosted generation or a verified excerpt fallback, sandboxed text extraction returns 200, and a guest cannot save a workspace (403).

## Production status

| Check (2026-10-02, before this release was pushed) | Result |
| --- | --- |
| `GET /api/ai?action=health` | 200, `version: 0.2.0`, provider `retrieval`, database `supabase` |
| Security headers on `/` | Not present on the 0.2.0 deployment; added by this release's `vercel.json` |

The status after pushing v0.4.0 is recorded in [versions/v0.4.0/validation/results.md](../versions/v0.4.0/validation/results.md).

**Current production (2026-10-03):** commit `0c8edbe` deployed as `dpl_8PJwgNyoMNfJ8CENNcBiAo6A39nV`, passed 59 tests and the deployment check, and served API version 0.4.0. A later documentation-only deployment may supersede this build. Live requests confirmed the CSP and `nosniff` headers, public source-grounded chat with 100% citation accuracy on the checked question, references from all three open catalogs, sandboxed PDF extraction, and guest write denial. The [release validation record](../versions/v0.4.0/validation/results.md#production-release) lists each result and the remaining authenticated-session limit.

## Dashboard pages to capture for the report

1. *Project → Deployments* showing the v0.4.0 production deployment as **Ready**.
2. *Deployment → Build Logs*, end of `npm run verify` (test counts and “deployment check passed”).
3. *Project → Settings → Environment Variables* (names only; values hidden).
4. *Project → Settings → Functions* (region and 120 s duration).
5. *Project → Settings → Domains* (`edupulse-prototype.vercel.app`).

The REST API already confirmed deployment readiness, build-test counts, environment variable names and scopes, and the production domain. Dashboard screenshots are optional report artifacts. To let the Claude connector read them, re-authorise it for the `bhenny-benlor-d-riveras-projects` team in claude.ai connector settings.

## Pulse tools and workspace release - 26 October 2026

The existing function now routes `operator` and `conversations` through isolated domain modules. Operator requests share the authenticated inference lease; archive writes do not invoke a model. The additive history migration must exist before deploying this source. Private memories never contain provider cookies or raw file payloads. See [release validation](../versions/2026-10-25-pulse-agent-tools/validation/results.md) for the tested source, staging and production evidence.

### Local browser artifacts

The root `.vercelignore` excludes `edupulse-app/test-results*`, including custom browser trace folders. These local diagnostics are not deployment inputs; keeping them out prevents oversized uploads and unintended inclusion of test artifacts. Runtime assets and the production build remain unchanged.

### Native ESM startup check

Shared buddy definitions use explicit `.js` import specifiers so the emitted serverless JavaScript resolves under native Node ESM. The deployment gate compiles and imports the buddy modules with plain Node (without the local TypeScript loader), covering the startup failure that local Vite/tsx execution concealed. This changes module loading, with no interface or screenshot changes.

## Baseline restoration migration dependency

The 28 October baseline restoration changes both the academic API and the private workspace projection. Apply the four additive migrations listed in [Supabase operations](supabase.md) in order before deploying the matching server/UI, then validate each hosted role and inspect advisors. All four were applied to EduPulse System on 28 October 2026 and verified before the code push. The restoration and the separately committed landing/motion change are checked together in an isolated worktree based on `952107c`. The production deployment follows the push to `main`; readiness and post-deployment checks are recorded separately. [Validation](../versions/2026-10-28-baseline-workflows/validation/results.md) distinguishes local SQL/browser results from hosted evidence.

### Baseline restoration production release, 28 October 2026

Restoration `e976ae3` is Ready as `dpl_2xvzcdNBbwtkhCGgS97PhymHUfpW` and serves `edupulse-prototype.vercel.app`. Its remote verification passed 139 tests and deployment checks. Live site/health return 200, security headers are present, guest academic reads return 401 and workspace writes return 403; the restored mastery/marking bundle is served. Both separate landing commits are preserved. All four database migrations were applied beforehand. GitHub Actions could not start because of the account billing lock. Hosted authenticated role canaries remain unverified; see the [release record](../versions/2026-10-28-baseline-workflows/validation/results.md#production-release).


## Component actions and workspace controls, 28 October 2026

Selected-field and section proposals are clipped against the captured editor baseline before preview and application, then use the existing validated workspace save path. No database schema, API action, RLS policy, provider credential or deployment configuration changes are required. File drops use the existing bounded reader; a drop only attaches. The healthy workspace strip is removed; recovery remains visible on save/conflict errors and backup is in Settings Data & Privacy. See [the local implementation record](../versions/2026-10-28-component-actions/README.md) for scope and validation limits.

## Backend content harness, 29 October 2026

This local change retains the existing database schema, owner RLS, workspace revision protocol and hosted request budget. No migration, credential setup, environment change or deployment was performed. Live generation/save validation uses an isolated local database; it does not certify hosted sessions. See the [audit and validation record](../versions/2026-10-29-backend-harness/validation/results.md).


## Official student directory, 2 November 2026

The additive `20261102074226_student_directory` migration stores official identity and grouping independently from course enrollment. `GET /api/ai?action=students` returns 50 authorized profiles per page, with bounded name/student-number search and exact year, department and program filters. Authenticated instructors and academic management can read the directory; students can read only their own profile. Anonymous reads and direct authenticated writes are denied. Trusted administrative provisioning creates confirmed student Auth accounts and matching directory rows; service keys stay outside the browser and repository.

Instructors use **Student Monitoring → Students → Choose students**, then confirm a course/block roster through the existing revision-checked workspace save. An account alone grants no published-material access. Enrollment matches the verified account email; syllabus approval, publication review, release timing and course ownership checks remain in force. Profile display metadata is not authorization data. See [the manual](../system-manual/16-student-directory/README.md) and [release validation](../versions/2026-11-02-student-directory/validation/results.md).

## Dashboard and Pulse completion, 3 November 2026

The pending account dashboards use the original role components with authorized academic records and the owner workspace. Sample/orphaned courseware is excluded from instructor counts; released activities and unanswered assessments with future deadlines populate student upcoming work. Empty records remain empty.

Named dashboard requests retain their target role. Either designated, Google-verified admin can switch views; a conversational correction uses preceding navigation history and does not invoke a model. AcademicSession is keyed by account and assigned base role. Its records are masked and reloaded when the selected view changes, so the surrounding owner chat survives. A real account or assigned-role change still resets the session. Backend identity, RLS, course ownership and confirmation remain authoritative.

The direct Anthropic Messages adapter returns bounded error categories for API credits, model access, context size and output limits. Anthropic HTTP 400 credit-balance errors no longer become a generic text/JSON incompatibility warning. Private provider bodies and saved keys are not returned. No database migration, provider credential replacement or billing change is included. See [the completion release](../versions/2026-11-03-claude-completion/README.md) and [Manual 17](../system-manual/17-pulse-navigation-and-provider-recovery/README.md).

Claude workspace selection uses the existing encrypted account-bound connection cookie and fixed Anthropic endpoints. Workspace discovery is read-only and never selects a billing workspace automatically; no database migration, shared provider secret or environment change is required. See the [completion release](../versions/2026-11-03-claude-completion/README.md).

## Persistent provider connections, 7 November 2026

Provider persistence reuses `AI_CONNECTION_SECRET` on the server and the signed-in Supabase user client. Keep the secret stable across deploys; existing encrypted records cannot be recovered from a different secret without re-encryption. No new client secret, shared paid-provider key, external auth client or function-duration change is introduced. Apply the account-provider migration before deploying this code. Browser loaders reflect actual requests/file reads; static menus retain immediate opening. [ADR-004](decisions/004-account-provider-retention.md) and [release validation](../versions/2026-11-07-loading-and-connections/validation/results.md) describe hosted checks and the unavailable ChatGPT hosted approval.

The loading/retention source `bf6fc38` is Ready in production as `dpl_65oiuT5MLBW9wwFqWMfEM87YyfAB`, independently passing 213 tests on Vercel. Both provider migrations were applied before the source push. Public checks confirm updated assets and denied unauthenticated courseware; signed paid-provider inference remains unverified. [Deployment evidence](../versions/2026-11-07-loading-and-connections/validation/results.md#deployed-result).

## OpenAI provider recovery, 7 November 2026

OpenAI errors retain bounded Retry-After guidance for transient limits, while billing/spend/usage categories direct the owner to the provider. [OpenAI error guidance](https://developers.openai.com/api/docs/guides/error-codes).

Automatic record/workspace refresh uses bounded browser-side scheduling with existing private API routes. It adds no server timer, paid-model background call, new origin permission or shared CDN cache for academic data. Offline errors preserve local edits; changed revisions require review. Course membership guards are database migrations, deployed before the matching workspace schema/UI.

## Cache headers and loading, 8 November 2026

`vercel.json` caches `/assets/*` as immutable for a year because the build fingerprints every file name. No OCR asset route exists. No rule caches HTML, `/api/*` or any account data. The production build splits React, GSAP and Supabase into long-lived vendor chunks, loads each app page on demand and publishes a source map only for the 3D library; the page's first paint is an inline EduPulse splash on the page's own colours, and the web fonts arrive after it. `public/robots.txt` allows the public pages and disallows `/api/`. The release record lists the Lighthouse results for the hosted site: [Lighthouse](../versions/2026-11-08-interactive-rooms-and-performance/README.md#lighthouse).

## Syllabus source reader, 9 November 2026

The existing Node AI handler accepts the provider-independent `syllabus-sources` action before resolving provider keys. Body size is capped at 2.8 MB, each original at 2 MB, with a 90-second handler cancellation boundary and a 15-second public download deadline. Read batches hold at most three references; DNS is resolved once and pinned per public request, including revalidated redirects. Parsing runs in the existing isolated extraction worker. Source-reader rate limits and per-account update locks apply independently of paid inference. The archive uses the existing user-JWT database connection; no deployment secret or platform configuration is added. Cached sources cause no network/model replay. Signature review, content checks and publication remain explicit actions.


## Shared agent production deployment (22 November 2026)

EduPulse moved to `bhennys-projects`. Claude and Codex must not use the former team's credentials or claim that a Git push means production is updated. GitHub Actions currently fails before starting because GitHub reports an account billing lock; changing billing is an owner action.

Use an isolated, ignored CLI sign-in from `edupulse-app`: `vercel login --global-config .data/vercel-auth`, signing into the school account. Do not copy credentials into source files or change another project's global sign-in.

After pushing reviewed work to main, both agents run `npm run deploy:production -- --check`, then `npm run deploy:production`. The command checks the EduPulse project/build root and remote, fetches remote main and archives that exact commit into ignored private storage. Only that archive is uploaded, with the transferred project's own settings and production environment; unfinished working-tree edits and private account files are excluded. It creates no new project and changes no billing or environment variables.

The deploy command streams the archive of the reviewed remote main commit directly into its private staging directory. It starts the upload only after Git and the archive extractor both finish successfully. Allow space for the extracted staging tree and Vercel CLI scratch files.

The command reports a deployment URL and SHA and stores a private receipt in `.data/deployment-control/latest.json`. A successful trigger is not a successful build: inspect Vercel for Ready and the canonical production alias before reporting live. If access fails, complete the project-local sign-in; do not generate empty commits or deploy from the old team. Automatic Git deployment still requires a working Vercel GitHub integration on the destination account.

Verified transfer diagnosis: the destination project has no Git link. `vercel git connect` for Bhenny-dev/edupulse-prototype returns that the connected GitHub identity needs admin/write access. Direct source deployment does not require widening repository access. Keep this explicit; do not claim automatic push deployment is repaired until the Vercel Git integration is successfully reconnected.


## Automatic classes and direct course intake, 25 November 2026

Apply `20261125075102_management_loaded_classes.sql` before deploying the matching UI. It is applied and listed in the linked remote migration history. This release uses the shared remote-main archive deployment command; provider credentials, billing and project settings are unchanged. Local database/browser/capture evidence is in the [release validation](../versions/2026-11-25-managed-classes/validation/results.md); inspect Ready and the canonical production alias independently after pushing.


## Atomic class codes and QR popover, 25 November 2026

Apply `20261125084915_automatic_loaded_class_codes.sql` before this UI release; the linked project migration is applied and verified. The QR is generated in the browser using pinned `qrcode`, with no new external image origin, environment variable, API key or inference call. Use the shared remote-main archive command and inspect Ready/alias separately. [Validation](../versions/2026-11-25-class-code-qr/validation/results.md).

## Populated academic snapshots, 25 November 2026

The Node response adapter streams authorized JSON over 1 MB in 64 KB writes, waiting for socket backpressure and honoring aborts. Small responses retain the normal buffered path. A real-socket regression verifies a complete response beyond 6 MB without Content-Length; the existing disconnect, body limit and deadline cases remain. Apply the five population/projection migrations before release. No deployment secret, provider key, billing or platform limit is changed. Push reviewed source, use the project-local remote-main archive deployment command, and inspect Ready and the canonical alias separately. [Release validation](../versions/2026-11-25-academic-population/validation/results.md).

The workspace trigger collection migration materializes NEW/OLD syllabus and content JSON locally within each existing trigger invocation, preserving revision and authorization checks. The workspace-save RPC alone has a bounded 45-second database statement budget for dense roster/publication projection; no role-wide timeout changes. Native delivery regression checks preserve answer-key secrecy, checked-before-publish, idempotent notices and rejection of an unreviewed edit.


## Source-load correction, 25 November 2026

This release changes the maintenance population planner and preserves application transport and credentials. No new schema migration is required; the linked migration dry run reports up to date. The guarded data correction is recorded independently in private database receipts. After pushing reviewed source, deploy the exact remote-main archive with the commands above and inspect Ready and the canonical alias separately. [Correction validation](../versions/2026-11-25-source-load-correction/validation/results.md).


## Loading feedback audit, 26 November 2026

This presentation release needs no new migration, environment variable or provider credential. The linked migration push reports up to date. Deploy the reviewed remote-main archive with the shared commands above; inspect Ready and the canonical alias independently. Loading UI captures hold synthetic requests, so they do not prove hosted academic writes. [Validation](../versions/2026-11-26-loading-audit/validation/results.md).


## Class Stream and announcement placement

Apply migration `20261127021533_class_stream_announcement_placement.sql` to the linked EduPulse database before deploying the matching UI. It adds placement fields to the existing private announcement table and extends the existing RPC. Follow the shared production deployment procedure above. Validate Ready and the canonical production alias independently.

## Teaching sequence and AI assessment grounding

The teaching-sequence correction uses existing publication and private-file structures. The release updates the application and its generation contract and has no database migration. On the canonical alias, verify older publications with missing position metadata and the instructor's assessment-drafting form alongside the normal release checks.

Both instructor tabs now read the same class plan. Verify the published order in both tabs, a confirmed delivery after saving and a failed read followed by retry. This synchronization uses the existing database projection.

## Delivered assessment form, key and scores

Apply migration 20261127090001_delivered_assessment_instructor_key.sql before deploying the matching application. It adds an authorized private answer-key lookup and retains the existing publication, attempt and grade structures. Verify the migration history, the Ready production alias and the browser flow. [Release validation](../versions/2026-11-27-delivered-assessments.md).

## Scroll-based material reading

Apply migration `20261128000000_automatic_material_reading_progress.sql` to the linked database before deploying the reader. Use the school-account remote-main archive command and verify the production alias after the deployment is Ready. [Release verification](../versions/2026-11-28-scroll-reading/validation/results.md).

## Admin management paging

Apply `20261128102811_page_management_admin_support.sql` before the matching app. The production API assembles bounded Supabase pages and streams the complete authorized response through the existing Node adapter. Check the verified Admin and selected management role on the canonical alias. [Release verification](../versions/2026-11-28-admin-management-access.md).
## Pulse official uploads and assessment explanations

This release uses the existing academic block commands, workspace saves and Operator endpoint. The linked migration history already contains the required migrations. Deploy the reviewed remote `main` archive using the school-account command and verify the production alias against the Ready deployment. [Release validation](../versions/2026-11-29-pulse-official-uploads/validation/results.md)

## Pulse provider status — 30 November 2026

Commit `686a377434a7ae10c7c80682ad7f654eff8bec09` was deployed from the reviewed remote `main` archive as `dpl_6Xq3HwjYMteRK4jQEuFoZNVmYzVt`. Vercel reported **READY** and listed `edupulse-prototype.vercel.app` as its production alias; the alias returned HTTP 200 and public health returned version 0.4.0. No migration, shared provider credential, billing or environment change was made. The provider-status path reads only the signed-in account's safe saved-connection metadata; no Gemini inference was run. Local and hosted native verification passed 602 tests; the broad local browser run was interrupted after 62 cases with four failures in existing baseline UI scenarios. See the [release validation](../versions/2026-11-30-pulse-provider-status/validation/results.md).

### Staff course delivery table

Apply migration `20261201090000_staff_delivery_progress.sql` before deploying the matching application. The existing academic read path supplies the aggregate to the management page. Verify Ready and inspect the canonical alias after deploying remote main.


## Workbook course-load confirmation

Apply migration `20261202020054_atomic_workbook_course_load_import.sql` before deploying the matching review dialog. The dialog sends a single authenticated command and keeps its receipt or failure visible. Verify the school-account deployment on the canonical alias and exercise retries without replaying a successful academic write.


### Admin support class-code joining

Apply migration `20261202034227_admin_student_class_join.sql` before deploying the matching client. Verify the canonical deployment, selected-account lookup and enrollment receipt, and reload without a second command.


### Custom practice sessions

Apply migration `20261202062938_custom_practice_sessions.sql` before deploying the matching practice page. The current AI provider generates structured questions with an explanation and private marking key. Verify delivery-aware generation, saved feedback and grouped retries from the canonical deployment.

Apply `20261202075741_cited_course_practice.sql` before deploying the course-first practice view. Verify restored course and session dialogs, grading against private keys, and a highlighted citation opened from a saved attempt.

Apply `20261203143123_label_seeded_practice.sql` before deploying sample practice labels. The data seeder is an explicit linked maintenance operation, run separately from deployment. Verify the sample label, source popover, and separate personal baseline on the canonical release. [Seed runbook](../versions/2026-12-03-practice-seed/README.md)

Use a clean checkout of the reviewed remote commit for linked migration commands. Compare every version reported by the linked dry run to the migrations reviewed for the release before applying. A Vercel archive excludes working-tree changes, while the linked database CLI reads migrations from its current checkout.

## AI validation deployment - 3 December 2026

Commit `8b943e4e41e4a56ab81a53a854c503870060b3f0` is deployed from the remote `main` archive as `dpl_54BH8cEHBFurMS7Htq6JdsZvG24x` and **READY** on `edupulse-prototype.vercel.app`. The build log reports “Deployment checks passed: built assets, API routing, serverless health and public retrieval.” No database migration, environment variable, provider credential or billing change is included. The release hardens courseware retries, topic labels, plan-fit checks and Pulse partial rewrites; deployment evidence and the separate local-model limits are in the [AI validation record](../versions/2026-12-02-ai-validation/validation/results.md). Production provider inference remains unverified because the public health response reports `provider: none`.

Commit `fc3b6a6d230378662ba4bdb9856ee7600e2332d5` is deployed from the same remote archive as `dpl_8kTjTyXoVWYecRQbksG7Mu6GMtzX` and **READY** with the same aliases. Its only application change is a single compact retry when a local model stops mid-draft; contract and answer-key failures keep the four-attempt correction path. The dry run reported the linked database up to date, so no migration was applied. The deployed commit also contains other agents' already-pushed `main` work.

## Public-research conversation routing - 4 December 2026

Commit `efd04a42dfea44cec9749a461d6dba1982aedf4a` is deployed from the remote `main` archive as `dpl_6xZrMfXeuMV1ymSg1cKYo4xV3utF` and **READY** on `edupulse-prototype.vercel.app`. The build passed the full `npm run verify` gate and deployment checks. No schema migration, environment variable, provider credential or billing change is included. The release recognises "research about" requests, carries a public topic through web corrections, and checks a short misspelled name against authorized records before the public fallback. Evidence and the separate local-model limits are in the [public-research conversation record](../versions/2026-12-04-public-research-conversation/validation/results.md). Production provider inference remains unverified because the public health response reports `provider: none`.

## Named choice collisions in courseware corrections - 4 December 2026

Commit `ad3f8b4fe68fb11fd6c39d319a700b2d51dfb951` is deployed from the remote `main` archive as `dpl_8w43ddpcPdD6o6tFbKYKxB4By52v` and **READY** on `edupulse-prototype.vercel.app`. The correction for repeated multiple-choice options now names the colliding positions instead of only echoing the schema message. The linked migration list showed every local migration already applied, so no schema migration was run, and no environment variable, provider credential or billing change is included. The focused reruns and the remaining local-model limits are in the [AI validation record](../versions/2026-12-02-ai-validation/validation/results.md). Production provider inference remains unverified because the public health response reports `provider: none`.

## AI health limit alignment - 7 December 2026

Commit `8324913b2fa821d2ebd8783609e4f6dc30aebadb` is deployed from the remote `main` archive as `dpl_Bq9QL77HxedtpGnSUBKvMJmB3uzJ` and **READY** on `edupulse-prototype.vercel.app`. The AI health response now reports the limits the server actually enforces: `maxAttachments: 4` from `MAX_CHAT_SOURCES`, `generationAttempts: 4` from `COURSEWARE_MAX_ATTEMPTS`, and `maxDocumentCharacters: 150000` from `DOCUMENT_CHARACTERS`. The live canonical health endpoint returned HTTP 200, version `0.4.0`, `provider: "none"`, `ready: false` and `{"maxDocuments":50,"maxDocumentCharacters":150000,"maxUploadBytes":4000000,"maxAttachments":4,"generationAttempts":4,"requestTimeoutMs":110000}`. No schema migration, environment variable, provider credential or billing change is included. Production provider inference remains unverified. Evidence is in the [AI health limit alignment record](../versions/2026-12-07-ai-health-limits/validation/results.md).

## Topic generation controls · 7 December 2026

The remote `main` archive for `dd5bb4b74dffc454af2e6633fd0b9810b5a39123` deployed as `dpl_Dw44bt5ahwLWVGHsVeaAjU7W1Npv`. Vercel reported **READY** with the canonical alias assigned. The live home page and health response returned HTTP 200, and the instructor assets contain the revised generation controls. The existing workspace write and AI endpoints serve the form. [Release evidence](../versions/2026-12-07-frontend-audit/validation/results.md)

## Provider and first-course-load production release - 26 December 2026

Remote main commit 09b9ff065da534aeb5336b018595fdaecb2b8986 was deployed from the repository-pinned remote-main archive as dpl_5d1Uy78ZrSZ1ztA2JbN3kmLSMAdQ. Vercel reported Ready, production target, with edupulse-prototype.vercel.app and edupulse-prototype-bhennys-projects.vercel.app assigned. Canonical landing page and /api/ai?action=health returned HTTP 200. Anonymous health reports provider none and ready false; this does not verify a user's stored provider or live inference. The release passed npm run verify and the full desktop/mobile browser suite (992 passed, 14 configured skips, 0 failures). Migration evidence is in Supabase operations.

The first-course-load UI is live, but its one-time production reset was blocked by the changed protected auth.users digest. The script stopped before backup or truncation, so this deployment did not clear existing academic records. See first-course-load release validation.

## Performance and courseware release - 28 and 29 December 2026

Commit `a92ab338c155483357c5eeeafbaa5a4a0cd82400` deployed as `dpl_6VrVKgDL9YP8cbMXbeazjkqnZ1KR` on 28 December. Commit `49cfd6363a21dd3b29e5c32f96ea4925f29ee19f` followed on 29 December as `dpl_2DCdb44y3A2oRfqsQ6e22zdLNabZ`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`; Home and the health endpoint returned HTTP 200. Thirteen migrations, `20261227064700` to `20261229100000`, are applied. No environment variable, provider credential or billing setting changed. The first release left staff Home failing for about 15 minutes until the last migration corrected it, so open each staff page signed in right after a release. Evidence is in the [release record](../versions/2026-12-26-performance-audit/validation/results.md) and the [closing record](performance-audit.md#closing-record).

## Core flow release, stage 1 - 29 December 2026

Commit `f61f7905` deployed as `dpl_2cctpH2UBNhowka9FqrWWunWJ6gD`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. Signed in, the Homes of System Admin, Dean, Program Coordinator and Instructor open with their records and without console errors. The Student view was not opened, because the live site has no test student and a real student's records are private. The release contains tasks T28.1 to T28.4 of goal G28: Claude requests that name why they fail, and the model and its estimated cost in the Generate dialog. No migration, environment variable, provider credential or billing setting changed. Before the release, `npm run verify` and the hosted-mode tests passed (149 test files, 0 failed), and the full browser suite gave 1,031 passed, 15 skipped, 0 failed. A real AI draft is not proven yet, because the connected Claude account has no API credit.

## Core flow release, stage 2 - 29 December 2026

Commit `fdee6811` deployed as `dpl_C7PFWU2zS1Y1DHDdqrWNWbCrp9uo`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. Signed in, the Homes of the System Admin, the Dean, the Program Coordinator and one instructor open. Settings lists the two keys saved before this release, each with its last use. Switching to the other key in Settings stayed after a reload, and one click in the chat switched back. The Student view was not opened, because it would show a real student's private work. The release contains tasks T28.6 to T28.9 of goal G28: several named keys per provider, with their last use and last problem, and switching keys in Settings, in the chat and in the Generate dialog. Migration `20261230090000_multiple_provider_connections.sql` was applied directly before the deployment. No environment variable, provider credential or billing setting changed. Before the release, `npm run verify` and the hosted-mode tests passed (149 test files, 0 failed), and the full browser suite gave 1,053 passed, 15 skipped and 2 failed, where both failures were timing faults of the tests: the Pulse drag in `retained-sources.spec.ts` measured a page that still scrolled and passes since `fdee6811`, and the practice session in `student-learning.spec.ts` passed three of three times alone.

## Core flow release, stage 3 - 30 December 2026

Commit `22bed307` deployed as `dpl_bEfdNiuSRMN5G7hNSNceMaNPZ62t`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. Signed in, the Home of the System Admin, the Dean, the Program Coordinator and an instructor opened, and the four loading buttons stand on the Home of the Dean and the Program Coordinator. The Student view stayed closed, because it holds the private work of a real person. In an instructor's class without references, Generate drafts answered "Needs a reference", Add a reference read a web page and marked it "Added by you, not in the approved syllabus file", and the draft that followed did not finish: Gemini's replies could not be read as JSON four times in a row. T28.31 corrects that. The release contains tasks T28.10 to T28.17 of goal G28: assessments of up to 200 questions can be submitted and marked, the loading steps are on the Dean's Home, classes of the other semester are named, references are read and reported after an upload and can be added, a missing drafting button gives its reason, every section and question opens its source, and every practice set explains and cites. No migration, environment variable, provider credential or billing setting changed. Before the release, `npm run verify` and the hosted-mode tests passed, and the full browser suite gave 1,103 passed, 15 skipped, 0 failed.

## Gemini request release - 30 December 2026

Commit `8c77a439` deployed as `dpl_Aq1gzpykgRLiFwnNPvSXtspSGJ29`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. The release contains task T28.31 of goal G28: `server/gemini.ts` asks Google for JSON and names each kind of failure, and the package `@langchain/google-genai` is gone. No migration, environment variable, provider credential or billing setting changed. Before the release, `npm run verify`, the hosted-mode tests and 108 browser tests around drafting, keys and the chat passed; the full browser suite had passed on `22bed307`. After it, two weeks were drafted on the live site with Gemini 3.5 Flash-Lite, one of them with all 50 questions and a source passage for each.

## Core flow release, stage 4 - 30 December 2026

Commit `6a4efa34` deployed as `dpl_hHWzx3F4AM2o1Yc4KFcKHKFWBwvm`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. The Home of the System Admin, the Home of the trial instructor and that instructor's Drafting tab open signed in; the changes with a real provider (gate 4) are recorded separately. The release contains tasks T28.18 to T28.23 and T28.32 of goal G28: the buttons of a class use one module of actions, items keep up to three earlier versions, AI edits accept long assessments and the choice formats of the courseware packs, a changed question keeps a real source, and Change with AI corrects, rewords, removes, adds or writes again with a comparison before saving. A short outage of a provider no longer ends a draft, and an assessment that ends early says how many questions it has. No migration, environment variable, provider credential or billing setting changed. Before the release, `npm run verify` and the hosted-mode tests passed, and the full browser suite gave 1,119 passed and 15 skipped; 2 tests ran out of time and then passed 6 of 6 times each when run again on their own.

## Core flow release, stage 5 - 1 January 2027

Commit `b4c3754a` deployed as `dpl_3XL9BxmuyBbkDd7nB8RvmioAwsct`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. The class page and Pulse of the trial instructor open signed in; Pulse answered where a live question comes from, and prepared a delivery, an announcement and a new week, which were canceled. The release contains tasks T28.24 to T28.29 of goal G28: Pulse knows every loaded course, reads class commands by fixed rules, runs them from a card that needs Confirm, changes content with the same comparison as the class page, and answers where a question comes from out of the saved record. No migration, environment variable, provider credential or billing setting changed. Before the release, `npm run verify` and the hosted-mode tests passed, and the full browser suite (1,166 tests, 1,088 of them against the built app) gave 1,137 passed and 15 skipped at first; the other 14 had met a slow internet connection, an outdated test or the settings of that run, and passed when repeated.

## Three fixes from the live check - 2 January 2027

Commit `df0db943` deployed as `dpl_EuEtXbC93VigxuoHW6ybeYthvF4Q`. Vercel reports it **READY** for production in `sin1` on `edupulse-prototype.vercel.app`. The home page and the health address answer 200. Opened as an instructor, the new version answered a question about the numbers of students and instructors from the account's own records, but without the totals; T28.37 corrects that. The release contains T28.33 (a save by button sends only what changed), T28.34 (four flaws in Pulse's cards and counts) and T28.35 (what a harder question is) of goal G28. No migration, environment variable, provider credential or billing setting changed. Before the release, `npm run verify` and the hosted-mode tests passed (159 test files each, 0 failed), and the affected browser tests passed on desktop and phone (123 each for T28.33, 104 and 1 skipped each for T28.34, 50 each for T28.35).
