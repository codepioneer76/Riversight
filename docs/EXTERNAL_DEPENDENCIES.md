# External dependencies

What RIVERSIGHT needs from outside: services, programs, documents, data, devices and people. Names of settings are given, never their values. Packages are in
[DEPENDENCIES_AND_SECURITY.md](DEPENDENCIES_AND_SECURITY.md); who has to supply what is in [MISSING_REQUIREMENTS.md](MISSING_REQUIREMENTS.md).

## Services

| Service | Used for | Key or setting | Licence and credit | Limits | Without it |
|---|---|---|---|---|---|
| OpenStreetMap tiles | Background map | None | ODbL. The credit stays on the map | Shared, no guarantee, no bulk download | A coordinate grid, with a message and “Try again” |
| Own map service | The same | `NEXT_PUBLIC_TILE_URL`, `NEXT_PUBLIC_TILE_NAME`, `NEXT_PUBLIC_TILE_CREDIT` | As its owner asks | As its contract says | OpenStreetMap |
| CARTO | The same | `NEXT_PUBLIC_CARTO_KEY` | CARTO and OpenStreetMap | As the contract says | Not offered |
| One address for events | Passing on events of observed readings | `RIVERSIGHT_NOTIFY_URL` | – | Five tries for each event | Nobody is told. Events stay listed |
| MQTT broker | Readings from devices | `MQTT_USERNAME`, `MQTT_PASSWORD`, `mqtt-bridge.json` | – | – | The bridge tries again every 5 seconds |
| npm registry | Installing | None | – | – | `npm ci` needs it once |

The program itself, its typeface and its calculations need no network. An offline copy can be kept in the browser.

## Programs

| Program | Version | For |
|---|---|---|
| Node.js | 20.9 or later; 20.19 for the tests; 22.13 or later for storage | Everything |
| A current browser | Chromium, Firefox 153 and WebKitGTK 2.52 were tested | Use |
| Git | Any | History. Not needed with the ZIP |
| Python 3 with NumPy, SciPy, shapely, pyproj | As named in [VERIFICATION.md](VERIFICATION.md) | Only for the independent recalculation |
| Playwright's Chromium, geckodriver, WebKitWebDriver | – | Only for browser tests |

## Documents, data, devices and people

| Needed | For | State |
|---|---|---|
| **The professor's methodology and examples** | The assignment | Not supplied |
| Master specification 7.6 to 39 | 32 requirements | Not supplied |
| Record, surveys, gaugings and limits of the study river | Results about that river | Not supplied. Two public records from the USA stand in for practice |
| A sensor, logger or broker | A live reading | None. The interface is specified in [DEVICE_INTEGRATION.md](DEVICE_INTEGRATION.md) |
| Windows, a Mac or iPhone, an Android phone | Checks on them | The student has Windows |
| An engineer who did not write it | Independent review | None yet |

## What a check against the real world needs

Each comparison is built and waits for its material. Nothing here was simulated to stand in for it.

| To check | Material | Then, in the program |
|---|---|---|
| Water level and discharge | Gauge record of a year or more, with zero and datum, and discharge measurements made on the same days | Data studio, import; Hydraulic lab, Rating curve, Gaugings |
| Hydraulic calculation of a reach | A HEC-RAS model of it, with its results | As was done for the White River: `src/lib/section/hecras.test.ts` |
| Deposition and erosion | Two hydrographic surveys with the same height reference, and the accuracy of each | Bathymetric lab, Change since an earlier survey |
| Forecasts | At least three years of readings, best with rain upstream | Forecast lab, Trained models. The program tests on the last part by itself |
| A river training work | Survey before and after, discharge record in between, drawings of the work as built, and the method of the professor | Design studio, for the calculation; Bathymetric lab, for what happened. **An engineer has to judge the two together** |
