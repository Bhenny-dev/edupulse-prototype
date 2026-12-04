# Public-research conversation validation

## Focused regression evidence

- `node --import tsx --test --test-concurrency=1 tests/pulse-voice-sessions.test.ts tests/conversation-subject.test.ts tests/system-lookup.test.ts tests/request-goal.test.ts`: **19 passed, 0 failed**.
- `tests/pulse-voice-sessions.test.ts` checks that **research about Albert Einstein** and **No, not in EduPulse, in the internet** are explicit web requests, while **Is Ana Ramos on the internet?**, **look at the internet connection settings**, **search for Ana Ramos**, **research my syllabus**, **no, do not search the internet** and **no internet sources for this lesson** stay system-scoped.
- `tests/conversation-subject.test.ts` checks that the reported transcript keeps one public topic through a pronoun, a misspelled name and a web correction, and that a clear topic change stops the old topic from being revived.
- `tests/system-lookup.test.ts` replays the four reported messages through the real chat route with mocked OpenAlex/system transports. Every turn returns `scope: web`, `requested: true`, the Albert Einstein evidence and a **Did you mean albert einstein** correction where applicable; the directory read count stays 0.
- `tests/request-goal.test.ts` keeps editor authoring on the draft route and standalone web research on the web route.

## Mocked end-to-end transcript

`.data/repro-chat.mts` (gitignored) uses the exact reported messages against the local chat route with mocked public/system fetch:

1. `can you research about albert einstein` → web request, Einstein evidence.
2. `find him on the internet give me the top 5 of his greatest works` → web request, same topic.
3. `albert eisntein` → web request after a no-match system read, **Did you mean albert einstein**.
4. `no not in edupulse, in the internet` → web request for the same topic.

No directory read occurred. The public search transport is synthetic; this does not certify live public-search coverage or hosted inference.

## Privacy cases

- A registered name or student number is read under current access before any public fallback.
- A failed private read is not converted into a public identity claim.
- `search for Ana Ramos`, `research the student named Ana Ramos` and `research my syllabus` remain system lookups.
- `Is Ana Ramos on the internet?` and an Internet-connection question are not treated as public-research requests.
- A no-web instruction cancels a phrase that would otherwise look like a web request.
- A clear new question ends the public thread.

## Verification and release

- `npm run verify` passed: documentation check, lint, typecheck, embedding-model verification, **627/627** native tests, production build and deployment checks. The build emitted the existing large-chunk advisory.
- `npm run docs:check` passed after the manual, walkthrough table, backend note and version record were updated. No visible screen or capture changed, so existing screenshots remain valid.
- Commit `efd04a42dfea44cec9749a461d6dba1982aedf4a` triggered from the remote `main` archive as `dpl_6xZrMfXeuMV1ymSg1cKYo4xV3utF`; Vercel reports **READY** and the deployment carries the canonical `edupulse-prototype.vercel.app` alias.
- `https://edupulse-prototype.vercel.app` returned HTTP 200, and `/api/ai?action=health` returned HTTP 200 with `version: 0.4.0`, `provider: none`, `ready: false` and embeddings loaded. Hosted provider inference remains unverified because no production provider is connected.
- No database migration was part of this release.
