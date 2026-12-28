# Testing

## Run it

| Command | What it runs | Takes about |
|---|---|---|
| `npm run check` | Types, lint, and all tests without a browser | 1 minute |
| `npm run coverage` | The same tests, with how much code they reach. Fails when that falls below the limits in `vitest.config` | 1 minute |
| `npm run build` | The production build | 1 minute |
| `npm run test:e2e` | Tests in Chromium on the production build. Once before: `npx playwright install chromium` | 10 minutes |
| `npm run test:performance` | Speed with the processor slowed four times, and memory over a long run. Close other programs | 8 minutes |
| `npm run test:firefox -- http://localhost:3000` | Main paths in Firefox, against a site that is already running. Needs `geckodriver` | 2 minutes |
| `npm run test:webkit -- http://localhost:3000` | The same in WebKitGTK, whose engine is the one in Safari. Linux only | 2 minutes |
| `python independent/recalculate.py` | The second program, against the results it saved. Needs NumPy, SciPy, shapely and pyproj | seconds |
| `npm audit` | Known faults of packages | seconds |

## What each part checks

| Kind | Where | Checks |
|---|---|---|
| Calculations | `src/lib/**/*.test.ts` | Every formula in [methods.md](methods.md), limits, units, and faulty input |
| Reference values | [VERIFICATION.md](VERIFICATION.md), written by `src/test/verification-document.test.ts` | Numbers from outside this program: printed examples, HEC-RAS, PROJ, GEOS, NumPy |
| A second path | `independent/recalculate.py`, `src/test/independent.test.ts` | Ten groups of quantities worked out in Python by other routes |
| How much examples prove | `src/lib/river-training/scrutiny.test.ts` | Deliberate mistakes in copies of a method, and how many the examples catch |
| Documents | `src/test/documents.test.ts` | Links, files, commands, settings, routes, workspaces and versions named in the documents |
| Formulas made at random | `src/lib/river-training/hostile.test.ts` | 5,000 formulas against algebra; methods that are not whole; calculations that must stop |
| Saved data | `src/data/stores.test.tsx`, `src/lib/collection.test.tsx` | Every store read with each of its parts damaged; two tabs at once; no room; no database |
| Server | `src/server/*.test.ts` | API, access, limits, storage and its upgrades, rules, silence, MQTT bridge with a broker inside the test |
| Workspaces | `src/features/workspaces.test.tsx` | All 21, on live, recorded and imported data: no fault, one heading, readings named for what they are |
| Whole paths | `e2e/*.spec.ts` | What a user does, from the file to the report, on the built program |
| Accessibility | `e2e/quality.spec.ts` | Rules of WCAG 2.2 A and AA that a program can judge, both themes, 320 px, keyboard only |
| Speed and memory | `perf/*.spec.ts`, `scripts/load-test.mjs` | Time to open, size of the program, smooth playback, a file of 50,000 rows, a map layer of 62,000 points, eight rounds through all pages; a server with a million readings. Figures: [PERFORMANCE.md](PERFORMANCE.md) |

Tests that need WebGL, a real browser database or a drawn chart are in `e2e/`, because jsdom has none of these.

## Last results

Version 2.0.0-alpha.8, run on 27 December 2026 in a new clone of commit `ca1c09c`, on Linux with Node.js 22.24, two processor cores and no graphics card. Firefox and WebKit ran on the build of that clone. The commits after it
change documents only; types, lint and `npm test` were run again on the last one.

| Check | Result |
|---|---|
| `npm ci` | Pass, 13 s |
| Types, lint | Pass, no warning |
| Tests without a browser | **853 of 853** in 58 files (alpha.7: 747) |
| Coverage of calculations, stores, server and interface parts | 97% of lines, 87% of branches, 94% of functions, as in alpha.7 |
| Production build | Pass, 33 s |
| Chromium | **85 of 85**, 9.8 minutes (alpha.7: 82) |
| Firefox 153, with 3D | **26 of 26** main paths |
| WebKitGTK 2.52, with 3D | **26 of 26** main paths |
| Speed and memory | 6 of 6. Figures in [PERFORMANCE.md](PERFORMANCE.md) |
| Independent recalculation in Python | Agrees with its saved results, and the program with them: 1,153 values |
| `npm audit` | No known fault in 702 packages |

An earlier full run on the same evening, on `f043275`, had 84 of 85 in Chromium. The one failure was a test that still expected four hydraulic examples where there are eight. It was corrected and everything was run again.

## What a screen reader says

Orca 46 in Firefox 153, driven by a script on 27 December 2026, on alpha.7. On alpha.8 only the way through the top bar by Tab was repeated. This computer has no sound, so its words were written down instead of spoken.

| Path | Heard |
|---|---|
| Moving by Tab | “Skip to content link”, “Search Ctrl K push button”, “Data shown panel. Live toggle button pressed. Simulated live feed” |
| Moving by heading in Telemetry | “Telemetry heading level 1”, “Last 3 minutes heading level 2”, “Water level, m heading level 3” |
| The table of rules, row by row | “Water level. State column header Warning. When column header at or above 10 m. Basis column header Demonstration value, no source” |
| Search with Ctrl K, then “verif” | “Commands dialog. Results list with 40 items”, “Verification Workspace” |
| A form with a wrong number | “Bottom width, B (m) entry. Invalid entry. Enter a number, using a point for decimals” |

## What has not been tested, and why

| Not tested | Reason | What would be needed |
|---|---|---|
| The professor's method | It has not been supplied | M1 and M2 in [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md) |
| Safari itself | It runs only on Apple's systems | A Mac or iPhone. WebKitGTK shares its engine, not its program |
| A real phone or tablet, a computer with a graphics card | Not available. Widths and touch were simulated in Chromium | The devices |
| Windows | Every run was on Linux | Follow [WINDOWS.md](WINDOWS.md) once and report what differs |
| A person with a screen reader | A script drove one; see above. Whether the program is comfortable to use by ear, only a person can say | Someone who uses one |
| Real map pictures | The network of the test computer refuses them, so the tests answer with a picture of their own | One look at GIS studio on a normal connection |
| A real sensor or MQTT broker | None available | M12, then section 6 of [DEVICE_INTEGRATION.md](DEVICE_INTEGRATION.md) |
| Speed of the 3D reach on real hardware | The test computer has no graphics card | A look on an ordinary laptop |
| Many users over the internet, days of running | The program is meant for one computer and a few users. Fifty requests at once and five minutes were tried | A decision to run it publicly |
| Use by the people it is for | Nobody has been asked yet | M19 |

## Faults that these tests found in this version

They are listed because a test that never finds anything proves little. All are corrected.

| Found by | Fault |
|---|---|
| Comparing the printed pages | Eight page numbers of HDS-4 were one too high |
| Asking what the examples prove | An answer in a wrong unit stopped the page |
| Deliberately awkward equations | A pole or a jump was accepted as a solution; one of two solutions was picked in silence |
| Formulas that differ in one place only | The comparison of two readings called them equal |
| The second program | The area under a sketched wall was up to 0.09 m² too large in 9 of 40 cases |
| GeographicLib | Areas on the map were up to 0.06% off for shapes 50 km across |
| A second look at the forecast | The model was ruled by a few floods; its band held 32% of the high readings where 80% was meant |
| A million readings | One day of one series took 182 ms, and 50 requests at once 9.7 s |
| Looking at all pages | Names of limits were crossed by the curves |
| The full run in a clean copy | A browser test still expected four hydraulic examples where there are eight. The test was wrong, not the program |

## How much the tests notice

A test that passes says little if it would also pass on a wrong program. So 240 single mistakes, such as a plus for a minus or a number that is one too high, were put into the calculations and the server one after the other
(`scripts/deliberate-mistakes.mjs`, chosen by chance out of 4,386 places).

| | Noticed |
|---|---|
| By the tests as they were | 151 of 240 (63%) |
| After the gaps were closed, mostly in `src/test/missed-mistakes.test.ts` | 176 of 240 (73%) |

The gaps were real: nothing checked the bias of a forecast, the direction in which a place is moved on the map, the fall of the water level, a single missing reading, or the limit of a clock that runs fast. **None of them hid a wrong
result**: the new tests passed on the program as it was. The others were read one by one. Most change nothing that can be measured: the last digit of a long series, a limit met exactly, one try more. Some change a word on the
screen, or how damaged saved work is read, which other tests cover (`src/data/stores.test.tsx`). A few remain in the choice of test values for comparing two formulas, and in the count of starts that a model passes over.

Faults found by the tests of earlier versions are in [CHANGELOG.md](../CHANGELOG.md).
