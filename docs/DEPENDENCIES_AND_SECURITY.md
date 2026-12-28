# Dependency and security summary

What was tried and found in the last review is in [SECURITY_REVIEW.md](SECURITY_REVIEW.md); services, programs and people outside the project are in [EXTERNAL_DEPENDENCIES.md](EXTERNAL_DEPENDENCIES.md).

Checked on 27 December 2026 for version 2.0.0-alpha.8. `npm audit` found no known advisory in 702 packages, of which 73 are shipped.

## Shipped packages chosen by the project

| Package | Version | Licence | Used for |
|---|---|---|---|
| next, react, react-dom | 16.5.3, 19.2.4, 19.2.4 | MIT | Pages and server |
| leaflet | 1.9.4 | BSD-2-Clause | Maps |
| react-leaflet | 5.0.0 | **Hippocratic-2.1** | Maps inside React |
| recharts | 3.8.1 | MIT | Charts |
| three | 0.188.0 | MIT | 3D reach |
| lucide-react | 1.16.0 | ISC | Icons |
| @fontsource-variable/ibm-plex-sans | 5.3.1 | OFL-1.1 | Typeface, served by the site itself |
| clsx, tailwind-merge | 2.1.1, 3.6.0 | MIT | Class names |
| polygon-clipping | 0.15.7 | MIT | Overlays and buffers on the map |

**To decide:** `react-leaflet` uses the Hippocratic licence, which adds ethical conditions and is not on the Open Source Initiative's list.
That matters if the project is to be published as open source or handed to an institution. It is used in five files under
`src/features/map/` and `gis/`, so it could be replaced by Leaflet alone. Next.js can also install image tools under the LGPL; they are optional and
unused.

Storage uses the SQLite inside Node.js. For the MQTT bridge, `mqtt` (MIT) was added, and `aedes` (MIT), a small broker for its test. Both are development packages, not part of the pages: the bridge is a
program of its own. Several packages have newer versions; none of the updates fixes a known fault, so they
were left for a separate change.

## What protects the application

| Risk | Protection | Tested by |
|---|---|---|
| Typed or imported text run as code | React escapes it; formulas are parsed, never executed; report text is escaped | `draft.test.ts`, `document.test.ts`, `features.test.tsx`, `e2e/analysis.spec.ts` |
| Pages loading or sending to other sites | Content-Security-Policy: only this site and the map services | `e2e/quality.spec.ts` |
| Damaged or hostile files | Size limits, strict checks, nothing kept unless whole | `import.test.ts`, `layers.test.ts`, `e2e/faults.spec.ts` |
| Strangers reading or writing storage | Off by default; token of 24 characters or more, compared in constant time | `server.test.ts` |
| Another site using a signed-in browser | Same-site cookie that scripts cannot read, and a check of the origin | `server.test.ts` |
| Guessing the token, or flooding | Ten wrong tries a minute; 300 requests a minute from one client, 3,000 from all | `server.test.ts`, `limit.test.ts` |
| Database commands inside data | Every value is passed as a parameter | `server.test.ts` |
| A write that nobody can trace | Every write and refusal is logged with time, sender and result. A key for each sender proves its name | `watch.test.ts`, `senders.test.ts`, `e2e/server.spec.ts` |
| A lost device giving away the storage | Its key can only add readings, only for its station, and can be ended | `senders.test.ts` |
| The kept copy of the program serving old or foreign files | Only files of this site and build are kept, off until asked for, removable | `collections.test.tsx`, `e2e/server.spec.ts` |
| Details of a fault shown to outsiders | One fixed message; the detail goes to the server's own log | `api.test.ts` |

## Data that leaves the browser

| What | Where | When |
|---|---|---|
| Map tile requests | OpenStreetMap, or the service the owner sets | While a map is open |
| Copies of your work, and readings | Only this site's own server | Only if storage is on and you ask for it |
| Events of observed readings | One address that the owner names | Only with `RIVERSIGHT_NOTIFY_URL` |
| Faults of the program, with the page and the kind of browser | Only this site's own server | Only if you switch it on in Diagnostics |
| The pages of the reference document | Nowhere. Not even into the backup file | |
| Anything else | Nowhere | |

There is no usage tracking. Next.js has its own anonymous build statistics, which `npx next telemetry disable` turns off.

## Example data and their licences

| Data | From | Licence |
|---|---|---|
| Daily discharge of the Choptank River | US Geological Survey, station 01491000 | Public domain |
| Sections of the White River at Muncie | Example model of HEC-RAS, through `fema-ffrd/rashdf` | MIT |
| Rivers and lakes, in the tests only | Natural Earth | Public domain |

## Known limits

- The policy allows inline scripts, because Next.js starts static pages with them.
- The pages have no login. Storage has one shared token and no accounts.
- Reading from the storage is not logged, only writing.
- Data in the browser is not encrypted. Anyone who can use the browser profile can read it.
- No outside person has reviewed the security.

Repository check: a search of every file and of the whole history for the usual forms of keys, tokens and passwords found none. `.env.local` and the data folder are ignored by Git.
