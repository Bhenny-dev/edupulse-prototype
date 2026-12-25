# ADR-006: Scoped low-latency reads and safe recovery

**Status:** Accepted, 25 December 2026
**Scope:** Authenticated academic reads, workspace restoration, staff summaries, retries and response latency

## Context

The owner asked for a read-only scan of SOAMS and its CMS integration, with matching reliability and performance concepts applied to EduPulse. The SOAMS guidance and versioned CMS contracts were inspected without editing those repositories. Transferable themes include request deduplication, cancellation of obsolete reads, bounded projections, authorization-scoped caches, conditional reads, progressive independent sections, stable operation identity, explicit retryable/final states, and measured before/after evidence.

SOAMS's CMS dashboard uses a small public projection and a short process-memory cache only after checking which dashboards may read it. The SOAMS/CMS v6 bridge uses a stable operation ID, a bounded claim size, per-feed authorization, a lease owner, and distinct retryable versus terminal outcomes. Those are patterns, not an instruction to copy the password bridge or its credentials into EduPulse.

## Decision

- Keep authenticated reads behind fresh session, role, account and selected-subject checks. A cache may improve display latency only when its identity includes the effective actor, subject, role and projection; cached content never supplies authorization.
- Deduplicate identical in-flight reads within the existing data owner. Abort or reject responses from obsolete views. Use an existing query/cache layer when it already supplies this behavior; do not add a second general-purpose layer.
- Keep the current short-lived academic snapshot and conditional workspace revision read within their existing owner and account-support boundaries. Preserve the current explicit refresh behavior and existing dirty-draft revision/conflict rules.
- Use bounded server-side filters and projections, and load independent staff sections progressively when the affected workflow and tests support it. Do not fetch whole institution datasets to render a summary.
- Do not place authenticated academic data in public/shared caches or service-worker caches. Do not add an offline mutation journal or automatic replay to existing academic commands as a latency optimization. A background integration that needs retries must first define stable operation identity, server idempotency, bounded attempts, explicit pending/retryable/final states, and an audited scope.
- Keep paid inference outside automatic read retries. Provider/model access errors preserve the selected model and user draft and require a deliberate retry or provider change.
- Record a measured before/after result when a runtime optimization is proposed. Unknown request counts, cache hits, p95 latency, data volume, or provider capacity remain **unverified**; do not turn sample data or a lab run into a production claim or an invented SLO.

## Current EduPulse audit

The audited code already implements several compatible patterns:

- `AcademicContext` restores a five-minute `sessionStorage` snapshot only for a key scoped to actor, support subject, role and projection; it deduplicates an in-flight request for that key and aborts the previous request after a scope change. Fresh session restoration remains the gate for the protected view.
- The workspace API supports a conditional revision read only for the ordinary owner; selected-account support always reads through its audited full-data path. `WorkspaceContext` accepts an unchanged response when a caller uses that path and aborts its initial read on unmount. Current UI call sites still use a full initial workspace read, so a faster client reload is not claimed. Workspace conflicts retain pending local edits.
- The verified System Admin selected-account reload path has explicit tests that separate subject snapshots and recheck the account before protected view restoration.
- Manual refresh remains deliberate. Focus, reconnects and timers do not silently refresh loaded academic pages.

Because these mechanisms already exist, this audit adds no parallel cache, implicit polling, cross-account prefetch, or automatic academic-command retry. The existing implementation and tests are preserved; new runtime changes require an observed workflow-specific gap and a measured regression check.

## Verification and limits

Relevant current coverage includes `tests/workspace-conditional.test.ts`, `tests/browser/admin-reload.spec.ts`, `tests/browser/layout-reload.spec.ts`, the academic support and workspace suites, and the release browser suite. These establish contract behavior with synthetic/local fixtures, not production p95 latency or capacity. This decision adds no UI, schema, migration, provider credential, cache TTL or release performance claim. No file in SOAMS or CMS was changed.

## References

- Read-only inputs outside this repository: `SOAMS/reliable_weak_network_data_sync_recommendations(1).md`, `SOAMS/soams-app/docs/supabase-performance-budget.md`, `SOAMS/soams-app/docs/performance-slos.md`, `SOAMS/soams-app/docs/cms-dashboard.md`, and `SOAMS/soams-app/contracts/soams-cms/v6/README.md` plus its protocol and tests. These are not runtime dependencies; no external checkout was modified.
- [EduPulse authorized reload policy](002-feature-preservation-baseline.md)
- [EduPulse backend guide](../README.md)
