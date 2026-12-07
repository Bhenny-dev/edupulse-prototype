# AI health limit alignment validation

## Focused checks

- `node --import tsx --test --test-name-pattern="public client cannot forge role" tests/ai.test.ts` — passed. The health response reports `limits.maxAttachments === MAX_CHAT_SOURCES` and `limits.generationAttempts === COURSEWARE_MAX_ATTEMPTS`.
- `node --import tsx --test tests/ai.test.ts` — **32 passed, 0 failed**.
- `npx tsc --project jsconfig.json --noEmit` and `npx tsc --project tsconfig.server.json --noEmit` — passed.
- `npm run build` — passed (existing large-chunk warning unchanged).

## Runtime evidence

- A local `handleRequest` health call returned `{"maxDocuments":50,"maxDocumentCharacters":150000,"maxUploadBytes":4000000,"maxAttachments":4,"generationAttempts":4,"requestTimeoutMs":300000}`.

## Production release

- Commit `8324913b2fa821d2ebd8783609e4f6dc30aebadb` was pushed to `main` and deployed from the remote `main` archive as `dpl_Bq9QL77HxedtpGnSUBKvMJmB3uzJ`; Vercel reported **READY**.
- The canonical `https://edupulse-prototype.vercel.app/api/ai?action=health` returned HTTP 200, version `0.4.0`, `provider: "none"`, `ready: false`, and limits `{"maxDocuments":50,"maxDocumentCharacters":150000,"maxUploadBytes":4000000,"maxAttachments":4,"generationAttempts":4,"requestTimeoutMs":110000}`, matching the server contracts.
- `npm run verify` passed on the reviewed commit before the push.

## Scope / limits

- No database migration, provider credential, or production data change.
- This fixes the reported limit mismatch only; it does not certify hosted provider inference or broad courseware quality.
