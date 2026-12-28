# RIVERSIGHT 2.0 roadmap and progress

Read this first in every session. Update it before every session ends.

**Last updated:** 27 December 2026, 2.0.0-alpha.8 · **Branch:** `upgrade/riversight-2.0` · **Baseline:** tag `baseline-phase0` (`6869e9e`)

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
| 7.6 | Spacing and layout | Cut off in its first sentence, at "scientific work" | Waiting for text. Docked panes built from the directive below |
| 7.7 to 7.13 | Not known | No: Package 02B was cut off | Waiting for text |
| 8 | Application shell and seamless user experience | Title only | Waiting for text. A shell exists, built from the directive below |
| 9 to 39 | Not known | No | Waiting for text |

The product quality directive of 24 December 2026 mentions "the attached complete master specification 7.6 to 39". Only
the directive itself was attached.

## Product quality directive: ten objectives

| # | Objective | Status |
|---|---|---|
| 1 | Working base map with fallback and error state | Done. Real tiles still need a look on a normal connection |
| 2 | River Intelligence Command Center | Done |
| 3 | Interactive scientific visualizations | Done; more can follow |
| 4 | Workspaces for eleven areas | First version of each |
| 5 | Workspace architecture | Done. Command center panels can be rearranged; other workspaces have panes that resize |
| 6 | Interactive 3D river | Done, on synthetic terrain |
| 7 | Every control works | Done; checked by the browser tests in `e2e/` |
| 8 | A layout for each workspace | Done |
| 9 | River training laboratory | Infrastructure done; **calculations blocked until the methodology arrives** |
| 10 | Distinctive and feature-rich | For the student to judge |

## Next-generation directive (25 December 2026): twenty workspaces

"Works" means every control does something real on the data it has. That data is simulated unless the student imports some and
chooses "Your data".

| # | Workspace in the directive | Name in the application | State |
|---|---|---|---|
| 1 | River Intelligence Command Center | Command center | Works, with boards of your own |
| 2 | Geospatial Intelligence Studio | GIS studio | Works. Real tiles still need a look on a normal connection |
| 3 | Interactive 3D River Digital Twin | 3D reach | Works on synthetic terrain or an imported survey. It is not a validated twin |
| 4 | Telemetry Operations Center | Telemetry | Works, with imported series |
| 5 | Station and Sensor Management | Stations and sensors | Works. Demonstration stations and the student's own. No device is connected |
| 6 | Bathymetric Laboratory | Bathymetric lab | Works, with imported surveys |
| 7 | LAD Intelligence | Navigable depth | Works, with imported surveys |
| 8 | Sediment Intelligence | Sediment | Works, with imported series and sieve analyses |
| 9 | Hydraulic Engineering Laboratory | Hydraulic lab | Works, from FHWA HDS-4, with comparison against imported discharges |
| 10 | River Training Works Design Studio | Design studio | Tools work, now with the comparison of two readings; **the professor's method is blocked** |
| 11 | Numerical Verification Laboratory | Verification | Works; river training has no examples yet |
| 12 | Scenario Intelligence | Scenarios | Works, on the drawn record or on copies of your own data. It is not a river model |
| 13 | Data Intelligence Studio | Data studio | Works |
| 14 | Predictive Intelligence | Forecast lab | Works: simple statistics, and models trained on the chosen series with a register. One was trained and tested on 12 years of a real river, and gains little |
| 15 | Historical Analytics | Historical analytics | Works, with imported series |
| 16 | Alerts and Incident Management | Alerts and incidents | Works, with the student's own rules, shelving and a handling log. Notices in the browser. The server can judge readings too, and pass events to one address if its owner names one |
| 17 | Scientific Research Workspace | Research library | Works |
| 18 | Professional Reporting Center | Reports | Works |
| 19 | System Configuration | Settings | Works |
| 20 | Integration and Diagnostics Center | Diagnostics | Checks work; **no outside system is connected** |

Pressure analysis, rebuilt from the first version's replay page, is the twenty-first.

## Major completion drive (25 December 2026)

The directive was cut off in section 11, after "Support incident notes". All 181 items received are built; the last three were closed in
alpha.6. See [MASTER_COMPLETION_CHECKLIST.md](MASTER_COMPLETION_CHECKLIST.md). Whatever followed is pending, not cancelled.

## Mission: 100% completion (26 December 2026)

| Wave | Built | Commit |
|---|---|---|
| 1 | River training: two readings compared and settled, constants, assumptions, full verification report | `6ff3b72` |
| 2 | Storage on the server, API, live follow, copies of a browser's work | `a04c1c3` |
| 3 | Models trained on the chosen series, with a register | `7828601` |
| 4 | Boards, shelving, handling log, notices, fuller incidents | `5b20d5f` |
| 5 | Calculated columns, what-if copies, survey units | `989618a` |
| 6 | Component, width, keyboard, reflow and fault tests, and the faults they found | `ab81d0e` |
| 7 | Request limit, storage backup, fault log, own map service, deployment guide; faster playback | `81a3ead`, `065f2f2` |
| 8 | Documents, handover, checklist, delivery | the last commit |

The directive asks to read `RIVERSIGHT_2.0_Master_Specification_7.6-39.md` in full. **That file has not arrived.** 100% can be claimed for
neither the software nor the research until it and the professor's methodology are here.

## Final major implementation (27 December 2026)

| Step | Built | Commit |
|---|---|---|
| 1 | Engine: several unknowns, lists, doubts, reference pages; rehearsal with the CWC handbook | `936141b`, `f5e1646` |
| 2 | Corrections, versions, storage upgrades, rules on the server, silent stations, write log, MQTT bridge | `5040b35` |
| 3 | UTM, KML, shapefiles, buffers, overlays, surfaces, surveys on the map, zones | `8fb520a` |
| 4 | Charts as pictures; offline copy; decisions and risks | `84d138f`, `b838951`, `52b7619` |
| 5 | Comparison with HEC-RAS; two real public records; a sloping water surface | `3244431`, `c1a26f5`, `0604fb8` |
| 6 | Tests of stores, clock, files, formulas, every workspace; Firefox, WebKit, screen reader, speed | `f5e1646` and after |
| 7 | Counted checklist, verification report, registers, guides | the last commits |

The directive set a target of 85%. The count gives 51%, because the assignment and 32 sections of the specification have never been received. See
[MASTER_COMPLETION_CHECKLIST.md](MASTER_COMPLETION_CHECKLIST.md).

## The ultimate endgame (27 December 2026, evening)

The directive arrived cut off in section 12.4, after “Final completion report”. Everything before that point was worked on.

| Step | Built | Commit |
|---|---|---|
| 1 | Printed pages of HDS-4, scrutiny of examples, independent recalculation, faults of the solver and of the comparison | `c3c062a` |
| 2 | Forecasts: why the first model was weak, logarithms, a second river | `2a6894d` |
| 3 | The record of a calculation: inputs as given and used, course of an iteration, mark | `c2bba22` |
| 4 | Keys for senders, reports of devices, faults of all browsers in one place | `8fbbe19` |
| 5 | Storage with a million readings, load and endurance tests | `52bcc33` |
| 6 | Equation registry, GeographicLib, backup test, documents, review of the interface | `f855ad4`, `72f36d5`, `f043275` |
| 7 | Full run in a clean copy, count, release files | the last commits |

It asks for 100%. The count gives 51.7%, for the same reason as before: the assignment, 25% of the whole, and 33 texts have never been received. See [COMPLETION_REPORT.md](COMPLETION_REPORT.md).

## Open items

| Item | Waiting for |
|---|---|
| River training methodology and solved examples | Professor |
| Exact attribution wording (names, college, IIT Kharagpur internship) | Student and professor |
| Authoritative status limits ([thresholds.md](thresholds.md)) | Professor or a cited source |
| Station elevations, and a surveyed centreline and bed | Real data. The centreline is traced to 50 to 100 m only |
| HDS-4 example values against the printed manual | A second person. The author has compared the pictures of the pages |
| Uncommitted changes on the student's computer | Student to compare or upload |
| The outdated PDF report and its script | Decision on whether to replace them |
| Rest of the completion drive, from section 11 on, and of the last directive, from section 12.4 on | Student to send them again |
| Safari itself, a phone, Windows | The devices. Firefox and WebKitGTK pass the main paths: `npm run test:firefox`, `test:webkit` |
| CWC handbook values against the printed page | Someone to look at pages 43 and 56–58 |
| Replacing `react-leaflet` | Decision on its Hippocratic licence; see [DEPENDENCIES_AND_SECURITY.md](DEPENDENCIES_AND_SECURITY.md) |

## Next steps

1. When the methodology arrives, follow [river-training-module.md](river-training-module.md), starting with the reader kit. It comes before
   everything else.
2. Receive specification sections 7.6 to 39 as an attached file, and compare them with what now exists.
3. Import a record and two surveys of the study river. The program has so far met only two real records, both from the USA.
4. Receive the rest of the completion drive and of the last directive. Start this version once on Windows and fill in the list in [WINDOWS.md](WINDOWS.md).
5. Give [HANDOVER.md](HANDOVER.md) to the reviewer and settle what comes back.

## Decisions

| Decision | Reason |
|---|---|
| Scale of a trained model chosen on the validation years, never on the test years | The test part must stay unseen. A second river was tried once, at the end |
| Areas on the map take their sides as GeoJSON does | Overlays already did; the parts must add up to the whole |
| The program says how much examples prove, and refuses nothing for it | A weak example is the document's, not the user's fault. But nobody should take it for a proof |
| A key for a sender can only add readings | A lost device must not open the storage |
| No battery or signal limit is offered | What is low depends on the device |
| Faults go to the own server only when the user says so | Nothing leaves the browser unasked |
| No motion library | Nothing needs one. The transitions are CSS and follow the wish for less motion. The student can overrule this |
| Documents are not read inside the program | Two readers outside it check each other. The pages are shown beside the entry form |
| A published method is entered as a rehearsal, never as the assignment | It proves the way from page to verified result. The professor's method may be another |
| Rules on the server are the user's alone | Demonstration limits must never raise an event about a real station |
| Zones, decisions and risks ask for a limit and suggest none | No sourced limit exists |
| Example data from US public sources | Free to use, documented, and with known answers to compare with |
| The checklist is counted by a script from one list | A figure typed by hand drifts |
| Modular monolith, no new service | Section 4 of the specification |
| Engine in TypeScript, provisional | One language and no second deployment. Revisit once the method is known |
| Unsupported metrics removed, not relabelled | A made-up accuracy figure has no honest label |
| Simulation is a function of station and time | Reproducible, and matches between server and browser |
| Dark theme by default, with light and system options | "Dark-first" in section 7.2 |
| Tailwind's default palette switched off | Makes scattered colours impossible rather than discouraged |
| Fonts served by the application | No outside request, and no change of font if Google Fonts is unreachable |
| OpenStreetMap's own tiles, with a grid fallback | No key, documented policy. It is a shared free service with no guarantee, so heavy or public use needs another provider |
| River traced by hand, not downloaded | The download service refused automated access |
| three.js for the 3D reach | Loaded only when that workspace opens |
| General hydraulics kept apart from the river training method | They are published, but they are not the professor's method |
| Sections compared only within one set | Built-in sets use different height references |
| Two clocks: a live feed and a 90-day record | A live feed cannot show a flood in a few minutes, and record times must never look like dates |
| A method can be typed in, not only coded | The methodology can be entered and tested the day it arrives, by the student or the professor |
| Trained models are linear and trained in the browser | They can be inspected, need no service, and are honest on short records. One trained on the drawn record is marked, and refused on imported readings |
| Demonstration limits cannot be edited; your own rules must state their source | An invented number must not be taken for an official one |
| A view is entirely simulated or entirely imported | Mixed readings could be mistaken for observations |
| Imported readings without a rule show "No rule", never "Normal" | Nothing was compared, so nothing can be called normal |
| Imported data in IndexedDB, settings in local storage | Local storage holds about 5 MB in most browsers |
| Script policy allows inline scripts | Next.js needs them for static pages. A stricter policy needs every page rendered on demand |
| Data stays in the browser; storage on the server is off until its owner switches it on | A copy running elsewhere must not start collecting data by itself |
| SQLite inside Node.js instead of TimescaleDB | One file, nothing to install. TimescaleDB is worth its cost only when the data outgrows it |
| One token, no accounts | Nobody has yet decided that several people will use it |
| Two readings are compared by calculating | The same formula can be written in many ways |
| A what-if copy is a new dataset marked as simulated | The original must never change, and the copy must never pass for observations |
| Neutral attribution, naming no institution | Section 7.3; the PDF report and the project description name different ones |

## Session log

### 27 December 2026, the ultimate endgame

See the table above and [CHANGELOG.md](../CHANGELOG.md) for alpha.8. 853 of 853 tests without a browser, 85 of 85 in Chromium, 26 of 26 main paths in Firefox and in WebKitGTK, 6 of 6 tests of speed and memory; types, lint, build, the independent recalculation and `npm audit` pass in a clean copy.

The methodology was looked for again and is still missing. The CWC handbook could not be opened as pages. Nothing was pushed, published or deployed.

### 27 December 2026, final major implementation

See the table above and [CHANGELOG.md](../CHANGELOG.md) for alpha.7. 747 of 747 tests without a browser, 82 of 82 in Chromium, 26 of 26 main paths in Firefox and in WebKitGTK, 3 of 3 speed tests; types, lint, build and `npm audit` pass in a clean copy.

The methodology was searched for in every place within reach and is in none of them. The student's computer was not connected, so its copy is still
unseen. Results of the tests and what was not tested: [TESTING.md](TESTING.md).

### 26 December 2026, mission 100%

Seven waves of building and one of documents; see the table above and [CHANGELOG.md](../CHANGELOG.md) for alpha.6. Type check, lint,
421 tests, the production build and `npm audit` pass, also in a clean copy made from the ZIP, and so do 69 of 69 browser tests in Chromium.
Earlier in the day three browser tests had failed once each. One had found a fault of the program: a clock at the newest reading was not
kept over a reload. It is fixed. The other two changed a list before the page was running, so the tests now wait for that.

The new tests also found, and this version fixes, Settings running over its edge at 1024 px, the top bar at 320 px and the board toolbar on a
phone. The file with the rest of the specification did not arrive, and the student's computer was not connected, so its uncommitted changes
are still unseen. Not tested: Firefox, Safari itself, a phone, a screen reader, paper, real files, real map tiles, real users.

### 25 December 2026, completion drive

Imported data now reaches every workspace, and most of the open checklist items that do not depend on others were closed; see
[CHANGELOG.md](../CHANGELOG.md) for alpha.5. Type check, lint, 302 tests, the
production build and `npm audit` pass, and 46 browser tests in Chromium: every page live, on the record and on imported data; both themes
against the WCAG 2.2 A and AA rules that a program can judge; no sideways scrolling at 390, 768, 1280 and 1920 px. A file of 49,999 rows
and a map layer of 62,000 points stay responsive. With the processor slowed four times, playback runs at 45 to 60 frames per second, and 26
in Forecast lab. The checklist stands at 73% of all known software requirements, and 88% of those that need nothing from outside.
Not tested: Firefox, Safari, a screen reader, paper, slow or mobile devices, real gauge, survey or map files, and real map tiles.

### 25 December 2026, functional wave 2

Built the shared clock, the desktop frame, the design studio and eight more workspaces; see [CHANGELOG.md](../CHANGELOG.md) for
alpha.4. Type check, lint, 213 tests, the
production build and `npm audit` pass. In Chromium: 59 interaction checks, and all twenty-one pages in both themes at 390, 768,
1280, 1366, 1440 and 1920 px, with no page errors or sideways scrolling. Lowest measured text contrast is 5.2:1. Playback at
one day per second held about 40 frames per second without a graphics card. Map tiles were again tested with stand-ins only.
Not tested: Firefox, Safari, a screen reader, printing on paper, or real survey files.

### 24 December 2026, functional wave 1

Built the workstation shell and thirteen working workspaces; see [CHANGELOG.md](../CHANGELOG.md) for alpha.3. Type check,
lint, 138 tests and the production build pass. In Chromium: 36 interaction checks, and all sixteen pages at 390, 768,
1280, 1366, 1440 and 1920 px. The build environment blocks map servers, so the map was tested with stand-in tiles and
with tiles failing. OpenStreetMap was seen serving Varanasi without a key in a separate browser.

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
