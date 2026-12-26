# Storage and API

RIVERSIGHT can keep readings and copies of your work in one file on the computer that runs it. This is **off by default**.
Everything else works without it.

## Switch it on

Needs Node.js 22.13 or later. It uses the SQLite that comes with Node.js, so nothing is installed.

```
npm run storage:on
npm run build
npm start
```

The first command writes a folder name and a random token into `.env.local`. Open Settings, or Data studio under "On this
server", and enter the token once.

| Setting | Meaning |
|---|---|
| `RIVERSIGHT_DATA_DIR` | Folder of the file `riversight.db`. Without it, storage is off |
| `RIVERSIGHT_TOKEN` | At least 24 characters. Needed to read or write anything |

`npm run storage:backup` copies the storage into one file, also while RIVERSIGHT runs, and checks the copy. How to restore it is in
[deployment.md](deployment.md). Neither the folder nor `.env.local` goes into Git.

## Send readings

`POST /api/v1/observations`, with `Authorization: Bearer <token>` and `Content-Type: application/json`:

```json
{
  "station": "OWN-1",
  "source": "Level logger 7",
  "nature": "observed",
  "readings": [
    { "time": "2026-07-01T06:00:00+05:30", "metric": "waterLevel", "value": 5.21, "unit": "m" }
  ]
}
```

| Rule | Reason |
|---|---|
| `nature` is `observed`, `model`, `simulated` or `unstated` | Simulated values must never pass for observations |
| Every time needs its time zone | A time without one can be hours wrong |
| Times in the future are refused, beyond 5 minutes | They mean a wrong clock |
| One faulty reading refuses the whole submission | The sender can correct it and send it again safely |
| A stored value is never replaced. Another value for the same time comes back under `conflicts` | Nothing changes silently |
| A series keeps its first unit and nature | One series, one meaning |
| Up to 5,000 readings each time | Send more in parts |

Measures and units: `waterLevel`, `lad` (m, cm, mm, ft, in), `discharge` (m³/s, L/s, ft³/s, ML/day), `turbidity` (NTU),
`sedimentConcentration` (mg/L, g/L, kg/m³), `rainfall` (mm/hr, in/hr), `flowVelocity` (m/s, cm/s, ft/s, km/h).

A CSV file can be sent with the script, whose options are explained at its top:

```
npm run readings:send -- readings.csv --station OWN-1 --nature observed --source "Level logger 7" --column "level_m=waterLevel:m"
```

To see the readings, add a station with the same code, then tick "Show them in Your data". The page asks for new ones every
10 seconds. While the clock stands at the newest reading, it moves on with each new one.

**RIVERSIGHT connects to no instrument by itself.** An MQTT gateway or logger needs a small program that passes its messages on.

## All routes

| Route | Method | Purpose |
|---|---|---|
| `/api/v1/status` | GET | Whether storage is on. The only one without a token |
| `/api/v1/session` | POST, DELETE | Exchange the token for a cookie; remove it |
| `/api/v1/observations` | POST | Store readings |
| `/api/v1/observations?series=1&from=&to=&limit=&format=csv` | GET | Read one series, as JSON or CSV |
| `/api/v1/changes?after=0` | GET | What arrived since |
| `/api/v1/series`, `/api/v1/series/1` | GET, DELETE | List series; delete one with its readings |
| `/api/v1/snapshots`, `/api/v1/snapshots/<id>` | GET, POST, DELETE | Copies of a browser's work |

Errors have one form: `{ "success": false, "error": { "code", "message", "problems" } }`. The older routes under `/api/` still
return the demonstration data and are marked `simulated: true`.

## Security

- The token is compared in constant time. After ten wrong tries in a minute, further wrong ones get status 429.
- One client can make 300 requests in a minute, and all clients together 3,000. `RIVERSIGHT_RATE_LIMIT` changes the first number.
- A browser keeps a cookie that scripts cannot read, only for this site. It does not contain the token.
- Requests started by a page on another site are refused.
- All statements use parameters, never text joined into SQL.
- There is one token and no user accounts. **Do not switch storage on for a public site** without HTTPS and a decision about who may use it.
