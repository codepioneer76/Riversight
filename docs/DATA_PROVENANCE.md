# Data provenance register

Every set of data in the repository: what it is, where it comes from, what may be done with it, and what it does not show. **None comes from the
project's own river, and none was measured by the project.**

## Real records

### 1. Choptank River, daily discharge

| Field | Entry |
|---|---|
| File | `public/examples/choptank-river-daily-discharge.csv` |
| Source | US Geological Survey, station 01491000, Choptank River near Greensboro, Maryland, USA |
| Taken from | `inst/extdata/ChoptankRiverFlow.txt` of https://github.com/DOI-USGS/EGRET, 27 December 2026. The agency's own service could not be reached from here |
| Owner, kind | US Geological Survey. **Observed**, by the agency |
| Resolution | One value a day, at one gauge |
| Period | 1 October 1999 to 30 September 2011, 4,383 days, none missing |
| Values | Daily mean discharge, m³/s |
| Format and fields | CSV: `date`, as month/day/year, and `discharge_m3s`. The day is that of the station, Eastern Time |
| Changed here | Header and separator only |
| Licence | Public domain (CC0) |
| Used for | Practice import, tests of import and forecasts |
| Limits | One small river of the coastal plain. No water level, rain or sediment. Published daily means, not raw readings. **It does not show that anything works for the Ganga or any other river** |

### 2. White River at Muncie, cross-sections

| Field | Entry |
|---|---|
| Files | `public/examples/white-river-muncie-sections.csv`, `src/test/data/hec-ras-muncie/sections.json` |
| Source | Example model of HEC-RAS, US Army Corps of Engineers |
| Taken from | `tests/data/ras/Muncie.g05.hdf` of https://github.com/fema-ffrd/rashdf, 27 December 2026 |
| Owner, kind | US Army Corps of Engineers. **Input of a model**, not observed by RIVERSIGHT or by a survey vessel |
| Resolution | One date. About 80 m between sections, a few metres between points |
| Contents | 61 sections of a reach of 4.8 km in Indiana, USA |
| Format and fields | CSV: chainage, distance, elevation, easting, northing; metres; WGS 84 / UTM zone 16 N |
| Changed here | Feet to metres; State Plane to UTM with PROJ 9.8.1, stated accuracy 4 m. Details in the README beside the JSON file |
| Licence | MIT, © 2024 fema-ffrd |
| Used for | Practice import, and a comparison with the areas and conveyances that HEC-RAS worked out |
| Limits | The geometry of a model, **not a hydrographic survey**. One date only, so it shows no change of the bed |

## Reference data for tests only

| Data | File | Source and licence | Used for |
|---|---|---|---|
| Rivers and lakes 1:110 million, 5.0.0 | `src/test/data/natural-earth/` | Natural Earth, public domain | Reading shapefiles |
| Conversions of 13 places | `src/test/data/proj-9.8.1.json` | Worked out here with PROJ 9.8.1 | UTM |
| Extract of a daily file | `src/test/data/usgs-daily.rdb` | Form of the files of the US Geological Survey, public domain | Reading that format |
| Results of the independent program | `src/test/data/independent.json` | Written by `independent/recalculate.py` | Second calculation path |
| Printed answers of HDS-4 | `src/lib/hydraulics/hds4.ts` | FHWA, *Introduction to Highway Hydraulics*, 2001, a work of the US government | Verification |
| Printed answers of the CWC handbook | `src/lib/river-training/published.ts` | Central Water Commission, June 2012. Equations and numbers are quoted with their section; no page is copied | Rehearsal |

A second river, the Ngaruroro in New Zealand, was used once to test the forecasts. Its file comes from an R package under the GPL and is **not** in the repository. `independent/forecast_study.py` says how to
fetch it, with its checksum.

## Drawn or invented data

| Data | File | What it is |
|---|---|---|
| Centreline of the Ganga past Varanasi | `src/data/riverGeoJSON.ts` | Traced by hand from OpenStreetMap at zoom 13, 24 December 2026. © OpenStreetMap contributors, ODbL. Good to 50 to 100 m, for display only |
| Six stations | `src/data/mockStations.ts` | Invented names and places on that line. No such stations are claimed to exist |
| Live feed | `src/data/mockTelemetry.ts` | Random numbers around fixed values |
| Record of 90 days | `src/lib/simulation/record.ts` | Curves drawn by formula, with faults planted on purpose |
| Bathymetry, alerts, predictions, pressure | `src/data/mock*.ts` | From the original project. Invented |
| Reach of 6 km | `src/lib/reach/syntheticReach.ts` | Invented ground |
| Demonstration limits | `src/config/demoThresholds.ts` | From the original project, without any source; see [thresholds.md](thresholds.md) |

Each is named as simulated wherever it is shown, in every export and in every picture of a chart. `src/features/workspaces.test.tsx` checks the pages.

## What you import

The program asks for the source and the nature of each file and keeps both with it. It cannot check either. An empty source is shown as “not stated”.

## Before real data of the study river is added

Needed with each file: who measured it, the instrument, the period, the unit, the gauge zero or height reference, the coordinate system, known faults, and **permission to use and to publish it**.
Put it here as entry 3, before any result is drawn from it.
