# EduPulse performance audit and implementation ledger

Baseline sampled on 26 December 2026 against the linked EduPulse project `xyziepdkdvvuhgkymooo`. SQL inspection used counts and catalog metadata. Application and authorization tests use synthetic fixtures.

## Closing record

This section records the state after the releases of 28 and 29 December 2026. The sections below it keep the evidence in the order it was collected. Statuses mean: **Production verified**, checked on the live site or on production records; **Production deployed**, live but checked only by tests; **Locally verified**, tested but not live; **Deferred**, left out by decision; **Blocked**, needs something the project does not have.

### Results on production

The figures come from one Chrome session, signed in as the verified System Admin and using Switch View. Each row repeats the academic read of the opened page. Every read after the release returned 200. The Dean rows were repeated on 29 December on commit `49cfd636`; the others are from 28 December on `a92ab338`.

| View | Median before → after | p95 before → after | JSON before → after | Compressed after | Loads after |
|---|---|---|---|---|---|
| Dean Home | 12.9 s → 0.82 s | slowest 38.5 s, 4 failed → 1.02 s | 27.6 MB → 2.86 MB | 0.26 MB | 30 |
| Program Coordinator Home | 2.45 s → 0.60 s | 4.84 s → 1.00 s | 6.78 MB → 2.86 MB | 0.26 MB | 30 |
| Instructor Home, largest load | 1.77 s → 0.34 s | 7.82 s → 0.50 s | 5.53 MB → 0.79 MB | 0.064 MB | 30 |
| Student Home | 0.57 s → 0.50 s | 0.75 s → 0.72 s | 0.36 MB → 0.36 MB | 0.036 MB | 30 |

| Target | Result | Status |
|---|---|---|
| p95 at least 30% lower on slow pages | Met for Program Coordinator (79%) and Instructor (94%). The Dean had too few completed loads before the release for a p95; the median fell 94%. Student Home was not slow and changed 4%. | Production verified, Switch View only |
| First load at least 50% smaller where a broad read was replaced | Met: Dean 90%, Program Coordinator 58%, Instructor 86% | Production verified |
| Staff pages under 3 MB | Home 2.86 MB. Instructors and Settings are just over, at 3,033 KB | Production verified, two pages miss by about 1% |
| At most 8 gateway calls for a staff page | Met in the gateway tests; the Dean's earlier load used about 112 | Production deployed |
| Instructor Home under 0.7 MB without the workspace | 0.79 MB | Production verified, missed |
| Draft-only save p95 under 1 s | 30 saves on real workspaces, each rolled back: median 313 ms, p95 548 ms, slowest 735 ms | Production verified in the database; time in the browser is extra |
| No lost records or weaker access | Record counts and hashes match before and after the release and the save test; access tests pass for ordinary, Switch View and refused accounts | Production verified for records; access by tests |

### Switch View matrix

| Check | Result | Status |
|---|---|---|
| Four roles open with their own records | One academic read each | Production verified |
| Fast switch from Dean to Program Coordinator | The first request was cancelled and the page showed the Program Coordinator's records | Production verified |
| Reload | Restores the chosen account with one academic read | Production verified |
| Back and Forward | Keep the account and the page | Production verified |
| Stale save | Five tries, each refused with 409 in 0.37 to 1.55 s; nothing changed. The planned `40001` to `PT409` migration is not needed | Production verified |
| Revoked or changed access | Covered by `support-subject.test.ts` and `admin-reload.spec.ts`. Not tried on production because it would change a real account | Locally verified |
| Ordinary sign-ins | No production timings. They need the owners of those accounts to sign in | Blocked |

### Deliverables

| # | Deliverable | Where | Status |
|---|---|---|---|
| 1 | Current entity relationship diagram | [Current relationships](#current-relationships) | Complete |
| 2 | Improved relationship diagram | [Class, offering and assignment tables](#class-offering-and-assignment-tables) | Complete as a proposal; the change is Deferred |
| 3 | Current loading pipeline | [Request pipeline](#request-pipeline) describes the state before this work | Complete |
| 4 | Demand-driven pipeline | [Pipeline after the release](#pipeline-after-the-release) | Production verified |
| 5 | Schema and integrity audit | [Current relationships](#current-relationships), [Baseline](#baseline-and-measurement-limits) | Complete |
| 6 | Query and index audit | [Index decisions](#index-decisions), [Home read](#home-failed-on-production-after-the-first-release) | Complete |
| 7 | Loading by role | [Loading by role](#loading-by-role) | Production verified |
| 8 | Request and response contracts | [Loading by role](#loading-by-role), [Request pipeline](#request-pipeline) | Complete |
| 9 | Migration and compatibility plan | [Migrations](#migrations) | Production deployed |
| 10 | Before and after benchmark | [Results on production](#results-on-production) | Production verified, Switch View only |
| 11 | Access regression results | [Switch View matrix](#switch-view-matrix) and the release gate | Locally verified, except where the matrix says production |
| 12 | Remaining limits | [Remaining limits](#remaining-limits) | Complete |

### Pipeline after the release

```mermaid
flowchart LR
    A[Verified account or selected subject] --> B{Page}
    B -->|Staff Home, Schedule, Delivery| C[Read for one term]
    B -->|Other staff pages| D[People, rosters or performance read]
    B -->|Instructor Home| E[Assigned classes with counts]
    B -->|Open class| F[Records of that class]
    B -->|Student| G[Own courses and released work]
    A --> H[Workspace with known revision]
    H -->|Same revision| I[Unchanged, about 100 bytes]
    J[Draft save] --> K[Workspace row and draft counts]
    L[Publish or syllabus save] --> M[Changed course and publication rows]
    N[Pulse question] --> O[Summary or named collections]
```

### Loading by role

An ordinary account calls the database function under its own access rules. Switch View calls the matching operation of `edupulse_support_action`, which checks the Admin and the selected account first. Both return the same fields.

| Page | Database function | Switch View operation |
|---|---|---|
| Dean and Program Coordinator Home | `edupulse_management_home(term, compact)` | `academic.management.home` |
| Schedule | `edupulse_management_schedule(term)` | `academic.management.schedule` |
| Syllabi & Delivery | `edupulse_management_delivery(term)` | `academic.management.delivery` |
| Instructors, Students, Course loads, Settings | `edupulse_management_records('people')` | `academic.management.records` |
| Program Coordinator Records | `edupulse_management_records('rosters')` | `academic.management.records` |
| Dean Performance | `edupulse_management_records('performance')` and `edupulse_management_participation` | `academic.management.records` and its participation operation |
| Students page, rows on screen | `edupulse_management_student_records(emails)` | its matching operation |
| Instructor Home | `edupulse_instructor_records()` | `academic.instructor.records` |
| Open class | `edupulse_instructor_class(courses)` | `academic.instructor.class` |
| Student | `edupulse_student_course_loads()` and the released publications | the same student operations |

Moving between the sections of an open class makes no request. Opening a class on production read 2,096 KB (110 KB compressed) in 1.1 s.

### Findings register

| ID | Problem and severity | Cause | Solution | Evidence | Status and remaining risk |
|---|---|---|---|---|---|
| P-01 | High. Staff pages loaded the whole college record | One shared read served every page | A small read per page group, DEC-20261228-014 | Results table | Production verified. Instructors and Settings are just over 3 MB |
| P-02 | High. The Dean's read failed with 503 | The read passed the 8 s database limit | P-01 | 4 failures before, none in the repeat | Production verified |
| P-03 | High. Home failed after release `a92ab338` | Access policies hide row counts, so the planner compared every pair of rows | `20261229100000_management_home_joins.sql`, DEC-20261228-025 | 11.7 s to 0.14–0.18 s in the database | Production verified. New reads must be timed at production volume |
| P-04 | High. Dean Performance froze the browser | Work repeated for every table cell, very large tables and chart labels measured one by one | Paged tables, totals and notes, DEC-20261228-026 | `performance-volume.spec.ts` | Production verified on 29 December 2026 on commit `49cfd636`. The page opened in 2.5 s with 1,274 page elements and no pause above 0.3 s. Two views still pause for about 2 s when all courses are chosen, see [Remaining limits](#remaining-limits). |
| P-05 | High. Instructor Home loaded every class's results | Shared broad read | Counts first, class records on opening, DEC-20261228-015 | Results table | Production verified. 0.79 MB against a 0.7 MB target |
| P-06 | High. Saves took about 3 s, 8.4 s at worst | Each save rewrote all courses, publications and enrollments under one lock | Save only what changed, DEC-20261228-016 | p95 548 ms | Production verified. A syllabus or class-list save still rebuilds that instructor's records |
| P-07 | Medium. Slow student course read | Ten workspaces were unpacked for each call | Indexed registration rows | 318 of 356 ms removed from that step | Production deployed |
| P-08 | Medium. Pulse read all records for a count | Broad snapshot for each question | Account summary and named collections, DEC-20261228-017 | Comparison with the earlier calculation | Production deployed |
| P-09 | Medium. Each page requested its records twice | A workspace confirmation cleared the read | Reuse when the revision is the same, DEC-20261228-002 | One request on production | Production verified |
| P-10 | Medium. Cancelled pages kept reading | The request signal was not passed on | Cancellation in every page of a read | Cancelled request seen when switching quickly | Production verified |
| P-11 | Low. The API ran far from the database | Default region | Singapore region | Region headers | Production verified |
| P-12 | Medium. Class, offering and assignment live in typed records | Existing design | Keep it for now, DEC-20261228-018 | Handover tests | Deferred until a review condition in the decision is met |
| P-13 | Low. Separate reads for one workspace item | The workspace is one document | Not built | Unchanged workspace answers take 78 to 126 bytes | Deferred, DEC-20261228-016 |

### Migrations

Thirteen migrations, `20261227064700` to `20261229100000`, went to production on 28 December 2026. They add read functions, two private lookup tables and indexes, and replace function and trigger bodies. One of them, `20261229090000_finished_week_lock.sql`, belongs to the instructor work. None removes or rewrites academic records. The definitions of the replaced functions and triggers were saved with a copy of the records before the push.

To undo the release, redeploy the previous commit and restore the saved definitions. The database functions are called by the server only, so an open browser tab does not depend on their names.

### Remaining limits

- Ordinary sign-ins, slow networks and first visits after a quiet period were not timed on production.
- The Instructors and Settings pages and Instructor Home miss their size targets by a small amount. Their compressed size is far below 1 MB.
- Pages opened from a link to one assessment or material still use the full read.
- With all courses chosen, opening **Learning Materials** on the Dean's Performance page holds the browser for about 2.4 s and **By Topic** for about 1.9 s. With one course chosen the longest pause was 0.6 s.
- Tests of generated courseware use a controlled model. They do not measure the quality of real writing.
- The first-course-load reset stays halted. This work did not touch it.

## Current relationships

The diagrams show the hosted application catalog, grouped by workflow. Public table names omit the `edupulse_` prefix. Some tables have several account foreign keys. The diagrams show the primary relationship and label additional account references where relevant. Institutional rows represent typed records with term, course, and block links encoded in keys or JSON. The dashed workspace projection edge represents processing rather than a foreign key.

```mermaid
erDiagram
    AUTH_USERS ||--o| WORKSPACES : owns
    AUTH_USERS ||--o| STUDENTS : account
    AUTH_USERS ||--o| STAFF_PROFILES : profile
    AUTH_USERS ||--o{ COURSES : instructor
    AUTH_USERS ||--o{ INSTITUTIONAL_RECORDS : updated_by
    WORKSPACES ||..o{ COURSES : projects
    COURSES ||--o{ ENROLLMENTS : course
    COURSES ||--o{ PUBLICATIONS : course
    COURSES ||--o{ DELIVERY_SCHEDULES : course
    AUTH_USERS ||--o{ ENROLLMENTS : instructor
    PUBLICATIONS ||--o| ASSESSMENT_KEYS : private_key
    PUBLICATIONS ||--o{ ATTEMPTS : publication
    PUBLICATIONS ||--o{ ASSESSMENT_SESSIONS : publication
    PUBLICATIONS ||--o{ MATERIAL_ACCESS : publication
    PUBLICATIONS ||--o{ MATERIAL_PROGRESS : publication
    PUBLICATIONS o|--o{ NOTICES : publication
    AUTH_USERS ||--o{ ATTEMPTS : learner_or_instructor
    AUTH_USERS ||--o{ NOTICES : recipient
    AUTH_USERS ||--o{ SUPPORT_EVENTS : actor_or_subject
```

```mermaid
erDiagram
    AUTH_USERS ||--o{ CLASS_CODES : instructor
    CLASS_CODES ||--o{ CLASS_JOINS : code
    AUTH_USERS ||--o{ CLASS_JOINS : student
    AUTH_USERS ||--o{ CLASS_ANNOUNCEMENTS : instructor
    AUTH_USERS ||--o{ COURSE_LOAD_IMPORT_RECEIPTS : actor
    AUTH_USERS ||--o{ TEACHING_HANDOVER_BUNDLES : source_owner_and_creator
    TEACHING_HANDOVER_BUNDLES ||--o{ TEACHING_LOAD_CONTINUITY : bundle
    AUTH_USERS ||--o{ TEACHING_HANDOVER_COPIES : recipient_and_creator
    AUTH_USERS ||--o{ TEACHING_HANDOVER_FILES : owner
    AUTH_USERS ||--o{ SYLLABUS_SHARES : sender_and_recipient
    AUTH_USERS ||--o{ LOCAL_SYLLABUS_LINKS : owner
    LOCAL_SYLLABUS_FILES ||--o{ LOCAL_SYLLABUS_LINKS : checksum
    PUBLICATIONS ||--o{ PIPELINE_ACTIVITY_GRANTS : publication
    PUBLICATIONS ||--o{ TOPIC_COMMENTS : publication
    TOPIC_COMMENTS o|--o{ TOPIC_COMMENTS : reply_to
    PUBLICATIONS ||--o{ TOPIC_SUBMISSIONS : publication
    COURSES ||--o{ PRACTICE_SETS : course
    PUBLICATIONS ||--o{ PRACTICE_SETS : source_publication
    PRACTICE_SETS ||--o| PRACTICE_KEYS : private_key
    PRACTICE_SETS ||--o{ PRACTICE_ATTEMPTS : set
```

```mermaid
erDiagram
    AUTH_USERS ||--o{ PULSE_THREADS : owns
    PULSE_THREADS ||--o{ PULSE_MESSAGES : owner_and_thread
    PULSE_THREADS ||--o{ AGENT_MEMORY : owner_and_thread
    PULSE_MESSAGES o|--o{ PULSE_MEMORIES : source_message_and_owner
    AUTH_USERS ||--o| PULSE_PREFERENCES : owner
    AUTH_USERS ||--o{ AI_DOCUMENTS : owns
    AI_DOCUMENTS ||--o{ AI_CHUNKS : document
    AUTH_USERS ||--o{ SOURCE_ARCHIVES : owner
    AUTH_USERS ||--o{ PROVIDER_CONNECTIONS : owner
    AUTH_USERS ||--o{ AGENT_RUNS : actor
    AUTH_USERS ||--o{ AUDIT_EVENTS : actor
    AUTH_USERS ||--o{ ACADEMIC_EVENTS : actor
    AUTH_USERS ||--o{ POPULATION_BATCHES : actor
    AUTH_USERS ||--o| REQUEST_LEASES : owner
```

Private tables `class_load_writes`, `roster_projection_context` and `teaching_handover_writes` have no foreign keys. Handover copies and files reference accounts. Other continuity associations are checked in application and function contracts. The enrollments table references an instructor and course. Learner linkage follows the roster and enrollment predicates and has no direct student-account foreign key in this table. Published assessments, sessions, material access, progress, pipeline grants and practice records use explicit account references where shown in the hosted catalog.

| Domain | Authority and relationship notes |
| --- | --- |
| Identity and institution | Supabase Auth and verified role metadata establish the actor. Staff profiles and the registered student directory supply institutional attributes. The support gateway verifies the selected subject and records delegated actions. |
| Terms, catalog, class assignment | Typed institutional records supply management catalog, term, course loads and block definitions. Instructor-authored course projections reference the instructor. Load continuity maps old work into the reassigned class under existing handover rules. |
| Teaching and delivery | Workspace JSON stores revisioned authoring state and retained attachment references. Course and publication rows project the approved teaching and delivery state. Delivery schedules scope release to course/block. Syllabus shares track sender and recipient. |
| Learner records | Enrollments are the relationship between learners and courses/blocks. Attempts, sessions, access and reading rows refer to the publication and carry learner identity and applicable version. Practice sets are separate from official assessment results. Private answer keys and topic work use additional private relations. |
| AI, files and operations | AI documents/chunks and source archives hold owner-scoped provenance; Supabase Storage retains original bytes. Provider credentials, conversation messages, memories, run and audit entries retain their own scope. The agent execution graph is separate from these relationships. |

## Baseline and measurement limits

| Production observation | Result |
| --- | --- |
| Public tables named `edupulse_%` | 29 tables, RLS enabled on all 29, about 117 MB including indexes and TOAST. The count excludes private and managed schemas. RLS enablement alone does not establish correct policies. |
| Private tables | 20 tables in `edupulse_private`, all with RLS enabled. Catalog foreign-key nullability and single-reference uniqueness were checked separately for the diagrams. |
| Exact counts from selected tables | 91 courses, 546 publications, 2,988 enrollments, 8,815 attempts, 68,805 notices, 10 workspaces. Counts are global catalog diagnostics, never dashboard payloads. |
| Allocated space | Notices 38,182,912 bytes, attempts 10,993,664, workspace 6,447,104, enrollments 5,890,048, publications 3,547,136. Several live-row estimates were zero despite exact rows, so use estimates with care. |
| Workspace document size | Hosted JSON text across ten workspaces measured 51 bytes minimum, 674,009 bytes median, and 2,012,015 bytes maximum. These are document sizes before HTTP compression or response framing. |
| SQL statistics | `pg_stat_statements` installed in `extensions`. The initial filtered snapshot had 553 entries and 22,296 cumulative calls, totaling 3,100,834 ms. The filter covers statements mentioning the app prefix and includes maintenance and diagnostic traffic. |
| SQL families | A later filtered sample attributed 15,460 calls and 2,075,679 aggregate ms (7,822 ms maximum) to statements mentioning the support gateway. Workspace-save statements accounted for 63 calls and 191,999 aggregate ms (8,423 ms maximum). These are normalized statement families pooled across operations, not separate Switch View or save workflow traces. |
| Activity sample | Six client connections, zero lock waits and zero idle transactions at inspection time. This is a point sample. |
| API/database regions | Vercel inspected the previous Ready deployment in `iad1` (Washington, D.C.). The linked Supabase project inventory reports `ap-southeast-1` (Singapore). The candidate pins the API to Vercel `sin1`. Verify region and timing after release. [Vercel region codes](https://vercel.com/docs/regions) |
| Advisor observations | The linked WARN-level inspection reported authenticated execution of existing security-definer RPCs and row-by-row policy initialization warnings, including source archives and delivery schedules. Review these in the context of the RPC and policy contracts before altering privileges or predicate evaluation. [Advisor rule for RPCs](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) and [advisor rule for policy initialization](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan). |
| Missing evidence | No authenticated production browser traces or per-workflow latency distributions collected in this checkpoint. Cumulative SQL statistics cannot provide p50, p95 or p99. Cold/warm, constrained-network, API serialization, response-size and browser rendering baselines are pending. Two concurrent linked CLI diagnostics encountered temporary pooler authentication failures. Subsequent catalog inspection succeeded sequentially. |

A read-only `EXPLAIN (ANALYZE, BUFFERS)` for one recipient's 50 latest visible notices returned 28 rows in 21.566 ms with 29 shared buffer hits and one read at the root. PostgreSQL used the existing recipient/time index. The query selected a representative recipient inside SQL under the diagnostic role and disclosed no identifier. This is one SQL execution, outside the authenticated RLS and API path. Use the existing index for the first bounded-notice prototype.

Index inspection counted five notice indexes, four each on publications, attempts and enrollments, three on institutional records and one on workspaces. The sample included zero-scan indexes on several relations. This counter does not distinguish integrity constraints, idle query patterns and reset history, so index changes require the affected query plans and invariants.

A linked read-only plan for the exact confirmed course-load count in first semester AY 2026–2027 used `edupulse_load_owner_course_block`, matched 27 rows and removed 132 through the JSON term predicates. The query recorded 364 shared buffer hits and two reads, with 13.627 ms planning and 131.785 ms execution. This is one diagnostic-role execution. Use the production distribution and authorized query variants to compare an existing-index baseline before adding an index.

An aggregate-only comparison on the 546 hosted publications found 1,030,849 bytes of complete row JSON, including 767,013 bytes of content. A sample list of ID, course, instructor, week, type, title and active status totaled 140,683 bytes, about 86% smaller for this collection. This is a projection sizing sample with no rows exported. A release contract must add the fields its consumers need for visibility and version checks, and then measure authorized API responses and compressed transfer separately.

### Local CPU benchmark

Node 24 on the development laptop, 100 samples per path after 10 warm-ups, using a 1,318,325-byte synthetic JSON document. The benchmark isolates JSON work while other local checks were running. Times are milliseconds.

| Operation | Before p50 / p95 / p99 | After p50 / p95 / p99 |
| --- | --- | --- |
| Repeat academic snapshot parse and key enumeration | 2.28 / 5.71 / 6.96 | Parse and enumeration removed from rerenders |
| Serialize workspace journal for two stores | 15.54 / 34.45 / 74.90 | 9.90 / 35.99 / 101.35 |

Journal serialization count fell from two to one. Median CPU time fell about 36% in this sample, while the tail was noisy and showed no improvement. Storage writes, initial network transfer, page readiness and production latency were outside this microbenchmark.

## Request pipeline

```mermaid
flowchart LR
    A[Auth and selected subject verification] --> B[Workspace GET]
    A --> C[Academic GET]
    A --> D[Actor scoped AI services]
    B --> E[Owner workspace or audited support RPC]
    C --> F[Authorized tables or paged support RPC]
    F --> G[Full snapshot with auxiliary reads]
    E --> H[Workspace journal and revision]
    G --> I[Academic context and route selectors]
```

An ordinary Dean read starts eleven table traversals, then reads faculty, directory and participation, plus roster-year enrichment when applicable. The selected Dean uses the same eleven resources through the support gateway with a 100-row publication page and 500-row pages for other tables. Ordinary tables use 1,000-row pages. Student startup also calls assigned loads and home block, a publication RPC, classroom reads, schedule and receipts. These are source-derived request dependencies and minimums, not measured network traces. Authorization and support-subject resolution add separate calls. Large Node responses are transported with backpressure, but assembling and encoding the snapshot still happens first.

| Current request | Response and boundary |
| --- | --- |
| `GET action=support&subject=<id>` | Verified selected-account identity for restoration. The Admin credential supplies the actor. The selected ID is a requested scope, and the gateway checks the account's current role and availability. |
| `POST action=support` | Explicit enter or exit gets the current subject through the audited support path. Restoring a saved view uses the GET path. |
| `GET action=academic` | Existing authorized arrays, optional auxiliary collections, and server time. The support header is resolved before reading academic data. A required page failure errors the snapshot. |
| `GET action=workspace` | Mode, revision, timestamp and validated workspace snapshot. Known revision is accepted for an ordinary owner. A verified Admin selected-account read uses `workspace.read`. |
| `PUT action=workspace` | Existing expected revision and document. The revision-checked transaction applies the projection. Conflict returns the existing recovery path. |
| Authorized publication or file read | Selected publication version and attachment permission determine access. Existing commands handle explicit learner activity and file bytes remain under the current storage authorization. |

The browser already aborts obsolete reads. This checkpoint propagates cancellation to the effective-subject lookup, scoped Supabase transport, ordinary and support academic pagination, and workspace reads. The active view still receives the same DTO and error states. A single Pulse account-context resolution shares the academic promise if its name fallback and account summary both need it.

## Proposed demand-driven contracts

This is the target read relationship model. The diagram groups relationships logically. It does not propose replacing existing stored identifiers or moving all JSON fields into tables.

```mermaid
erDiagram
    INSTITUTION ||--o{ PROGRAM : offers
    ACADEMIC_PERIOD ||--o{ OFFERING : schedules
    PROGRAM ||--o{ OFFERING : scopes
    CATALOG_COURSE ||--o{ OFFERING : identifies
    OFFERING ||--o{ CLASS_BLOCK : groups
    CLASS_BLOCK ||--o{ ASSIGNMENT : teacher_history
    INSTRUCTOR ||--o{ ASSIGNMENT : holds
    STUDENT ||--o{ ENROLLMENT : has
    CLASS_BLOCK ||--o{ ENROLLMENT : admits
    OFFERING ||--o{ PUBLICATION : releases
    PUBLICATION ||--o{ ATTEMPT : records
    ENROLLMENT ||--o{ ATTEMPT : authorizes
```

```mermaid
flowchart LR
    A[Authorized actor and effective subject] --> B[Role and term summary]
    A --> C[Authorized route or explicit selection]
    C --> D[Class, block or publication detail]
    D --> E[Cursor page and independent totals]
    C --> F[Workspace metadata or selected draft]
    F --> G[Revision checked authoring transaction]
    G --> H[Changed course or block projections]
    A --> I[Bounded Pulse intent]
```

| Entry point | Essential data | On demand |
| --- | --- | --- |
| Direct Admin | Operational summaries and verified role picker | Search directory pages, role history and selected-subject data |
| Dean / Program Coordinator | Confirmed loads and exact totals for the selected term | Detail by instructor or class/block, authorized directory and delivery aggregates |
| Instructor | Assigned load/class identifiers and display cards | Selected class plan, roster, submissions, grading and original attachment |
| Student | Own enrollment and released overview | Selected Stream topic/material, personal scores, submitted-result review |
| Pulse | Intent-specific facts and bounded evidence | Selected source, relevant course or assessment result |

Each proposed projection takes validated term/resource filters as applicable. Summaries return exact authorized totals. Details return explicit columns and a stable cursor with a unique tie-breaker. Existing GET contracts remain the compatibility path until ordinary and delegated callers have parity. Use the verified support gateway and the same effective role/RLS predicates. Keep existing IDs and use offering-to-assignment and offering-to-enrollment relationships for traversal. Treat a future stable offering key and normalized assignment history as proposals pending lineage and handover validation.

### First structural checkpoint

Start with term-scoped management Home. Accept the same academic year and semester values that the current screen accepts, including its read-only all-terms view. Return confirmed assignment identities and card/table fields, term choices and exact summary totals. Keep the search predicate and cursor distinct from the totals scope. Preserve current row actions through existing load keys, expected instructor checks and the audited selected-account path. Instructor details, student lists and content inspection continue to resolve on their respective authorized operations. Return an explicit failure if a required projection is unavailable. The existing dashboard fixture and a dense management fixture must agree on totals, ordering and historical behavior before routing is switched.

The linked aggregate check on 27 December found 88 `course_terms` and 159 `loads` with both raw term fields present. All 2,286 `rosters` and 67 catalog `courses` lacked at least one of those fields. Therefore a blanket term predicate on these typed records would hide related membership and catalog data. Resolve the term's load keys first and follow the existing assignment and block relationships for roster totals. `courseAssignments` currently reconciles the recorded block roster with matching active enrollments and legacy block references. Preserve that result before paging, and load personally identifying roster details only for the authorized action that needs them. The 159 load records contained approximately 1.04 MB of JSON text, with `SourceRows` present in 59 records. The initial table needs summary values, while upload review and edit still need their current source metadata on demand. [Supabase index guidance](https://supabase.com/docs/guides/database/postgres/indexes)

Deploy new database operations additively with stable parameter lists and explicit role grants. Test both ordinary staff and selected staff support before changing the browser path. Rollback restores routing to the existing read operation and leaves the additive database operation available while clients drain. The following checkpoint can scope individual class reads by the authorized class and block. That contract should return summaries independently from cursor-paged roster or result detail, with publication-version checks at the reader. Workspace write decomposition follows only after measuring trigger cost and writer dependencies. Maintain one revision authority during any transitional read model.

The term Home candidate uses `edupulse_management_home(term)` for both direct management sessions and the existing verified support gateway. `AcademicContext` selects that contract for the eligible Home route and keys its five-minute snapshot by term as well as effective account and role. The Excel review also uses the same term read for management. Application records are selected through the load, course and block relationships. The response carries projection fields and released publication metadata, without assessment attempts, reading-progress records or publication bodies. The account directory and notices still use their current contracts, and the Home projection preserves global term and block choices and lightweight alert inputs. Other routes still use the established academic read. Scope and payload comparisons are verified in the synthetic SQL test. Authenticated hosted latency remains pending.

The isolated fixture with 2,286 unrelated termless roster rows reduced the serialized academic portion from 528,570 bytes to 2,444 bytes. The SQL checks validate exact Home counts and direct/delegated response parity for Dean and Program Coordinator. Eight desktop and mobile browser checks verify the term request, legacy route handoff and selected-account reload. These measurements exclude directory and notices and are local fixture evidence.

## Findings and checkpoints

This table is the working list of 26 and 27 December. The [findings register](#findings-register) holds the final state.

| Finding | Evidence and severity | Implemented or next | Verification and remaining risk |
| --- | --- | --- | --- |
| Obsolete requests continue paging | High. `AcademicContext` cancels the browser fetch, but `readAcademic` and `readWorkspace` previously lacked the request signal. | Thread cancellation through ordinary and delegated reads and stop pagination between pages. | Synthetic regression aborts first-page fetches and asserts zero subsequent pages/RPCs for both management paths. Upstream SQL cancellation timing depends on the proxy. |
| Repeated serialization and parsing | Medium. `AcademicContext` evaluated cache parsing on every render, and `WorkspaceContext` serialized the same journal separately for each browser store. | Initialize snapshot once per session mount and serialize once per journal persistence effect. | Source operation count is zero repeat parses per rerender and one rather than two serializations per persistence effect. No measured browser CPU percentile yet. |
| Repeated staff delivery scans | Medium. Staff course load rows previously ran the single-course filter over the same publication and schedule lists for every assignment. | Group released publications and schedules by projected course once per list. Call the same delivery calculator for each assigned syllabus. | At 91 synthetic assignments and 546 publications, the batch matched all prior summaries. Publication keys were read 637 times instead of 49,686. The result isolates computation from rendering, fetches, and selection of the assigned syllabus. |
| Whole institutional read behind initial views | High. `academicRows` and support pages assemble complete authorized records. `readAcademic` is shared across unrelated routes. | Start the structural checkpoint with term-scoped confirmed loads on management Home and measure ordinary and delegated paths. Keep class, directory, publication and result detail independently keyed. | Pending contract tests, exact count parity, authorization and payload benchmarks. |
| Full workspace in every view | High. `WorkspaceContext` starts a GET at identity entry. The existing conditional metadata response applies only to ordinary owner requests with a known revision. | Separate route-independent recovery metadata from teaching-editor access, preserving revisions and dirty-journal behavior. | Pending field dependency and Admin support validation. |
| Broad Pulse reads | High. `accountContext.ts` can read an academic snapshot twice in one resolution. | Share one promise per resolution. Next use bounded authorized facts by intent. | Branches now share the request-local result. Independent prompts and selected accounts still resolve separately. |
| Projection write amplification | Investigation. Workspace trigger migrations `20261125111555`, `20261125112525`, `20261125122500` and `20261125123200` implement bounded scopes, deduplication, materialization and a save budget. `20261128102811` provides paged support. | Compare representative save and rollover plans before narrowing updates. Preserve atomic writes and handover lineage. | No trigger SQL changed. Costs for changed versus unchanged writes remain unmeasured. |
| Indexing and migration | Investigation. Scan counters and relation sizes establish candidates but do not prove a missing index. | Inspect existing definitions, advisor results and plans under representative predicates before proposing additions. Validate with local migrations and a clean linked dry run at release. | No schema changes in this checkpoint. |

Measure ordinary and Admin transitions separately on fresh and warm sessions. Collect selection-to-navigation, selection-to-first data, completion, normalized request and cancellation counts, encoded bytes, handler/database timing and browser parse/render spans. Establish sample counts before reporting p95 or p99. Evaluate the proposed 30% latency and 50% payload targets on the same workload before and after scoped projections ship. Use synthetic identities and realistic data volumes for repeatable comparisons. Record production results separately.

## Admin transition coverage

The demand-driven history checkpoint defers the conversation-list request while Pulse is closed and idle. Opening Pulse or resuming a conversation starts the account-scoped list read. A separate candidate also defers provider health until Pulse, AI Settings, or the courseware generation workspace opens. Academic records and workspace load independently. The two deferments remove one conversation request and one health request from the previously observed closed-panel transition pattern. Hosted latency percentiles remain unverified.

Clean workspace cache revalidation reuses the existing owner endpoint and adds the revision check inside the selected-account support gateway. A delegated fixture returned 88 bytes for a matching revision and 21,125 bytes when the complete workspace was needed. The support read stays a single RPC and the migration changes no data or function permissions. Initial loads and draft reconciliation still use complete snapshots. Syllabus and item-level reads remain separate modernization work.

The Pulse workspace summary reads exact counts and the first 12 syllabus headings, statuses and outline lengths for the authorized owner. Pure saved-syllabus and draft queries use this single projection. A native request check confirmed that no academic read accompanies the summary for **Show my syllabi**. The isolated 13-syllabus fixture used 1,047 bytes for the summary versus 57,461 bytes for the input workspace document. This is a serialized fixture comparison. Hosted query latency and the mixed-intent academic snapshot remain open.

Management Schedule reads confirmed assignment and meeting fields for the selected term. It retains inherited source-row meeting times, calendar classifications, term choices and the compact inputs used by global alerts. The same ordinary and delegated read contracts omit publication bodies, marks and roster rows. Opening the Pulse class-list review requests the authorized metadata needed to match and confirm the uploaded list. The isolated fixture reduced the primary Schedule payload from 526,282 bytes to 1,645 bytes before notice traffic.

A fresh linked read of aggregate row counts again found 159 loads and 88 course-term records with complete period fields, 67 legacy catalog records with incomplete periods, and 2,286 roster records with incomplete periods. `pg_column_size(data)` reported 276,104 stored bytes for loads and 815,103 for rosters. These are database storage sizes, which differ from JSON response bytes. The inspection sent no production academic writes.

The linked current-term projection has 43 courses and 2,988 enrollment rows. Of the 2,286 institutional placement rows, 1,032 matched an enrollment by email and 1,032 matched by student number. None matched both normalized email and block. This confirms that an institutional placement block cannot be treated as an enrolled course section. Home derives membership from loads and course enrollments, and joins the active student directory by normalized email for year level. A single buffered plan for the diagnostic email/block join took 119.55 ms with 411 shared-buffer hits and zero reads. It measured the mismatch query only and is excluded from hosted workflow latency and index recommendations.

Syllabi & Delivery now has a candidate term projection. The existing participation calculation accepts the selected course IDs before reading roster and activity inputs. The response includes the course and block-window fields needed to interpret totals, with no learner or score rows. A native fixture compared the result with the previous calculation and verified term and delegated-role parity. The projected fixture payload was 2,135 bytes versus 526,777 bytes for the broader academic records, excluding the separate notice traffic.

| Transition | Existing regression evidence source |
| --- | --- |
| Admin into the four roles and hard reload | `admin-reload.spec.ts` covers a verified selection or picker for each role. `account-support.spec.ts` checks management records for both staff roles and the original token in Student view. |
| Return to Admin | `admin-reload.spec.ts` checks selected-subject clearance before another reload. |
| Same-role account change and pending read | `admin-reload.spec.ts` releases a previous instructor's response after selecting a different instructor and checks isolation. The native cancellation test checks work at the database transport. |
| Verification unavailable or role changed | `admin-reload.spec.ts` checks retry, unchanged URL, a gated changed subject and explicit exit. `support-subject.test.ts` checks rejected stale permission and role claims. |
| Remaining measurements | Dedicated cold/warm production switch traces, cross-role rapid switching under realistic feed volumes, and complete timing of first meaningful data are pending. |

## Conditional workspace refresh

The ordinary owner or verified selected account sends the confirmed cloud revision on reload and explicit Settings refresh when the workspace is clean. A matching `known` response omits the document. A changed revision continues through the authorized full read and the normal conflict checks. Cold entry and dirty-draft recovery still require a complete authorized document. Based on the median stored document size, a match avoids roughly 674 KB of uncompressed text. This estimate uses database storage evidence and has yet to be validated in authenticated HTTP traffic.

## Staff delivery calculation

The paired synthetic run compared the prior repeated single-course calculation and the batched calculation over the same 91 assignments and 546 publications. Node 24 ran 100 samples per variant after 10 warm-ups, alternating execution order. Summaries were equal. The timings cover the calculation only.

| Variant | p50 ms | p95 ms | p99 ms | Publication key reads |
| --- | ---: | ---: | ---: | ---: |
| Per row | 4.80 | 18.75 | 27.55 | 49,686 |
| Grouped by course | 1.89 | 3.82 | 5.86 | 637 |

The synthetic calculation p95 fell about 80%. The server response and the number of authorized records transferred do not change in this checkpoint.

## Admin transition measurement

A locally served production build ran one initial and one repeated switch per role. Playwright supplied synthetic account responses. Timing starts when selecting a named account, reaches the interface when its name appears in the account menu, and reaches the essential dashboard when records are ready (the empty-class state for Student). Bytes are decoded response bodies captured through the ready marker. Canceled or unfinished bodies can be absent. The fixture neither contacted Supabase nor represents production account sizes. Each cell contains a single observation, so these samples do not establish percentiles or before-and-after latency improvement.

| Admin target | First / repeat interface (ms) | First / repeat dashboard (ms) | First / repeat calls | First / repeat body bytes |
| --- | ---: | ---: | ---: | ---: |
| Dean | 486 / 477 | 555 / 504 | 6 / 6 | 1,529 / 422 |
| Program Coordinator | 497 / 460 | 552 / 490 | 6 / 6 | 1,571 / 464 |
| Instructor | 497 / 569 | 585 / 600 | 7 / 7 | 1,750 / 1,750 |
| Student | 548 / 521 | 602 / 551 | 6 / 6 | 1,839 / 732 |

The six calls were support lookup, verified support enter, conversations, academic records, workspace, and provider health. Instructor issued a second academic read. `AcademicContext` invalidates an in-flight projection when the workspace revision settles. Trace the revision sequence and distinguish initial confirmation from a successful mutation before changing that behavior. The development probe saw additional requests during Strict Mode effect remounts, so it should not be used as the production-build request baseline.

In that baseline, the conversation list started when `usePulseArchive` mounted, even when the Pulse panel was closed. `AIContext` cleared health state and started a fresh health read on academic role change. These are separate from the minimum dashboard and support-enter authorization. Before moving them to first use, test an already-open or restored Pulse panel, unsaved message archival when the panel closes, retained Admin threads on return, Settings provider authorization callbacks and refreshed health when provider settings change. Health and conversation responses must resolve for the correct principal and delegated scope.

## Verification ledger

- Focused native run passed 12 tests across Pulse context, support authorization and workspace revision checks.
- Capture run `2026-12-26T14-04-16-787Z-faf60b43` passed both ordinary and selected-instructor Home reload scenes. The two images were opened and reviewed.
- Settings manual refresh browser run passed 4/4 on desktop and phone. Fresh owner reloads and delegated refreshes sent full reads. Owner manual refresh sent the confirmed revision. Capture run `2026-12-26T14-11-15-853Z-e3ac078e` passed the retained-reader and refresh scene, with all three resulting images reviewed.
- Focused Admin browser run passed 18/18 on desktop and phone across four selected-role reloads, late same-role replies, explicit retry and rejected selected subjects. This is synthetic functional evidence. It does not establish production Switch View latency.
- Staff delivery native regressions passed 4/4. Capture run `2026-12-26T14-17-28-932Z-8fae70bd` passed all four management scenes. Five manual and walkthrough images were reviewed.
- Documentation and decision memory checks passed. The full native verification and browser suites were started. No production release or migration write has been performed for this checkpoint.

### Academic reads during workspace confirmation

The client reuses an academic read already started or completed in the same account and projection when the workspace confirms the same revision. A confirmed newer revision still invalidates the read. The same scope checks govern owner and verified Admin traffic. The held-response browser fixture counted one completed academic GET when the revision matched and two when the revision advanced. Four desktop and mobile checks passed across ordinary and verified Admin instructor views. Hosted latency remains unmeasured.

### Native verification disk usage

The native runner starts one process per test file and gives each process its own temporary directory. It removes that directory when the process exits, including after failed assertions. This bounds accumulated temporary database and document files during `npm run verify`. Release archives and browser captures still require separate disk space.

### Production archive staging

The current candidate produced 195,399,680 archive bytes when streamed to a byte counter. The release script streams that data directly into the staging extractor, eliminating one approximately 195 MB intermediate file for a source tree of this size. The deployment-control tests verify exact-commit content, private-file exclusion and failure before deployment when the commit tree cannot be read. This check exercised local archive handling only.

### Integrated release gate

GitHub Actions run 52142823254 received candidate 144835c0 but reported that the account is locked due to a billing issue. No verification step started. The local concurrent attempt stopped after two native suites ran out of process memory and Playwright timed out in instructor marking. The focused marking rerun passed on desktop and mobile, and the full native gate was restarted serially. The production database and deployment did not change in this checkpoint.

The production alias resolved to Ready commit c02b2fdf in sin1. A read-only probe of its anonymous health endpoint received HTTP 200 and 908 decoded bytes in 20 consecutive requests. The first request took 2,230.1 ms. The next 19 had a 101.6 ms median and a 146.6 ms empirical p95. Both edge and execution region headers reported Singapore. One first request cannot determine cold-start latency. These numbers describe the anonymous endpoint and do not establish authenticated dashboard or Switch View performance.

The serial native run of the application candidate passed all 133 test files, Vite build and deployment validation. The first serial browser run passed 74 cases and encountered the dark delegated QR setup failure. The test navigated away from the legacy class route before its authorized stream was ready. The corrected test waits for Class Code before visiting Appearance, then checks the active dark theme and all original QR and restoration assertions.

### Browser gate continuation

The interrupted browser run reached case 400 of 1,020. The two failures occurred in the public Home navigation and the Pulse dock layout regression. Both corrected cases and the dock return test passed on desktop and mobile. The new tests keep the actual Home and control checks. A checked Playwright manifest matches 374 passing cases from unchanged test files to the current suite. The complementary list contains all other 646 cases, including both affected files and all earlier skips. Application files are identical across these runs. The linked candidate migration dry run listed only the five reviewed migrations.

### Health check library count

The health endpoint uses a bodyless exact count scoped to the signed-in library. It no longer retrieves document metadata or related chunk counts merely to report library availability. A native simulated Supabase response verifies the count, missing-count behavior and the retained actor boundary during Switch View. Full document operations continue through the established library endpoint.

Instructor Home skips the extra list calculations for its two retained legacy panels until a panel route opens. This removes work from the normal class-card render. Existing record retrieval and the selected class authorization path still apply. No end-to-end latency estimate is attributed to this render change.

### Existing indexes for a selected roster

A linked production read counted active enrollments for one current-term course selected by stable ID order. The buffered plan used the course primary key and the existing course/block enrollment index. It returned 132 active enrollment rows to the aggregate with 13 execution buffer hits and zero physical reads. Planning took 21.464 ms and execution took 19.929 ms in this single sample. This was a direct database diagnostic, without HTTP handling, browser work or an authenticated application role.

The enrollment, student email and publication course indexes already serve relevant access paths. PostgreSQL showed zero estimated live rows for several populated tables in this statistics sample. The counters and single plan are insufficient grounds for a new index or for removing one. Use the existing course/block index when designing the selected roster projection and measure its authorized request before proposing index changes.

### Pulse student course-list intent

Simple enrolled-course questions reuse the joined assignment labels through one database read after authorizing the effective account. The reply includes course and block counts, reports up to 12 labels and links back to the student Home. The regression checks that no broad academic retrieval accompanies this intent. The verified Admin path uses the same student projection through the existing support dispatcher. Mixed academic questions and detailed authorized passages retain their established retrieval.

### Read-only academic commands

The browser previously treated any successful academic POST as a write. Reading a selected publication, answer key, feedback or a class code could therefore trigger an extra broad academic GET. The client now distinguishes these read operations before publishing an invalidation while retaining versioned publication hydration. A native transport test checks unchanged mutation notifications. The delivered-assessment browser regression counts GETs before and after a key read and confirms that a grade still refreshes the displayed results.

### Signed-in production baseline before release

Collected on 2026-12-28 from production commit `c02b2fdf` in one Chrome session, signed in as the verified System Admin and using Switch View. Browser resource timing supplied durations and sizes. No names or records were kept. Each sample repeats the academic GET of the open view. These figures cover Switch View only; ordinary role sign-ins have no baseline yet.

| View | JSON per read | Compressed | Completed reads | Median | p95 | Failed reads |
|---|---|---|---|---|---|---|
| Dean | 27.6 MB | 2.05 MB | 9 | 12.9 s | not reported, slowest 38.5 s | 4 |
| Program Coordinator | 6.78 MB | 0.58 MB | 29 | 2.45 s | 4.84 s | 0 |
| Instructor with the largest load | 5.53 MB | 0.36 MB | 30 | 1.77 s | 7.82 s | 0 |
| Student | 0.36 MB | 0.04 MB | 30 | 0.57 s | 0.75 s | 0 |

- The instructor view also reads a 1.61 MB workspace (0.48 MB compressed).
- Opening any of the four views requested the academic records twice in succession. The candidate removes the second request when the workspace revision has not changed.
- A Supabase sign-in event from another tab restarted the academic read. The candidate no longer ties the read to the identity object.
- Failed reads returned 503 `ACADEMIC_UNAVAILABLE` after 11 to 22 seconds. Two came from an ordinary view opening and its retry with no other test traffic. The `authenticated` role has an 8 second statement limit, and the slowest completed gateway call took 7.8 seconds, so a page exceeding that limit is the likely cause. It was not confirmed in the database log.
- The Dean sample stopped below 30 because repeated reads produced errors on the live service. Reads that overlapped a second test window are excluded from the table.
- One Program Coordinator read of 18.0 seconds ran beside a read-only diagnostic query and remains in the sample.

Status: production measured. The repeat with the same views and method is in [Results on production](#results-on-production).

### Compact staff reads

Status: Production verified on 28 December 2026, see [Results on production](#results-on-production).

| Page group | Read | Data on production records, 28 December 2026 | Earlier full read |
|---|---|---:|---:|
| Dean: Instructors, Students, Records, Course loads, Settings | `edupulse_management_records('people')` and the account directory | about 2.0 MB plus the directory | 27.6 MB |
| Program Coordinator: the same pages | the same read | about 2.0 MB plus the directory | 6.8 MB |
| Program Coordinator: Records | `edupulse_management_records('rosters')` | about 2.5 MB | 6.8 MB |
| Dean: Performance | `edupulse_management_records('performance')` and `edupulse_management_participation` | about 3.0 MB | 27.6 MB |

The sizes are uncompressed JSON from read-only SQL. They exclude the account directory where stated and are not response times. Signed-in timings follow after release.

A Switch View load of these pages uses at most eight gateway calls. The earlier Dean load used about 112. A term change on these pages makes no request because each read already holds every term.

The Students page requests results for the visible page, the open block and the open student. The earlier page received every student's rows. A link with an `item` or `publication` address still uses the full read because it needs that item's content.

#### Home failed on production after the first release

Release `a92ab338` reached production on 28 December 2026 at 22:20 (Manila time). Home returned 503 for the Dean at 22:26, during the first signed-in check. The database stopped the read at its 8 second limit.

- **Cause:** row-level policies hide the real row counts from the query planner. It expected one enrollment and one class-list row, so it compared every pair. With 2,988 enrollments and 2,286 class-list rows the read took 11.7 seconds.
- **Why the gate missed it:** the native and browser tests used a few rows. The size measurements before the release checked bytes, not time.
- **Correction:** `20261229100000_management_home_joins.sql` makes the function match these records by hash. On production records the same read takes 0.14 to 0.18 seconds and returns the same amount of data.
- **Other reads:** every other new read was timed on production records for each role. The slowest took 0.95 seconds. No other function changed.
- **Prevention:** `management-volume.test.ts` runs Home on 90 courses, 3,000 enrollments, 1,300 students and 2,300 class-list rows. It takes 9.8 seconds without the correction and 0.1 seconds with it.

#### Dean Performance froze the browser

Status: Production verified on 29 December 2026 on commit `49cfd636`. The page opened in 2.5 s with 1,274 page elements and no pause above 0.3 s. Two views still pause for about 2 s when all courses are chosen, see [Remaining limits](#remaining-limits).

The Dean's Performance page stopped responding on production on 28 December 2026. The fault is older than release `a92ab338`. The read was quick, and the browser spent its time on the page itself.

- **Calculations:** each table cell searched every attempt and enrollment again. The page now prepares one lookup and reads from it.
- **Size of the page:** thousands of rows and hundreds of columns were drawn at once. Tables now show 50 rows per page. Above 60 assessments, materials or topics, each student has one total until a course is chosen.
- **Charts:** the chart library measures each axis label separately. Crowded charts label fewer points. A note replaces the history chart above 500 attempts and the radar above 60 assessments.
- **Unchanged:** results, access rules, filters and the rows in the CSV downloads.

`performance-volume.spec.ts` opens the page with a synthetic college on desktop and phone. `monitoring.test.ts` compares the new calculations with the earlier ones.

### Instructor and student reads

Status: Production verified on 28 December 2026, see [Results on production](#results-on-production).

| Read | Measured on production records, 28 December 2026 | Expected after release |
|---|---|---|
| Instructor Home, largest teaching load | 5.5 MB full read | about 0.55 MB |
| One open class, largest course | included in the full read | about 1.7 MB, requested only when that class opens |
| Student assigned courses | 356 ms for the registration half, of which 318 ms unpacked ten workspaces | registration rows found by an index |

The sizes are uncompressed JSON from read-only SQL and exclude the instructor workspace. The expected values are estimates until the release is measured.

The instructor Performance page still uses the full read. Moving between the tabs of one class makes no further request.

### Workspace saves

Status: Production verified on 28 December 2026: 30 draft saves, p95 548 ms.

Production saves averaged about 3 seconds, and the slowest took 8.4 seconds (SQL statistics, 28 December 2026). Each save rewrote every course and publication of the instructor and replaced every enrollment.

| Save | Earlier | Now |
|---|---|---|
| Draft text, title or a new draft item | complete projection, system-wide lock, academic reload in the browser | workspace row only, plus the draft counts of the course when they change |
| Publish, withdraw or reschedule | complete projection | changed publications; enrollment rows stay |
| Syllabus or class list | complete projection | complete projection for this instructor |
| Explicit sync | complete projection | unchanged |

Two synthetic draft saves took 125 ms and 193 ms with the earlier functions, and 16 ms and 23 ms with the new ones. These are local database timings on small data. The 1 second p95 target is checked after release.

Saves by button used the complete document until 1 January 2027. On a connection of about 5 kB a second, one live **Save change** timed out and the next took 74 seconds for a workspace of up to 1.9 MB. They now send only the changed items too (T28.33).

The separate metadata read and single-item read from the plan are deferred. [DEC-20261228-016](../archive/decisions-2026-12-25-to-2027-01-02.md) records the reason.

### Pulse account facts

Status: Production deployed on 28 December 2026. Live answers were not timed.

Pulse questions about counts, classes, class lists and result totals use `edupulse_account_summary` in place of the complete academic record. Since 1 January 2027 this includes short questions without "my", such as *How many students are there?* (`countQuestion` in `server/domains/accountContext.ts`). Since 2 January 2027 a question about totals (`totalsQuestion`) makes two reads for an instructor, the summary and the total of the student directory, and a third for management, the faculty list. They run together, and the answer holds the numbers as sentences. The regression compares both calculations for the instructor, Dean and Program Coordinator.

### Class, offering and assignment tables

Decision: keep the current structure ([DEC-20261228-018](../archive/decisions-2026-12-25-to-2027-01-02.md)). The first diagram shows how a class is stored today. The second shows the structure to consider if one of the review conditions in the decision is met.

```mermaid
erDiagram
    COURSE_LOAD_RECORD ||--o{ CLASS_RECORD : parent_load_key
    INSTRUCTOR ||--o{ COURSE_LOAD_RECORD : instructor_id
    INSTRUCTOR ||--|| WORKSPACE : owns
    WORKSPACE ||--o{ COURSE_PROJECTION : projects
    WORKSPACE ||--o{ REGISTRATION_STUDENTS : derived_index
    COURSE_PROJECTION ||--o{ ENROLLMENT : block_section
    COURSE_PROJECTION ||--o{ PUBLICATION : releases
    PUBLICATION ||--o{ ATTEMPT : handover_origin
    HANDOVER_BUNDLE ||--o{ LOAD_CONTINUITY : reassigns
```

```mermaid
erDiagram
    TERM ||--o{ OFFERING : schedules
    CATALOG_COURSE ||--o{ OFFERING : identifies
    OFFERING ||--o{ CLASS_BLOCK : groups
    CLASS_BLOCK ||--o{ ASSIGNMENT : start_and_end
    INSTRUCTOR ||--o{ ASSIGNMENT : holds
    CLASS_BLOCK ||--o{ ENROLLMENT : admits
    CLASS_BLOCK ||--o{ PUBLICATION : delivers
    PUBLICATION ||--o{ ATTEMPT : records
```

### Index decisions

| Index | Decision | Evidence |
|---|---|---|
| `edupulse_academic_events_recent_idx` on creation time | Added | Staff pages read the latest 20 events out of 12,151. |
| Student email and owner on `workspace_registration_students` | Added | They replace unpacking ten workspaces, 318 of 356 ms in the student course read. |
| Term fields inside institutional records | Not added | The table has about 2,600 rows, and the term plan already used the owner, course and block index. |
| Enrollments, publications and attempts | No change | The selected-roster plan used existing indexes with 13 buffer hits. |
| Indexes with zero recorded scans | Kept | The counters appear to have been reset on 20 December 2026, so they do not show that an index is unused. |
