# RIVERSIGHT master completion checklist

**Version assessed:** 2.0.0-alpha.5, branch `upgrade/riversight-2.0` · **Assessed:** 25 December 2026

> **Limits of this assessment**
>
> 1. Only sections 1 to 7.5 of the 39-section master specification have been received. The rest is not scored, so expect the figures to fall when it arrives.
> 2. The completion drive was cut off in section 11, after “Support incident notes”, and the first request for this checklist at “Explain the”. What followed is pending, not cancelled.
> 3. Imported data was tested with made-up files. No real gauge, survey or map file has been tried.

## 1. Overall completion

| Measure | Now | Before (alpha.4) |
|---|---:|---:|
| **All known software requirements** (60 items) | **73%** | 62% (shown then as 60%) |
| The same 57 items as before, for a fair comparison | 72% | 62% |
| Only items that need nothing from outside the code (50 items) | **88%** | 76% |

**The 80 to 85% target is met only on the last line, not on all known requirements.** The 10 items left out of that line stay
unfinished in the list below. They wait for the professor, real data, other people or a decision: SE-05, SE-06, SE-11, SE-12, DA-06, DA-07, DA-08, DA-09, CF-15, UI-12.

| Area | Complete | Done | Partial | Not started | Blocked | Why |
|---|---:|---:|---:|---:|---:|---|
| UI and UX | 75% | 8 | 2 | 2 | 0 | The frame, themes and workspaces are built and covered by repeatable browser tests. Still missing: other browsers, assistive technology and real users. |
| Core functionality | 91% | 14 | 1 | 1 | 0 | All twenty workspaces do real work, on simulated readings or on yours. Tested with made-up files only, not yet with a real gauge file. |
| Scientific and engineering capabilities | 62% | 7 | 2 | 1 | 3 | General calculations and the method tools are ready. No river training equation exists in the program. |
| Data architecture | 55% | 5 | 1 | 4 | 0 | Clear, tested structure inside the browser. There is no server-side storage and no real data source. |
| Testing and quality assurance | 78% | 6 | 2 | 1 | 0 | Calculations and the interface are both tested, with commands you can run yourself. Everything was tested in one browser on one computer. |
| Research requirements | 30% | 2 | 2 | 1 | 5 | This is the professor’s assignment. Preparation is done; the assignment itself has not started, because the reference has not arrived. |
| Deployment readiness | 45% | 4 | 1 | 3 | 2 | It runs well on one computer. It has not been prepared for public use, and deployment is not authorised. |

**The professor’s assignment itself is 0% complete.** No river training method has been programmed or checked, because the reference
has not been supplied. The research percentage above comes only from preparation and records.

**How the percentages work.** Each item counts equally: done = 1, partial = ½, not started or blocked = 0. The software total takes the
first five areas together. These are estimates of scope covered, not of hours left. “Done” means it works on the data it has, and
that data is simulated unless you import your own.

## 2. Checklist

`[x]` done · `[~]` partial · `[ ]` not started · `[!]` blocked by something outside the code

### UI and UX

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| UI-01 | [x] Done | Tabs, sidebar, inspector, status bar, command palette | `e2e/shell.spec.ts` | Nothing known |
| UI-02 | [x] Done | Resizable panes, saved layouts, start page, saved preferences | `e2e/shell.spec.ts` | Nothing known |
| UI-03 | [x] Done | Keyboard shortcuts, with an off switch | `e2e/shell.spec.ts` | Nothing known |
| UI-04 | [x] Done | Dark, light and system themes | Automated contrast check of 21 pages in both themes | Nothing known |
| UI-05 | [x] Done | Colour, type and brand system (specification 7.1 to 7.5) | `tokens.test.ts` | Nothing known |
| UI-06 | [x] Done | Layouts from 390 to 1920 px | `e2e/quality.spec.ts`: 84 views, no sideways page scrolling | Nothing known |
| UI-07 | [x] Done | Purpose-built layout in every workspace | Pressure analysis rebuilt | Only the list of sample alerts keeps the older cards |
| UI-08 | [~] Partial | Configurable dashboards | Code review | Only the Command center can be rearranged |
| UI-09 | [x] Done | Error and empty states | Browser tests: lost 3D graphics, missing map service, faulty files | Nothing known |
| UI-10 | [~] Partial | Accessibility | Automated WCAG 2.2 A and AA rules on 21 pages, both themes: no fault | A program can judge only part of WCAG. Needs a screen reader test and a person’s review |
| UI-11 | [ ] Not started | Firefox and Safari | Chromium only. The same tests can run in both | A computer with those browsers |
| UI-12 | [ ] Not started | Trial with real users | None | For example the professor and one engineer |

### Core functionality

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| CF-01 | [x] Done | Shared clock, range and playback | Tests and browser checks | Nothing known |
| CF-02 | [x] Done | Command center: map, network, events, linked charts | Browser checks | Nothing known |
| CF-03 | [x] Done | Telemetry: compare, zoom, statistics, correlation, averages, CSV and JSON export | Tests and `e2e/data.spec.ts` | Nothing known |
| CF-04 | [x] Done | GIS: layers, coordinates, distance, area, GeoJSON in and out | Tests and browser checks | Nothing known |
| CF-05 | [x] Done | GIS: annotations, saved imports, styles, order, search and shape editing | `e2e/gis.spec.ts` | Shapes from a file are edited as copies, so the source stays as it was |
| CF-06 | [~] Partial | Base map | Browser test with stand-in tiles, failure and retry | Confirm that real tiles load on your connection |
| CF-07 | [x] Done | 3D reach: orbit, camera presets, sections, heights, layers | Browser checks | Nothing known |
| CF-08 | [x] Done | Station and sensor management: add, edit, archive, delete, compare, link data | `e2e/stations.spec.ts` | No device is connected |
| CF-09 | [x] Done | Bathymetric lab and navigable depth | Tests and browser checks | Nothing known |
| CF-10 | [x] Done | Data studio: guided import, checks, filter, compare, quality, export | Tests and `e2e/data.spec.ts` | Nothing known |
| CF-11 | [x] Done | Imported time series used across the application | `e2e/data.spec.ts`: every workspace, same statistics everywhere, never mixed with simulated readings | Nothing known |
| CF-12 | [x] Done | Scenarios, incidents, notes, settings, backup and restore | Browser checks | Nothing known |
| CF-13 | [x] Done | Reports as HTML, Markdown and print page | Tests and browser checks | Paper print not tried |
| CF-14 | [x] Done | Diagnostics that run real checks | Browser checks | Nothing known |
| CF-15 | [ ] Not started | Alert delivery by email or SMS | None | Needs official limits, an operator and a service |
| CF-16 | [x] Done | Alert rules you write, with severity, station, hold time and source | `e2e/stations.spec.ts` | Nothing known |

### Scientific and engineering capabilities

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| SE-01 | [x] Done | Method engine: units, input checks, trace, iteration, sources | `engine.test.ts` | Nothing known |
| SE-02 | [x] Done | Design studio: type in a method, run, compare, report | `draft.test.ts`, browser checks | Nothing known |
| SE-03 | [x] Done | Method features a reference may need: tables, charts, conditions, iteration, versions, saved runs | `lookup.test.ts`, `draft.test.ts`, `e2e/design.spec.ts` | Whether they are enough is known only when the methodology arrives |
| SE-04 | [x] Done | Verification laboratory with tolerances and reasons | Tests and browser checks | Nothing known |
| SE-05 | [!] Blocked | River training equations and parameters | `registry.ts` is empty | Professor’s methodology |
| SE-06 | [!] Blocked | River training solved examples | `REFERENCE_CASES` is empty | Professor’s examples |
| SE-07 | [~] Partial | Open-channel hydraulics (FHWA HDS-4) | Four published examples reproduced | The text was read twice and agrees. Someone must look at the printed pages (52, 54, 55, 77, 92, 93); all methods stay “under review” |
| SE-08 | [x] Done | Section geometry, navigable depth, sediment load, grain size | Tests | Nothing known |
| SE-09 | [x] Done | Data checks, exceedance, delay, distributions | `analysis.test.ts` | Nothing known |
| SE-10 | [~] Partial | Forecasting | Five simple statistical methods, tested on a separate later part of simulated or imported series | No trained model. That needs observations |
| SE-11 | [!] Blocked | Status limits with a source | `docs/thresholds.md` | An authoritative reference |
| SE-12 | [ ] Not started | Validation against a real river | None | Field data and a qualified engineer |
| SE-13 | [x] Done | Pressure and head series: pulses, limits you set, playback | `core.test.ts`, `e2e/analysis.spec.ts` | Describes a series. No pipe or pump model |

### Data architecture

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| DA-01 | [x] Done | One shared store for readings, clock and stations | Tests | Nothing known |
| DA-02 | [x] Done | Repeatable synthetic data, labelled everywhere | `simulation.test.ts` | Nothing known |
| DA-03 | [x] Done | Typed import with row-by-row errors | Tests | Nothing known |
| DA-04 | [x] Done | Local storage that survives damaged data, with backup | Tests | Nothing known |
| DA-05 | [~] Partial | API routes | `api.test.ts` | Five checked, read-only routes with simulated data. Only Diagnostics calls them; the pages do not |
| DA-06 | [ ] Not started | Database (TimescaleDB or other) | None | Decision, server and schema |
| DA-07 | [ ] Not started | Live sensor link (MQTT, ADCP, level sensors) | None | Broker, instruments and access |
| DA-08 | [ ] Not started | Documented terrain and survey data | None | Real survey files. Import is ready |
| DA-09 | [ ] Not started | Accounts and shared work between people | None | Decision on whether it is needed |
| DA-10 | [x] Done | Browser database for datasets, layers, runs and method versions, inside the backup | `backup.test.ts`, `e2e/shell.spec.ts` | Nothing known |

### Testing and quality assurance

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| QA-01 | [x] Done | Type check, lint and production build | Rerun 25 Dec 2026: pass | Nothing known |
| QA-02 | [x] Done | Tests of calculations and data rules | Rerun 25 Dec 2026: 301 of 301 pass | Nothing known |
| QA-03 | [x] Done | Security advisories in the shipped packages | `npm audit --omit=dev`: 0 | Nothing known |
| QA-04 | [x] Done | Security advisories in development tools | `npm audit`: 0 | Nothing known |
| QA-05 | [x] Done | Browser interaction tests | `npm run test:e2e`: 46 of 46 pass | Nothing known |
| QA-06 | [ ] Not started | Component tests | None | The browser tests cover the same parts, so this may not be needed |
| QA-07 | [x] Done | Test coverage measurement | `npm run coverage`: 82% of lines in calculations, data and stores | Nothing known |
| QA-08 | [~] Partial | Automatic checks on every commit | `.github/workflows/check.yml` | Written but never run. It starts once the branch is on GitHub |
| QA-09 | [~] Partial | Performance | Playback at 45 to 60 frames per second in four of five pages, 26 in Forecast lab, with the processor slowed four times. A file of 49,999 rows and a map layer of 62,000 points stay responsive | A real phone or old laptop |

### Research requirements

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| RR-01 | [x] Done | Program is ready to receive the methodology | Design studio and engine | Nothing known |
| RR-02 | [!] Blocked | Methodology and solved examples received | Not received | Professor |
| RR-03 | [!] Blocked | Extracted separately by Claude and ChatGPT, then compared | Waiting for RR-02 | Reference |
| RR-04 | [!] Blocked | Methodology programmed | Waiting for RR-03 | Reference |
| RR-05 | [!] Blocked | Checked against the reference’s own examples | Waiting for RR-04 | Reference |
| RR-06 | [!] Blocked | Differences settled with the professor | Waiting for RR-05 | Reference |
| RR-07 | [x] Done | Verification kept apart from real-world validation | Stated in the module and reports | Nothing known |
| RR-08 | [~] Partial | Register of equations and sources | Research library | River training entries |
| RR-09 | [~] Partial | Attribution | Neutral wording in use | Exact names and institution wording from you and the professor |
| RR-10 | [ ] Not started | Research report for version 2.0 | `RIVERSIGHT_Project_Report.pdf` describes version 1 | Write it after RR-05 |

### Deployment readiness

| ID | Status | Item | Evidence | What remains |
|---|---|---|---|---|
| DR-01 | [x] Done | Clean install and build from the delivered ZIP | Done 25 Dec 2026 | Nothing known |
| DR-02 | [x] Done | Launched on your computer | Reported by you, 25 Dec 2026 | Nothing known |
| DR-03 | [x] Done | Setup instructions | `README.md` | Nothing known |
| DR-04 | [x] Done | Security headers and content policy | `next.config.ts`, `e2e/quality.spec.ts` | Inline scripts are allowed, because Next.js needs them for static pages |
| DR-05 | [ ] Not started | Rate limiting and access control | None | Decide who may use it |
| DR-06 | [ ] Not started | Error and usage monitoring | None | Choose a tool |
| DR-07 | [~] Partial | Map provider for public use | OpenStreetMap’s free shared tiles | A provider with a service agreement |
| DR-08 | [ ] Not started | Licence for the source code | No licence file | Decision by you and the professor |
| DR-09 | [!] Blocked | Upgrade branch merged and pushed | Local only | Your approval |
| DR-10 | [!] Blocked | Public deployment | Not authorised | Your approval |

## 3. Completion drive, item by item

The directive’s own checkboxes. They are not added to the percentages above, because they repeat many of the same requirements.

| Section | Done | Partial | Partial items | Evidence |
|---|---:|---:|---|---|
| 1. Cross-workspace data integration | 20 | 0 | None | `e2e/data.spec.ts`, `series.test.ts` |
| 2. GIS studio | 20 | 0 | None | `e2e/gis.spec.ts`, `layers.test.ts` |
| 3. Stations and sensors | 15 | 0 | None | `e2e/stations.spec.ts` |
| 4. Telemetry and history | 16 | 0 | None | `e2e/data.spec.ts`, `e2e/shell.spec.ts` |
| 5. 3D visualization | 13 | 0 | None | `e2e/analysis.spec.ts` |
| 6. Scientific analysis workspaces | 12 | 1 | Measurement units: discharge and concentration are converted, and pressure takes any unit, but sections and surveys must be in metres | `e2e/analysis.spec.ts`, `core.test.ts` |
| 7. River training infrastructure | 27 | 0 | None | `e2e/design.spec.ts`, `engine.test.ts`, `lookup.test.ts`, `draft.test.ts` |
| 8. Scenarios | 13 | 2 | Dataset associations: in design cases only. River scenarios redraw the synthetic record and take no dataset<br>Method version associations: likewise in design cases only | `e2e/analysis.spec.ts`, `simulation.test.ts` |
| 9. Forecast lab | 14 | 0 | None | `e2e/data.spec.ts`, `analysis.test.ts` |
| 10. Data studio | 20 | 0 | None | `e2e/data.spec.ts`, `import.test.ts`, `query.test.ts` |
| 11. Alerts and incidents, as far as received | 8 | 0 | None | `e2e/stations.spec.ts` |
| **Total: 181** | **178** | **3** | | |

Not claimed: the four FHWA HDS-4 examples are **not** marked as checked against their source. Their text was read twice and agrees, but
the library’s page viewer refused access, so nobody has looked at the printed pages. River training calculations remain blocked.

## 4. Twenty workspaces from the next-generation directive

| # | Workspace | In the application | Status | Data behind it |
|---|---|---|---|---|
| 1 | River Intelligence Command Center | Command center | Works | Simulated, or yours |
| 2 | Geospatial Intelligence Studio | GIS studio | Works; real map tiles still to be seen (CF-06) | Traced river line, stations, your layers |
| 3 | Interactive 3D River Digital Twin | 3D reach | Works; not a validated twin | Synthetic, or your survey |
| 4 | Telemetry Operations Center | Telemetry | Works | Simulated, or yours |
| 5 | Station and Sensor Management | Stations and sensors | Works; no device connected | Demonstration stations and yours |
| 6 | Bathymetric Laboratory | Bathymetric lab | Works | Sample, or your surveys |
| 7 | LAD Intelligence | Navigable depth | Works | Synthetic, or your surveys |
| 8 | Sediment Intelligence | Sediment | Works | Simulated, or yours |
| 9 | Hydraulic Engineering Laboratory | Hydraulic lab | Works, source check pending | Your inputs and gaugings |
| 10 | River Training Works Design Studio | Design studio | Tools work, **method blocked** | Your typed-in method |
| 11 | Numerical Verification Laboratory | Verification | Works, **no river training examples** | Published examples |
| 12 | Scenario Intelligence | Scenarios | Works; not a river model | Simulated |
| 13 | Data Intelligence Studio | Data studio | Works | Your data |
| 14 | Predictive Intelligence | Forecast lab | Partial: statistics only, no trained model | Simulated, or yours |
| 15 | Historical Analytics | Historical analytics | Works | Simulated, or yours |
| 16 | Alerts and Incident Management | Alerts and incidents | Works; nothing is sent | Simulated with demonstration limits, or yours with your rules |
| 17 | Scientific Research Workspace | Research library | Works | Your notes, equation register |
| 18 | Professional Reporting Center | Reports | Works | Simulated, or yours |
| 19 | System Configuration | Settings | Works | Your settings |
| 20 | Integration and Diagnostics Center | Diagnostics | Checks work, **nothing external connected** | Live checks |

Pressure analysis, rebuilt from version 1, is an extra page.

## 5. Requirements received

| Document | Received | State |
|---|---|---|
| Specification 1 to 4: directive, background, assignment, philosophy | Yes | In force |
| Specification 5: baseline and safety | Yes | Done, except inspecting your computer’s copy |
| Specification 6: stabilisation | Yes | Done |
| Specification 7.1 to 7.5: design system | Yes | Done |
| Specification 7.6 | First sentence only | Cannot be assessed |
| Specification 7.7 to 39 | **No** | Cannot be assessed. Pending, not cancelled |
| Product quality directive, 24 December | Yes | Nine of ten objectives built; the river training method stays blocked |
| Next-generation directive, 25 December | Yes | See section 4 |
| Completion drive, 25 December | Up to section 11, “Support incident notes” | See section 3 |

## 6. Needed from outside the code

| Needed | From | Unblocks |
|---|---|---|
| **Methodology and solved examples** | Professor | SE-05, SE-06, RR-02 to RR-06, RR-10 |
| Rest of the completion drive, and specification 7.6 to 39, as attached files | You | A complete assessment |
| A real gauge file, survey and GeoJSON layer | Professor or a public source | SE-12, DA-08 |
| Source for the status limits | Professor or a cited standard | SE-11, CF-15 |
| A look at HDS-4 pages 52, 54, 55, 77, 92 and 93 | Anyone with the manual | SE-07 |
| Attribution and licence wording | You and the professor | RR-09, DR-08 |
| Whether real map tiles load, and whether your computer has unpushed changes | You | CF-06 and the baseline |
| Whether a server database, accounts or sensors are wanted at all | You and the professor | DA-06, DA-07, DA-09 |
| Approval to push or deploy | You | QA-08, DR-09, DR-10 |

## 7. Suggested order of work

1. River training methodology, the day it arrives. It comes before everything below.
2. Real files through the import, to find what made-up ones could not (DA-08).
3. Firefox, Safari, a phone and a screen reader (UI-10, UI-11, QA-09).
4. The version 2.0 research report, after RR-05.

## 8. Keeping this current

- Change an item only with evidence: a passing test, a browser check or a named person’s confirmation.
- Keep IDs. Add new items at the end of an area, and never reuse a number.
- Recalculate section 1 after every development wave, and update the version and date at the top.
- When a new part of the specification arrives, add its requirements before changing any percentage.

| Date | Version | All known software | Needing nothing from outside | Research | Note |
|---|---|---:|---:|---:|---|
| 25 December 2026 | 2.0.0-alpha.4 | 62% | 76% | 30% | First assessment |
| 25 December 2026 | 2.0.0-alpha.5 | 73% | 88% | 30% | Completion drive |
