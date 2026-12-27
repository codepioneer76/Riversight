/** The documents against the program: links, files, commands, settings, routes, versions and names. Also a few things that are said about the whole code. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { siteConfig } from '@/config/siteConfig';
import { NAVIGATION_ITEMS } from '@/lib/constants';

const ROOT = path.resolve(import.meta.dirname, '../..'), at = (...p: string[]) => path.join(ROOT, ...p), read = (p: string) => readFileSync(at(p), 'utf8');
const files = (folder: string, ok: RegExp) => readdirSync(at(folder), { recursive: true, encoding: 'utf8' }).map((f) => `${folder}/${f.replaceAll('\\', '/')}`).filter((f) => ok.test(f));
const DOCS = ['README.md', 'CHANGELOG.md', ...files('docs', /\.md$/)], text = Object.fromEntries(DOCS.map((d) => [d, read(d)]));
/** Documents of this version. The history may name files, versions and figures that are gone. */
const CURRENT = DOCS.filter((d) => !/CHANGELOG|ROADMAP/.test(d));
const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
const found = (docs: string[], re: RegExp) => docs.flatMap((d) => [...text[d].matchAll(re)].map((m) => ({ d, m })));

describe('documents', () => {
  it('link only to what exists', () => {
    const bad = found(DOCS, /\]\((?!https?:|#|mailto:)([^)\s#]+)(?:#[^)]*)?\)/g).filter(({ d, m }) => !existsSync(at(path.dirname(d), m[1]))).map(({ d, m }) => `${d}: ${m[1]}`);
    expect(bad).toEqual([]);
  });
  it('name only files that exist', () => {
    const bad = found(CURRENT, /`((?:src|docs|scripts|e2e|perf|public|independent|\.github)\/[\w.@/()[\]-]+)`/g).map(({ d, m }) => ({ d, p: m[1].replace(/\/$/, '') })).filter(({ p }) => !existsSync(at(p))).map(({ d, p }) => `${d}: ${p}`);
    expect(bad).toEqual([]);
  });
  it('name only commands that exist, and the README names every one', () => {
    const all = found(CURRENT, /npm run (?:-s )?([a-z][\w:-]*)/g).filter(({ m }) => !pkg.scripts[m[1]]).map(({ d, m }) => `${d}: ${m[1]}`);
    expect(all).toEqual([]);
    const said = CURRENT.map((d) => text[d]).join('\n');
    expect(Object.keys(pkg.scripts).filter((s) => !/^(start|test)$/.test(s) && !said.includes(s))).toEqual([]);
  });
  it('explain every setting that the program reads, and no other', () => {
    const code = [...files('src', /\.tsx?$/).filter((f) => !f.includes('.test.')), ...files('scripts', /\.mjs$/)].map(read).join('\n');
    const used = new Set([...code.matchAll(/\b((?:RIVERSIGHT|NEXT_PUBLIC|MQTT)_[A-Z_]+[A-Z])\b/g)].map((m) => m[1])), said = new Set(found(CURRENT, /\b((?:RIVERSIGHT|NEXT_PUBLIC|MQTT)_[A-Z_]+[A-Z])\b/g).map(({ m }) => m[1]));
    expect([...used].filter((u) => !said.has(u))).toEqual([]);
    // The file of the specification that never came has a name of this form, and tests have settings of their own.
    expect([...said].filter((s) => !used.has(s) && !/^RIVERSIGHT_(PROJECT|ENDURE)/i.test(s))).toEqual([]);
    const example = read('.env.example');
    expect([...used].filter((u) => !/^MQTT/.test(u) && !example.includes(u))).toEqual([]);
  });
  it('list every route of the storage API', () => {
    const routes = files('src/app/api/v1', /route\.ts$/).map((f) => f.replace('src/app', '').replace('/route.ts', '').replace(/\/\[id\]$/, '/')), doc = text['docs/storage-and-api.md'];
    expect(routes.length).toBeGreaterThan(12);
    expect(routes.filter((r) => !doc.includes(`\`${r}`))).toEqual([]);
  });
  it('say one version', () => {
    expect(siteConfig.version).toBe(pkg.version);
    expect((JSON.parse(read('package-lock.json')) as { version: string }).version).toBe(pkg.version);
    expect(text['CHANGELOG.md'].match(/^## (\S+)/m)?.[1]).toBe(pkg.version);
    for (const d of ['README.md', 'docs/HANDOVER.md', 'docs/COMPLETION_REPORT.md', 'docs/SECURITY_REVIEW.md', 'docs/TESTING.md']) expect(text[d], d).toContain(pkg.version);
    // A name of a file to download must be the one of this version.
    expect(found(CURRENT, /(?:riversight|RIVERSIGHT)-(\d[\w.-]*?)\.(?:zip|bundle)/g).filter(({ m }) => m[1] !== pkg.version).map(({ d, m }) => `${d}: ${m[0]}`)).toEqual([]);
  });
  it('describe every workspace by its name and address', () => {
    expect(NAVIGATION_ITEMS.filter((n) => !text['docs/WORKSPACES.md'].includes(`| ${n.label} \`${n.path}\``)).map((n) => n.label)).toEqual([]);
    expect(text['docs/WORKSPACES.md']).toContain(`${NAVIGATION_ITEMS.length} workspaces`);
  });
  it('are all in the list of documents', () => {
    expect(DOCS.filter((d) => d.startsWith('docs/') && d !== 'docs/README.md' && !text['docs/README.md'].includes(`](${d.slice(5)})`))).toEqual([]);
  });
  it('give the count of requirements in one place only, and copies that agree with it', () => {
    const list = (JSON.parse(read('docs/requirements.json')) as { requirements: Array<{ now: string }> }).requirements, n = (k: string) => list.filter((r) => r.now === k).length;
    const share = /whole project is at (\d+\.\d)%/.exec(text['docs/MASTER_COMPLETION_CHECKLIST.md'])?.[1], report = text['docs/COMPLETION_REPORT.md'];
    expect(share).toBeDefined(); expect(report).toContain(`${share}%`);
    for (const [k, name] of [['C', 'Completed and verified'], ['A', 'awaiting verification'], ['P', 'Partially completed'], ['B', 'Blocked'], ['N', 'Not started'], ['D', 'Deferred']]) expect(report, name).toMatch(new RegExp(`${name}[^|]*\\| ${n(k)} \\|`, 'i'));
  });
});

describe('the code', () => {
  const code = [...files('src', /\.tsx?$/).filter((f) => !f.includes('.test.')), ...files('scripts', /\.mjs$/)];
  it('never runs text as a program, and makes no page out of text', () => {
    const bad = code.flatMap((f) => read(f).split('\n').filter((l) => /\beval\(|new Function\b|dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write/.test(l)).map((l) => `${f}: ${l.trim()}`));
    expect(bad).toEqual(['src/app/layout.tsx: <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />']);
  });
  it('holds nothing that looks like a key or a password', () => {
    const all = [...code, ...files('src', /\.test\.tsx?$/), ...files('e2e', /\.ts$/), ...DOCS, '.env.example', ...files('scripts', /\.json$/)];
    const bad = all.filter((f) => /AKIA[0-9A-Z]{16}|ghp_\w{30}|\bsk-[A-Za-z0-9]{20}|xox[bp]-\w|AIza[\w-]{30}|-----BEGIN [A-Z ]*PRIVATE KEY|rsk_(?!A{24})[\w-]{24}/.test(read(f)));
    expect(bad).toEqual([]);
  });
  it('keeps the place of the professor’s method empty until the document is here', () => expect(read('src/lib/river-training/registry.ts')).toMatch(/REFERENCE_CASES[^=]*=\s*\[\]/));
});
