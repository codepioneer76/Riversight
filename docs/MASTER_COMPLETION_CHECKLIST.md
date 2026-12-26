# RIVERSIGHT master completion checklist

**Version assessed:** 2.0.0-alpha.6, branch `upgrade/riversight-2.0` · **Assessed:** 26 December 2026

> **Limits of this assessment**
>
> 1. Specification sections 7.6 to 39 have never arrived, although the last directive names their file. **They are not scored**, so expect
>    the figures to fall when they do. Nothing here is “100% of the specification”.
> 2. The professor's methodology has not arrived. That part stays at zero, whatever else is finished.
> 3. The completion drive was cut off in section 11. What followed is pending, not cancelled.
> 4. Imported data was tested with made-up files only.

## 1. Four measures

| Measure | Complete | Items | Completed | Partial | Blocked | Deferred | Not applicable |
|---|---:|---:|---:|---:|---:|---:|---:|
| **A. Software implementation** | **87%** | 50 | 41 | 5 | 3 | 1 | 0 |
| **B. Scientific research assignment** | **21%** | 14 | 2 | 2 | 9 | 1 | 0 |
| **C. Testing and quality assurance** | **91%** | 11 | 9 | 2 | 0 | 0 | 0 |
| **D. Operational and deployment readiness** | **62%** | 12 | 6 | 3 | 3 | 0 | 0 |

**No item is “not applicable”.** That needs a decision about the scope from you, and none has been made.

How it is counted: every item counts the same. Completed = 1, partial = ½, blocked or deferred = 0. Blocked and deferred items stay in the
total. These figures say how much of the known scope is covered, not how many hours are left. “Completed” means that it works and that the
evidence named beside it passes. Data shown is simulated unless you import your own.

| Compared with alpha.5 | alpha.5 | Now |
|---|---:|---:|
| A. Software, with the 3 items added in this version | 79% | 87% |
| B. Research | 21% | 21% |
| C. Testing, with 2 items added | 78% | 91% |
| D. Operation, with 2 items added | 45% | 62% |
| The same 60 items as in the last checklist, blocked ones included | 73% | 81% |

**The professor's assignment itself is 0% complete.** The research figure comes only from preparation and records.

### What keeps the software below 100%

9 items are not completed. Each waits for something that code cannot supply:

| ID | Requirement | Status | What it waits for |
|---|---|---|---|
| UI-10 | Accessibility | Partial | A screen reader test and a person’s review |
| UI-11 | Firefox and Safari | Partial | The full tests in Firefox and in Safari itself |
| UI-12 | Trial with real users | Blocked | People: for example the professor and one engineer |
| CF-06 | Base map | Partial | Confirm that real tiles load on your connection |
| CF-15 | Alert delivery by email or SMS | Blocked | Official limits, a responsible operator and a service |
| SE-07 | Open-channel hydraulics (FHWA HDS-4) | Partial | The text was read twice and agrees. Someone must look at the printed pages (52, 54, 55, 77, 92, 93); all methods stay “under review” |
| DA-07 | Live sensor link (MQTT, ADCP, level sensors) | Partial | A real instrument, and a program that passes its messages on |
| DA-08 | Documented terrain and survey data | Blocked | Real survey files |
| DA-09 | Accounts and shared work between people | Deferred | Nobody has decided that several people will use it. Accounts without that decision would be guesswork |

## 2. Every requirement

IDs are the same as before. New items stand at the end of their area. SE-05, SE-06, SE-11 and SE-12 count under research, because they are
scientific inputs and not software.

### Interface

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| UI-01 | Completed | Tabs, sidebar, inspector, status bar, command palette | `e2e/shell.spec.ts` | Nothing known |
| UI-02 | Completed | Resizable panes, saved layouts, start page, saved preferences | `e2e/shell.spec.ts`, `ui.test.tsx` | Nothing known |
| UI-03 | Completed | Keyboard shortcuts, with an off switch | `e2e/shell.spec.ts` | Nothing known |
| UI-04 | Completed | Dark, light and system themes | Automated contrast check of every page and 17 inner views in both themes | Nothing known |
| UI-05 | Completed | Colour, type and brand system (specification 7.1 to 7.5) | `tokens.test.ts` | Nothing known |
| UI-06 | Completed | Layouts from 360 to 1920 px | `e2e/quality.spec.ts`: 21 pages at eight widths in both themes, and at 320 px | Nothing known |
| UI-07 | Completed | Purpose-built layout in every workspace | The sample alerts, the last older layout, are now a table | Nothing known |
| UI-08 | Completed | Configurable dashboards | `e2e/operations.spec.ts`, `boards.test.ts`: up to 20 boards from eight kinds of tile | Nothing known |
| UI-09 | Completed | Error and empty states | `e2e/faults.spec.ts`: damaged data, no database, full store, failing server, unknown address | Nothing known |
| UI-10 | **Partial** | Accessibility | No fault against the WCAG 2.2 A and AA rules that a program can judge; keyboard, 400% enlargement and less motion tested | A screen reader test and a person’s review |
| UI-11 | **Partial** | Firefox and Safari | Every page opened in WebKitGTK 2.52, the engine family of Safari, without a fault | The full tests in Firefox and in Safari itself |
| UI-12 | **Blocked** | Trial with real users | None | People: for example the professor and one engineer |

### Workspaces

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| CF-01 | Completed | Shared clock, range and playback | `playback.test.ts`, `e2e/shell.spec.ts` | Nothing known |
| CF-02 | Completed | Command center: map, network, events, linked charts | `e2e/shell.spec.ts` | Nothing known |
| CF-03 | Completed | Telemetry: compare, zoom, statistics, correlation, averages, CSV and JSON export | `e2e/data.spec.ts` | Nothing known |
| CF-04 | Completed | GIS: layers, coordinates, distance, area, GeoJSON in and out | `e2e/gis.spec.ts`, `layers.test.ts` | Nothing known |
| CF-05 | Completed | GIS: annotations, saved imports, styles, order, search and shape editing | `e2e/gis.spec.ts` | Shapes from a file are edited as copies, so the source stays as it was |
| CF-06 | **Partial** | Base map | Browser test with stand-in tiles, failure and retry | Confirm that real tiles load on your connection |
| CF-07 | Completed | 3D reach: orbit, camera presets, sections, heights, layers | `e2e/analysis.spec.ts` | Nothing known |
| CF-08 | Completed | Station and sensor management: add, edit, archive, delete, compare, link data | `e2e/stations.spec.ts` | No device is connected |
| CF-09 | Completed | Bathymetric lab and navigable depth | `e2e/analysis.spec.ts` | Nothing known |
| CF-10 | Completed | Data studio: guided import, checks, filter, compare, quality, calculated columns, units, export | `e2e/data.spec.ts`, `derive.test.ts` | Nothing known |
| CF-11 | Completed | Imported time series used across the application | `e2e/data.spec.ts`: never mixed with simulated readings | Nothing known |
| CF-12 | Completed | Scenarios, incidents, notes, settings, backup and restore | `e2e/operations.spec.ts`, `backup.test.ts` | Nothing known |
| CF-13 | Completed | Reports as HTML, Markdown and print page | `document.test.ts`, `e2e/analysis.spec.ts` | Paper print not tried |
| CF-14 | Completed | Diagnostics that run real checks, and a list of faults | `e2e/shell.spec.ts`, `e2e/faults.spec.ts` | Nothing known |
| CF-15 | **Blocked** | Alert delivery by email or SMS | Browser notices only, on this computer | Official limits, a responsible operator and a service |
| CF-16 | Completed | Alert rules you write, with severity, station, hold time and source | `e2e/stations.spec.ts` | Nothing known |
| CF-17 | Completed | Alert life cycle: acknowledge, resolve, shelve with a reason, handling log; incidents with cause, outcome and review day | `e2e/operations.spec.ts`, `shelf.test.ts` | Names are typed, not checked |
| CF-18 | Completed | What-if copies of your own series, tied to design cases and methods | `e2e/data.spec.ts`, `derive.test.ts` | Changes numbers, not river physics |

### Scientific and engineering tools

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| SE-01 | Completed | Method engine: units, input checks, trace, iteration, sources | `engine.test.ts` | One unknown at a time; each result is one number |
| SE-02 | Completed | Design studio: type in a method, run, compare, report | `draft.test.ts`, `e2e/design.spec.ts` | Nothing known |
| SE-03 | Completed | Method features a reference may need: tables, charts, constants, assumptions, conditions, versions, saved runs | `lookup.test.ts`, `draft.test.ts` | Whether they are enough is known only when the methodology arrives |
| SE-04 | Completed | Verification laboratory: errors, tolerances with reasons, full report | `engine.test.ts`, `features.test.tsx`, `e2e/design.spec.ts` | Nothing known |
| SE-05 | **Blocked** | River training equations and parameters | `registry.ts` is empty | Professor’s methodology |
| SE-06 | **Blocked** | River training solved examples | `REFERENCE_CASES` is empty | Professor’s examples |
| SE-07 | **Partial** | Open-channel hydraulics (FHWA HDS-4) | Four published examples reproduced | The text was read twice and agrees. Someone must look at the printed pages (52, 54, 55, 77, 92, 93); all methods stay “under review” |
| SE-08 | Completed | Section geometry, navigable depth, sediment load, grain size | `core.test.ts`, `e2e/analysis.spec.ts` | Nothing known |
| SE-09 | Completed | Data checks, exceedance, delay, distributions | `analysis.test.ts` | Nothing known |
| SE-10 | Completed | Forecasting: simple statistics, and models you train, test and keep | `regression.test.ts`, `models.test.ts`, `e2e/data.spec.ts` | No model has been trained on real observations |
| SE-11 | **Blocked** | Status limits with a source | `docs/thresholds.md` | An authoritative reference |
| SE-12 | **Blocked** | Validation against a real river | None | Field data and a qualified engineer |
| SE-13 | Completed | Pressure and head series: pulses, limits you set, playback | `core.test.ts`, `e2e/analysis.spec.ts` | Describes a series. No pipe or pump model |
| SE-14 | Completed | Two independent readings of a reference compared, settled and turned into one versioned method | `extraction.test.ts`, `e2e/design.spec.ts` | Tested with a practice method, not with the professor’s |

### Data architecture

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| DA-01 | Completed | One shared store for readings, clock and stations | `series.test.ts` | Nothing known |
| DA-02 | Completed | Repeatable synthetic data, labelled everywhere | `simulation.test.ts` | Nothing known |
| DA-03 | Completed | Typed import with row-by-row errors | `import.test.ts`, `features.test.tsx` | Nothing known |
| DA-04 | Completed | Local storage that survives damaged data, with backup | `backup.test.ts`, `e2e/faults.spec.ts` | Nothing known |
| DA-05 | Completed | API that receives, checks and returns readings | `server.test.ts`, `api.test.ts`, `e2e/server.spec.ts` | The older routes still give demonstration data |
| DA-06 | Completed | Database on the server | `server.test.ts`: SQLite, off until switched on | TimescaleDB only if the data outgrows one file |
| DA-07 | **Partial** | Live sensor link (MQTT, ADCP, level sensors) | Readings sent to the API appear in every workspace by themselves: `e2e/server.spec.ts` | A real instrument, and a program that passes its messages on |
| DA-08 | **Blocked** | Documented terrain and survey data | Import is ready | Real survey files |
| DA-09 | **Deferred** | Accounts and shared work between people | One token, and copies of a browser’s work on the server | Nobody has decided that several people will use it. Accounts without that decision would be guesswork |
| DA-10 | Completed | Browser database for datasets, layers, runs, models and method versions, inside the backup | `backup.test.ts`, `e2e/shell.spec.ts` | Nothing known |

### Research assignment

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| RR-01 | Completed | Program is ready to receive the methodology | Design studio, reader kit and engine | Nothing known |
| RR-02 | **Blocked** | Methodology and solved examples received | Not received | Professor |
| RR-03 | **Blocked** | Extracted separately by Claude and ChatGPT, then compared | The tool for it is built (SE-14) | Reference |
| RR-04 | **Blocked** | Methodology programmed | Waiting for RR-03 | Reference |
| RR-05 | **Blocked** | Checked against the reference’s own examples | Waiting for RR-04 | Reference |
| RR-06 | **Blocked** | Differences settled with the professor | Waiting for RR-05 | Reference |
| RR-07 | Completed | Verification kept apart from real-world validation | Stated in the module, on screen and in reports | Nothing known |
| RR-08 | **Partial** | Register of equations and sources | Research library | River training entries |
| RR-09 | **Partial** | Attribution | Neutral wording in use | Exact names and institution wording from you and the professor |
| RR-10 | **Deferred** | Research report for version 2.0 | `RIVERSIGHT_Project_Report.pdf` describes version 1 | It would have no results to report before RR-05 |

### Testing and quality assurance

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| QA-01 | Completed | Type check, lint and production build | 26 Dec 2026: pass | Nothing known |
| QA-02 | Completed | Unit and integration tests | 421 of 421 pass, with the component tests | Nothing known |
| QA-03 | Completed | Security advisories in the shipped packages | `npm audit --omit=dev`: 0 | Nothing known |
| QA-04 | Completed | Security advisories in development tools | `npm audit`: 0 | Nothing known |
| QA-05 | Completed | Browser interaction and regression tests | `npm run test:e2e`: 69 of 69 pass, Chromium | Nothing known |
| QA-06 | Completed | Component tests | 27 tests: `ui.test.tsx`, `features.test.tsx`, `errorLogStore.test.tsx` | Nothing known |
| QA-07 | Completed | Test coverage measurement | `npm run coverage`: 87% of lines in calculations, data, stores, server and interface parts | Workspaces are covered by the browser tests, which this does not count |
| QA-08 | **Partial** | Automatic checks on every commit | `.github/workflows/check.yml`. The same commands pass by hand on a clean copy | Never run on GitHub. It starts once the branch is pushed |
| QA-09 | **Partial** | Performance | 34 to 58 frames per second in playback with the processor slowed four times; 49,999 rows and 62,000 map points stay responsive | A real phone or old laptop |
| QA-10 | Completed | Faults and edge cases | `e2e/faults.spec.ts` | Nothing known |
| QA-11 | Completed | API tests | `api.test.ts`, `server.test.ts`, `limit.test.ts` | Nothing known |

### Operational and deployment readiness

| ID | Status | Requirement | Evidence | What remains |
|---|---|---|---|---|
| DR-01 | Completed | Clean install and build from the delivered ZIP | Done 26 Dec 2026 | Nothing known |
| DR-02 | Completed | Launched on your computer | Reported by you, 25 Dec 2026, for alpha.5 | This version has not been reported yet |
| DR-03 | Completed | Setup instructions | `README.md`, `docs/deployment.md` | Nothing known |
| DR-04 | Completed | Security headers and content policy | `next.config.ts`, `e2e/quality.spec.ts` | Inline scripts are allowed, because Next.js needs them for static pages |
| DR-05 | **Partial** | Rate limiting and access control | `limit.test.ts`, `server.test.ts`; both also tried on a running server | The pages have no login. Decide who may use it |
| DR-06 | **Partial** | Error and usage monitoring | Faults listed in Diagnostics and in the server’s own log | Collecting them in one place means sending data somewhere, which needs a decision |
| DR-07 | **Partial** | Map provider for public use | Your own service can be set; OpenStreetMap otherwise | Choosing a provider |
| DR-08 | **Blocked** | Licence for the source code | No licence file. `react-leaflet` has an unusual licence | Decision by you and the professor |
| DR-09 | **Blocked** | Upgrade branch merged and pushed | Local only | Your approval |
| DR-10 | **Blocked** | Public deployment | Not authorised | Your approval |
| DR-11 | Completed | Storage backup and restore | Done by hand on a running server, 26 Dec 2026 | Nothing known |
| DR-12 | Completed | Dependency, licence and security summary | `docs/DEPENDENCIES_AND_SECURITY.md` | No outside review |

## 3. The directive “Mission: 100% completion”, point by point

| Section | Asked for | State |
|---|---|---|
| 1 | Baseline: branch, commits, tests, documents | Done on 26 December. All 302 tests and 46 browser tests of alpha.5 passed before any change |
| 1 | Read specification 7.6 to 39 in full | **Blocked.** The file is not in the chat, the project or the repository |
| 2 | Interface, workspaces, stations, GIS, analysis | Built; see UI, CF and SE above |
| 2 | Data management, scenarios, analytics, prediction | Built: calculated columns, what-if copies, trained models with a register |
| 2 | Alert life cycle and incidents | Built: shelving, handling log, notices, cause and outcome |
| 2 | Persistence and API, where justified | Built, and off until switched on |
| 3 | River training: engine, verification, registry, interface | Built. **Calculation of a design stays blocked** |
| 3 | Steps 1 to 11, once the material is here | Steps 2, 4, 6, 9 and 11 have their tools. None can be carried out yet |
| 4 | Ten kinds of tests, both themes, eight widths | Done; 421 tests, of which 27 of components, and 69 in the browser |
| 5 | Integrity and security rules | In force; see [HANDOVER.md](HANDOVER.md), section 2 |
| 6 | Four measures and five statuses | This document |
| 7 | Waves, each with tests, records and a checkpoint | At least one commit for each wave; see [ROADMAP.md](ROADMAP.md) |
| 8 | Deliverables | Source, ZIP, Git bundle, documents, security summary, handover |

## 4. Completion drive, item by item

All **181 of 181** items received are built. The three that were partial in alpha.5 are closed: survey units (`derive.test.ts`,
`e2e/data.spec.ts`), and scenarios tied to datasets and to method versions (`e2e/data.spec.ts`). Whatever followed section 11 is unknown.

## 5. Twenty workspaces

| Workspace | In the application | Data behind it | Demonstration only, or blocked |
|---|---|---|---|
| River Intelligence Command Center | Command center, and boards of your own | Simulated, or yours | |
| Geospatial Intelligence Studio | GIS studio | Traced river line, stations, your layers | Real map tiles still to be seen |
| Interactive 3D River Digital Twin | 3D reach | Synthetic, or your survey | Not a validated twin |
| Telemetry Operations Center | Telemetry | Simulated, yours, or sent to the server | The live feed is simulated |
| Station and Sensor Management | Stations and sensors | Demonstration stations and yours | No device is connected |
| Bathymetric Laboratory | Bathymetric lab | Sample, or your surveys | |
| LAD Intelligence | Navigable depth | Synthetic, or your surveys | |
| Sediment Intelligence | Sediment | Simulated, or yours | |
| Hydraulic Engineering Laboratory | Hydraulic lab | Your inputs and gaugings | Source pages still to be looked at |
| River Training Works Design Studio | Design studio | Your typed-in method | **The professor's method is blocked** |
| Numerical Verification Laboratory | Verification | Published examples | **No river training example** |
| Scenario Intelligence | Scenarios | Drawn record, or copies of your data | Not a river model |
| Data Intelligence Studio | Data studio | Your data, or the server's | |
| Predictive Intelligence | Forecast lab | Simulated, or yours | No model trained on observations |
| Historical Analytics | Historical analytics | Simulated, or yours | |
| Alerts and Incident Management | Alerts and incidents | Demonstration limits, or your rules | Nothing is sent to anyone |
| Scientific Research Workspace | Research library | Your notes, equation register | |
| Professional Reporting Center | Reports | Simulated, or yours | |
| System Configuration | Settings | Your settings | |
| Integration and Diagnostics Center | Diagnostics | Live checks | Nothing external is connected |

Pressure analysis, rebuilt from version 1, is an extra page.

## 6. Needed from outside the code

| Needed | From | Unblocks |
|---|---|---|
| **Methodology and solved examples** | Professor | SE-05, SE-06, RR-02 to RR-06, RR-08, RR-10 |
| **`RIVERSIGHT_2.0_Master_Specification_7.6-39.md`**, and the completion drive after section 11 | You | A complete assessment |
| A real gauge file, survey and map layer | Professor, or a public source | SE-12, DA-08 |
| Source for the status limits | Professor, or a cited standard | SE-11, CF-15 |
| A look at HDS-4 pages 52, 54, 55, 77, 92 and 93 | Anyone with the manual | SE-07 |
| Attribution and licence wording | You and the professor | RR-09, DR-08 |
| Whether real map tiles load, and whether your computer has unpushed changes | You | CF-06, and the baseline |
| Firefox, Safari, a phone, a screen reader, and two or three people | You | UI-10, UI-11, UI-12, QA-09 |
| Whether accounts, sensors or a public site are wanted | You and the professor | DA-07, DA-09, DR-05 to DR-07 |
| Approval to push or deploy | You | QA-08, DR-09, DR-10 |

## 7. Keeping this current

- Change an item only with evidence: a passing test, a browser check or a named person's confirmation.
- Keep IDs. Add new items at the end of an area, and never reuse a number.
- When a new part of the specification arrives, add its requirements before changing any percentage.

| Date | Version | Same 60 items | A | B | C | D |
|---|---|---:|---:|---:|---:|---:|
| 25 December 2026 | 2.0.0-alpha.4 | 62% | | | | |
| 25 December 2026 | 2.0.0-alpha.5 | 73% | 79% | 21% | 78% | 45% |
| 26 December 2026 | 2.0.0-alpha.6 | 81% | 87% | 21% | 91% | 62% |
