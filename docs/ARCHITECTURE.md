# How RIVERSIGHT is built

One Next.js application. Every calculation runs in the browser, in plain TypeScript without React. A server part is optional and off by
default.

```
 file, form or drawing            logger, script, MQTT bridge
          |                                  |
          v                                  v
 src/lib/datasets, geo            /api/v1  ->  src/server  ->  SQLite file
 checks, units, coordinates                  (token, keys, log, rules, silent stations, faults)
          |                                  |
          v                                  |
 src/data  stores  <-------------------------+   asked for every 10 seconds
 IndexedDB: datasets, versions, layers, runs, methods, models, pages
 localStorage: settings, rules, notes, cases, decisions
          |
          v
 src/hooks/telemetryStore   one clock, one range, one set of readings: simulated OR imported
          |
          v
 src/features  one folder per workspace   ->  src/lib/...  calculations
          |
          v
 src/workspace  frame: tabs, sidebar, inspector, search, layouts
```

## Rules that hold it together

| Rule | Where it is enforced |
|---|---|
| Simulated and imported readings are never mixed | `src/lib/series/archive.ts`: an archive is one or the other |
| Calculations know nothing about React or the screen | `src/lib/` imports nothing from `src/features/`, `src/components/` or React |
| Whatever is read back from storage is checked as if it were a stranger's file | Each store has a `read` function; `src/lib/collection.ts`, `persistentStore.ts` |
| No colour is written outside `src/app/globals.css` | `src/theme/tokens.test.ts` |
| A river training equation needs a document and a page | `checkDefinition` in `src/lib/river-training/engine.ts` |
| Nothing leaves the browser except map tiles | Content-Security-Policy in `next.config.ts` |

## Layers

| Layer | Folders | May use |
|---|---|---|
| Calculations | `src/lib/` | Itself, and the formulas of the demonstration data in `src/data/mock*` |
| Stores | `src/data/`, `src/hooks/` | Calculations |
| Workspaces | `src/features/` | Stores, calculations, components |
| Parts of the screen | `src/components/`, `src/workspace/` | Theme |
| Server | `src/server/`, `src/app/api/` | Calculations, Node.js |
| Programs beside it | `scripts/` | The API |

## Modules of calculation

| Folder in `src/lib/` | Holds | Used by |
|---|---|---|
| `river-training/` | Engine, units, typed-in methods, comparison of readings, verification, scrutiny, reports | Design studio, Verification |
| `hydraulics/` | HDS-4 methods, sections, gaugings | Hydraulic lab, Verification |
| `section/`, `reach/` | Geometry of sections, reaches, change, zones, navigable depth, sketched walls | Bathymetric lab, 3D reach, Navigable depth |
| `sediment/`, `pressure/` | Load, grain sizes; pulses | Sediment, Pressure analysis |
| `geo/` | Distances, areas, UTM, file readers, buffer, overlay, surface | GIS studio |
| `datasets/`, `series/` | Reading, checking, versions; joining series, units | Data studio, and every page that shows readings |
| `analysis/` | History, simple forecasts, trained models, data checks | Historical analytics, Forecast lab, Stations and sensors |
| `rules/`, `events/`, `thresholds/` | Alert rules, events, shelving | Alerts and incidents, and the server |
| `simulation/` | The invented feed and record | Live, Record |
| `report/`, `research/`, `api/` | Report documents, register of equations, form of the API | Reports, Research library, server |

`src/lib/river-training/` can be taken out and used alone: apart from itself it imports only the form of a
report, `src/lib/report/document.ts`.

## Data

| Kept | Where | Limit | Earlier contents |
|---|---|---|---|
| Datasets | IndexedDB, `dataset` | 50, of 50,000 rows | Ten versions each, 100 together (`dataset-version`) |
| Map layers | IndexedDB, `layer` | 20, of 5,000 features | No |
| Methods | localStorage; frozen versions in IndexedDB | 200 versions | Every frozen version |
| Calculation runs | IndexedDB, `run` | 300 | A run holds its own copy of the method |
| Forecast models | IndexedDB, `model` | See `modelStore.ts` | A model names its data and periods |
| Reference pages | Own database `riversight-reference` | Not in the backup | No |
| Notes, rules, incidents, cases, decisions, settings | localStorage | Set in each store | History inside each item, where it matters |
| Readings on the server | `riversight.db` (SQLite) | 5,000 for each request | A value is never replaced |

Dataset fields: `src/lib/datasets/dataset.ts`. Map layer fields: `src/lib/geo/layers.ts`. API types: `src/lib/api/storageTypes.ts`. A reach
survey may have five columns; the last two are longitude and latitude in WGS 84.

The server's file has numbered steps of structure in `src/server/storage.ts`. A newer program upgrades an older file in one transaction, after
putting a copy beside it (`riversight.db.before-step-3`). More: [DATA_ARCHITECTURE.md](DATA_ARCHITECTURE.md).

## Adding something

- **A calculation**: a file in `src/lib/`, a test with a known answer beside it, an entry in `src/lib/research/register.ts` with its source.
- **A workspace**: a folder in `src/features/`, a page in `src/app/(workspaces)/`, an entry in `NAVIGATION_ITEMS` (`src/lib/constants.ts`).
- **Something kept in the browser**: a store with a `read` function, then a label in `src/lib/backup.ts`, and for IndexedDB an entry in
  `src/data/collections.ts`. The backup then includes it.
- **The professor's method**: [river-training-module.md](river-training-module.md).

Step by step, with the commands: [DEVELOPER_GUIDE.md](DEVELOPER_GUIDE.md).
