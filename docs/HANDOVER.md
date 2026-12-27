# Technical handover for an independent reviewer

For ChatGPT, or any engineer, who reviews RIVERSIGHT without having taken part in building it. Version 2.0.0-alpha.7, 27 December 2026.

**You cannot run the program or open the repository from here, so ask for a file by its path when you need one.** Treat every claim below as
something to check. Section 10 lists where a second opinion is worth most.

## 1. What this is

RIVERSIGHT is a student research project: a web application for river monitoring and river engineering. The professor's assignment is:

> “There is a methodology for designing river training works. Program it and validate it with the examples in that.”

**The methodology and its solved examples have not been supplied**, so the assignment has not started and stands at 0%. The place for it (`registry.ts`) is empty.
What exists is everything around it: the engine, the tools to enter and compare readings of the reference, and the verification.

To show that this works with a real document, two procedures of the Central Water Commission's handbook of 2012 were entered as a **rehearsal** (`published.ts`). They reproduce
their 26 printed values. They are not known to be the professor's method and are marked so everywhere.

## 2. Rules in force

| Rule | How it is kept |
|---|---|
| No invented equations, coefficients, examples, data or results | `registry.ts` is empty; the engine refuses an equation without a source; the rehearsal names its page for every value |
| Simulated data is always labelled | One of three sources is on screen at a time, and each page names it |
| Simulated and imported readings are never mixed | `Archive` is wholly one or the other (`src/lib/series/archive.ts`) |
| Verification (reproducing published answers) is not validation (working in a real river) | Said in the module, on screen and in each report |
| No claim of institutional endorsement | One neutral line, in `siteConfig.ts` |
| Nothing is pushed, published or deployed without approval | All work is on the local branch `upgrade/riversight-2.0` |

## 3. State in one table

| Part | State |
|---|---|
| Twenty workspaces, and pressure analysis | Work, on simulated readings or on imported ones |
| Professor's method | **Blocked.** Nothing to program yet. The request is in [PROFESSOR_REQUEST.md](PROFESSOR_REQUEST.md) |
| Rehearsal with the CWC handbook of 2012 | Spur and revetment, 26 of 26 printed values within 0.92%. Read from the text of the PDF; nobody has compared the printed page |
| General open-channel hydraulics (FHWA HDS-4) | Four published examples reproduced. Nobody has looked at the printed pages, so they stay “under review” |
| Sensors, MQTT, other outside systems | None connected. An API receives readings, and a bridge passes MQTT messages on; the bridge has only met a broker inside its test |
| Rules on the server | Judge stored readings while no page is open, notice silent stations, log every write |
| Forecast models | One was trained and tested on 12 years of a real river. It gains nothing a day ahead and 7% a week ahead, and the program says so |
| Real data | Two public records from the USA. **Nothing of the project's own river** |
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
src/server/      Optional storage: settings, access, limits, SQLite, and the rules that work without a page.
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
- One unknown can be found by bisection, or up to six together by Newton's method from several places, between bounds that the method gives. Not
  converging stops the calculation, and so does a second solution between the bounds.
- A list of results, such as the points of a curve, is calculated and verified like single results.
- Doubts of inputs and chart readings are carried through to each result (`doubt.ts`).
- A table is never read outside its printed range.
- Values carry units and are converted exactly. Nothing is rounded before it is shown.
- `verifyCase` compares each expected value: absolute error, relative error, tolerance and the reason for that tolerance. A tolerance
  without a reason is refused.
- “Verified” needs at least one case, with every case run and passed. “Approved” can only be set in the code, after a review.

**Known limits:** no loops and no optimisation inside a typed-in method; doubts are combined as if they were independent; the program does not read the document itself.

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

Every calculated value beside its reference value: [VERIFICATION.md](VERIFICATION.md). It is written by the tests and fails when it no longer agrees.

How everything is tested, the last results, and what was not tested: [TESTING.md](TESTING.md).

In short: 747 of 747 tests without a browser, 82 of 82 in Chromium, 26 of 26 main paths in Firefox and in WebKitGTK, 3 of 3 speed tests; types, lint, build and `npm audit` pass in a clean copy.

**Not tested:** Safari itself, a phone, Windows, a person with a screen reader, paper, real map tiles, a real sensor, real users.

## 8. What changed in this version

See [CHANGELOG.md](../CHANGELOG.md).

| Area | New | Changed |
|---|---|---|
| River training | `published.ts`, `doubt.ts`, `DoubtPanel.tsx`, `CurvesEditor.tsx`, `ReferencePane.tsx`, `referenceFiles.ts` | `iteration.ts`, `draft.ts`, `engine.ts`, `CalculatePanel.tsx` |
| Server | `watch.ts`, `scripts/mqtt-bridge*.mjs`, `scripts/health.mjs`, `ServerWatch.tsx`, routes `rules`, `events`, `log`, `offline` | `storage.ts` (upgrade steps) |
| Data | `correct.ts`, `versionStore.ts`, `Correct.tsx`, `src/data/examples.ts`, `public/examples/` | `csv.ts`, `dataset.ts`, `archive.ts`, `collection.ts` |
| Map and surveys | `project.ts`, `files.ts`, `points.ts`, `analyse.ts`, `onMap.ts`, `zones.ts`, `AddLayer.tsx`, `AnalysePanel.tsx`, `ChangeZones.tsx` | `layers.ts`, `reachStore.ts`, `ReachWorkspace.tsx` |
| Decisions, pictures, offline | `decisions.ts`, `Decisions.tsx`, `Risks.tsx`, `picture.ts`, `public/sw.js`, `offlineStore.ts` | `sections.ts` of the reports |
| Tests | `hostile.test.ts`, `hecras.test.ts`, `real.test.ts`, `stores.test.tsx`, `telemetry.test.tsx`, `workspaces.test.tsx`, `verification-document.test.ts`, `perf/`, `scripts/other-browsers.mjs` | |

For the exact list: `git diff --stat 0baea17`, where `0baea17` is alpha.6.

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
4. **Two documents read as text only.** Look at the printed pages 52, 54, 55, 77, 92 and 93 of HDS-4 (2001), and 43–44 and 58–59 of the CWC handbook (June 2012). In the
   handbook, check above all the formula for the weight of a stone, the scour factors and the widths of the apron. See `published.ts`.
5. **What-if copies.** They change numbers, not physics. Is that clear enough on screen?
6. **Several unknowns together.** Is a stop on a second solution enough, or can one be missed between the starting places? See `solveTogether`.
7. **Decisions and risks.** Is it plain enough on screen that the program judges nothing by itself? See `decisions.ts`.
8. **The missing specification.** Compare sections 7.6 to 39, once supplied, with the checklist before any percentage is raised.

## 11. Needed from outside

The full register: [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md).

| Needed | From |
|---|---|
| The methodology and its solved examples | Professor |
| `RIVERSIGHT_2.0_Master_Specification_7.6-39.md`, and the completion drive after section 11 | Student |
| A record, two surveys and the limits of the study river | Professor |
| Sources for status limits | Professor, or a standard |
| Wording for attribution, and a licence | Student and professor |
| A decision on accounts, sensors and hosting | Student and professor |
| Approval to push or deploy | Student |

## 12. Picking up the work

```bash
git clone riversight-2.0.0-alpha.7.bundle riversight && cd riversight && git switch upgrade/riversight-2.0
npm ci && npm run check && npm run build && npm start
```

`main` and the tag `baseline-phase0` are the original project, unchanged. Read `docs/ROADMAP.md` first. Commit after each wave, run
`npm run check` before each commit, and update the roadmap and checklist with evidence only.
