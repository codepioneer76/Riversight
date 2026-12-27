// Passes MQTT messages on to the storage of a RIVERSIGHT server. No broker comes with RIVERSIGHT.
// 1. Copy scripts/mqtt-bridge.example.json to mqtt-bridge.json and fill in your broker, topics and stations.
// 2. Put the password of the broker, if it has one, into MQTT_USERNAME and MQTT_PASSWORD. Never write it into the file.
// 3. npm run mqtt:bridge              or: npm run mqtt:bridge -- other-settings.json
// Leave it running, on the computer that runs RIVERSIGHT or on any other that reaches both.
import { existsSync, readFileSync } from 'node:fs';
import { checkSettings, startBridge } from './mqtt-bridge-core.mjs';

const stop = (m) => { console.error(m); process.exit(1); };
const file = process.argv[2] ?? 'mqtt-bridge.json';
if (!existsSync(file)) stop(`${file} does not exist. Copy scripts/mqtt-bridge.example.json and fill it in.`);
let settings;
try { settings = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { stop(`${file} is not valid JSON: ${e.message}`); }
const faults = checkSettings(settings);
if (faults.length) stop(faults.join('\n'));
const token = process.env.RIVERSIGHT_TOKEN ?? (existsSync('.env.local') ? /^\s*RIVERSIGHT_TOKEN\s*=\s*(\S+)/m.exec(readFileSync('.env.local', 'utf8'))?.[1] : undefined);
if (!token) stop('No token found. Run "npm run storage:on" first, or set RIVERSIGHT_TOKEN.');

const say = (m) => console.log(`${new Date().toISOString().slice(0, 19)}Z  ${m}`);
const bridge = startBridge(settings, { token, username: process.env.MQTT_USERNAME, password: process.env.MQTT_PASSWORD, log: say });
const report = setInterval(() => say(`${bridge.count.stored} stored, ${bridge.count.repeated} already there, ${bridge.count.refused} left out`), 600_000);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { clearInterval(report); void bridge.stop().then(() => { say(`Stopped. ${bridge.count.stored} stored.`); process.exit(0); }); });
