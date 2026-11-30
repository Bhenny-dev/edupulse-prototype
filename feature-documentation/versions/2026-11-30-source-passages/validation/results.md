# Validation

- `npm run verify` passed: documentation check exited successfully with the project-owner pause notice, lint/typecheck/model checks/build/deployment check passed, and all 600 unit tests passed.
- Focused browser coverage for instructor course editing and automatic class records passed 42/42 desktop and phone cases. The broad browser suite was stopped at 92/948 after seven failures in legacy `baseline-workflows`, `card-actions`, `citation-repair` and `course-seed` cases that still assert retired selectors, menus or routes; the broad gate did not pass.
- The source citation captures passed 2/2 desktop and phone cases; the updated automatic-records captures passed 5/5. All changed screenshots were opened and visually reviewed.
- The generation graph test rejects invented teaching quotations and accepts a verified replacement. The extraction test removes site controls from a synthetic article. The attachment regression checks assessment grounding in a covered teaching file and its filename. Provider discovery tests use a controlled Gemini transport.
- No live Gemini credential was created or connected in this release pass, so live model generation was not tested. Instructors can connect their own Gemini key in Settings > AI & Knowledge; provider credentials remain account-bound.

## Production

Commit `74c4077f` was deployed from remote `main` as Vercel deployment `dpl_9Y9EN1adPRijmVLP4Vq52MvGLB6N`. Vercel reported `READY` and assigned the canonical alias [edupulse-prototype.vercel.app](https://edupulse-prototype.vercel.app). The public AI health endpoint returned HTTP 200. No database migration was required. The guest health result reports no provider connection; it does not verify a personal Gemini credential.
