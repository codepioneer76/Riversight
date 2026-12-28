# Performance

Measured on 27 December 2026 for version 2.0.0-alpha.8, on a cloud computer with **two processor cores, 8 GB of memory and no graphics card**, Linux, Node.js 22.24, Chromium. In the browser the processor was slowed four times, to stand for an
old laptop. No target was ever agreed, so none is claimed. The tests hold floors far below these figures: they fail when something becomes much slower, not when it is a little slower.

Repeat it with `npm run test:performance` on a quiet computer, and `scripts/load-test.mjs` for the server.

## Program

| What | Figure |
|---|---|
| Production build | 33 s |
| Start of the built server until the first page answers | 0.53 to 0.57 s, three times |
| All program files for the browser | 3.3 MB in 58 files, before compression |
| What one page loads | 261 to 449 KB compressed; GIS studio is the largest |
| Largest file | 590 KB, 145 KB compressed: the 3D library, loaded only by 3D reach |
| Second | 368 KB, 109 KB compressed |
| Largest file that is not program | 226 KB: sections of the White River, loaded only when asked for |

## Pages, processor slowed four times

| What | Figure |
|---|---|
| Page answers to a click, all 21 | 0.5 to 2.2 s. Slowest: Scenarios and Stations |
| Playback of the record | Command center 41, Telemetry 59, Historical analytics 59, Forecast lab 43, GIS studio 54 frames a second |
| File of 50,000 rows: read and checked, then kept and shown | 2.1 s, 3.3 s |
| Map layer of 2,000 areas with 62,000 points: kept and drawn; map while it is dragged | 2.3 s; 58 frames a second |

## Calculations, not slowed

| What | Figure |
|---|---|
| CWC spur, 20 steps with their full record | 0.05 ms |
| “How much do these examples prove?”, 91 deliberate mistakes | 29 ms |
| Training on 12 years of daily values, 14 past days | Below 0.2 s |
| Checking a GeoJSON file of 62,000 points | 19 ms |
| Buffer of 1 km around the river line | 31 ms |

## Server, with a million readings of 20 stations (52 MB, made up)

| What | In the middle of all tries |
|---|---|
| Store 5,000 readings | 31 ms |
| Store one | 5 ms |
| Read one day of a series | 6 ms. It was 182 ms before this version |
| Read the newest 50,000 | 106 ms |
| List of series | 3 ms. It was 166 ms |
| 50 requests at once | 0.25 s for all. It was 9.7 s |
| Memory of the server, before and after | 124 MB, 287 MB |

## Long use

| What | Figure |
|---|---|
| Eight rounds through all 21 workspaces | 28.2 to 31.8 MB; parts of the page and listeners stay the same |
| Telemetry left open for five minutes with moving readings | 13.4 to 14.3 MB, highest 14.6; the same |

Each round adds about 0.5 MB, which is small but not nothing; what holds it was not found out. **Hours and days of use were not measured.**

## Not measured

A real laptop with a graphics card, a phone, a slow network, the 3D reach on real hardware, and more than one user over the internet.
