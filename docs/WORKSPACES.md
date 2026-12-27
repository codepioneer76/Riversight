# The 21 workspaces

One line for what each is for, then what it reads, what it keeps, and what it cannot do. How to work with them is in [USER_GUIDE.md](USER_GUIDE.md).

**Readings** means the source chosen at the top: Live or Record, both simulated, or Your data. **Kept** means in this browser, unless storage on the server is
switched on. `src/test/documents.test.ts` checks that every workspace of the program is listed here.

## Operations

| Workspace | For | Reads | Keeps | Cannot |
|---|---|---|---|---|
| Command center `/` | The state of all stations at one moment, on boards that you arrange | Readings, rules, incidents | Boards and layouts | Give an official status. Demonstration limits have no source |
| Telemetry `/telemetry` | Charts, statistics and correlation of one or more stations | Readings | Range and choice | Speak to an instrument by itself |
| GIS studio `/gis` | The map: stations, layers, drawings, measuring, buffers, overlays, surfaces | Readings, layers, surveys with positions | Layers, drawings, style | Print a map to scale, or convert other datums than WGS 84 |
| Stations and sensors `/stations` | Station records, checks of the data, maintenance log | Readings, your stations | Stations, log | Set up a device from a distance |
| Alerts and incidents `/alerts` | Rules, events, incidents, and the rules on the server | Readings; events, senders and device reports of the server | Rules, incidents, handling log | Warn the public. It passes events to one address that you name |

## River analysis

| Workspace | For | Reads | Keeps | Cannot |
|---|---|---|---|---|
| 3D reach `/reach` | The bed and the water of a reach in three dimensions, with a plan as fallback | A reach survey, or the synthetic one | Water level, fall, sketched walls | Calculate flow or scour |
| Bathymetric lab `/bathymetry` | Cross-sections, areas, change between two surveys, zones | Surveys | Your rule for zones | Judge what counts as a hotspot; you give the limit |
| Navigable depth `/depth` | The depth along a reach for a channel of a given width | A reach survey | Channel width and required depth | Allow for bends, squat or waves |
| Sediment `/sediment` | Suspended load and grain sizes | Concentration and discharge; sieve results | Nothing of its own | Calculate bed load or deposition |
| Historical analytics `/analytics` | Exceedance, distributions, seasons, delay between stations | Readings | Range | Say why two series move together |
| Forecast lab `/predictions` | Forecasts, with their error on data they never saw | Readings | Trained models | Know rain or river physics. Not a warning |

## Engineering

| Workspace | For | Reads | Keeps | Cannot |
|---|---|---|---|---|
| Hydraulic lab `/hydraulics` | Normal and critical depth, rating curve (FHWA HDS-4) | Your numbers, a surveyed section, gaugings | Nothing of its own | Calculate varied flow |
| Design studio `/river-training` | Enter a method with its sources, run it, compare it with its examples, report | Methods, site data, reference pages | Methods, versions, runs, comparisons | Hold the professor's method, which has not been supplied |
| Verification `/verification` | Calculated values beside published ones | The examples in the program | Nothing | Prove that a method suits a real river |
| Scenarios `/scenarios` | Copies with changed numbers, decisions by your criteria, risks on your scale | The record, or copies of your data | Copies, decisions, risks | Simulate a river. A copy changes numbers, not physics |

## Data and research

| Workspace | For | Reads | Keeps | Cannot |
|---|---|---|---|---|
| Data studio `/data` | Import, look at, correct, calculate, compare and export | Files, or readings on the server | Datasets and their last ten versions | Fill in a missing value |
| Research library `/research` | Notes, sources, and the list of equations | The methods in the program | Notes | |
| Reports `/reports` | A report from chosen parts, stations and a period | Everything above | Your choice of parts | Hide that something is simulated |
| Pressure analysis `/pressure` | Pulses in a pressure series | An imported series, or an invented sketch | Baseline | Model a pipe or a pump |

## System

| Workspace | For | Reads | Keeps | Cannot |
|---|---|---|---|---|
| Settings `/settings` | Theme, density, shortcuts, storage, backup, offline copy | – | Preferences | |
| Diagnostics `/diagnostics` | What works here: browser, map, storage, server, faults | The program itself | The last faults | |

## How each was checked

| Check | Where |
|---|---|
| Opens without a fault, with one main heading, on live, recorded and imported data | `src/features/workspaces.test.tsx` |
| Whole paths, empty and faulty states, reload | `e2e/*.spec.ts` |
| Rules of WCAG in both themes, 320 px, keyboard only | `e2e/quality.spec.ts` |
| Firefox and WebKit | `scripts/other-browsers.mjs` |
| Time to open, memory after eight rounds through all 21 | `perf/` |

There are no user accounts, so no workspace has permissions of its own. What needs the storage token says so and stays closed without it.
