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

The Ollama cleanup migration is not applied. Before any production write, use a clean worktree of the reviewed remote commit, run the linked dry-run, compare its full pending migration list to that commit, then apply only the reviewed migration list. Production deployment and Ready verification follow `feature-documentation/backend-system/vercel.md` after the release gates pass.
