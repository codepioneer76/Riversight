# Real records to try

| File | What it is | Source and licence |
|---|---|---|
| `choptank-river-daily-discharge.csv` | Daily mean discharge of the Choptank River near Greensboro, Maryland, USA, 1 October 1999 to 30 September 2011, in m³/s. Gauge USGS 01491000. 4,383 days, none missing | US Geological Survey. Taken on 27 December 2026 from `inst/extdata/ChoptankRiverFlow.txt` of https://github.com/DOI-USGS/EGRET, which is in the public domain (CC0). Only the header and the separator were changed |
| `white-river-muncie-sections.csv` | 61 cross-sections of the White River at Muncie, Indiana, USA, with positions in WGS 84 / UTM zone 16 N. The geometry of a hydraulic model, not a hydrographic survey | Example model of HEC-RAS, US Army Corps of Engineers, from https://github.com/fema-ffrd/rashdf (MIT licence, © 2024 fema-ffrd). How it was converted: `src/test/data/hec-ras-muncie/README.md` |

Neither river has anything to do with the Ganga. They are here so that every tool can be tried on records that were really measured.
