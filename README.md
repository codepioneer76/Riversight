# RIVERSIGHT

River monitoring, GIS and river-engineering research platform, version 2.0.0-alpha.8.

**Built-in readings are simulated.** You can import your own, and the two are never mixed. No instrument is connected. Two real public records come as examples,
both from rivers in the USA; nothing real about the project's own river has been supplied.

**The river training assignment has not started**, because the professor's methodology and its solved examples have not been supplied. The design studio can enter, run and
verify such a method, and shows this on two procedures published by the Central Water Commission. What is needed is listed in
[PROFESSOR_REQUEST.md](docs/PROFESSOR_REQUEST.md).

New here? [WINDOWS.md](docs/WINDOWS.md) starts it on Windows with VS Code, and [USER_GUIDE.md](docs/USER_GUIDE.md) shows how to use it.

## Run it

Needs Node.js 20.9 or later, 20.19 for the tests, and 22.13 for storage on the server. Version 22 or later is the simplest choice.

```bash
npm ci
npm run dev        # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm run check` | Type check, lint and tests |
| `npm run build` | Production build |
| `npm test` | Tests of calculations, data rules, stores, the server and components |
| `npm run coverage` | The same tests, with a report of how much code they reach |
| `npm run test:e2e` | Tests in a real browser, on the production build. First run `npx playwright install chromium` once |
| `npm run test:performance` | Speed of every page with the processor slowed four times, and memory over a long run. On a quiet computer |
| `npm run test:firefox`, `test:webkit` | The main paths in other browsers; see [TESTING.md](docs/TESTING.md) |
| `npm run storage:on` | Switches on storage on this computer; see [storage-and-api.md](docs/storage-and-api.md) |
| `npm run storage:backup` | Copies that storage into one checked file |
| `npm run readings:send -- file.csv …` | Sends readings to it, as a data logger would |
| `npm run mqtt:bridge` | Passes messages of an MQTT broker on to it. Never tried with a real device |
| `npm run health` | Says whether a server is well, for a scheduled task |

## Map

The background map is OpenStreetMap and needs no key. Its servers are shared and free, with no guarantee, so choose a
commercial provider before any heavy public use. To offer CARTO as well, copy `.env.example` to `.env.local` and add your key.
If the map cannot load, a coordinate grid replaces it.

## Your data

1. In Data studio, import a CSV, TSV or JSON file with a time column, or choose “load a real record” to practise. State each column's unit, the time zone and the source.
2. Choose the station it belongs to, or add your own in Stations and sensors.
3. Choose **Your data** at the top. The map, charts, history, forecasts, alerts and reports now use it.

Imported data has no limits until you write a rule in Alerts and incidents.

Everything you import or write stays in one browser, unless you switch on storage on the server. Settings can download it all as a
backup file and restore it elsewhere.

## Where things are

| Path | Contents |
|---|---|
| `src/app/` | Pages and API routes |
| `src/features/` | One folder per feature |
| `src/lib/river-training/` | Calculation engine, with no React or simulated data |
| `src/workspace/` | The frame around every page: tabs, sidebar, inspector, command palette |
| `src/lib/hydraulics/` | Published open-channel methods (FHWA HDS-4) and their examples |
| `src/lib/reach/`, `section/`, `sediment/`, `geo/`, `events/`, `datasets/` | Tested calculations behind each workspace |
| `src/server/`, `src/app/api/v1/` | Optional storage, its access rules, its API, and the rules that go on working while no page is open |
| `src/lib/series/`, `rules/`, `pressure/` | Reading long series, alert rules, pressure pulses |
| `src/lib/collection.ts` | The browser database (IndexedDB) for datasets, layers, runs and method versions |
| `src/lib/simulation/record.ts` | The 90-day synthetic record |
| `src/lib/analysis/`, `report/`, `backup.ts` | Data checks, history, forecasts, reports and backup files |
| `src/data/` | Simulated and sample data, and the stores that keep the user's work in the browser |
| `src/hooks/telemetryStore.ts` | The clock, range and readings everything shares. The one place to connect a real telemetry source |
| `src/theme/`, `src/app/globals.css` | Themes and design tokens |
| `src/config/demoThresholds.ts` | Demonstration limits, for simulated readings only |
| `public/examples/` | Two real public records, with where they come from |
| `e2e/`, `perf/` | Browser tests, tests of speed and memory |
| `independent/` | A second program in Python that works out the same quantities by other routes |
| `.github/workflows/check.yml` | Runs all checks when code reaches GitHub. It deploys nothing |

## Documents

All of them, with what each is for: [docs/README.md](docs/README.md). The first ones to read:

| You are | Read |
|---|---|
| New to the program | [WINDOWS.md](docs/WINDOWS.md), then [USER_GUIDE.md](docs/USER_GUIDE.md) |
| The professor | [PROFESSOR_REQUEST.md](docs/PROFESSOR_REQUEST.md), then [VERIFICATION.md](docs/VERIFICATION.md) |
| A developer | [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md), then [ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| A reviewer | [HANDOVER.md](docs/HANDOVER.md) |
| Asking how far it is | [COMPLETION_REPORT.md](docs/COMPLETION_REPORT.md) |

`RIVERSIGHT_Project_Report.pdf` and `generate_report.mjs` describe the original version and are out of date. The script needs
Node.js 22.12 or later.
