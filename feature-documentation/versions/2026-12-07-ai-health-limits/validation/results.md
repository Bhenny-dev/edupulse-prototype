# AI health limit alignment validation

## Focused checks

- `node --import tsx --test --test-name-pattern="public client cannot forge role" tests/ai.test.ts` — passed. The health response reports `limits.maxAttachments === MAX_CHAT_SOURCES` and `limits.generationAttempts === COURSEWARE_MAX_ATTEMPTS`.
- `node --import tsx --test tests/ai.test.ts` — **32 passed, 0 failed**.
- `npx tsc --project jsconfig.json --noEmit` and `npx tsc --project tsconfig.server.json --noEmit` — passed.
- `npm run build` — passed (existing large-chunk warning unchanged).

## Runtime evidence

- A local `handleRequest` health call returned `{"maxDocuments":50,"maxDocumentCharacters":150000,"maxUploadBytes":4000000,"maxAttachments":4,"generationAttempts":4,"requestTimeoutMs":300000}`.

## Scope / limits

- No database migration, provider credential, or production data change.
- This fixes the reported limit mismatch only; it does not certify hosted provider inference or broad courseware quality.
