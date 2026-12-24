# Changelog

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

- River geometry, chainage and station elevations are still not credible [4]. They are labelled, and need real data.
- `generate_report.mjs` still needs Windows and Edge [16].
