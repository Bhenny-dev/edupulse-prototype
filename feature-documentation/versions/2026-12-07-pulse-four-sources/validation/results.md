# Pulse four-source contract validation

## Focused checks

- `node --import tsx --test tests/chat-sources.test.ts` — **4 passed, 0 failed**. The four tests assert the shared `MAX_CHAT_SOURCES` is 4 and identical in `server/contracts.js` and `src/lib/chatSources.js`; that four attachments reach the request and the saved conversation while page sources fill only the remaining slots; that a planner edit accepts four and refuses a fifth; and that a full four-source body still fits every chat body limit.
- `npm run docs:check` — passed (links, screenshots, capture runs, route coverage, freshness).
- `npx tsc --project jsconfig.json --noEmit` and `npx tsc --project tsconfig.server.json --noEmit` — passed.
- `npm run lint` — passed (pre-existing warnings only, unchanged).

## Full gate

- `npm run verify` on the change — **629 tests passed, 0 failed**, then `docs:check`, `lint`, `typecheck`, `models:fetch`, `build` and `deployment:check` all passed. The suite count moved 627 → 629 with the two new chat-source tests; no baseline test was removed or skipped.

## Production release

- Commit `7b7fbc778eede5dc559d750913eaaf3b74aac5f7` was pushed to `main` and deployed from the remote `main` archive as `dpl_2jJuFZUw8ipQKaWELcFgib4QG3ZZ`; Vercel reported **READY** for that commit.
- Live content check against the production domain: `https://edupulse-prototype.vercel.app/assets/Layout-CeS76JAw.js` contains the new attach menu text `Attach files or pictures, or drop up to 4 onto Pulse` and `PDF, Word, PowerPoint, Excel, CSV, text or pictures. Up to 4.`, plus the error string `Attach up to four files per message`. The pre-fix strings `drop up to three onto Pulse`, `Up to three.` and `Up to 3` are absent from every served chunk. This confirms the production alias serves this commit's bundle rather than an earlier one.
- `https://edupulse-prototype.vercel.app/api/ai?action=health` returned HTTP 200, version `0.4.0`, and limits `{"maxDocuments":50,"maxDocumentCharacters":150000,"maxUploadBytes":4000000,"maxAttachments":4,"generationAttempts":4,"requestTimeoutMs":110000}`.

## White-box scope

The native checks prove the limit is enforced at every entry point that previously disagreed: the server contract, `activeSources`, `usePulseArchive`, `toolPlanner` and the intake/upload UI text. The production content check above is an HTTP probe of built assets, not a browser interaction or a model call.

## Scope / limits

- No database migration, provider credential, deployment setting or production record is touched.
- The correction changes no answer content, ranking, retrieval or policy behaviour; it only makes four the single enforced source count.
- Hosted-provider inference remains unverified: the live health endpoint reports `provider: "none"` and `ready: false`. No live-model, transcription or embedding-provider claim is made here.
