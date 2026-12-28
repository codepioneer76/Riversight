# Changelog

## 2.0.0-alpha.8 (27 December 2026)

From the directive “The ultimate endgame”, which arrived cut off in its section 12.4. **The professor's method is still missing, so the assignment stays at 0%.** No figure of the program was raised by changing a
weight or leaving out a requirement.

### Corrected

- **Solver.** A pole or a jump could be taken for a solution, and one of several solutions could be picked without a word. Both now stop the calculation with the reason
- **Comparison of two readings.** Formulas that differ only beyond a limit, exactly at it, under a cap, below zero, or where one has no value were called equal
- **Area under a sketched wall** was up to 0.09 m² too large where the ground rises through the crest. Found by the second program
- **Areas on the map** took their sides as straight on another kind of map than GeoJSON does: up to 0.06% for shapes 50 km across. Found by the comparison with GeographicLib
- **Page numbers** of eight HDS-4 citations and of three of the CWC handbook
- An example with its answer in a wrong unit stopped the page; it now fails with the reason
- Reading one day of a long series on the server counted every reading: 182 ms became 6 ms with a million readings
- Names of limits in charts were crossed by the curves

### River training works and calculations

- “How much do these examples prove?”: what the examples never touch, tolerances wider than their last digit, answers typed into formulas, and how many deliberate mistakes they would catch
- The record of a calculation keeps inputs as given and as used, the whole course of an iteration, and a mark; the same inputs give the same mark
- Eight HDS-4 examples in place of four, with 20 printed values, compared with pictures of the printed pages
- **An independent path:** `independent/recalculate.py` works out ten groups of quantities in Python with NumPy, SciPy, GEOS and PROJ

### Forecasts

- Trained models can work on logarithms, chosen on the validation years. On the Choptank River the error is 21% below “no change” a day ahead and 30% a week ahead, where it was 0 and 7%
- A test of the days before the greatest rises shows that the model hardly helps there. **It is no flood warning**

### Data and server

- A key of its own for each sender, which can only add readings; the log says whether a name was proven
- Devices can report battery, signal, temperature and clock; a wrong clock is pointed out
- Faults of all browsers in one place on the own server, if the user switches that on
- A load test with a million readings, and a test of memory over a long run

### Documents

- Eighteen new ones, among them an equation registry with twelve fields for each equation, a specification form for the methodology, a data provenance register, a device integration specification and one completion report
- 240 deliberate mistakes were put into the program to see what the tests notice; thirteen new tests close the gaps that this showed
- A test that compares the documents with the program: links, files, commands, settings, routes, workspaces, versions

## 2.0.0-alpha.7 (27 December 2026)

Everything still open that needed nothing from outside, from the directive “Final major implementation and project completion mission”. **The professor's
method is still missing, so the assignment itself has not started.** [PROFESSOR_REQUEST.md](docs/PROFESSOR_REQUEST.md) lists exactly what is needed.

### River training works

- Up to six equations solved together, with a stop when more than one solution fits
- Lists of results, such as the points of a scour line, drawn and exported
- “How sure are the results?”: doubts of inputs and chart readings carried through to every result
- The pages of the reference beside the entry form, kept on this computer only
- **A rehearsal with a real document:** two procedures of the Central Water Commission's handbook of 2012, boulder spur and bank revetment. All 26 printed values are reproduced,
  0.92% apart at worst. They are marked everywhere as not the assignment, and nobody has compared them with the printed page
- A solved example can fill in a calculation in one step

### Data and server

- One reading can be left out or replaced, with a reason. The last ten versions of a dataset are kept, and any of them can come back
- With storage on, **the server judges readings by your rules while no page is open**, notices stations that fall silent, writes down every write,
  and can pass events on to an address you name
- A bridge from an MQTT broker, tested with a broker inside the test and never with a device; `npm run health` for a monitoring service
- The storage file upgrades itself and first keeps a copy
- Two real public records to practise on: 12 years of daily discharge of the Choptank River, and 61 sections of the White River. Files of the US
  Geological Survey can be read

### Map and surveys

- UTM coordinates, KML and shapefiles; buffers, overlays and surfaces between points; colour by value
- Surveys with positions: the depth of a reach on the map, and zones of deposition or erosion by your own limit
- The water surface can fall along a reach

### Decisions, pictures, offline

- Decisions with your own criteria, and risks on your own scale. The program offers no limits
- Every chart can be saved as SVG or PNG
- The program can be kept in the browser and opens without its server

### Evidence

- [VERIFICATION.md](docs/VERIFICATION.md) is written by the tests and fails when it no longer agrees with the program
- Sections agree with HEC-RAS 6.5 at 450 water levels, UTM with PROJ, buffers with GEOS, statistics and a trained forecast with NumPy. 8 of 14 groups of calculation now have an outside reference
- 747 tests without a browser (421 in alpha.6) and 82 in Chromium (69). They reach 97% of the lines and 87% of the branches of the calculations, stores and server
- Firefox and WebKit are driven through the main paths, and speed has its own tests

### Corrected

- The equation register named the wrong formula for distances on the map
- A change made while saved data was still being read could be lost
- A shapefile of solid bodies was read as points; a survey of more than 150 points for each section was refused
- A record without water level opened on an empty page; small rivers showed too few decimals
- A time axis of two days showed the same hours twice; scroll bars were white in Firefox's dark theme

### Kept on purpose

- No motion library. Nothing in the program needs one, and the transitions there are already follow the system's wish for less motion
- The sample alerts and sample predictions of the original program. They are labelled as samples and never appear beside data

## 2.0.0-alpha.6 (26 December 2026)

Everything still open that needed nothing from outside, from the directive “Mission: 100% completion”. **The professor's method is
still missing, so no river training design can be calculated.**

### River training works

- **Two readings.** Claude's and ChatGPT's readings of the reference are compared item by item: equations by calculating both, tables,
  units, limits and solved examples. Each difference is settled with a reason, and the result is one agreed, versioned method, still
  under review. A reader kit tells both readers what to write down and in which form
- Constants with their source, and stated assumptions, are part of a method and appear in the trace
- A full verification report with absolute and relative errors, tolerances and their reasons, as a web page or Markdown

### Data and forecasting

- **Storage on the server**, off by default: a checked API that receives readings, new readings that appear by themselves, and copies of
  a browser's work. It uses the SQLite inside Node.js. See [storage-and-api.md](docs/storage-and-api.md)
- **Trained models** in Forecast lab: ridge regression on the series you choose, a separate test part, a comparison with every simple
  method, the effect of leaving out each series, and a register. None has been trained on real observations
- **Calculated columns** by formula, moving mean, change per hour or running total, each with a note of how it was made
- **What-if copies** of your own series, always marked as simulated. One can stand in for its original in every workspace
- Surveys may be in feet, centimetres, millimetres or kilometres. They are kept in metres, and the history says so

### Boards and alerts

- **Boards of your own**: up to 20, from eight kinds of tile, which can be arranged, copied and saved as a file
- Shelving with a reason and an end, a handling log, and browser notices you can switch on
- Incidents record a cause, what was done, the day of the next look, and who changed what

### Reliability and operation

- Playback leaves half of the time free on slow computers, and Forecast lab redraws only its forecast. With the processor slowed four
  times, Forecast lab went from about 6 to 34 frames per second and the Command center from 13–23 to 34
- A clock left at the newest imported reading opens at the newest one again, also when more arrived in between
- Faults of the program are listed in Diagnostics, in that browser only
- A limit on requests, a storage backup that checks its copy, a setting for your own map service, and a [guide](docs/deployment.md) to
  running it on a server. Nothing has been deployed
- Settings no longer runs over its edge at 1024 px, and the top bar fits 320 px

### Tests

- Component tests; layout at eight widths in both themes; reading at 400%; keyboard; less motion; damaged data, a missing database, a full
  browser store and a failing server
- Every page also opened in WebKitGTK, the engine family of Safari

### Removed

- The unused `Panel` component and two unused functions

## 2.0.0-alpha.5 (25 December 2026)

The completion drive: imported data in every workspace, and gaps from the checklist closed.

### Your own data everywhere

- A third choice beside the live feed and the 90-day record: **Your data**. The Command center, map, telemetry, history, forecasts,
  alerts, stations and reports then show only imported readings. Simulated and imported readings are never mixed
- Import CSV, TSV or JSON with a guided form: date format, time zone, unit and measure of each column, repeated times and faulty rows.
  Your choices are remembered for the next file with the same columns
- Each dataset keeps its source, nature, history of changes and quality of each column. Compare two datasets with units converted
- Larger storage (IndexedDB) for datasets, map layers, saved runs and method versions, all included in the backup

### Workspaces

| Workspace | New |
|---|---|
| Stations and sensors | Add, edit, archive, restore and delete your own stations; search, filter and compare; link datasets |
| Alerts and incidents | Write, test and switch your own rules, with severity, station, hold time and the source of the limit; fold repeats |
| GIS studio | Imported layers are kept, styled, ordered and searched; shapes can be reshaped, renamed, coloured and annotated |
| Telemetry, history | Choose measures; zoom by dragging; leave out flagged readings; hourly to monthly values with coverage; JSON export |
| Forecast lab | Imported series, a fifth method, chosen constants, separate training and test parts, export |
| 3D reach | Point readout, wall selection, saved picture, stated height reference, plan view when 3D cannot run or stops |
| Bathymetric lab | Change between two surveys, section by section, with volumes |
| Navigable depth, sediment, hydraulics | Compare two surveys; loads with gaps left out; calculated discharge beside measured ones |
| Pressure analysis | Rebuilt for any imported series. No limit is assumed |
| Scenarios | Notes, archive, import, export, and which setting matters most |

### River training works design studio

- Lookup tables and charts, including points read from a picture of a chart. Values outside the printed range are refused
- Steps with conditions, checks with warnings, expected intermediate results, and automatic ordering of steps
- Kept versions of a method with a list of differences; saved runs that can be repeated and compared; verification export
- Cases can take values from datasets, with their source. **The professor's method is still missing, so no design can be calculated**

### Changed

- Distances and areas on the map now use the WGS 84 ellipsoid instead of a sphere
- Status limits became alert rules. The demonstration values are unchanged and apply to simulated readings only
- Playback no longer redraws the charts, only the clock line over them. With the processor slowed four times, telemetry playback
  went from 4 to about 58 frames per second
- Clicking a chart now uses the place of the pointer, which also works on touch screens
- On a phone, the simulated condition is chosen in the menu, because it no longer fits in the top bar

### Quality

- Browser tests are now in the repository (`npm run test:e2e`), with automated accessibility checks of every page in both themes
- Pages state what they may load (Content-Security-Policy) and send three more protective headers
- `puppeteer-core` updated: no known advisory remains, in shipped or development packages
- A GitHub workflow that runs every check. It starts working only once this branch is pushed

### Removed

- The old pressure pages, two unused components and `mockAnalytics.ts`, which nothing used

## 2.0.0-alpha.4 (25 December 2026)

Second functional wave, from the next-generation product directive.

### One clock for the whole application

- **A 90-day synthetic record**, hourly for every station, with floods near days 14, 37 and 44, a sediment wave near day 63 and
  a dry spell near day 80. Its times are day numbers, never dates
- Play, pause, step and change speed on a timeline. The map, charts, tables, events and reports all follow the same clock and
  range. The live simulated feed is still there

### Desktop frame

- Resizable panes, movable and resizable Command center panels, four ready layouts and your own saved ones
- Keyboard shortcuts (press `?`), which can be turned off. Search now finds your datasets, notes, incidents, drawings, cases
  and scenarios, and every equation
- New graphite and chart-paper themes in place of dark blue

### River training works design studio

- **Type a method in from its reference:** inputs with units, equations, limits, examples and the source of each. The program
  checks units and order, draws the dependency graph, runs the steps with a full trace and compares with the examples
- Formulas are read by a small parser that accepts arithmetic only. Nothing typed is run as code
- A typed-in method is always "under review". **The professor's method is still empty and blocked**

### New and rebuilt workspaces

| Workspace | What it does |
|---|---|
| Stations and sensors | Switch stations and sensors off for the whole application, check data for stuck values, spikes and gaps, keep a log |
| Historical analytics | Daily range, exceedance curve, distribution, network over time, delay between stations, spells past a limit |
| Forecast lab | Four simple methods, each tested on past data only, with error by hours ahead and comparison with "no change" |
| Alerts and incidents | Group events into an incident with status, responsible person and dated log |
| Scenarios | Change flood size, sediment, dry spell and arrival; compare up to three; apply one everywhere |
| Data studio | Filter, sort, chart, relate and profile a dataset; save the result; extract part of the record |
| Reports | Choose and order ten sections, preview, download as HTML or Markdown, print or save as PDF |
| Settings | Theme, start page, shortcuts, layouts, backup, restore and delete |
| Integration and diagnostics | Runs real checks of routes, storage, 3D, map tiles and calculations, and lists what is not connected |

- **Reach surveys:** import several cross-sections with their chainage, at any height reference, and the 3D, navigable depth,
  bathymetric and wall-sketch tools use them in place of the synthetic reach

### Replaced or removed

- The fixed sample charts on the analytics page and the fixed sample table on the predictions page. Their figures were invented.
  The `/api/predictions` samples remain, labelled, because the route existed before

## 2.0.0-alpha.3 (24 December 2026)

First functional development wave, from the product quality directive.

### Map

- **Fixed: "API key required" tiles.** CARTO stopped serving its base maps without a key on 25 September 2026. The default
  is now OpenStreetMap's own tile service, which needs no key. CARTO is offered only if you set `NEXT_PUBLIC_CARTO_KEY`
- If tiles cannot load, the map says so, offers to try again and draws a coordinate grid. Everything else keeps working
- **The river line now follows the real Ganga** for about 35 km past Varanasi. It was traced by hand from OpenStreetMap
  and is accurate to about 50 to 100 m. Demonstration stations and sample zones moved onto it

### Workstation

- Workspaces open as tabs. Collapsible sidebar, inspector, status bar and command palette (Ctrl K); layout is remembered
- Simulated conditions (high flow, low water, sediment pulse), and an event log that detects limits being crossed

### Workspaces

| Workspace | New |
|---|---|
| Command center | Map, network matrix, live strips, events and station inspector; panels can be hidden |
| Telemetry explorer | Four periods, up to three stations together, statistics, correlation, CSV export |
| GIS workstation | Layers and strength, distance and area, typed coordinates, GeoJSON import and export, attribute table |
| Events | Live log with filters, acknowledgement and export. Sample alerts kept |
| 3D reach | Interactive 3D view of a synthetic reach (three.js) |
| Section lab | Area, width, perimeter and hydraulic radius at any water level; comparison of surveys |
| Navigable depth | Least available depth for a chosen channel and vessel, and where it falls short |
| Sediment | Suspended load, running total, concentration against discharge, grain size curves |
| Hydraulics | Uniform flow, normal depth, critical flow and rating curves, from FHWA HDS-4, with every step shown |
| River training works | Progress towards a verified method, scenario comparison, and a layout sketch that measures shape only |
| Verification | Runs every published example and shows error against tolerance |
| Research library | Register of every equation and source in the program; notes |
| Data manager | CSV import that names bad rows, preview, export |

### Science

- FHWA HDS-4 methods reproduce four published examples. They were read by automatic text extraction, so they stay
  marked "under review" until someone checks them against the printed page
- The river training method is still blocked. No equation, coefficient or design value has been assumed

### Removed

- The old page frame and header search, replaced by the shell and command palette
- Invented river distances and zone survey dates



## 2.0.0-alpha.2 (24 December 2026)

Specification sections 7.1 to 7.5: design system.

### Added

- Dark, light and system themes, saved and applied before the first paint
- Semantic colour tokens for both themes, with contrast tests
- Original symbol, wordmark, browser icons, loading mark, "page not found" page and report branding
- Fifteen type roles in IBM Plex Sans, served by the application
- Staff gauge depth display, and labels for simulated and unverified content

### Changed

- Telemetry is a set of strips on one time axis, with linked tooltips
- Dashboard readings, sediment zones and sample predictions are tables; summary figures share one strip
- Single-series charts use one colour. Area fills appear only on axes that start at zero
- Footer states the version and that no institution endorses the project

### Fixed

- Tables adapt to the width of their panel, so the dashboard status column is no longer cut off on 1280 and 1366 px screens
- All figures are tabular, including those in captions and notes; notes keep to a readable line length

### Removed

- Glass panels, glows, gradient background, pulsing dots, count-up numbers and entrance animations
- Google Fonts requests

## 2.0.0-alpha.1 (24 December 2026)

Baseline: commit `6869e9e`, tagged `baseline-phase0`. Numbers in brackets refer to section 6 of the Phase 0 audit.

### Dependencies

| Change | Reason |
|---|---|
| next and eslint-config-next 16.2.6 to 16.5.3 | Published security advisories [2] |
| postcss, sharp, nanoid and other indirect packages patched | Same |
| framer-motion removed | Never used |
| vitest 4.1 added | Tests. Version 5 needs newer Node types than this project uses |

`npm audit --omit=dev` reports 0 issues. 9 high-severity advisories remain in puppeteer-core, a development-only tool
used by `generate_report.mjs`. The fix is a major upgrade, left until that script is reviewed.

### Fixed

- The global reset that cancelled all Tailwind spacing [1]
- Telemetry history is limited to 1000 points [3]
- The alerts page no longer fails hydration [5]
- Status limits come from one file [6, 7]
- Unknown stations return 404 and hold no server memory [8]
- Phone layout, with a menu drawer [9]
- Lint errors [10] and black sparklines [11]
- The 749-line pressure component is split, with its analysis tested separately [12]
- README merge markers [15]

### Changed for scientific honesty

- Simulated data is labelled in the header, the sidebar and on each data page.
- Simulated values are reproducible, and the API and interface now show the same reading.
- "Sediment Load" in mg/L is now "Sediment Concentration". **The API field `sedimentLoad` is now `sedimentConcentration`.**
- Chart titles state the period actually shown.
- "Predicted LAD (12h)" is now a 24-second straight-line continuation, labelled as arithmetic.
- The river index uses the displayed reading, not constants plus a random number.
- Bathymetry statistics and pressure events are calculated from the plotted data.
- "Damping ratio" is now "peak ratio".

### Removed because nothing supported them

- Invented model confidence, accuracy, versions and training dates
- Invented throughput, MQTT uplink, latency, storage and station uptime
- Pressure "AI insights", surge probabilities, stability scores and "forecasts" that read stored future values
- The settings button, which did nothing, and five unused starter images

### Added

- River Training Works workspace and engine, awaiting its methodology
- Working search, alert acknowledgement, station selection and cross-section comparison
- Tests for the engine, API, simulator and analysis functions

### Not fixed

- River geometry, chainage and station elevations are still not credible [4]. They are labelled, and need real data. (River line and distances fixed in alpha.3.)
- `generate_report.mjs` still needs Windows and Edge [16].
