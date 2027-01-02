# EduPulse feature documentation

[decisions.md](../decisions.md) is the required page for every edit. The pages here are for looking things up.

The owner paused the guides and their pictures on 2 January 2027 until the system is finished ([policy](DOCUMENTATION-POLICY.md)). Older pages still name them, for example "Manual 13". They are in Git: `git show dc028df7:feature-documentation/system-manual/13-restored-account-sections/README.md`.

| Folder | Covers | Contents |
| --- | --- | --- |
| [Workflow register](WORKFLOW-REGISTER.md) | Each main flow | The decisions behind it, its checks and the behavior to keep |
| [Backend System](backend-system/README.md) | Backend: API, agents, data stores, security boundaries | [Supabase configuration](backend-system/supabase.md), [Vercel configuration](backend-system/vercel.md), and [scoped latency and recovery decision](backend-system/decisions/006-scoped-latency-and-recovery.md), written from the live services and the repository |
| [Core flow workspace](CORE-FLOW-WORKSPACE.md) | Open work on the Dean, Instructor and Student flow | Open tasks, the owner's requirements, the backlog and the live-run script |
| [Session generated](session-generated/README.md) | Charts, figures and reports | Evaluation data and the results chapter of the capstone paper |
| [Versions](versions/README.md) | Release records | How to read the removed ones in Git |
| archive | History until 2 January 2027 | Old decisions, tracker, agent notes and version history. Search it; do not read it whole |
