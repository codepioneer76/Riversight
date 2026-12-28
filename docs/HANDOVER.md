# Technical handover for an independent reviewer

For ChatGPT, or any engineer, who reviews RIVERSIGHT without having taken part in building it. Version 2.0.0-alpha.8, 27 December 2026.

**You cannot run the program or open the repository from here, so ask for a file by its path when you need one.** Treat every claim below as
something to check. Section 10 answers the eight questions of the last handover and lists where a second opinion is still worth most. The status, with every count, is in [COMPLETION_REPORT.md](COMPLETION_REPORT.md).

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
| Rehearsal with the CWC handbook of 2012 | Spur and revetment, 26 of 26 printed values within 0.92%, and worked out again by a second program. Read from the text of the PDF; the printed page could not be opened |
| General open-channel hydraulics (FHWA HDS-4) | Eight published examples with 20 values reproduced. The author compared the pictures of the printed pages and corrected eight page numbers. No other person has, so they stay “under review” |
| Sensors, MQTT, other outside systems | None connected. An API receives readings, with a key for each sender; a bridge passes MQTT messages on and has only met a broker inside its test. [DEVICE_INTEGRATION.md](DEVICE_INTEGRATION.md) says what a device must do |
| Rules on the server | Judge stored readings while no page is open, notice silent stations, log every write with its sender, whose name is proven when it has a key of its own, collect faults of browsers that choose to send them |
| Forecast models | Trained and tested on 12 years of a real river: errors 21% smaller than “no change” a day ahead, 30% a week ahead. **Before a flood rises, hardly better.** Not a warning. [PREDICTIVE_ANALYTICS.md](PREDICTIVE_ANALYTICS.md) |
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
- One unknown can be found by bisection, or up to six together by Newton's method from many places, between bounds that the method gives. Not
  converging stops the calculation, and so does a second solution, a jump or a pole between the bounds. The whole course is kept.
- A list of results, such as the points of a curve, is calculated and verified like single results.
- Doubts of inputs and chart readings are carried through to each result (`doubt.ts`).
- A table is never read outside its printed range.
- Values carry units and are converted exactly. Nothing is rounded before it is shown.
- `verifyCase` compares each expected value: absolute error, relative error, tolerance and the reason for that tolerance. A tolerance
  without a reason is refused.
- `scrutinise` says how much the examples prove: steps they never touch, tolerances that are too wide, answers typed into formulas, and the share of deliberate mistakes they catch.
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

In short: 853 of 853 tests without a browser, 85 of 85 in Chromium, 26 of 26 main paths in Firefox and in WebKitGTK, 6 of 6 tests of speed and memory; types, lint, build, the independent recalculation and `npm audit` pass in a clean copy.

**Not tested:** Safari itself, a phone, Windows, a person with a screen reader, paper, real map tiles, a real sensor, real users.

## 8. What changed in this version

See [CHANGELOG.md](../CHANGELOG.md).

| Area | New | Changed |
|---|---|---|
| River training | `scrutiny.ts`, `ScrutinyPanel.tsx` | `iteration.ts`, `extraction.ts`, `engine.ts`, `runs.ts`, `report.ts`, `published.ts` |
| Hydraulics | Four examples in feet | `hds4.ts`: page numbers |
| Independent path | `independent/recalculate.py`, `independent/forecast_study.py`, `src/test/independent.ts` | |
| Forecasts | | `regression.ts`, `models.ts`, `ModelLab.tsx` |
| Map | | `geodesy.ts`: areas follow the sides of GeoJSON |
| Server | Routes `senders`, `health`, `faults`; `Senders.tsx`, `ServerFaults.tsx`, `scripts/load-test.mjs` | `storage.ts` (step 3, and thirty times faster with a million readings), `access.ts` |
| Tests | `scrutiny.test.ts`, `record.test.ts`, `senders.test.ts`, `backup.test.ts`, `independent.test.ts`, `missed-mistakes.test.ts`, `equation-registry.test.ts`, `documents.test.ts`, `perf/endurance.spec.ts` | |
| Documents | Eighteen; see [README.md](README.md) | The others |

For the exact list: `git diff --stat alpha.7`, where `alpha.7` is a local tag on `a784e25`.

## 9. Dependencies and security

[DEPENDENCIES_AND_SECURITY.md](DEPENDENCIES_AND_SECURITY.md). No known advisory. One licence needs a decision: `react-leaflet` is under the
Hippocratic licence.

## 10. The eight questions of alpha.7, answered

The answers are the author's. They say what was done; they do not replace a second opinion.

| No. | Question | What was done | What is left for you |
|---|---|---|---|
| 1 | Can a wrong method still look verified? | Yes, it could: by examples that never use a step, by a wide tolerance, by an answer typed into a formula. `scrutiny.ts` now shows all three and counts how many deliberate mistakes the examples would catch. A wrong unit in an answer now fails instead of stopping the page | Look for a way around `scrutinise`. It tries single mistakes only, up to 400 |
| 2 | Is the set of test values wide enough when two readings are compared? | No, it was not. Formulas that differ only beyond a limit, exactly at a limit, under a cap, below zero, or where one has no value were called equal. The values now follow the limits that stand in the formulas | Limits that depend on several inputs together |
| 3 | Is the wording on trained models too strong? | The wording was fair, but the model was poor for a reason that could be found: a few floods ruled the fit. The scale is now chosen on the validation years. A second river was tested once, at the end | Read [PREDICTIVE_ANALYTICS.md](PREDICTIVE_ANALYTICS.md) for claims that go too far |
| 4 | The printed pages of the two documents | HDS-4 was seen as pictures and compared. Eight page numbers were one too high; one misprint of the manual was found. The CWC handbook would not open | Pages 43 and 56–58 of the CWC handbook, above all the weight of a stone and the scour factors |
| 5 | Is it clear that a what-if copy changes numbers, not physics? | The text on screen and in reports now says it in the first sentence | Read it as a stranger |
| 6 | Can a second solution be missed? | It could. A jump or pole was even taken for a solution. One unknown is now looked for at 153 places, several from about 140 starts | Two solutions very close together can still be missed. This is written in the known limits |
| 7 | Is it plain that the program judges nothing in decisions and risks? | Yes on the page. A value from a forecast now carries its warning into the decision | – |
| 8 | The missing specification | It has not arrived | Compare it with the checklist before any percentage is raised |

**Where a second opinion is worth most now:** question 4, the tolerance policy in [METHODOLOGY_SPECIFICATION.md](METHODOLOGY_SPECIFICATION.md), and `independent/recalculate.py`, which has the same author as the program.

## 11. Needed from outside

The full register: [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md).

| Needed | From |
|---|---|
| The methodology and its solved examples | Professor |
| `RIVERSIGHT_2.0_Master_Specification_7.6-39.md`, the completion drive after section 11, and the last directive after its section 12.4 | Student |
| A record, two surveys and the limits of the study river | Professor |
| Sources for status limits | Professor, or a standard |
| Wording for attribution, and a licence | Student and professor |
| A decision on accounts, sensors and hosting | Student and professor |
| Approval to push or deploy | Student |

## 12. Picking up the work

```bash
git clone riversight-2.0.0-alpha.8.bundle riversight && cd riversight && git switch upgrade/riversight-2.0
npm ci && npm run check && npm run build && npm start
```

`main` and the tag `baseline-phase0` are the original project, unchanged. Read `docs/ROADMAP.md` first, then [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md). Commit after each wave, run
`npm run check` before each commit, and update the roadmap and checklist with evidence only.
