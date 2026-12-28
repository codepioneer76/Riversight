# Device integration specification

For whoever connects the first sensor. It says what a device or its gateway must send, what must be known beforehand, and which tests must pass before anyone writes “connected”.
**No device has been connected. Nothing has been bought.**

## 1. Two ways in

| Way | For | Needs |
|---|---|---|
| A. HTTPS | A logger or gateway that can send a web request | The address of RIVERSIGHT, a key |
| B. MQTT | Devices that already publish to a broker | The broker, an account, `npm run mqtt:bridge` on a computer that reaches both |

A device behind a mobile network usually cannot be called from outside. Both ways let the device start the conversation.

## 2. Message for way A

`POST /api/v1/observations` with `Authorization: Bearer <key>` and `Content-Type: application/json`.

```json
{
  "station": "OWN-1",
  "source": "Radar gauge, serial 1234",
  "nature": "observed",
  "readings": [
    { "time": "2026-07-01T06:00:00+05:30", "metric": "waterLevel", "value": 5.21, "unit": "m" }
  ],
  "health": { "clock": "2026-07-01T06:00:04+05:30", "batteryVolts": 12.4, "signalDbm": -87, "note": "after service" }
}
```

| Field | Rule |
|---|---|
| `station` | 2 to 16 capital letters, digits or hyphens. The same code as in Stations and sensors |
| `source` | The instrument, in words. Up to 300 characters |
| `nature` | `observed` for a measurement. Test messages must say `simulated` |
| `time` | With its zone. At most 5 minutes ahead of the server |
| `metric`, `unit` | From the list in [storage-and-api.md](storage-and-api.md) |
| `readings` | 1 to 5,000. May be empty when `health` is sent |
| `health` | Optional. `clock`, `batteryVolts` 0 to 1000, `batteryPercent` 0 to 100, `signalDbm` −200 to 50, `temperatureC` −100 to 150, `note` up to 300 characters |

| Answer | The device should |
|---|---|
| 201 | Delete what it sent. Look at `conflicts`: those were not stored, because another value has that time |
| 400, 413, 415 | Not repeat the same message. Keep it for a person |
| 401, 403 | Stop and tell someone. The key is wrong, ended, or for another station |
| 429, 500 or above, or no answer | Wait and send again. Nothing is stored twice |

## 3. Key for each device

Under Alerts and incidents, On the server, make a key for each device and bind it to its station. It can only add readings to that station. It is shown once. End it when the device is lost.
Never put the main token into a device.

## 4. Settings for way B

`mqtt-bridge.json`, from `scripts/mqtt-bridge.example.json`. For each topic: station, measure, unit, nature, source, and where the value and the time stand in the message. Use `mqtts://`. The password goes into
`MQTT_USERNAME` and `MQTT_PASSWORD`. A message without a time gets the time of arrival only if the file says so.

## 5. To be known before the first message

| Item | Why |
|---|---|
| Maker, model, serial number, date of calibration | The source of every value |
| What it measures, unit, resolution, stated accuracy | Units are not guessed |
| Position, and how it was fixed | The map |
| Gauge zero above a named height reference | Without it, a level cannot be compared with a survey |
| Interval of measuring and of sending | The silence limit |
| Time zone of its clock, and how the clock is set | The commonest fault of loggers |
| What it sends when it has no value, such as −999 | It must be left out, not sent |
| Who owns the data, and who may see it | Permission |

An ADCP measures a whole section, not one number. Its files are a survey and discharge measurement: import them as a cross-section and as gaugings. A direct connection to an ADCP has not been specified.

## 6. Acceptance tests

Fill in the last two columns. A device counts as connected only when all of them pass.

| No. | Test | Passes when | Result | Date, by |
|---|---|---|---|---|
| 1 | Send one message with `nature: simulated` | It appears as simulated | Not run | |
| 2 | Send one real reading | Value, unit and time agree with the display of the instrument | Not run | |
| 3 | Compare with a staff gauge or a second instrument, high and low | Within the stated accuracy | Not run | |
| 4 | Switch the network off for an hour, then on | All readings of the hour arrive, once each | Not run | |
| 5 | Switch the device off | The station is listed as silent after the set interval, and as back afterwards | Not run | |
| 6 | Set its clock 10 minutes fast | Refused, and visible in the log | Not run | |
| 7 | End its key | The next message gets 401 | Not run | |
| 8 | Run for two weeks | Readings present are at least the share that the project asks for | Not run | |

Tests 1, 4, 5, 6 and 7 pass today with a program in place of the device (`src/server/*.test.ts`, `e2e/server.spec.ts`). That shows that the server is ready, not that a device works.

## 7. Not included

Changing settings of a device, updating its software, camera pictures, LoRaWAN network servers (use their MQTT output), and any control of gates or pumps.
