# Testing

## Run it

| Command | What it runs | Takes about |
|---|---|---|
| `npm run check` | Types, lint, and all tests without a browser | 1 minute |
| `npm run coverage` | The same tests, with how much code they reach. Fails when that falls below the limits in `vitest.config` | 1 minute |
| `npm run build` | The production build | 1 minute |
| `npm run test:e2e` | Tests in Chromium on the production build. Once before: `npx playwright install chromium` | 10 minutes |
| `npm run test:performance` | Speed, with the processor slowed four times. Close other programs | 2 minutes |
| `npm run test:firefox -- http://localhost:3000` | Main paths in Firefox, against a site that is already running. Needs `geckodriver` | 2 minutes |
| `npm run test:webkit -- http://localhost:3000` | The same in WebKitGTK, whose engine is the one in Safari. Linux only | 2 minutes |
| `npm audit` | Known faults of packages | seconds |

## What each part checks

| Kind | Where | Checks |
|---|---|---|
| Calculations | `src/lib/**/*.test.ts` | Every formula in [methods.md](methods.md), limits, units, and faulty input |
| Reference values | [VERIFICATION.md](VERIFICATION.md), written by `src/test/verification-document.test.ts` | Numbers from outside this program: printed examples, HEC-RAS, PROJ, GEOS, NumPy |
| Formulas made at random | `src/lib/river-training/hostile.test.ts` | 5,000 formulas against algebra; methods that are not whole; calculations that must stop |
| Saved data | `src/data/stores.test.tsx`, `src/lib/collection.test.tsx` | Every store read with each of its parts damaged; two tabs at once; no room; no database |
| Server | `src/server/*.test.ts` | API, access, limits, storage and its upgrades, rules, silence, MQTT bridge with a broker inside the test |
| Workspaces | `src/features/workspaces.test.tsx` | All 21, on live, recorded and imported data: no fault, one heading, readings named for what they are |
| Whole paths | `e2e/*.spec.ts` | What a user does, from the file to the report, on the built program |
| Accessibility | `e2e/quality.spec.ts` | Rules of WCAG 2.2 A and AA that a program can judge, both themes, 320 px, keyboard only |
| Speed | `perf/speed.spec.ts` | Time to open, size of the program, smooth playback, a file of 50,000 rows |

Tests that need WebGL, a real browser database or a drawn chart are in `e2e/`, because jsdom has none of these.

## Last results

Run on 27 December 2026 in a new clone of commit `4f9dd52`, on Linux with Node.js 22.24, two processor cores and no graphics card. The commits after it change documents
and the wording of one report only; types, lint and `npm test` were run again on the last one. Firefox, WebKit and the screen reader ran on the build before `4f9dd52`, which differs from it in the version number, tests and documents.

| Check | Result |
|---|---|
| `npm ci` | Pass, 14 s |
| Types, lint | Pass, no warning |
| Tests without a browser | **747 of 747** in 50 files |
| Coverage of calculations, stores, server and interface parts | 97% of lines, 87% of branches, 94% of functions (alpha.6: 87% and 69%) |
| Production build | Pass, 32 s |
| Chromium | **82 of 82**, 9.8 minutes |
| Firefox 153, with 3D | **26 of 26** main paths |
| WebKitGTK 2.52, with 3D | **26 of 26** main paths |
| Speed, processor slowed four times | 3 of 3. Pages answer after 0.6 to 2.3 s; playback runs at 36 to 59 frames a second; a file of 50,000 rows is imported in 3 to 5 s |
| `npm audit` | No known fault in 702 packages |

## What a screen reader says

Orca 46 in Firefox 153, driven by a script on 27 December 2026. This computer has no sound, so its words were written down instead of spoken.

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
| A real sensor or MQTT broker | None available | M12 |
| Speed of the 3D reach on real hardware | The test computer has no graphics card | A look on an ordinary laptop |
| Many users at once, long running times | The program is meant for one computer and a few users | A decision to run it publicly |
| Use by the people it is for | Nobody has been asked yet | M19 |

## Faults that these tests found in this version

They are listed because a test that never finds anything proves little. All are corrected.

| Found by | Fault |
|---|---|
| A real river record | Files of the US Geological Survey were not read; a record without water level opened on an empty page; discharges of a small river showed as 0 |
| A real survey | Sections with more than 150 points were refused; a level water surface drowned the lower end of a sloping river |
| Damaged and simultaneous changes | A change made while saved data was still being read could be lost; so could a reference document |
| Shapefiles written byte by byte | Solid bodies were read as single points |
| Time axes | A range of two days showed the same hours twice without a date |
| The offline copy | Its size was shown too small |
| Firefox | White scroll bars in the dark theme |
| Widths | One page scrolled sideways by 7 px at 1024 px |
