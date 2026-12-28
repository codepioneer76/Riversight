// The working part of the MQTT bridge, kept apart from its settings so that it can be tested.
import mqtt from 'mqtt';

const at = (o, path) => path.split('.').reduce((v, k) => (v !== null && typeof v === 'object' && Object.hasOwn(v, k) ? v[k] : undefined), o);

/** What is wrong with the settings, as a list of sentences. */
export function checkSettings(s) {
  const out = [], text = (v) => typeof v === 'string' && v.trim() !== '';
  if (!/^(mqtts?|wss?):\/\//.test(s?.broker ?? '')) out.push('"broker" must be an address such as mqtts://broker.example.org:8883.');
  if (!/^https?:\/\//.test(s?.site ?? '')) out.push('"site" must be the address of RIVERSIGHT, such as http://localhost:3000.');
  if (/:\/\/[^/]*:[^/]*@/.test(s?.broker ?? '')) out.push('Do not write a password into "broker". Set MQTT_USERNAME and MQTT_PASSWORD instead.');
  if (!Array.isArray(s?.topics) || s.topics.length === 0) out.push('"topics" must list at least one topic.');
  else s.topics.forEach((t, i) => {
    const where = `topics[${i}]`;
    for (const k of ['topic', 'station', 'metric', 'unit', 'nature', 'source', 'time']) if (!text(t?.[k])) out.push(`${where}: "${k}" is missing.`);
    if (t?.value !== undefined && !text(t.value)) out.push(`${where}: "value" must name a place in the message, or be left out when the message is only a number.`);
    if (/[+#]/.test(t?.topic ?? '')) out.push(`${where}: a topic with + or # would mix stations. Give every topic its own entry.`);
  });
  const twice = (s?.topics ?? []).map((t) => t?.topic).filter((t, i, l) => t && l.indexOf(t) !== i);
  if (twice.length) out.push(`The topic ${twice[0]} is listed twice.`);
  return out;
}

/** One message as one reading, or the reason why it cannot be one. A missing time is never made up. */
export function toReading(t, payload, arrived) {
  const words = payload.toString('utf8').trim();
  let body;
  try { body = JSON.parse(words); } catch { return { error: 'is not a number and not JSON' }; }
  const raw = t.value ? at(body, t.value) : body, value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  if (typeof value !== 'number' || !Number.isFinite(value)) return { error: `has no number${t.value ? ` at "${t.value}"` : ''}` };
  let time = t.time === 'arrival' ? arrived : at(body, t.time);
  // Many loggers send seconds since 1970. The server expects milliseconds.
  if (typeof time === 'number' && time > 1e8 && time < 1e11) time = Math.round(time * 1000);
  if (time === undefined || time === null || time === '') return { error: `has no time at "${t.time}"` };
  return { reading: { metric: t.metric, unit: t.unit, value, time } };
}

/**
 * Listens to the broker and sends every message on. A message is confirmed to the broker only after RIVERSIGHT has
 * stored it, so nothing is lost while either side is away; the server ignores a reading that it already has.
 * @param {any} settings
 * @param {{ token: string, username?: string, password?: string, log?: (m: string) => void, wait?: number }} options
 */
export function startBridge(settings, { token, username, password, log = console.log, wait = 5000 }) {
  const topics = new Map(settings.topics.map((t) => [t.topic, t])), count = { stored: 0, repeated: 0, refused: 0 };
  let closing = false;
  const client = mqtt.connect(settings.broker, { clientId: settings.clientId ?? 'riversight-bridge', clean: false, username, password, reconnectPeriod: wait });
  const pause = () => new Promise((r) => { setTimeout(r, wait); });

  async function forward(t, reading) {
    for (;;) {
      if (closing) return false;
      let r;
      try {
        r = await fetch(`${settings.site.replace(/\/$/, '')}/api/v1/observations`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Riversight-Sender': 'MQTT bridge' }, body: JSON.stringify({ station: t.station, source: t.source, nature: t.nature, readings: [reading] }), signal: AbortSignal.timeout(30_000) });
      } catch (e) { log(`RIVERSIGHT does not answer (${e.cause?.code ?? e.message}). Trying again.`); await pause(); continue; }
      const b = await r.json().catch(() => null);
      if (r.ok) { count.stored += b.added; count.repeated += b.repeated; if (b.conflicts.length) { count.refused++; log(`${t.topic}: another value is already stored for ${reading.time}. The first one stays.`); } return true; }
      // The server is busy or stopping: the same message may succeed later. Anything else is a fault of the message or the settings.
      if (r.status === 429 || r.status >= 500) { log(`RIVERSIGHT answered with ${r.status}. Trying again.`); await pause(); continue; }
      if (r.status === 401) { log('RIVERSIGHT refuses the token. Nothing is confirmed until that is corrected.'); await pause(); continue; }
      count.refused++;
      log(`${t.topic}: refused. ${b?.error?.problems?.[0]?.message ?? b?.error?.message ?? r.status}`);
      return true;
    }
  }
  client.handleMessage = (packet, done) => {
    const t = topics.get(packet.topic);
    if (!t) return done();
    const { reading, error } = toReading(t, packet.payload, new Date().toISOString());
    if (error) { count.refused++; log(`${packet.topic}: the message ${error}. It is left out.`); return done(); }
    void forward(t, reading).then((ok) => { if (ok) done(); });
  };
  client.on('connect', () => { log(`Connected to ${settings.broker}`); client.subscribe([...topics.keys()], { qos: 1 }, (e, granted) => { if (e) return log(`The broker refuses the topics: ${e.message}`); for (const g of granted ?? []) if (g.qos > 2) log(`The broker refuses the topic ${g.topic}.`); }); });
  client.on('close', () => { if (!closing) log('The connection to the broker is gone. Trying again.'); });
  client.on('error', (e) => log(`Broker: ${e.message}`));
  return { count, client, stop: () => new Promise((r) => { closing = true; client.end(true, {}, r); }) };
}
