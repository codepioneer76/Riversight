# RIVERSIGHT master completion checklist

*Written by `npm run docs:checklist` from `docs/requirements.json`. Change that file, not this one.*

**Version:** 2.0.0-alpha.8, branch `upgrade/riversight-2.0`. **Counted:** 27 December 2026.

## 1. Where the project stands

**The whole project is at 51.7%** (51.4% in alpha.7), counted the same way as in the audit of 27 December 2026.
**The assignment itself is at 0%**, because the professor's methodology and its solved examples have not been supplied.

| Part | Weight | Alpha.7 | Now | Requirements | Completed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Software implementation | 40% | 89% | **89%** | 154 | 126 |
| River training assignment | 25% | 0% | **0%** | 12 | 0 |
| Testing and quality assurance | 10% | 75% | **75%** | 16 | 11 |
| Operational readiness | 10% | 55% | **55%** | 11 | 4 |
| Documentation and specification | 15% | 20% | **20%** | 45 | 7 |

### Why it is not 100%

The directives asked for 85%, then for 100%, and both forbid a figure that the evidence does not support.

- A quarter of the weight is the assignment. Without the document it stays at 0, so nothing could bring the total above 75%.
- 33 requirements are texts that were never received: specification sections 8 to 39, and the end of a directive. They hold the part “Documentation and specification” at 20%.
- The rest needs real data of the river, devices, other people or your decisions. [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md) lists each with who can give it.

If the assignment were completed and everything else stayed as it is, the total would be 76.7%.

### How it is counted

Completed and verified counts 1. “Implemented, awaiting verification” and “Partially completed” count ½. Blocked, not started and deferred count 0 and **stay in the total**. Every requirement counts the same
within its part. The weights are those of the audit and were not changed. The figures say how much of the known scope is covered, not how many hours are left.

| Word | Meaning |
|---|---|
| Completed and verified | It works, and the evidence beside it was run and passes. **It does not mean that a person outside the project has confirmed it** |
| Implemented, awaiting verification | It works on what was available. A real record, a device, a person or a definition is missing to confirm it |
| Partially completed | Something that could be asked for is not there |
| Blocked by missing external input | Nothing can be done until something arrives |

## 2. Counts

| Status | Requirements | Tasks of the audit |
| --- | ---: | ---: |
| Completed and verified | 148 | 18 |
| Implemented, awaiting verification | 23 | 2 |
| Partially completed | 10 | 6 |
| Blocked by missing external input | 52 | 34 |
| Not started | 3 | 1 |
| Deferred with justification | 2 | 2 |
| **Total** | **238** | **63** |

| Area | Alpha.7 | Now | Requirements | Completed | Awaiting verification | Partial | Blocked | Not started | Deferred |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Core application | 97% | **97%** | 15 | 14 | 0 | 1 | 0 | 0 | 0 |
| Hydrological intelligence | 66% | **66%** | 16 | 6 | 9 | 0 | 1 | 0 | 0 |
| GIS | 95% | **95%** | 11 | 10 | 1 | 0 | 0 | 0 | 0 |
| Telemetry | 86% | **86%** | 11 | 8 | 3 | 0 | 0 | 0 | 0 |
| Data management | 94% | **94%** | 18 | 16 | 2 | 0 | 0 | 0 | 0 |
| Predictive analytics | 93% | **93%** | 14 | 13 | 0 | 0 | 0 | 1 | 0 |
| River training tools | 95% | **95%** | 20 | 18 | 0 | 2 | 0 | 0 | 0 |
| River training assignment | 0% | **0%** | 12 | 0 | 0 | 0 | 12 | 0 | 0 |
| Dashboards | 100% | **100%** | 11 | 11 | 0 | 0 | 0 | 0 | 0 |
| Alerts and incidents | 95% | **95%** | 11 | 10 | 0 | 1 | 0 | 0 | 0 |
| Scenarios and decisions | 75% | **75%** | 8 | 5 | 2 | 0 | 0 | 1 | 0 |
| Documentation | 78% | **78%** | 9 | 6 | 0 | 2 | 0 | 0 | 1 |
| Look and access | 88% | **88%** | 8 | 6 | 1 | 1 | 0 | 0 | 0 |
| Security and reliability | 73% | **82%** | 11 | 9 | 0 | 0 | 0 | 1 | 1 |
| Operation | 55% | **55%** | 11 | 4 | 3 | 1 | 3 | 0 | 0 |
| Testing | 75% | **75%** | 16 | 11 | 2 | 0 | 3 | 0 | 0 |
| Specification | 6% | **6%** | 36 | 1 | 0 | 2 | 33 | 0 | 0 |
| **All, each requirement the same** | 69% | **69%** | 238 | 148 | 23 | 10 | 52 | 3 | 2 |

## 3. Every requirement

The requirements were taken for the audit of 27 December 2026 from the owner's directives of December 2026, the parts of the master specification that arrived (sections 1 to 7.5) and the professor's assignment (area “River training
assignment”). None has been taken away since. **Waits for** names the entry in [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md) that has to arrive or be decided. “Closed” means that nothing is open.
How much an area weighs is in the first table.

### Core application

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| A1 | React and Next.js | Completed and verified | `src/app/`, `package.json`: Next.js 16.5.3, React 19.2.4; 21 workspaces built and opened by `e2e/shell.spec.ts` | – | Closed |
| A2 | TypeScript | Completed and verified | Strict mode; `npm run typecheck` exits 0 | – | Closed |
| A3 | Tailwind CSS | Completed and verified | Tailwind 4, tokens in `src/app/globals.css`, guarded by `tokens.test.ts` | – | Closed |
| A4 | Framer Motion and interaction design | Partially completed | Interaction design is in every workspace; transitions are CSS and follow the wish for less motion (`e2e/quality.spec.ts`). **No motion library**, on purpose: nothing needs one | Say so if you want Framer Motion all the same | M20 |
| A5 | Routing and navigation | Completed and verified | `src/app/(workspaces)/`; `e2e/shell.spec.ts` opens every page and searches by keyboard | – | Closed |
| A6 | Shared components | Completed and verified | `src/components/`, `src/workspace/`; `ui.test.tsx` | – | Closed |
| A7 | Layout architecture | Completed and verified | `src/workspace/WorkspaceShell.tsx`, `src/components/ui/Pane.tsx`, `Split.tsx` | – | Closed |
| A8 | Responsive design | Completed and verified | `e2e/quality.spec.ts`: eight widths, both themes, and 320 px | – | Closed |
| A9 | Theme support | Completed and verified | `src/theme/`; `theme.test.ts`, contrast checked on every page | – | Closed |
| A10 | Error handling | Completed and verified | `src/app/(workspaces)/error.tsx`; `e2e/faults.spec.ts` | – | Closed |
| A11 | Loading and empty states | Completed and verified | `src/app/loading.tsx`, `src/components/brand/Loading.tsx`; `features.test.tsx` | – | Closed |
| A12 | Application configuration | Completed and verified | `src/config/siteConfig.ts`, `next.config.ts`, `.env.example` | – | Closed |
| A13 | Reusable utilities | Completed and verified | `src/lib/`, no React; covered by the unit tests | – | Closed |
| A14 | State management | Completed and verified | `src/hooks/telemetryStore.ts`, `src/data/*Store.ts`; `series.test.ts`, `playback.test.ts` | – | Closed |
| A15 | API architecture | Completed and verified | Twelve storage routes under `src/app/api/v1/`, `server.test.ts`, `watch.test.ts`. The five older routes return only demonstration data | – | Closed |

### Hydrological intelligence

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| B1 | Water-level monitoring | Implemented, awaiting verification | Telemetry, map and history work on imported or received series: `e2e/data.spec.ts`, `e2e/server.spec.ts` | A real water-level record. The real record tried so far holds discharge | M7 |
| B2 | Discharge monitoring | Completed and verified | A real record of 4,383 days goes from the file through history, forecast and report: `e2e/data.spec.ts`, `src/lib/datasets/real.test.ts`. It is a river in the USA, not the study river | – | Closed |
| B3 | Least Available Depth | Implemented, awaiting verification | `src/lib/reach/navigation.ts`, checked against a brute-force search; run on the 61 sections of the White River, with a sloping water surface (`real.test.ts`) | A hydrographic survey. The White River sections come from an example model | M8 |
| B4 | Bathymetry | Implemented, awaiting verification | `src/features/section/`; area, perimeter and width agree with HEC-RAS 6.5 at 450 water levels (`hecras.test.ts`) | A hydrographic survey | M8 |
| B5 | Sediment deposition monitoring | Implemented, awaiting verification | `src/lib/reach/change.ts` and `zones.ts`: gain, loss and zones between two surveys; `e2e/gis.spec.ts` | Two real surveys of one reach | M8 |
| B6 | Sediment hotspot identification | Implemented, awaiting verification | Zones are found from two surveys by the limit that **you** set, with volume and place: `src/lib/reach/zones.ts`, `ChangeZones.tsx` | An agreed definition, and two real surveys | M8, M11 |
| B7 | River cross-section analysis | Completed and verified | `src/lib/section/geometry.ts`: area, width, perimeter; exact cases in `core.test.ts` | – | Closed |
| B8 | Hydraulic parameters | Implemented, awaiting verification | Eight printed HDS-4 examples with 20 values reproduced; the pages were compared with their pictures by the author on 27 December 2026; worked out again by another program; conveyance agrees with HEC-RAS within 0.004% | A person other than the author to look at the pages. The methods stay “under review” until then | M13 |
| B9 | River-condition monitoring | Implemented, awaiting verification | States from rules, in Command center; built-in stations are inventions (`mockStations.ts`) | Real readings and limits | M7, M10 |
| B10 | Threshold-based analysis | Implemented, awaiting verification | `src/lib/rules/rules.ts` works with your own limits; built-in limits have **no source** (`docs/thresholds.md`) | Sourced limits | M10 |
| B11 | Historical monitoring | Completed and verified | Twelve years of real daily discharge: statistics equal NumPy’s, `real.test.ts`, `e2e/data.spec.ts` | – | Closed |
| B12 | Hydrological visualization | Completed and verified | Hydrographs, exceedance, sections, depth plan, 3D; `analysis.test.ts`, `e2e/analysis.spec.ts` | – | Closed |
| B13 | Rating curve against gaugings | Implemented, awaiting verification | `src/lib/hydraulics/gaugings.ts`; Manning’s equation with one roughness | Real gaugings with a gauge zero | M9 |
| B14 | Sediment load and grain size | Completed and verified | `src/lib/sediment/load.ts`, `gradation.ts`; `core.test.ts`. Works on what you import | – | Closed |
| B15 | Pressure series analysis | Completed and verified | `src/lib/pressure/analysis.ts`; `e2e/analysis.spec.ts`. It describes a series and is not a pipe model | – | Closed |
| B16 | Validation against a real river | Blocked by missing external input | None | Field data and a qualified engineer | M4, M7, M8 |

### GIS

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| C1 | Interactive maps | Completed and verified | Leaflet in `src/features/map/MapView.tsx`; `e2e/gis.spec.ts` | – | Closed |
| C2 | Map layers | Completed and verified | Imported layers are kept, styled, ordered and searched: `layers.test.ts`, `e2e/gis.spec.ts` | – | Closed |
| C3 | Geospatial visualization | Completed and verified | Stations, drawings and GeoJSON on one map. Sediment zones on it are samples | – | Closed |
| C4 | Spatial analysis | Completed and verified | Buffer, overlay, surface between points, distance and area: `src/lib/geo/analyse.ts`. Buffers agree with GEOS within 0.2%: `geo.test.ts` | – | Closed |
| C5 | Survey data integration | Completed and verified | Surveys with UTM or longitude and latitude are placed on the map: `src/lib/reach/onMap.ts`; tried on the real positions of 61 sections, `real.test.ts` | – | Closed |
| C6 | Bathymetric mapping | Completed and verified | Depth of a survey as areas on the map: `depthShapes`, `e2e/gis.spec.ts` | – | Closed |
| C7 | River reach visualization | Completed and verified | `src/features/reach/reachScene.ts`; survives loss of graphics memory (`e2e/analysis.spec.ts`) | – | Closed |
| C8 | Map tile integration | Implemented, awaiting verification | `BASEMAPS` in `src/config/siteConfig.ts`; tests use stand-in tiles | Look at real tiles on a normal connection | M17 |
| C9 | Coordinate handling | Completed and verified | UTM on WGS 84, both ways, within 0.06 mm of PROJ at 13 places; other systems are refused by name: `src/lib/geo/project.ts`, `geo.test.ts` | – | Closed |
| C10 | Geospatial import and export | Completed and verified | GeoJSON both ways; KML, shapefiles and points from CSV can be read: `files.test.tsx`, `layers.test.ts`, `e2e/gis.spec.ts`. No GeoTIFF | – | Closed |
| C11 | Drawing, measuring, notes and shape editing | Completed and verified | `e2e/gis.spec.ts` | – | Closed |

### Telemetry

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| D1 | Sensor and device integration | Implemented, awaiting verification | A bridge from an MQTT broker, `scripts/mqtt-bridge.mjs`, tested with a broker inside the test: `mqttBridge.test.ts`. What a device must send, and the tests it must pass: `docs/DEVICE_INTEGRATION.md` | A device or a real broker. **Nothing real has ever been connected** | M12 |
| D2 | Telemetry ingestion | Completed and verified | `POST /api/v1/observations`, off until switched on: `server.test.ts`, `e2e/server.spec.ts` | – | Closed |
| D3 | Live readings | Implemented, awaiting verification | Simulated live mode; stored readings are followed every 10 s (`src/data/serverStore.ts`) | No real live reading has ever arrived | M12 |
| D4 | Historical readings | Completed and verified | Imports and stored series: `e2e/data.spec.ts` | – | Closed |
| D5 | Data refresh | Completed and verified | `changes?after=` polling, tested in `e2e/server.spec.ts`. It pauses while the tab is hidden | – | Closed |
| D6 | Device management | Implemented, awaiting verification | Stations and sensors are managed; a silent station is noticed; a device can report battery, signal, temperature and its clock, and gets a key that can be ended: `src/server/senders.test.ts`, `e2e/server.spec.ts` | No device has ever reported anything. It decides what it can report | M12 |
| D7 | Data validation | Completed and verified | Units, zones, future times and conflicts refused: `src/lib/api/observations.ts`, `server.test.ts` | – | Closed |
| D8 | Connection monitoring | Completed and verified | A lost server is said on screen; the server lists a station that falls silent, after the interval you set: `src/server/watch.ts`, `watch.test.ts`, `e2e/server.spec.ts` | – | Closed |
| D9 | Offline behaviour | Completed and verified | On request the program is kept in the browser and opens without its server: `public/sw.js`, `e2e/server.spec.ts`, `collections.test.tsx` | – | Closed |
| D10 | Real-time charts | Completed and verified | `src/features/telemetry/TelemetryExplorer.tsx`; simulated or received readings | – | Closed |
| D11 | Alert generation | Completed and verified | The server judges stored readings by your rules while no page is open: `src/server/watch.ts`, `e2e/server.spec.ts` | – | Closed |

### Data management

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| E1 | Database | Completed and verified | SQLite in `src/server/storage.ts`; `server.test.ts` | – | Closed |
| E2 | Local storage | Completed and verified | `createPersistentStore`; damaged data tested in `e2e/faults.spec.ts` | – | Closed |
| E3 | Persistent storage of large data | Completed and verified | IndexedDB in `src/lib/collection.ts` | – | Closed |
| E4 | Data import | Completed and verified | CSV, TSV, JSON: `import.test.ts`; 8 MB and 50,000 rows | – | Closed |
| E5 | Data export | Completed and verified | CSV, JSON, GeoJSON, JSON backup: `e2e/data.spec.ts` | – | Closed |
| E6 | CSV support | Completed and verified | `src/lib/datasets/csv.ts`; quotes, semicolons, spreadsheet safety | – | Closed |
| E7 | Survey file handling | Completed and verified | Feet or metres, checked: `derive.test.ts`, `e2e/data.spec.ts` | – | Closed |
| E8 | Data cleaning | Completed and verified | One reading is left out or replaced, with a reason that stays: `src/lib/datasets/correct.ts`, `versions.test.tsx` | – | Closed |
| E9 | Data transformation | Completed and verified | Units, filters, averages, what-if copies: `derive.test.ts` | – | Closed |
| E10 | Calculated columns | Completed and verified | `src/features/data/Calculate.tsx`; `e2e/data.spec.ts` | – | Closed |
| E11 | Data validation on import | Completed and verified | Each bad row named: `import.test.ts` | – | Closed |
| E12 | Data provenance | Completed and verified | Source, nature and history on each dataset: `dataset.ts` | – | Closed |
| E13 | Data versioning | Completed and verified | The last ten versions are kept, and any of them can come back: `src/data/versionStore.ts`, `versions.test.tsx` | – | Closed |
| E14 | API endpoints | Completed and verified | `/api/v1/*`; `api.test.ts`, `server.test.ts` | – | Closed |
| E15 | Database migrations | Completed and verified | The storage file upgrades itself step by step and first keeps a copy: `src/server/storage.ts`, `server.test.ts` | – | Closed |
| E16 | Backup and recovery | Completed and verified | Browser backup (`backup.test.ts`); server copy (`npm run storage:backup`, tried by hand on 26 Dec) | – | Closed |
| E17 | Real gauge record in use | Implemented, awaiting verification | Choptank River, USGS 01491000, 4,383 days, in use from import to report | A record of the study river | M7 |
| E18 | Real survey and map layer in use | Implemented, awaiting verification | Natural Earth layers as shapefiles; 61 sections of the White River with positions | A survey and layers of the study river | M8 |

### Predictive analytics

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| F1 | Forecasting models | Completed and verified | Five simple methods (`forecast.ts`) and ridge regression (`regression.ts`) | – | Closed |
| F2 | Training pipeline | Completed and verified | `src/lib/analysis/models.ts`; `models.test.ts` | – | Closed |
| F3 | Model evaluation | Completed and verified | Mean and root-mean-square error, skill; `analysis.test.ts` | – | Closed |
| F4 | Training and test separation | Completed and verified | Split by time; `analysis.test.ts`, `e2e/data.spec.ts` | – | Closed |
| F5 | Holdout validation | Completed and verified | Separate validation part picks the penalty; test part used once | – | Closed |
| F6 | Baseline comparisons | Completed and verified | Always against “no change” and every simple method | – | Closed |
| F7 | Prediction visualization | Completed and verified | `src/features/predictions/ForecastLab.tsx` | – | Closed |
| F8 | Historical trend analysis | Completed and verified | `HistoryLab.tsx`; `analysis.test.ts` | – | Closed |
| F9 | Forecasting reports | Completed and verified | “Forecast models” section of a report; JSON and CSV export | – | Closed |
| F10 | Model persistence | Completed and verified | Register in `src/data/modelStore.ts`; `e2e/data.spec.ts` | – | Closed |
| F11 | Model limitations stated | Completed and verified | “No river physics. Not a flood or navigation warning.” (`ModelLab.tsx`) | – | Closed |
| F12 | Real-world data compatibility | Completed and verified | A real file in two forms, one of them the USGS’s own, is read without a fault. Trying it showed four faults, now corrected: `real.test.ts` | – | Closed |
| F13 | Model trained and tested on real observations | Completed and verified | Trained on 70% and tested on 30% of 12 years of real daily discharge; errors equal an independent repeat in NumPy to 10 decimals. **Honest result: no gain a day ahead, 7% a week ahead** | – | Closed |
| F14 | Forecasts of depth, deposition, hazard and dredging | Not started | Five invented samples, returned by `/api/predictions` only (`mockPredictions.ts`) | Real records of those quantities | M7, M8, M11 |

### River training tools

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| G1 | Design studio | Completed and verified | `src/features/river-training/`; `e2e/design.spec.ts` | – | Closed |
| G2 | Reader kit | Completed and verified | Instructions and example file: `extraction.ts`; `extraction.test.ts` | – | Closed |
| G3 | Reference-document ingestion | Partially completed | The pages of the reference are shown beside the entry form, with the cited page one click away: `ReferencePane.tsx`, `e2e/design.spec.ts` | A person or an AI outside the program still has to read them. That is on purpose | M1 |
| G4 | Tool for two independent readings | Completed and verified | `ExtractionPanel.tsx`; `e2e/design.spec.ts`, with a practice method | – | Closed |
| G5 | Claude against ChatGPT comparison tool | Completed and verified | Compares formulas by calculating both: `extraction.test.ts`. **No real comparison has been made** | – | Closed |
| G6 | Disagreement tracking | Completed and verified | Open items listed and exported; `extraction.test.ts` | – | Closed |
| G7 | Resolution records | Completed and verified | Each decision needs a reason; `extraction.test.ts` | – | Closed |
| G8 | Agreed specification | Completed and verified | Not made while anything is open; `extraction.test.ts` | – | Closed |
| G9 | Equation registry | Partially completed | `docs/EQUATION_REGISTRY.md`: 50 equations, those from a document with twelve fields each, written from the program and checked by `src/test/equation-registry.test.ts` | No river training entry, because the method has not arrived | M1 |
| G10 | Parameter definitions | Completed and verified | `types.ts`, `validation.ts`; `engine.test.ts` | – | Closed |
| G11 | Units and conversions | Completed and verified | `units.ts`, exact factors; `engine.test.ts` | – | Closed |
| G12 | Assumptions and boundary conditions | Completed and verified | Constants, assumptions, `if` conditions, limits: `draft.test.ts`, `lookup.test.ts` | – | Closed |
| G13 | Calculation engine | Completed and verified | Up to six unknowns together, lists of results, tables and charts, doubts carried through: `together.test.ts`, `hostile.test.ts`. 26 printed values of a published method reproduced | – | Closed |
| G14 | Numerical verification tool | Completed and verified | `verification.ts`; `engine.test.ts` | – | Closed |
| G15 | Solved-example comparison tool | Completed and verified | `VerificationTable.tsx`; tried on rectangles and HDS-4 | – | Closed |
| G16 | Error calculations | Completed and verified | Absolute and relative; `engine.test.ts` | – | Closed |
| G17 | Tolerance handling | Completed and verified | A tolerance without a reason is refused; `engine.test.ts` | – | Closed |
| G18 | Verification reports | Completed and verified | `verificationReport.ts`; `extraction.test.ts` | – | Closed |
| G19 | Audit trail | Completed and verified | Step trace, method fingerprint, saved runs: `runs.ts`; `lookup.test.ts` | – | Closed |
| G20 | Exportable reports | Completed and verified | `report.ts`, Markdown; `scenario.test.ts` | – | Closed |

### River training assignment

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| R1 | Methodology document received | Blocked by missing external input | Not received | The document | M1, M2 |
| R2 | Solved examples received | Blocked by missing external input | Not received | The examples | M1, M2 |
| R3 | Read twice, independently | Blocked by missing external input | None | Document | M1 |
| R4 | Differences settled, one agreed method | Blocked by missing external input | None | Two readings | M1, M3 |
| R5 | Equations, parameters and coefficients programmed | Blocked by missing external input | `registry.ts`: `parameters: []`, `steps: []`, status `awaiting-reference` | Agreed method | M1, M2 |
| R6 | A test for each equation and limit | Blocked by missing external input | None. `engine.test.ts` asserts that the method is empty | Program | M1, M2 |
| R7 | Design inputs and outputs fitted to the method | Blocked by missing external input | General screens only | Program | M1, M2 |
| R8 | Every solved example run | Blocked by missing external input | `REFERENCE_CASES = []` | Program and examples | M1, M2 |
| R9 | Intermediate values compared | Blocked by missing external input | None | Examples | M1, M2 |
| R10 | Discrepancies settled with the professor | Blocked by missing external input | None | Results | M1, M2, M3 |
| R11 | Results reviewed independently | Blocked by missing external input | None | Results | M1, M2, M4 |
| R12 | Verification report issued | Blocked by missing external input | None | All above | M1, M2 |

### Dashboards

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| H1 | Main dashboard | Completed and verified | `src/features/command/CommandCenter.tsx`; `e2e/shell.spec.ts` | – | Closed |
| H2 | Custom dashboards | Completed and verified | Up to 20 boards: `boards.test.ts`, `e2e/operations.spec.ts` | – | Closed |
| H3 | Monitoring widgets | Completed and verified | Eight kinds of tile in `Tiles.tsx` | – | Closed |
| H4 | Charts | Completed and verified | `src/components/charts/` | – | Closed |
| H5 | Trend visualization | Completed and verified | Telemetry and history; `e2e/data.spec.ts` | – | Closed |
| H6 | Data filtering | Completed and verified | Range, station, measure, flagged readings; `query.test.ts` | – | Closed |
| H7 | Comparative analysis | Completed and verified | Stations and datasets; `e2e/data.spec.ts` | – | Closed |
| H8 | Scenario visualization | Completed and verified | `ScenarioLab.tsx`; `e2e/analysis.spec.ts` | – | Closed |
| H9 | Exportable visualizations | Completed and verified | Every chart as SVG or PNG, with its source line: `src/lib/picture.ts`, `e2e/data.spec.ts` | – | Closed |
| H10 | User customization | Completed and verified | Layouts, pane sizes, start page, boards; `e2e/shell.spec.ts` | – | Closed |
| H11 | Responsive dashboard behaviour | Completed and verified | `e2e/quality.spec.ts` | – | Closed |

### Alerts and incidents

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| I1 | Alert rules | Completed and verified | `RuleManager.tsx`; `e2e/stations.spec.ts` | – | Closed |
| I2 | Threshold configuration | Completed and verified | Each limit must name its source | – | Closed |
| I3 | Alert history | Completed and verified | `EventCenter.tsx`; export tested | – | Closed |
| I4 | Acknowledgement | Completed and verified | `e2e/shell.spec.ts` | – | Closed |
| I5 | Dismissal (shelving) | Completed and verified | `shelf.test.ts`, `e2e/operations.spec.ts` | – | Closed |
| I6 | Reasons and handling records | Completed and verified | `HandlingLog.tsx`; `e2e/operations.spec.ts` | – | Closed |
| I7 | Incident creation | Completed and verified | `IncidentBoard.tsx`; `e2e/operations.spec.ts` | – | Closed |
| I8 | Incident tracking | Completed and verified | Status, person, review day, log | – | Closed |
| I9 | Cause recording | Completed and verified | `e2e/operations.spec.ts` | – | Closed |
| I10 | Outcome recording | Completed and verified | `e2e/operations.spec.ts` | – | Closed |
| I11 | Notifications | Partially completed | The server passes events of observed readings to one address that you name: `watch.test.ts` | No email or SMS service is set up. That needs an account and official limits | M10, M20 |

### Scenarios and decisions

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| J1 | What-if analysis | Completed and verified | On copies of your data: `derive.test.ts`, `e2e/data.spec.ts`. It changes numbers, not river physics | – | Closed |
| J2 | Scenario copies | Completed and verified | `e2e/analysis.spec.ts` | – | Closed |
| J3 | Parameter adjustments | Completed and verified | `ScenarioLab.tsx`, `Sensitivity.tsx` | – | Closed |
| J4 | Comparative scenarios | Completed and verified | `compare.ts`; `platform.test.ts` | – | Closed |
| J5 | Decision-support outputs | Implemented, awaiting verification | Decisions with your own criteria, judged on the readings, with a record: `src/lib/decisions.ts`, `decisions.test.ts`, `e2e/operations.spec.ts` | Implemented without a specification. Which decisions matter is for the professor | M11 |
| J6 | Risk assessment | Implemented, awaiting verification | Risks on your own scale, with grounds and an owner. The program offers no scale | Implemented without a specification, and without a sourced method | M11 |
| J7 | Engineering interpretation | Not started | None: results are given without a judgement, on purpose | Criteria from the methodology | M1 |
| J8 | Sensitivity to one input | Completed and verified | `Sensitivity.tsx`; each point is a full calculation | – | Closed |

### Documentation

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| K1 | Research reports from the program | Completed and verified | `src/features/reports/sections.ts`, 13 sections; `document.test.ts` | – | Closed |
| K2 | Technical report on version 2.0 | Deferred with justification | `RIVERSIGHT_Project_Report.pdf` describes version 1 | Results to report | M1, M14 |
| K3 | Calculation reports | Completed and verified | `src/lib/river-training/report.ts`; `scenario.test.ts` | – | Closed |
| K4 | Export functionality | Completed and verified | HTML, Markdown, print page; `e2e/analysis.spec.ts`. Never printed on paper | – | Closed |
| K5 | Methodology documentation | Partially completed | `methods.md` covers every method in the program. `METHODOLOGY_SPECIFICATION.md` holds the form, the scope matrix and the tolerance policy for the professor’s method, with its cells empty | The professor’s method | M1 |
| K6 | Project documentation | Completed and verified | README, CHANGELOG and 18 files in `docs/`; two of them are written by the program and checked by tests | – | Closed |
| K7 | User guidance | Completed and verified | `USER_GUIDE.md` for users, `WINDOWS.md` for starting it | – | Closed |
| K8 | Handover documentation | Completed and verified | `docs/HANDOVER.md` | – | Closed |
| K9 | Attribution | Partially completed | Neutral line in `siteConfig.ts` | Exact names and wording | M14 |

### Look and access

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| L1 | Visual consistency | Completed and verified | `docs/design-system.md`, `tokens.test.ts` | – | Closed |
| L2 | Accessibility | Partially completed | No automated WCAG 2.2 A or AA fault: `e2e/quality.spec.ts` | A person’s review | M18 |
| L3 | Keyboard navigation | Completed and verified | `e2e/quality.spec.ts`: everything reached, never trapped | – | Closed |
| L4 | Screen-reader support | Completed and verified | Names, roles, table headers, units and faults are spoken: read out by Orca 46 in Firefox on 27 December 2026, words in `TESTING.md` | – | Closed |
| L5 | Mobile layout | Completed and verified | 360 px up, emulated in Chromium | – | Closed |
| L6 | Tablet layout | Completed and verified | 768 px, emulated | – | Closed |
| L7 | Desktop layout | Completed and verified | 1024 to 1920 px | – | Closed |
| L8 | Performance | Implemented, awaiting verification | `perf/speed.spec.ts`, `perf/endurance.spec.ts`, `scripts/load-test.mjs`; figures in `docs/PERFORMANCE.md` | A real phone or old laptop | M18 |

### Security and reliability

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| M1 | Dependency security | Completed and verified | `npm audit`: no known fault in 702 packages, of which 73 are shipped | – | Closed |
| M2 | Input validation | Completed and verified | `src/lib/api/`, `src/lib/datasets/`; `api.test.ts`, `import.test.ts` | – | Closed |
| M3 | API security | Completed and verified | Origin check, request and size limits: `access.ts`, `limit.ts`; `limit.test.ts` | – | Closed |
| M4 | Access control to storage | Completed and verified | One token, constant-time comparison: `server.test.ts` | – | Closed |
| M5 | User accounts and roles | Deferred with justification | None. The pages have no login | Decide whether several people will use it | M20 |
| M6 | Secret management | Completed and verified | `.env.local` is ignored by Git; whole history searched on 27 December 2026, none found | – | Closed |
| M7 | Security headers | Completed and verified | `next.config.ts`; `e2e/quality.spec.ts`. Inline scripts are allowed | – | Closed |
| M8 | Error logging | Completed and verified | Faults are listed in Diagnostics with page, version and count (`errorLogStore.ts`). If the user switches it on, every browser sends its faults to the own server, which lists them in one place: `/api/v1/faults`, `ServerFaults.tsx`, `e2e/server.spec.ts` | – | Closed |
| M9 | Audit logging | Completed and verified | Every write and every refused write is listed with time, sender and result. A sender with a key of its own is marked as proven; others as stated: `src/server/senders.test.ts`, `e2e/server.spec.ts`. Reading is not logged | – | Closed |
| M10 | Data integrity | Completed and verified | Whole submissions or none, no silent replacement: `storage.ts`; `server.test.ts` | – | Closed |
| M11 | Independent security review | Not started | None | A person other than the author | M19 |

### Operation

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| O1 | Clean install | Completed and verified | `npm ci` in a clean copy, 27 December 2026 | – | Closed |
| O2 | Production build | Completed and verified | `npm run build` in a clean copy, 27 December 2026 | – | Closed |
| O3 | Environment variables | Completed and verified | `.env.example`, `docs/storage-and-api.md` | – | Closed |
| O4 | Operating instructions | Completed and verified | `docs/WINDOWS.md`, `docs/deployment.md` | – | Closed |
| O5 | Monitoring | Partially completed | `npm run health` for a scheduled task; the server watches stations by itself | Somebody has to schedule it, on a host | M20 |
| O6 | Licence | Blocked by missing external input | No LICENSE file; `react-leaflet` is Hippocratic-2.1 | Your and the professor’s decision | M15 |
| O7 | Third-party map service | Implemented, awaiting verification | OpenStreetMap by default, or your own through `NEXT_PUBLIC_TILE_URL` | A provider for public use | M20 |
| O8 | Automatic checks on GitHub | Implemented, awaiting verification | `.github/workflows/check.yml`, **never run** | Runs after the first push | M16 |
| O9 | Branch on GitHub | Blocked by missing external input | `origin/main` is still the baseline | Your approval | M16 |
| O10 | Public deployment | Blocked by missing external input | Not authorised | Your approval and a host | M16, M20 |
| O11 | Launched on your computer | Implemented, awaiting verification | You reported alpha.5 running. Later versions have not been reported | Start alpha.8 once, following `WINDOWS.md` | M17 |

### Testing

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| T1 | Type check and lint | Completed and verified | `npm run typecheck`, `npm run lint`: no fault, no warning | – | Closed |
| T2 | Unit and integration tests | Completed and verified | `npm test`: 747 of 747, `TESTING.md` | – | Closed |
| T3 | Component tests | Completed and verified | All 21 workspaces drawn on live, recorded and imported data, besides the tests of parts: `workspaces.test.tsx` | – | Closed |
| T4 | API and storage tests | Completed and verified | `server.test.ts`, `watch.test.ts`, `limit.test.ts`, `api.test.ts`, `mqttBridge.test.ts` | – | Closed |
| T5 | Browser workflows | Completed and verified | `npm run test:e2e`: 82 of 82, `TESTING.md` | – | Closed |
| T6 | Fault tests | Completed and verified | `e2e/faults.spec.ts`, `stores.test.tsx`: every store with each part damaged | – | Closed |
| T7 | Automated accessibility tests | Completed and verified | `e2e/quality.spec.ts`, both themes; also in Firefox and WebKit | – | Closed |
| T8 | Width and theme tests | Completed and verified | `e2e/quality.spec.ts`: eight widths in both themes, 320 px, 400% | – | Closed |
| T9 | Coverage measured | Completed and verified | 97% of lines, 87% of branches, with limits below which `npm run coverage` fails | – | Closed |
| T10 | Firefox | Completed and verified | Firefox 153: every page, 3D, import, calculation and map, `npm run test:firefox` | – | Closed |
| T11 | Safari | Implemented, awaiting verification | WebKitGTK, whose engine is Safari’s: 26 of 26 main paths, `npm run test:webkit` | Safari itself, on a Mac or iPhone | M18 |
| T12 | Real phone and tablet | Blocked by missing external input | – | The devices | M18 |
| T13 | Screen reader | Implemented, awaiting verification | Orca 46, driven by a script through navigation, search, tables and a form with a fault: `TESTING.md` | A person who uses a screen reader every day | M18 |
| T14 | Performance tests in the repository | Completed and verified | `npm run test:performance`: `perf/speed.spec.ts` | – | Closed |
| T15 | Trial with real users | Blocked by missing external input | – | Two or three people | M19 |
| T16 | Independent technical review | Blocked by missing external input | – | A reviewer other than the author. `HANDOVER.md` lists the questions | M4, M19 |

### Specification

| No. | Requirement | Status | Evidence and tests | What is left | Waits for |
| --- | --- | --- | --- | --- | --- |
| S1 | Section 5, Phase A | Partially completed | – | A comparison with the copy on the student’s computer | M17 |
| S2 | Section 6, Phase B | Completed and verified | Styling, security, API, React and labels stabilised; `CHANGELOG.md`, alpha.1 | – | Closed |
| S3 | Section 7, design system | Partially completed | – | The text of 7.6 to 7.13 | M5 |
| S4 | Section 8 | Blocked by missing external input | – | The text of the section | M5 |
| S5 | Section 9 | Blocked by missing external input | – | The text of the section | M5 |
| S6 | Section 10 | Blocked by missing external input | – | The text of the section | M5 |
| S7 | Section 11 | Blocked by missing external input | – | The text of the section | M5 |
| S8 | Section 12 | Blocked by missing external input | – | The text of the section | M5 |
| S9 | Section 13 | Blocked by missing external input | – | The text of the section | M5 |
| S10 | Section 14 | Blocked by missing external input | – | The text of the section | M5 |
| S11 | Section 15 | Blocked by missing external input | – | The text of the section | M5 |
| S12 | Section 16 | Blocked by missing external input | – | The text of the section | M5 |
| S13 | Section 17 | Blocked by missing external input | – | The text of the section | M5 |
| S14 | Section 18 | Blocked by missing external input | – | The text of the section | M5 |
| S15 | Section 19 | Blocked by missing external input | – | The text of the section | M5 |
| S16 | Section 20 | Blocked by missing external input | – | The text of the section | M5 |
| S17 | Section 21 | Blocked by missing external input | – | The text of the section | M5 |
| S18 | Section 22 | Blocked by missing external input | – | The text of the section | M5 |
| S19 | Section 23 | Blocked by missing external input | – | The text of the section | M5 |
| S20 | Section 24 | Blocked by missing external input | – | The text of the section | M5 |
| S21 | Section 25 | Blocked by missing external input | – | The text of the section | M5 |
| S22 | Section 26 | Blocked by missing external input | – | The text of the section | M5 |
| S23 | Section 27 | Blocked by missing external input | – | The text of the section | M5 |
| S24 | Section 28 | Blocked by missing external input | – | The text of the section | M5 |
| S25 | Section 29 | Blocked by missing external input | – | The text of the section | M5 |
| S26 | Section 30 | Blocked by missing external input | – | The text of the section | M5 |
| S27 | Section 31 | Blocked by missing external input | – | The text of the section | M5 |
| S28 | Section 32 | Blocked by missing external input | – | The text of the section | M5 |
| S29 | Section 33 | Blocked by missing external input | – | The text of the section | M5 |
| S30 | Section 34 | Blocked by missing external input | – | The text of the section | M5 |
| S31 | Section 35 | Blocked by missing external input | – | The text of the section | M5 |
| S32 | Section 36 | Blocked by missing external input | – | The text of the section | M5 |
| S33 | Section 37 | Blocked by missing external input | – | The text of the section | M5 |
| S34 | Section 38 | Blocked by missing external input | – | The text of the section | M5 |
| S35 | Section 39 | Blocked by missing external input | – | The text of the section | M5 |
| S36 | Completion drive after section 11 | Blocked by missing external input | – | The rest of the text | M6 |

## 4. The 63 tasks of the audit

### Phase 1. Remaining software

| No. | Task | Status | Note |
| --- | --- | --- | --- |
| 1.1 | Correct the “Distance on a sphere” entry in the equation register, and the sentence about cards in `docs/design-system.md` | Completed and verified | Entry and sentence corrected; a test now compares the register with the program |
| 1.2 | Judge alert rules on the server, for stored readings | Completed and verified | Built and tested |
| 1.3 | Find sediment hotspots by calculation | Partially completed | Built with a limit that you set. A definition is still missing |
| 1.4 | Give surveys coordinates: accept projected positions such as UTM, convert them, and show depth on the map | Completed and verified | UTM, positions and depth on the map |
| 1.5 | Add overlay, buffer and surface interpolation to the GIS studio | Completed and verified | All three |
| 1.6 | Correct or drop single readings with a reason, and keep earlier contents of a dataset | Completed and verified | Corrections with a reason, ten versions |
| 1.7 | Write the upgrade step for the server database | Completed and verified | Upgrades itself and keeps a copy |
| 1.8 | Build the program that passes MQTT messages to `/api/v1/observations` | Implemented, awaiting verification | Built and tested with a broker inside the test. No real broker |
| 1.9 | Say when a station falls silent, against an interval you set, and note a clock that is wrong | Completed and verified | Silent stations are noticed. A device can send its own time, and one that is more than 5 minutes off, fast or slow, is pointed out |
| 1.10 | Extend the engine to several unknowns, to lists of results and to chart-reading error | Completed and verified | All three. Whether they are enough shows when the document is read |
| 1.11 | Save any chart as SVG or PNG, with its source line | Completed and verified | Every chart, SVG and PNG |
| 1.12 | Decide whether a motion library is wanted | Deferred with justification | No motion library: nothing needs one. Written in the roadmap. Yours to overrule |
| 1.13 | Let the program open without a connection | Completed and verified | On request, in Settings |
| 1.14 | Decide whether documents should be read inside the program | Deferred with justification | Not read inside the program: a second pair of eyes outside it is safer. The pages are shown beside the form |
| 1.15 | Define and build decision support, risk assessment and engineering interpretation | Partially completed | Decisions and risks by your own criteria. Engineering interpretation waits for the method |

### Phase 2. The professor’s methodology

| No. | Task | Status | Note |
| --- | --- | --- | --- |
| 2.1 | Get the methodology and its solved examples | Blocked by missing external input | Searched again everywhere. The exact request is in `PROFESSOR_REQUEST.md` |
| 2.2 | Read it twice, independently, with the reader kit | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.3 | Settle every difference against the page | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.4 | Freeze the agreed method as version 1.0.0 | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.5 | Program the method: inputs, coefficients, steps, limits, screens | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.6 | Test every equation, limit and refusal | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.7 | Run every solved example, with its intermediate values | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.8 | Settle each answer that does not match | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.9 | Independent check of the program against the document | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.10 | Issue the verification report | Blocked by missing external input | Waits for the document. Rehearsed with a published method |
| 2.11 | Look at HDS-4 pages 52, 54, 55, 77, 92 and 93 | Implemented, awaiting verification | The printed pages were compared with their pictures by the AI system that wrote the program. Eight page numbers were corrected. A person should still do it |

### Phase 3. Real data

| No. | Task | Status | Note |
| --- | --- | --- | --- |
| 3.1 | Try one public gauge record from end to end | Completed and verified | Choptank River, 12 years |
| 3.2 | Import the study river’s gauge record, with gaugings if any | Blocked by missing external input | Waits for: Level or discharge, units, time zone, gauge zero, permission |
| 3.3 | Import two surveys of one reach | Blocked by missing external input | Waits for: Sections or points, height reference, positions, dates |
| 3.4 | Import real map layers, and correct station positions and elevations | Partially completed | Real layers can be read, and were tried. Station positions and elevations still have no source |
| 3.5 | Replace the unsourced limits | Blocked by missing external input | Waits for: Official warning and danger levels, required depth |
| 3.6 | See real map tiles in this build | Blocked by missing external input | Needs your connection |
| 3.7 | Connect one real instrument for a week | Blocked by missing external input | Waits for: A logger or broker, access, a computer that stays on |
| 3.8 | Compare results with a real river | Blocked by missing external input | Waits for: Field measurements and a qualified engineer |
| 3.9 | Decide on forecasts of depth, deposition, hazard and dredging | Not started | Waits for a decision. The five samples stay, labelled as samples |
| 3.10 | Train and test a model on a real record | Completed and verified | Trained and tested on real data: errors 21 to 30% smaller than “no change”, but hardly better before a flood rises |

### Phase 4. Testing and validation

| No. | Task | Status | Note |
| --- | --- | --- | --- |
| 4.1 | Run the browser tests in Firefox | Completed and verified | Every page and the main paths in Firefox 153. Not the whole Chromium set |
| 4.2 | Open and use it in Safari | Blocked by missing external input | WebKitGTK only |
| 4.3 | Use it on a real phone and tablet | Blocked by missing external input | Waits for: Two devices |
| 4.4 | Screen-reader and human accessibility review | Partially completed | Orca was driven by a script and speaks what it should. A person has not judged it |
| 4.5 | Put the performance checks into the repository | Completed and verified | `npm run test:performance` |
| 4.6 | Add component tests for the workspaces | Completed and verified | All 21 workspaces |
| 4.7 | Watch two or three people use it | Blocked by missing external input | Waits for: The professor, one engineer, one student |
| 4.8 | Independent technical review | Blocked by missing external input | `HANDOVER.md` is up to date for it |
| 4.9 | Print a report on paper | Blocked by missing external input | Waits for: A printer |

### Phase 5. Operational readiness

| No. | Task | Status | Note |
| --- | --- | --- | --- |
| 5.1 | Choose a licence; keep or replace `react-leaflet` | Blocked by missing external input | Waits for: A decision |
| 5.2 | Push the branch to GitHub | Blocked by missing external input | Waits for: Your yes, and whether the repository is private |
| 5.3 | Run the checks on GitHub | Blocked by missing external input | Waits for: The push |
| 5.4 | Watch the running program | Partially completed | Health command and server watch are there. Who is told, and from which host, is open |
| 5.5 | Log who wrote what through the API | Completed and verified | Every write and refusal, and whether a key proved the name |
| 5.6 | Independent security review | Blocked by missing external input | Waits for: A person with security experience |
| 5.7 | Choose a map provider for public use | Blocked by missing external input | Waits for: A provider and its key |
| 5.8 | Decide on public use, accounts and hosting | Blocked by missing external input | Waits for: Who may use it, where, who pays |
| 5.9 | Send alerts by email or SMS | Partially completed | Events can be passed to one address. No email or SMS service |
| 5.10 | Start the newest version on your computer, and compare your copy | Blocked by missing external input | Your computer was not connected. Alpha.8 waits for one start |

### Phase 6. Documentation and final audit

| No. | Task | Status | Note |
| --- | --- | --- | --- |
| 6.1 | Supply `RIVERSIGHT_2.0_Master_Specification_7.6-39.md` | Blocked by missing external input | Waits for: The file, attached |
| 6.2 | Supply the completion drive after “Support incident notes” | Blocked by missing external input | Waits for: The rest of the text |
| 6.3 | Turn the missing text into counted requirements, then build what is new | Blocked by missing external input | Waits for: 6.1 and 6.2 |
| 6.4 | Settle the attribution | Blocked by missing external input | Waits for: Names, roles and permitted wording |
| 6.5 | Write a user guide | Completed and verified | `USER_GUIDE.md` and `WINDOWS.md` |
| 6.6 | Write the version 2 research report | Blocked by missing external input | It would have no results of the assignment. `COMPLETION_REPORT.md` and `VERIFICATION.md` hold what there is |
| 6.7 | Make this report the project’s baseline | Completed and verified | This list is now the only count |
| 6.8 | Final independent audit | Blocked by missing external input | Waits for: Everything above |
