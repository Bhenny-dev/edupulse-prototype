# EduPulse feature documentation

Read the standing rules in [decisions.md](../decisions.md) first. Before changing a main flow, find its row in the [workflow register](WORKFLOW-REGISTER.md).

| Folder | Covers | Contents |
| --- | --- | --- |
| [System Walkthrough](system-walkthrough/README.md) | Frontend: **what is on each screen**, by role (public site, shared interface, Dean and Associate Dean, Instructor, Student, mobile) | Screenshots of every page, tab, dropdown, popover and modal, with a guide per folder |
| [System Manual](system-manual/README.md) | Frontend: **how to complete each task**, step by step | Numbered steps with a screenshot for each, from sign-in to syllabus, courseware and the AI features |
| [Backend System](backend-system/README.md) | Backend: API, agents, data stores, security boundaries | [Supabase configuration](backend-system/supabase.md), [Vercel configuration](backend-system/vercel.md), and [scoped latency and recovery decision](backend-system/decisions/006-scoped-latency-and-recovery.md), written from the live services and the repository |
| [Core flow workspace](CORE-FLOW-WORKSPACE.md) | Open work on the Dean, Instructor and Student flow | Open tasks, the owner's requirements, the backlog and the live-run script |
| [Session generated](session-generated/README.md) | Charts, figures and reports | Never screenshots |
| [Versions](versions/README.md) | Release records | How to read the removed ones in Git |
| archive | History until 2 January 2027 | Old decisions, tracker, agent notes and version history. Search it; do not read it whole |

Screenshots in the walkthrough and manual are real captures of the documentation capture build (`dist-capture`), made by the Playwright scripts in `edupulse-app/tests/snapshots/`. This build includes preview personas and sample academic data; some manual tasks exercise real documents, while local generative models are retired. Section 08 of the walkthrough distinguishes refreshed synthetic UI fixtures from its earlier hosted account validation. [Capture-run metadata](capture-runs/README.md) records executed suites, source/build provenance and image hashes. Charts and diagrams remain in *session-generated*; release validation evidence is recorded in each version folder.

Every visible change updates its screenshots and guides in the same commit: [documentation policy](DOCUMENTATION-POLICY.md).
