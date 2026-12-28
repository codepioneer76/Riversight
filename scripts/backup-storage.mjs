// Copies the storage of this server into one file, also while the site is running.
// Run with: npm run storage:backup            writes data/backups/riversight-<day and time>.db
//       or: npm run storage:backup -- my.db   writes my.db, which must not exist yet
// To restore: stop the site, delete riversight.db and the files beside it that start with the same name, put the copy there
// under the name riversight.db, and start the site again.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const stop = (m) => { console.error(m); process.exit(1); };
const folder = process.env.RIVERSIGHT_DATA_DIR ?? (existsSync('.env.local') ? /^\s*RIVERSIGHT_DATA_DIR\s*=\s*(.+?)\s*$/m.exec(readFileSync('.env.local', 'utf8'))?.[1] : undefined);
if (!folder) stop('Storage is not switched on here. Run "npm run storage:on" first.');
const from = path.resolve(folder, 'riversight.db');
if (!existsSync(from)) stop(`Nothing has been stored yet: ${from} does not exist.`);
const sqlite = process.getBuiltinModule?.('node:sqlite') ?? stop('This needs Node.js 22.13 or later.');
const to = path.resolve(process.argv[2] ?? path.join(folder, 'backups', `riversight-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.db`));
if (existsSync(to)) stop(`${to} exists already. Nothing was written.`);
mkdirSync(path.dirname(to), { recursive: true });

const db = new sqlite.DatabaseSync(from, { readOnly: true });
db.prepare('VACUUM INTO ?').run(to);
db.close();
const copy = new sqlite.DatabaseSync(to, { readOnly: true }), n = (t) => copy.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n, sound = copy.prepare('PRAGMA integrity_check').get().integrity_check;
if (sound !== 'ok') stop(`The copy is damaged: ${sound}`);
console.log(`${n('reading')} readings of ${n('series')} series and ${n('snapshot')} copies of browsers are in ${to}. The copy was checked and is sound.`);
copy.close();
