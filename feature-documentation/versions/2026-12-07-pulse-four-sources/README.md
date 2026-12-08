# 7 December Pulse four-source contract

Pulse accepted four files per message in the chat contract and the intake control, but three later paths still cut the request at three: page sources merged by `activeSources`, the saved conversation recorded by `usePulseArchive`, and a planner edit's `attachments` schema. The upload menu also said “Up to three”, three guides said three files, and two backend documents described courseware as limited to two attempts although the code and tests enforce four.

This change makes one shared limit in `src/lib/chatSources.ts` authoritative for the client, page context, saved conversation, planner and server contract, so the fifth file is refused at every entry point. Menu text and the affected manuals state four files. The courseware wording now says four attempts (`COURSEWARE_MAX_ATTEMPTS`) and names the separate compact repeat for an empty or truncated stream.

Scope: no database migration, provider credential, production record or deployment setting is changed. The audit evidence behind the change is in the [AI backend audit matrix](../../session-generated/2026-12-07-ai-backend-audit/README.md).

[Validation and release evidence](validation/results.md)
