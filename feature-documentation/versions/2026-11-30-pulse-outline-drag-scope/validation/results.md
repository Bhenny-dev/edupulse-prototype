# Validation: Pulse syllabus section generation scope

| Check | Result |
| --- | --- |
| `node --import tsx --test tests/component-scope.test.ts tests/pulse-drafting.test.ts` | Passed, 17/17 |
| `tests/browser/pulse-components.spec.ts` | Passed, 10/10 across desktop and phone; the final scope-specific rerun passed 4/4 across desktop and phone, including actual Pulse drag-and-drop and explicit whole-syllabus scope |
| `npm run lint` | Passed with existing repository warnings |
| `npm run typecheck` | Passed |
| `npm run verify` | Passed: 603 native tests, typecheck, lint, production build and deployment checks |
| `npm run build:capture` | Passed |
| Targeted capture `component-actions.spec.ts -g "Pulse fills every editable field"` | Passed, 1/1; screenshot opened and reviewed at `17-generated-outline-fields.png` |
| `npm run docs:check` | Passed with the repository's owner-paused notice (exit code 0) |
| `npm run test:browser` | Not green: after startup was recovered, the serial 950-case run reached 33 cases and was stopped after the unrelated `approved-syllabus-original.spec.ts` PDF ink assertion failed (`0.349`, expected `> 0.4`). The Pulse component browser suite and targeted drag cases passed separately. |
| Database migration | None required; this is a browser-side scope and patch-boundary correction |
| Push and production deployment | Commit `e65b6a3a1669e9dce185eaa60f78c717f75f10ca` is on `main`. Vercel deployment `dpl_G5ZEtp1koc34pAKhQYo6K7TVv8P8` reported **Ready** with `edupulse-prototype.vercel.app` as the canonical alias. The alias returned HTTP 200 and the public health endpoint returned HTTP 200, version 0.4.0, in `public-guide` mode. The unsigned health check reports no saved provider and does not verify an instructor's provider or private library. |

The capture is synthetic UI evidence. The mocked model intentionally returns a change to another syllabus section; the test confirms that the unrelated change is discarded. It does not claim live provider inference quality or hosted persistence.
