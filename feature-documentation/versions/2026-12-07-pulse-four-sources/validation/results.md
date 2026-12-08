# Pulse four-source contract validation

## Focused checks

- `node --import tsx --test tests/chat-sources.test.ts` — **4 passed, 0 failed**. The four tests assert the shared `MAX_CHAT_SOURCES` is 4 and identical in `server/contracts.js` and `src/lib/chatSources.js`; that four attachments reach the request and the saved conversation while page sources fill only the remaining slots; that a planner edit accepts four and refuses a fifth; and that a full four-source body still fits every chat body limit.
- `npm run docs:check` — passed (links, screenshots, capture runs, route coverage, freshness).
- `npx tsc --project jsconfig.json --noEmit` and `npx tsc --project tsconfig.server.json --noEmit` — passed.
- `npm run lint` — passed (pre-existing warnings only, unchanged).

## Full gate

- `npm run verify` on the change — **629 tests passed, 0 failed**, then `docs:check`, `lint`, `typecheck`, `models:fetch`, `build` and `deployment:check` all passed. The suite count moved 627 → 629 with the two new chat-source tests; no baseline test was removed or skipped.

## White-box scope

These checks prove the limit is enforced at every entry point that previously disagreed: the server contract, `activeSources`, `usePulseArchive`, `toolPlanner` and the intake/upload UI text. They are not a browser or model check.

## Production release

- Recorded after the push and deployment below.

## Scope / limits

- No database migration, provider credential, deployment setting or production record is touched.
- The correction changes no answer content, ranking, retrieval or policy behaviour; it only makes four the single enforced source count.
- Hosted-provider inference remains unverified (`provider: "none"`, `ready: false` on the live health endpoint), so no live-model claim is made here.
