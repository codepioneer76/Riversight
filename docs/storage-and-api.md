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
| `RIVERSIGHT_NOTIFY_URL` | Optional. An address that gets each event the server notices; see below. Without it nobody is told |

`npm run storage:backup` copies the storage into one file, also while RIVERSIGHT runs, and checks the copy. How to restore it is in
[deployment.md](deployment.md). Neither the folder nor `.env.local` goes into Git.

When a newer version needs another form of the file, it changes the file by itself at the first start, and first keeps a copy as
`riversight.db.before-step-N` beside it. An older version refuses a file from a newer one instead of damaging it.

## Who may send

The token opens everything, so it should stay with the owner. For each logger or script make a **key of its own** under Alerts and incidents, On the server. A key

- can only add readings and device reports, and only for one station if you choose one;
- is shown once. The server keeps a mark of it (SHA-256), not the key;
- can be ended at any time. What it sent before stays, with its name in the log.

A key is sent like the token: `Authorization: Bearer rsk_…`.

## Send readings

`POST /api/v1/observations`, with `Authorization: Bearer <key or token>` and `Content-Type: application/json`:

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

The answer is 201 with the counts of readings that were added, repeated and in conflict.

**A device may also report about itself**, with readings or with an empty list:

```json
"health": { "clock": "2026-07-01T06:00:04+05:30", "batteryVolts": 12.4, "batteryPercent": 80, "signalDbm": -87, "temperatureC": 31, "note": "after service" }
```

Each field is optional. The newest report of every station is listed on the same page. The program points out a clock that is more than 5 minutes off, fast or slow. It judges no battery or signal,
because what is low depends on the device. The whole interface for a device is in [DEVICE_INTEGRATION.md](DEVICE_INTEGRATION.md).

Measures and units: `waterLevel`, `lad` (m, cm, mm, ft, in), `discharge` (m³/s, L/s, ft³/s, ML/day), `turbidity` (NTU),
`sedimentConcentration` (mg/L, g/L, kg/m³), `rainfall` (mm/hr, in/hr), `flowVelocity` (m/s, cm/s, ft/s, km/h).

A CSV file can be sent with the script, whose options are explained at its top:

```
npm run readings:send -- readings.csv --station OWN-1 --nature observed --source "Level logger 7" --column "level_m=waterLevel:m"
```

To see the readings, add a station with the same code, then tick "Show them in Your data". The page asks for new ones every
10 seconds. While the clock stands at the newest reading, it moves on with each new one.

**RIVERSIGHT connects to no instrument by itself.** A logger can send its readings as above. For devices that speak MQTT there is a bridge.

### From an MQTT broker

`npm run mqtt:bridge` listens to a broker that you name and stores what arrives. Copy `scripts/mqtt-bridge.example.json` to
`mqtt-bridge.json` and fill in the broker, and for each topic the station, the measure, its unit, what the values are, and where the value
and the time stand in the message. The broker's password goes into `MQTT_USERNAME` and `MQTT_PASSWORD`, never into the file.

The bridge was tested with a broker inside the test (`src/server/mqttBridge.test.ts`). **It has never been connected to a real device**, because none was available. For that
you need the broker's address, an account, the list of topics and one real message.

## The server watches by itself

Rules and expected stations are sent to the server under **Alerts and incidents, On the server**. From then on, also while no page is open:

- Each new reading is judged by your rules, with the same calculation as in the browser. Demonstration rules never reach the server.
- A station that sends nothing for longer than the interval you set is listed as silent, and again when it returns. Looked at once a minute.
- Every write and every refused write is listed with its time and its sender. The name of a sender with a key of its own is **proven**. With the token, it is what the header `X-Riversight-Sender`
  says, and is marked as stated.

With `RIVERSIGHT_NOTIFY_URL` set, the server sends each event of **observed** readings there as JSON (`text`, `notice` and `event`), up to five times until it is accepted.
Events of simulated, model or unstated values are never sent. An address of a messaging service can turn that into an email or a message;
none is set up. **These are not official warnings.**

`npm run health -- https://your-site` answers with 0 when all is well, 1 when a station is silent and 2 when the server or its storage does not work, for a
scheduled task or a monitoring service.

## All routes

| Route | Method | Purpose |
|---|---|---|
| `/api/v1/status` | GET | Whether storage is on. Needs no token |
| `/api/v1/session` | POST, DELETE | Exchange the token for a cookie; remove it |
| `/api/v1/observations` | POST | Store readings |
| `/api/v1/observations?series=1&from=&to=&limit=&format=csv` | GET | Read one series, as JSON or CSV |
| `/api/v1/changes?after=0` | GET | What arrived since |
| `/api/v1/series`, `/api/v1/series/1` | GET, DELETE | List series; delete one with its readings |
| `/api/v1/snapshots`, `/api/v1/snapshots/<id>` | GET, POST, DELETE | Copies of a browser's work |
| `/api/v1/rules` | GET, PUT | The rules and expected stations that the server uses |
| `/api/v1/events?limit=200` | GET | What the server noticed, and which stations are silent now |
| `/api/v1/log?limit=200` | GET | Every write and every refused write |
| `/api/v1/senders`, `/api/v1/senders/<id>` | GET, POST, DELETE | Senders with a key: list, make, end |
| `/api/v1/health` | GET | The newest report of each device about itself; with `?station=OWN-1&limit=200`, the reports of one |
| `/api/v1/faults` | GET, POST, DELETE | Faults of browsers that chose to send them: list, add, empty the list |
| `/api/v1/offline` | GET | Which files a browser must keep to open the program without the server. Needs no token and names nothing private |

Errors have one form: `{ "success": false, "error": { "code", "message", "problems" } }`. The older routes under `/api/` still
return the demonstration data and are marked `simulated: true`.

## Security

- The token is compared in constant time. After ten wrong tries in a minute, further wrong ones get status 429.
- One client can make 300 requests in a minute, and all clients together 3,000. `RIVERSIGHT_RATE_LIMIT` changes the first number.
- A browser keeps a cookie that scripts cannot read, only for this site. It does not contain the token.
- Requests started by a page on another site are refused.
- All statements use parameters, never text joined into SQL.
- A key of a sender opens nothing but adding readings.
- There is one token and no user accounts. **Do not switch storage on for a public site** without HTTPS and a decision about who may use it.
