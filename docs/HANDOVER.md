# Technical handover for an independent reviewer

For ChatGPT, or any engineer, who reviews RIVERSIGHT without having taken part in building it. Version 2.0.0-alpha.6, 26 December 2026.

**You cannot run the program or open the repository from here, so ask for a file by its path when you need one.** Treat every claim below as
something to check. Section 10 lists where a second opinion is worth most.

## 1. What this is

RIVERSIGHT is a student research project: a web application for river monitoring and river engineering. The professor's assignment is:

> “There is a methodology for designing river training works. Program it and validate it with the examples in that.”

**The methodology and its solved examples have not been supplied.** The program therefore contains no river training equation, coefficient,
default or example, and refuses to calculate a design. What exists is everything around it: the engine, the tools to enter and compare
readings of the reference, and the verification.

## 2. Rules in force

| Rule | How it is kept |
|---|---|
| No invented equations, coefficients, examples, data or results | `registry.ts` is empty; the engine refuses an equation without a source |
| Simulated data is always labelled | One of three sources is on screen at a time, and each page names it |
| Simulated and imported readings are never mixed | `Archive` is wholly one or the other (`src/lib/series/archive.ts`) |
| Verification (reproducing published answers) is not validation (working in a real river) | Said in the module, on screen and in each report |
| No claim of institutional endorsement | One neutral line, in `siteConfig.ts` |
| Nothing is pushed, published or deployed without approval | All work is on the local branch `upgrade/riversight-2.0` |

## 3. State in one table

| Part | State |
|---|---|
| Twenty workspaces, and pressure analysis | Work, on simulated readings or on imported ones |
| Professor's method | **Blocked.** Nothing to program yet |
| General open-channel hydraulics (FHWA HDS-4) | Four published examples reproduced. Nobody has looked at the printed pages, so they stay “under review” |
| Sensors, MQTT, other outside systems | None connected. An API is ready to receive readings |
| Forecast models | Can be trained, tested and kept. None has been trained on real observations |
| Specification sections 7.6 to 39 | **Never received.** The directive names the file `RIVERSIGHT_2.0_Master_Specification_7.6-39.md`; it did not arrive |

Item by item: [MASTER_COMPLETION_CHECKLIST.md](MASTER_COMPLETION_CHECKLIST.md). History and decisions: [ROADMAP.md](ROADMAP.md).

## 4. Architecture

One Next.js 16 application (App Router, React 19, TypeScript in strict mode, Tailwind CSS 4). It is a modular monolith: no other service.

```
src/lib/         Calculations and data rules. No React. Tested with plain numbers.
src/data/        Stores that keep the user's work in the browser, and the simulated data.
src/hooks/       telemetryStore: the one clock, range and set of readings that every page shares.
src/features/    One folder per workspace.
src/workspace/   The frame: tabs, sidebar, inspector, timeline, search.
src/components/  Charts and interface parts.
src/server/      Optional storage: settings, access, limits, SQLite.
src/app/         Pages and API routes. They hold no logic of their own.
```

**How a reading travels.** A dataset (imported file, or a series on the server) is linked to a station → `importedArchive` joins the datasets
of each station by time and converts units → `telemetryStore` applies the alert rules, the clock and the range → every workspace reads that
one state. A second source for the same measure of a station is refused.

**Where work is kept.** Settings and small lists: local storage, through `createPersistentStore`, whose `read` function must accept
anything and return a valid value. Large items: IndexedDB, through `createCollection`. Both are in the backup file. On the server, only
if switched on: one SQLite file ([storage-and-api.md](storage-and-api.md)).

## 5. The river training engine

`src/lib/river-training/`, described in [river-training-module.md](river-training-module.md).

- A method is data: parameters, constants, assumptions, steps, tables, conditions, cases. A typed-in method (`MethodDraft`) compiles to the
  `MethodologyDefinition` that the engine runs.
- Each step names what it reads. Reading anything else stops the calculation.
- The trace keeps, for each step, the equation as printed, the formula as calculated, the values used, the result, the unit and the source.
- Formulas go through a small parser (`expression.ts`): arithmetic, comparisons, `if`, named functions, tables. Text is never run as code.
- One unknown can be found by bisection, with bounds, tolerance and a convergence record. Not converging stops the calculation.
- A table is never read outside its printed range.
- Values carry units and are converted exactly. Nothing is rounded before it is shown.
- `verifyCase` compares each expected value: absolute error, relative error, tolerance and the reason for that tolerance. A tolerance
  without a reason is refused.
- “Verified” needs at least one case, with every case run and passed. “Approved” can only be set in the code, after a review.

**Known limits:** one unknown at a time; each result is one number, not a list such as the points of a curve; the reading error of a chart
is recorded but not carried through to the result.

## 6. Your part: an independent reading of the methodology

When the reference arrives, the student gives it to you with the **reader kit** from the design studio (Two readings → Reader kit). The kit
holds the exact instructions and a complete example of the file. In short:

1. Work from the document alone. Do not ask for, or accept, Claude's reading before yours is finished.
2. Write down every input, constant, assumption, table, equation, limit and solved example, each with its page and number.
3. Keep the symbols and units of the source. Give each equation twice: as printed, and as a formula that can be calculated.
4. Where the text is unclear, leave the item out and list it as an open question. Never fill a gap from general knowledge.
5. Include intermediate values of the solved examples. They locate a mistake; the final answer alone does not.
6. Return one JSON file in the form shown.

The program then compares both readings. Differences are settled from the original page, then with the professor. Agreement between two AI
systems is not proof: both may have learned the same mistake elsewhere.

## 7. Evidence

Run on 26 December 2026, on Linux with Node.js 22.24, on the version that is delivered.

| Check | Command | Result |
|---|---|---|
| Types, lint | `npm run typecheck`, `npm run lint` | Pass, no warning |
| Logic, server and component tests | `npm test` | 421 of 421 pass, 27 of them of components |
| Coverage of calculations, stores, server and interface parts | `npm run coverage` | 87% of lines, 69% of branches. The workspaces themselves are not counted; the browser tests cover them |
| Browser tests on the production build, Chromium | `npm run test:e2e` | 69 of 69 pass |
| Production build | `npm run build` | Pass |
| Known advisories | `npm audit` | 0 in 652 packages |
| Clean copy from the ZIP | `npm ci`, then all of the above but the browser tests | Pass |
| WebKitGTK 2.52, the engine family of Safari | Every page opened once through its driver | 21 of 21 opened, 3D included, no fault noted |

| Kind of test | Where |
|---|---|
| Unit | `src/lib/**/*.test.ts`; the engine in `src/lib/river-training/__tests__/` |
| Integration of data, stores and calculations | `series.test.ts`, `platform.test.ts`, `backup.test.ts`, `models.test.ts`, `playback.test.ts` |
| Components | `ui.test.tsx`, `features.test.tsx`, `errorLogStore.test.tsx` |
| API and storage | `api.test.ts`, `server.test.ts`, `limit.test.ts`, `e2e/server.spec.ts` |
| Whole workflows in the browser | `e2e/*.spec.ts` |
| Layout at 360, 390, 768, 1024, 1280, 1366, 1440 and 1920 px in both themes, and at 320 px | `e2e/quality.spec.ts` |
| Accessibility rules that a program can judge, keyboard, less motion | `e2e/quality.spec.ts` |
| Damaged data, no database, full browser store, failing server | `e2e/faults.spec.ts` |

**Performance**, with the processor slowed four times: playback at 34 frames per second in the Command center and Forecast lab, and 45 to 58 in
Telemetry, GIS and history. Pages show their main content in 0.2 to 0.4 s from a local server. A file of 49,999 rows is read in 0.6 s and
imported in 0.6 s. These are figures of one computer without a graphics card.

**Not tested:** Firefox; Safari itself; a phone; a screen reader; paper; real gauge, survey or map files; real map tiles; real users.

## 8. What changed in this version

See [CHANGELOG.md](../CHANGELOG.md). In short: comparison of two readings, constants and assumptions, full verification report; server storage and
API; trained models with a register; calculated columns and what-if copies; survey units; boards; shelving, handling log and fuller incidents;
request limit, storage backup, fault log and deployment guide; component, layout, keyboard and fault tests.

| Area | New | Changed |
|---|---|---|
| River training | `extraction.ts`, `verificationReport.ts`, `ExtractionPanel.tsx`, `ConstantsEditor.tsx`, `extractionStore.ts` | `draft.ts`, `types.ts`, `report.ts`, the studio's panels |
| Server | `src/server/`, `src/app/api/v1/`, `serverStore.ts`, `src/features/storage/`, `ServerReadings.tsx`, three scripts | `http.ts`, the five older routes |
| Forecasting | `regression.ts`, `models.ts`, `modelStore.ts`, `ModelLab.tsx` | `ForecastLab.tsx`, `forecastStore.ts` |
| Data and scenarios | `derive.ts`, `Calculate.tsx`, `WhatIfLinks.tsx`, `OwnDataScenarios.tsx` | `dataset.ts`, `datasetStore.ts`, `ImportForm.tsx`, `Explorer.tsx` |
| Boards and alerts | `boards.ts`, `boardStore.ts`, `BoardView.tsx`, `Tiles.tsx`, `DockPanel.tsx`, `shelf.ts`, `alertLogStore.ts`, `ShelvePanel.tsx`, `HandlingLog.tsx`, `Notices.tsx` | `CommandCenter.tsx`, `EventCenter.tsx`, `IncidentBoard.tsx`, `incidentStore.ts` |
| Shared | `errorLogStore.ts`, `FaultWatch.tsx` | `telemetryStore.ts` (playback, shelving, server readings), `next.config.ts` |

For the exact list: `git diff --stat 9706618`, where `9706618` is alpha.5.

## 9. Dependencies and security

[DEPENDENCIES_AND_SECURITY.md](DEPENDENCIES_AND_SECURITY.md). No known advisory. One licence needs a decision: `react-leaflet` is under the
Hippocratic licence.

## 10. Where a second opinion is worth most

1. **The verification rules.** Is any way left to make a wrong method look verified? See `verification.ts`, `draft.ts`, `extraction.ts`.
2. **The comparison of two readings.** Formulas count as equal when they agree at a fixed set of test values. Is the set wide enough for
   formulas with thresholds or narrow ranges? See `compareExtractions`.
3. **Trained models.** Training, validation and test parts follow each other in time, and every method is judged on the same test part. The
   examples overlap, so neighbouring errors are alike, and no significance is claimed. Is anything in the wording still too strong? See
   `regression.ts`, `models.ts`.
4. **Hydraulics from HDS-4.** The equations were read from the text of the manual. Someone should look at the printed pages 52, 54, 55, 77, 92, 93.
5. **What-if copies.** They change numbers, not physics. Is that clear enough on screen?
6. **The missing specification.** Compare sections 7.6 to 39, once supplied, with the checklist before any percentage is raised.

## 11. Needed from outside

| Needed | From |
|---|---|
| The methodology and its solved examples | Professor |
| `RIVERSIGHT_2.0_Master_Specification_7.6-39.md`, and the completion drive after section 11 | Student |
| A real gauge file, survey and map layer | Professor, or a public source |
| Sources for status limits | Professor, or a standard |
| Wording for attribution, and a licence | Student and professor |
| A decision on accounts, sensors and hosting | Student and professor |
| Approval to push or deploy | Student |

## 12. Picking up the work

```bash
git clone riversight-2.0.bundle riversight && cd riversight && git switch upgrade/riversight-2.0
npm ci && npm run check && npm run build && npm start
```

`main` and the tag `baseline-phase0` are the original project, unchanged. Read `docs/ROADMAP.md` first. Commit after each wave, run
`npm run check` before each commit, and update the roadmap and checklist with evidence only.
