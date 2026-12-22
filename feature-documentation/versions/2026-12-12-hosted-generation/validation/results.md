# Validation — 12 December 2026

## Implemented checks

- Unit regression covers exact WebLLM storage namespaces, preservation of unrelated browser data and cleanup failures.
- SQL regression applies the forward migration to an isolated PGlite schema, verifies saved Ollama rows are deleted, and checks other hosted providers remain allowed.
- Provider UI regression asserts hosted providers remain visible and local model controls/options are absent.
- Searchable PDF and textless/image rejection, local keyword search, file-intake errors, model-free deployment assets and keyword-only retrieval are covered by focused native/browser scenarios.

## Release gates

On 15 December 2026, `npm run build` and `npm run deployment:check` passed locally. The build emitted all three PDF.js preview decoders. The optional live HTTP check accepts the retired worker URL when it returns a 404 or the same HTML as Home through the SPA rewrite. It still requires WebAssembly at the decoder URL. This run used the local build and serverless request handler.

The standard Playwright configuration passed six focused cases on desktop and phone with an isolated API and database. These cover rejected image attachments in Pulse, rejected image-only syllabus PDFs, and Admin switching between instructors while an academic response is pending. Capture run `2026-12-14T16-02-45-436Z-cf2bc28e` passed both selected scenes. The four images for hosted pipeline status, OpenRouter and Gemini setup, and searchable syllabus extraction status were opened and reviewed at their recorded hashes.

The final integrated release gates passed on 22 December: `npm run verify` passed documentation, lint, both TypeScript projects, all 128 native test files, production build and deployment checks. `npm run test:browser` passed 962 of 976 desktop/phone cases with 14 expected skips. The targeted retained-source capture run `2026-12-22T06-55-23-551Z-700dc27d` passed 6/6 and its 11 changed source images were opened and hash-recorded. The controlled provider fixtures do not certify live provider quality or availability. See the [second-pass validation record](../../2026-12-08-second-pass-audit/validation/results.md) for full gate results and limitations.

## Database and deployment

From a clean worktree at pushed commit `bf5fe66459ec1b52b1221966a89222e8ee063a65`, `npx --yes supabase db push --linked --dry-run` listed exactly `20261213065108_retire_ollama_provider.sql`. The file was verified in that commit and only that migration was applied. A subsequent `supabase migration list --linked` showed the migration on both local and remote sides. After the owner completed the documented project-local school-account sign-in, remote `main` commit `e06dc3415dbd1f5079d4256c76451e30886d7534` deployed as `dpl_4eU5NHmVSRE1fKuQQkbwH9gsDqmY`; Vercel reported **Ready** and assigned the canonical production alias. The canonical home and `/api/ai?action=health` both returned HTTP 200, version `0.4.0`; health reports `provider: none` and `ready: false`, so no hosted provider is connected and live inference is unverified. No credentials, project settings or billing were changed.
