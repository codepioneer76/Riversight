# Data architecture

What kinds of data there are, where each is kept, how it changes form, and what is guaranteed. The code is in `src/lib/datasets/`, `src/lib/series/`,
`src/data/` and `src/server/`. Where the data comes from is in [DATA_PROVENANCE.md](DATA_PROVENANCE.md).

## From a file to a chart

```
file or paste
  -> read        src/lib/datasets/csv.ts, json.ts; geo/files.ts      size limits, separators, damaged rows named by line
  -> described   timeSeries.ts          you state measure, unit, time zone, missing marks, source, nature
  -> kept        datasetStore.ts        a Dataset: columns, rows, source, nature, date, notes
  -> linked      stationStore.ts        a dataset belongs to a station
  -> joined      series/archive.ts      one time axis for each station, units converted, gaps kept
  -> shown       telemetryStore.ts      rules, clock and range applied; every workspace reads this one state
```

Nothing is changed on the way except units. A second source for the same measure of one station is refused, because two sources on one line cannot be told apart.

## Nature of values

Every dataset and every series on the server says what its values are.

| Nature | Means | Judged by your rules | Passed on as an event |
|---|---|---|---|
| `observed` | Measured, as the importer states | Yes | Yes |
| `model` | Worked out by a model | Yes | No |
| `simulated` | Invented for practice | Yes | No |
| `unstated` | Nobody said | Yes | No |

The built-in Live feed and Record are always simulated. They are never mixed with imported values: `Archive` is wholly one or the other.

## Where things are kept

| What | Where | Limit |
|---|---|---|
| Datasets | IndexedDB, `dataset` | 50, of 50,000 rows each |
| Earlier versions | IndexedDB, `dataset-version` | 10 for each, 100 together |
| Map layers | IndexedDB, `layer` | 20, of 5,000 features each |
| Methods and frozen versions | localStorage, IndexedDB `method-version` | 200 versions |
| Calculation runs | IndexedDB, `run` | 300. Each holds its own copy of the method |
| Comparisons of two readings, forecast models | IndexedDB, `extraction`, `model` | Named in each store |
| Pages of the reference document | Own database, `riversight-reference` | Not in the backup, never sent anywhere |
| Settings, rules, notes, incidents, decisions, boards | localStorage | Named in each store |
| Readings, events, log, senders, device reports, faults | On the server, `riversight.db` | Only with storage switched on |

## Tables on the server

| Table | Holds |
|---|---|
| `series`, `reading` | One series for each station and measure. A value for a time is never replaced; another value for the same time is reported as a conflict |
| `snapshot` | Copies of a browser's work |
| `setting`, `judged`, `event`, `silence` | Rules that were sent, how far each series was judged, what was noticed, which stations are silent |
| `write_log` | Every write and every refused write, with its sender and whether a key proved the name |
| `sender` | Names of senders and the mark of each key. The key itself is not kept |
| `health` | What devices say about their battery, signal, temperature and clock |
| `fault` | Faults of browsers that chose to send them |

The structure has numbered steps in `src/server/storage.ts`. A newer program upgrades an older file in one transaction and first keeps a copy
(`riversight.db.before-step-3`). An older program refuses a newer file.

## Guarantees, and what tests them

| Guarantee | Tested by |
|---|---|
| Damaged stored data never stops a page. The damaged item is left out and named | `src/data/stores.test.tsx`, `src/lib/collection.test.tsx` |
| Two tabs do not lose each other's changes | `src/lib/collection.test.tsx` |
| A missing reading stays missing | `src/lib/series/series.test.ts` |
| A correction needs a reason, and the old content can come back | `src/lib/datasets/correct.test.ts`, `src/features/data/versions.test.tsx` |
| A submission is stored whole or not at all | `src/server/server.test.ts` |
| A backup restores everything it holds, or changes nothing | `src/lib/backup.test.ts` |

## Not provided

Data is not encrypted in the browser or in the server's file. There is no synchronisation between browsers: a copy is sent and fetched by hand. A dataset of more than 50,000 rows must be cut before import;
series on the server have no such limit and were tried with a million readings.
