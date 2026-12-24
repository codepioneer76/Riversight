# RIVERSIGHT

River monitoring, GIS and river-engineering research platform, version 2.0.0-alpha.3.

**All monitoring data is simulated.** There is no sensor link, database or trained model. The River Training Works
module is infrastructure only: its reference methodology has not been supplied, so it cannot calculate a design.

## Run it

Needs Node.js 20.9 or later.

```bash
npm ci
npm run dev        # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm run check` | Type check, lint and tests |
| `npm run build` | Production build |
| `npm test` | Tests only |

## Map

The background map is OpenStreetMap and needs no key. Its servers are shared and free, with no guarantee, so choose a
commercial provider before any heavy public use. To offer CARTO as well, copy `.env.example` to `.env.local` and add your key.
If the map cannot load, a coordinate grid replaces it.

## Where things are

| Path | Contents |
|---|---|
| `src/app/` | Pages and API routes |
| `src/features/` | One folder per feature |
| `src/lib/river-training/` | Calculation engine, with no React or simulated data |
| `src/workspace/` | The frame around every page: tabs, sidebar, inspector, command palette |
| `src/lib/hydraulics/` | Published open-channel methods (FHWA HDS-4) and their examples |
| `src/lib/reach/`, `section/`, `sediment/`, `geo/`, `events/`, `datasets/` | Tested calculations behind each workspace |
| `src/lib/` | Other pure functions: thresholds, bathymetry, pressure, API helpers |
| `src/data/` | Simulated and sample data |
| `src/hooks/telemetryStore.ts` | The one place to connect a real telemetry source |
| `src/theme/`, `src/app/globals.css` | Themes and design tokens |
| `src/config/demoThresholds.ts` | The one place status limits are defined |

## Documents

- [ROADMAP.md](docs/ROADMAP.md): status, next steps and session log. **Start here when resuming work.**
- [CHANGELOG.md](CHANGELOG.md): what changed since the original project
- [design-system.md](docs/design-system.md): colours, type, themes and brand
- [thresholds.md](docs/thresholds.md): unresolved limits
- [river-training-module.md](docs/river-training-module.md): how to add the methodology

`RIVERSIGHT_Project_Report.pdf` and `generate_report.mjs` describe the original version and are out of date.
