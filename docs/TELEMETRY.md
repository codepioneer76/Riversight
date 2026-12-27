# Telemetry

How readings reach the program, how it knows that a station is alive, and what is simulated. The routes are in [storage-and-api.md](storage-and-api.md). What a device must do is in
[DEVICE_INTEGRATION.md](DEVICE_INTEGRATION.md).

**No instrument is connected, and none ever was.**

## Four kinds of station

| Kind | Where its readings come from | How the program names it |
|---|---|---|
| Simulated station | Random numbers (Live) or drawn curves (Record). Six invented stations | “Simulated live feed”, “Synthetic record” |
| Imported historical record | A file that you imported and linked | “Your data”, with the source that you wrote |
| Station that you configured | Nothing yet. Name, position and measures only | “No readings” |
| Connected sensor | Readings sent to `/api/v1/observations` by a logger, script or the MQTT bridge | Its series on the server, with sender and nature. **None exists** |

A real sensor would be shown as connected only through readings that arrive. There is no switch that says “connected”.

## Path of a reading that arrives

1. The sender shows a token or its own key. Without one: status 401 and an entry in the log.
2. The whole submission is checked: station, source, nature, measure, unit, time with its zone. One fault refuses all of it and names each problem.
3. It is stored in one transaction. The same reading twice counts once. Another value for the same time is kept out and reported as a conflict.
4. The rules on the server judge it, also while no page is open.
5. A browser that shows this series asks for news every 10 seconds.

## Is the station alive?

| Question | Answered by |
|---|---|
| When did it last send? | The newest reading of each series, and the time it was received |
| Is it silent? | Longer without a submission than the interval that you set. Looked at once a minute on the server. Without storage on the server nothing watches for silence |
| Is it back? | A second event, with the length of the silence |
| Is its clock right? | A device can send its own time. A difference of more than 5 minutes is pointed out |
| Its battery and signal? | Shown as the device reports them. No limit is suggested |

## After an interruption

A sender keeps what it could not deliver and sends it again. Because the same reading is stored once, sending too much does no harm. The MQTT bridge does this by itself, every
5 seconds, and the broker keeps what the bridge has not confirmed. `readings:send` stops with a message; run it again.
Late readings are put where their time says. A reading for a time that was judged already changes no past event.

## Wrong values

| Fault | What happens |
|---|---|
| Not a number, unknown measure or unit, time without a zone, time in the future | Refused, with the reason |
| Right form but impossible for the river | **Stored.** The program does not know what is possible there. Write a rule, or look at the data checks |
| The same value many times in a row, a jump, a gap | Flagged under Stations and sensors. Never changed |

## How each step was tested

| Step | Test |
|---|---|
| Access, checks, conflicts, limits | `src/server/server.test.ts`, `src/server/senders.test.ts` |
| Rules, silence and return with no page open | `src/server/watch.test.ts`, `e2e/server.spec.ts` |
| MQTT, with a broker inside the test: broken connection, damaged messages, repeats | `src/server/mqttBridge.test.ts` |
| A million readings, 50 requests at once | `scripts/load-test.mjs`; results in [PERFORMANCE.md](PERFORMANCE.md) |
| A real device, a real network, months of running | **Not tested** |
