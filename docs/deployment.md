# Running RIVERSIGHT on a server

**Nothing has been deployed.** This describes how it could be done once the student and the professor decide to. Every command below was
tried on Linux with Node.js 22, except the reverse proxy and HTTPS, which need a real server.

## Decide first

| Question | Why it matters |
|---|---|
| Who may see it? | The pages have no login. Anyone who can reach the address can open them. They see simulated data and only what their own browser holds |
| Is storage on the server wanted? | It is off unless switched on. Everyone who has the token can read and add readings, and can read every copy of a browser kept there |
| Which map service? | OpenStreetMap's tiles are a shared free service without a guarantee. A busy public site needs its own provider |
| What may be said about institutions? | The application names none. Exact wording needs the professor's agreement |
| Which licence? | The repository has no licence file, so nobody else may reuse the code |

## Build and start

```bash
npm ci
npm run check          # types, lint and tests
npm run build
npm run start -- -p 3000
```

Needs Node.js 20.9 or later, and 22.13 or later for storage. The build needs no internet connection once the packages are installed.

## Settings

Put them in `.env.local` beside `package.json`, or in the environment. Those that start with `NEXT_PUBLIC_` are read when the site is
**built** and are visible to every visitor.

| Setting | Meaning | When not set |
|---|---|---|
| `RIVERSIGHT_DATA_DIR` | Folder of the storage file | Storage is off |
| `RIVERSIGHT_TOKEN` | Secret of at least 24 characters | Storage is off |
| `RIVERSIGHT_NOTIFY_URL` | Address that gets the events of observed readings | Nobody is told |
| `RIVERSIGHT_RATE_LIMIT` | Requests to `/api` from one client in a minute; 0 switches it off | 300 |
| `NEXT_PUBLIC_TILE_URL` | Map service, as `https://…/{z}/{x}/{y}.png` | OpenStreetMap |
| `NEXT_PUBLIC_TILE_NAME`, `NEXT_PUBLIC_TILE_CREDIT` | Its name, and the credit it asks for | “Map of this site”, OpenStreetMap's credit |
| `NEXT_PUBLIC_CARTO_KEY` | Adds CARTO as another map | Not offered |

## In front of it

- Put a reverse proxy with HTTPS in front, such as Caddy or nginx. The storage cookie is marked `Secure` when the proxy sends
  `X-Forwarded-Proto: https`.
- The proxy must add the client's address to `X-Forwarded-For`. The request limit goes by the last address in that list.
- The security headers are sent by the application (`next.config.ts`). Do not remove them in the proxy.
- If only some people may open the site, let the proxy ask for a password. The application has no accounts.

## How much it can carry

With a million readings in the file, 5,000 more are stored in 0.03 s and a day is read in 0.006 s, on two processor cores; see [PERFORMANCE.md](PERFORMANCE.md). `scripts/load-test.mjs` repeats this. It needs a server of its own
with an empty data folder; the top of the file says how.

## Look after it

| Task | How |
|---|---|
| Copy the storage while the site runs | `npm run storage:backup`. The copy is checked before the command says that it is sound |
| Restore | As in [BACKUP_AND_RESTORE.md](BACKUP_AND_RESTORE.md): stop the site, delete `riversight.db` and the files beside it that start with the same name, put the copy there as `riversight.db`, start again |
| Change the token | Replace it in `.env.local` and restart. Every browser and logger must then use the new one |
| See whether it answers | `npm run health -- https://your-site`, or `GET /api/v1/status` |
| See who wrote what | Alerts and incidents, On the server, Log of writes. Names with a key of their own are proven; others are as the senders state them |
| Look for faults | Server faults are printed by the process. Faults in a browser are listed in that browser, under Diagnostics. Each user can choose there to send them to this server, which then lists the faults of all browsers in one place |
| Update | Copy the storage, get the new version, `npm ci`, `npm run check`, `npm run build`, restart |

## Not provided

- Accounts, roles, or a record of who read what. Writes are recorded, reads are not.
- More than one server process. The storage file and the request limit belong to one process on one computer.
- Hosts without a disk that lasts, such as serverless platforms. The site runs there, but storage must stay off.
- Usage statistics, or error reports to any outside service.
- A service that warns people. The server can pass events on to one address that you name; what happens there is up to that service.
