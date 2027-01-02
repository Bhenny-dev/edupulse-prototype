# EduPulse System Prototype

- **What:** KCP CIT BSIT capstone. AI-assisted syllabus, courseware and performance system for the College of Information Technology, King's College of the Philippines.
- **Users:** System Admin, Dean, Program Coordinator, Instructor, Student; one role per account. EduSuite stays the system of record. AI output is a draft until people approve it. EduPulse shows scores, not official grades.
- **Data:** Supabase in production; local JSON under `edupulse-app/.data` for development and tests.

Use the model and effort the owner chose for the session. Keep context low: search before reading, read only what the task needs. Concise answers, no unrequested extras.

Longer notes on each feature, until 2 January 2027, are in `feature-documentation/archive/claude-notes-to-2027-01-02.md`. Search it by feature name.

## Where things are (paths in `edupulse-app/`)

- **Public site:** `src/components/landing/classroom/` (3D walk; `mode.js` picks full, lite or flat), `src/pages/public/`. Automated browsers get the flat page unless localStorage `edupulse-walk` is `on`.
- **Class page:** `src/components/classroom/`, opened as `/dashboard?course=<id>&tab=announcements|materials|class-list|scores`. One set of item actions for buttons and chat: `src/utils/classItems.ts`.
- **Student side:** `src/components/academic/`. **Schedule:** `src/pages/Schedule.jsx`, `src/utils/classSchedule.ts`.
- **Course loads:** the College Excel schedule only, `src/utils/loadWorkbook.ts`; block sections `src/utils/blockSections.ts`. School forms print no AM or PM, so 1:00 to 6:59 is afternoon.
- **Drafting:** `src/utils/topicGeneration.ts`, `src/lib/rag/`. **Uploaded files** are shown as the file itself: `src/components/documents/`.
- **Providers:** `server/providers.ts`, `server/gemini.ts`, `server/connections.ts`, `server/providerStore.ts`, `server/modelLifecycle.ts`. A new provider also needs a migration for the CHECK on `edupulse_provider_connections.provider`.
- **Pulse:** `src/components/pulse/`, `src/agents/` (`requestFrame.ts` reads list edits, `classCommands.ts` reads class commands, `operator.js` finds pages and accounts). The three request gates all call `operatorFrame`.
- **Saving:** the workspace read takes `?known=<revision>`; a save sends only what changed.
- **Old tabs after a deployment:** `src/lib/staleBuild.ts` shows a reload banner.
- **Courseware packs:** `scripts/seed-courseware-pack.ts` (dry run by default; refuses the two accounts the owner keeps).

## Traps on this machine

- Low memory: run browser tests with one worker. "Zone" or "memory allocation failed" means no memory; rerun that file alone. Use a fresh `PW_DATA_DIR=.data/<name>` if the health check answers 503.
- A dev server from another session can hold a port. Check before trusting it. Other AI sessions may edit this folder: commit only your own files.
- Git: use `git -c core.autocrlf=true` to stage and compare. Git Bash rewrites arguments that start with `/`. Run the release gate and the deployment from PowerShell.
- PowerShell 5.1: read and write text with `[IO.File]` and UTF-8; `Get-Content` plus `WriteAllText` damages special characters.
- Vercel runs tests with `VERCEL=1`, where every request is a guest: `npm run test:hosted`.
- In Playwright, going to the same address with `#/` does not reload; use `page.reload()`.
- PNG files cannot be read directly. Show them on a localhost page and take a screenshot.
