# Backup and restoration

Your work is in two places: **this browser**, always, and **the server's file**, only if storage was switched on. Each needs its own copy.

## What is where

| | In the browser | On the server |
|---|---|---|
| Holds | Datasets, layers, methods, runs, models, notes, rules, incidents, decisions, settings | Readings that were sent, events, log, senders, copies of browsers |
| Copy with | Settings > Download backup | `npm run storage:backup` |
| Lost when | The site data is cleared, the profile is deleted, or another address is opened | The disk fails |

**The pages of the reference document are not in the backup.** Keep the PDF yourself.

## Browser

1. **Settings > Download backup.** One JSON file, named with the date.
2. Keep it outside the computer. It is not encrypted: treat it like the data in it.
3. To restore: open RIVERSIGHT, **Settings > Restore a backup**, choose the file. It says what the file holds and **replaces what is there now**.
4. If an item is damaged, the rest is restored and the number left out is shown. If the file as a whole is damaged, nothing changes.

With storage on the server, **Settings** also keeps the same copy there, and another browser can fetch it.

An address such as `localhost:3000` and `localhost:3001` count as two sites. Work from one is not seen at the other; use the backup file to move it.

## Server

```bash
npm run storage:backup                # while RIVERSIGHT runs; the copy is checked before it says so
```

To restore:

1. Stop RIVERSIGHT.
2. In the folder of `RIVERSIGHT_DATA_DIR`, move `riversight.db`, `riversight.db-wal` and `riversight.db-shm` somewhere else. All three belong together.
3. Put the copy there as `riversight.db`.
4. Start, then `npm run health -- http://localhost:3000`.

A newer program changes the structure of an older file at the first start and first keeps `riversight.db.before-step-N`. To go back to the older program, use that copy.

## How often

| Situation | Copy |
|---|---|
| You imported or typed something that took an hour | Now |
| Before clearing the browser, changing computers or updating RIVERSIGHT | Now |
| Readings arrive every day | Each day, by a scheduled task, kept for two weeks |
| After a design calculation that others will use | Save the report and the run, too |

**A copy that was never restored is only a hope.** Restore one into another browser profile once.

## Tested

Damaged files, files of older versions, a full disk of the browser, and a restore into an empty browser: `src/lib/backup.test.ts`, `src/data/stores.test.tsx`, `e2e/shell.spec.ts`. Copy and restore of the
server's file, while it is open: `src/server/backup.test.ts`. On Windows neither has been tried.

## The project itself

The history of the code is in the Git bundle. `git clone <file>.bundle` brings all of it back without GitHub. The checksum file beside it shows whether the file arrived whole.
