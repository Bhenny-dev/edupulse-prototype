# 7 December AI health limit alignment

The public AI health response now reports its reported limits from the same server constants the request paths enforce: `limits.maxUploadBytes` from `EXTRACTION_LIMITS.bytes`, `limits.maxDocumentCharacters` from `DOCUMENT_CHARACTERS`, `limits.maxAttachments` from the chat source contract (`MAX_CHAT_SOURCES = 4`) and `limits.generationAttempts` from the courseware draft-attempt contract (`COURSEWARE_MAX_ATTEMPTS = 4`). The health payload had advertised stale 3/2 attachment and attempt limits, so readiness reporting now matches the enforced contract.

This is a backend contract/readiness-report fix only. No screen, migration, provider credential, or production data change is included.

[Validation and release evidence](validation/results.md)
