# RIVERSIGHT 2.0 roadmap and progress

Read this first in every session. Update it before every session ends.

**Last updated:** 24 December 2026 · **Branch:** `upgrade/riversight-2.0` · **Baseline:** tag `baseline-phase0` (`6869e9e`)

## Standing rules

1. Never invent equations, coefficients, defaults, examples or verification results.
2. Keep verification (matching published examples) separate from validation (real rivers).
3. Label all simulated data.
4. Do not push, publish or deploy without explicit approval.
5. Evolve the project; do not rebuild it.
6. Missing specification sections are pending, not cancelled. Do not guess them.

## Master specification: 39 sections

| Section | Title | Received | Status |
|---|---|---|---|
| 1 | Executive development directive | Yes | In force |
| 2 | Project background | Yes | In force |
| 3 | Primary research assignment | Yes | Infrastructure built; methodology pending |
| 4 | Development philosophy | Yes | In force |
| 5 | Phase A: baseline and environment | Yes | Done, except inspecting the student's own computer |
| 6 | Phase B: technical stabilization | Yes | Done, with the exceptions below |
| 7.1 to 7.4 | Design mission, direction, brand, themes | Yes (Package 02) | Done |
| 7.5 | Typography | Yes (Packages 02 and 02B) | Done |
| 7.6 | Spacing and layout | Cut off in its first sentence, at "scientific work" | Waiting for text |
| 7.7 to 7.13 | Not known | No: Package 02B was cut off | Waiting for text |
| 8 | Application shell and seamless user experience | Title only | Waiting for text |
| 9 to 39 | Not known | No | Waiting for text |

## Open items

| Item | Waiting for |
|---|---|
| River training methodology and solved examples | Professor |
| Exact attribution wording (names, college, IIT Kharagpur internship) | Student and professor |
| Authoritative status limits ([thresholds.md](thresholds.md)) | Professor or a cited source |
| Credible river geometry, chainage and elevations | Real data |
| Uncommitted changes on the student's computer | Student to compare or upload |
| puppeteer-core upgrade and the outdated PDF report | Decision on whether to keep the script |
| Linking site data to method inputs | Methodology |
| Automated browser tests in the repository | Later phase; checks so far were run by hand |

## Next steps

1. Receive the rest of the specification and complete the table above.
2. Rest of section 7, then section 8: application shell.
3. When the methodology arrives, follow [river-training-module.md](river-training-module.md).

## Decisions

| Decision | Reason |
|---|---|
| Modular monolith, no new service | Section 4 of the specification |
| Engine in TypeScript, provisional | One language and no second deployment. Revisit once the method is known |
| Scenarios stored in the browser | No database exists or has been specified |
| Unsupported metrics removed, not relabelled | A made-up accuracy figure has no honest label |
| Simulation is a function of station and time | Reproducible, and matches between server and browser |
| Dark theme by default, with light and system options | "Dark-first" in section 7.2 |
| Tailwind's default palette switched off | Makes scattered colours impossible rather than discouraged |
| Fonts served by the application | No outside request, and no change of font if Google Fonts is unreachable |
| Neutral attribution, naming no institution | Section 7.3; the PDF report and the project description name different ones |

## Session log

### 24 December 2026, Package 02B

Section 7.5 completed: tabular figures everywhere, and a readability check of eight pages at six sizes from 1024 to
2560 px. It found and fixed a status column cut off at 1280 and 1366 px. At 1024 px the sample predictions table still
scrolls sideways inside its panel. Section 7.6 was not started, because its text is incomplete.

### 24 December 2026, Package 02

Sections 7.1 to 7.5 completed. See [design-system.md](design-system.md). All nine pages were checked in both themes at
1440 px and 390 px: no page errors, no sideways scrolling, and measured text contrast of at least 4.5:1. Theme
switching, saving, system matching and tab syncing were tested in Chromium only. Base map tiles were requested
correctly for each theme but could not be seen, because the build environment blocks outside sites.

### 24 December 2026

Phase 0 audit accepted. Phase A, Phase B and the River Training Works foundation completed. See
[CHANGELOG.md](../CHANGELOG.md). Type check, lint, tests and production build pass. All nine pages were opened in
Chromium at 1440 px and 390 px with no page errors or sideways scrolling. Base map tiles could not be checked,
because the build environment blocks outside sites.
