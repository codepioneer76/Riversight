// How much do the tests notice? Puts one small mistake after the other into a COPY of the repository, such as a plus for a minus
// or a number that is one too high, and runs the tests that touch that file. Whatever no test notices is written to a list.
// Read that list with judgement: many of its mistakes change nothing, such as the last digit of a long series.
//   git clone . ../copy && (cd ../copy && npm ci)
//   node scripts/deliberate-mistakes.mjs ../copy 240 missed.txt
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const [folder, count = '100', list = 'missed.txt'] = process.argv.slice(2), root = path.resolve(folder ?? '.');
if (root === process.cwd() || !existsSync(path.join(root, 'src/lib'))) { console.error('Name a copy of the repository. This program changes its files.'); process.exit(1); }
const FILES = [
  ...'geodesy project analyse points'.split(' ').map((f) => `src/lib/geo/${f}.ts`), ...'hds4 gaugings'.split(' ').map((f) => `src/lib/hydraulics/${f}.ts`), ...'change navigation spur zones onMap reach'.split(' ').map((f) => `src/lib/reach/${f}.ts`),
  ...'history forecast models regression quality'.split(' ').map((f) => `src/lib/analysis/${f}.ts`), ...'engine iteration verification units lookup doubt scrutiny expression extraction runs'.split(' ').map((f) => `src/lib/river-training/${f}.ts`),
  ...'archive compare metricUnits'.split(' ').map((f) => `src/lib/series/${f}.ts`), ...'watch access limit storage'.split(' ').map((f) => `src/server/${f}.ts`),
  ...'section/geometry sediment/load sediment/gradation stats pressure/analysis rules/rules decisions api/observations'.split(' ').map((f) => `src/lib/${f}.ts`),
];
const K = ts.SyntaxKind, OTHER = { [K.PlusToken]: '-', [K.MinusToken]: '+', [K.AsteriskToken]: '/', [K.SlashToken]: '*', [K.LessThanToken]: '<=', [K.LessThanEqualsToken]: '<', [K.GreaterThanToken]: '>=', [K.GreaterThanEqualsToken]: '>', [K.EqualsEqualsEqualsToken]: '!==', [K.ExclamationEqualsEqualsToken]: '===', [K.AmpersandAmpersandToken]: '||', [K.BarBarToken]: '&&' };
const MATHS = { max: 'min', min: 'max', floor: 'ceil', ceil: 'floor' };

const places = [];
for (const file of FILES) {
  const visit = (n) => {
    if (ts.isTypeNode(n) || ts.isImportDeclaration(n)) return;
    if (ts.isBinaryExpression(n) && OTHER[n.operatorToken.kind]) places.push({ file, at: n.operatorToken.getStart(), end: n.operatorToken.end, to: OTHER[n.operatorToken.kind] });
    if (ts.isNumericLiteral(n) && !ts.isElementAccessExpression(n.parent)) { const v = Number(n.text.replaceAll('_', '')); places.push({ file, at: n.getStart(), end: n.end, to: String(Number.isInteger(v) ? v + 1 : v * 1.05) }); }
    if (ts.isPropertyAccessExpression(n) && n.expression.getText() === 'Math' && MATHS[n.name.text]) places.push({ file, at: n.name.getStart(), end: n.name.end, to: MATHS[n.name.text] });
    ts.forEachChild(n, visit);
  };
  visit(ts.createSourceFile(file, readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true));
}
// The same choice every time.
let seed = 7; const next = () => (seed = (seed * 48271) % 2147483647);
const chosen = places.map((p) => [next(), p]).sort((a, b) => a[0] - b[0]).slice(0, Number(count)).map((x) => x[1]);
console.log(`${places.length} places, ${chosen.length} chosen.`);
let noticed = 0;
for (const [i, p] of chosen.entries()) {
  const file = path.join(root, p.file), text = readFileSync(file, 'utf8');
  let missed = false;
  try {
    writeFileSync(file, text.slice(0, p.at) + p.to + text.slice(p.end));
    execFileSync('npx', ['vitest', 'related', '--run', '--bail', '1', '--project', 'logic', p.file], { cwd: root, stdio: 'pipe', timeout: 120_000, shell: process.platform === 'win32' }); missed = true;
  } catch { noticed++; } finally { writeFileSync(file, text); }
  if (missed) appendFileSync(list, `${p.file}:${text.slice(0, p.at).split('\n').length} ${text.slice(p.at, p.end)} -> ${p.to}   ${text.slice(Math.max(0, p.at - 60), p.end + 40).replace(/\s+/g, ' ')}\n`);
  if ((i + 1) % 10 === 0 || i + 1 === chosen.length) console.log(`${i + 1} tried, ${noticed} noticed`);
}
