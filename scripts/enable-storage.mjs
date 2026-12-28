// Turns on storage for this copy of RIVERSIGHT: writes a folder name and a random token into .env.local.
// Run with: npm run storage:on
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const file = '.env.local', text = existsSync(file) ? readFileSync(file, 'utf8') : '';
const has = (key) => new RegExp(`^\\s*${key}\\s*=\\s*\\S`, 'm').test(text);
const add = [];
if (!has('RIVERSIGHT_DATA_DIR')) add.push('RIVERSIGHT_DATA_DIR=./data');
if (!has('RIVERSIGHT_TOKEN')) add.push(`RIVERSIGHT_TOKEN=${randomBytes(24).toString('hex')}`);
const [major, minor] = process.versions.node.split('.').map(Number);

if (major < 22 || (major === 22 && minor < 13)) console.log(`Storage needs Node.js 22.13 or later. You have ${process.versions.node}. Everything else in RIVERSIGHT works without it.`);
if (add.length === 0) console.log('Storage is already on. The settings are in .env.local.');
else {
  writeFileSync(file, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${add.join('\n')}\n`, { mode: 0o600 });
  console.log('Storage is on after the next start. Readings go into the folder "data".');
  console.log('The token is in .env.local, after RIVERSIGHT_TOKEN=. Enter it once in Settings, and give it to anything that sends readings.');
  console.log('Never commit .env.local or share the token.');
}
