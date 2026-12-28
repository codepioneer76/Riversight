'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Download, FileUp, Trash2 } from 'lucide-react';
import Loading from '@/components/brand/Loading';
import Button from '@/components/ui/Button';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import ToggleGroup from '@/components/ui/ToggleGroup';
import { BASEMAPS, siteConfig } from '@/config/siteConfig';
import { COLLECTIONS } from '@/data/collections';
import { useMapPreferences } from '@/features/map/mapStore';
import ServerCopies from '@/features/storage/ServerCopies';
import { useHydrated } from '@/hooks/useHydrated';
import { createBackup, deleteEverything, readBackup, restoreBackup, storedCollections, storedItems, type Backup, type StoredItem } from '@/lib/backup';
import { NAVIGATION_ITEMS } from '@/lib/constants';
import { downloadText } from '@/lib/download';
import type { ThemePreference } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';
import { stopOffline } from '@/data/offlineStore';
import OfflineCopy from './OfflineCopy';
import { Inspector, InspectorSection, PropertyList } from '@/workspace/Inspector';
import Workspace from '@/workspace/Workspace';
import { LAYOUT_PRESETS } from '@/workspace/layoutPresets';
import { SHORTCUT_HELP } from '@/workspace/shortcuts';
import { applyLayout, removeLayout, useWorkspace } from '@/workspace/workspaceStore';

const DATA = { kind: 'none', text: 'Settings and your work are kept in this browser. Nothing leaves it unless you save a copy on your own server.' } as const;
const SELECT = 'type-td h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';
const size = (b: number) => (b >= 1e9 ? `${(b / 1_073_741_824).toFixed(0)} GB` : small(b));
const small = (b: number) => (b < 1024 ? `${b} B` : `${(b < 1_048_576 ? b / 1024 : b / 1_048_576).toFixed(b < 10_240 || b >= 1_048_576 ? 1 : 0)} ${b < 1_048_576 ? 'KB' : 'MB'}`);

export default function SettingsWorkspace() {
  return useHydrated() ? <Settings /> : <Workspace title="Settings" data={DATA}><Loading label="Reading settings" /></Workspace>;
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <section className="grid grid-cols-1 gap-x-10 gap-y-3 border-b border-line py-6 first:pt-0 last:border-0 @2xl:grid-cols-[15rem_minmax(0,1fr)]"><div><h2 className="type-panel text-ink">{title}</h2>{note && <p className="type-caption mt-1 text-ink-2">{note}</p>}</div><div className="min-w-0 space-y-4">{children}</div></section>;
}
const Switch = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => <label className="type-body flex items-center gap-3 text-ink"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-(--rs-accent)" />{label}</label>;

function Settings() {
  const { preference, setPreference } = useTheme();
  const { shortcuts, home, sidebarCollapsed, inspectorOpen, layouts, update } = useWorkspace();
  const map = useMapPreferences();
  const file = useRef<HTMLInputElement>(null);
  const [, refresh] = useState(0);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState<Backup | null>(null), [busy, setBusy] = useState(false);
  const [database, setDatabase] = useState<StoredItem[]>([]), [room, setRoom] = useState<number | null>(null);
  useEffect(() => { void storedCollections(COLLECTIONS).then(setDatabase); void navigator.storage?.estimate?.().then((e) => setRoom(e.quota ?? null)); }, []);
  const [resetting, setResetting] = useState(false);
  const items = [...database.filter((d) => d.count), ...storedItems(localStorage)].sort((a, b) => b.bytes - a.bytes), total = items.reduce((a, b) => a + b.bytes, 0);

  const take = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 300_000_000) return setMessage({ ok: false, text: 'The file is too large to be a backup.' });
    const r = readBackup(await f.text());
    if (r.ok) { setPending(r); setMessage(null); } else setMessage({ ok: false, text: r.error });
  };
  const restore = async () => { setBusy(true); const r = await restoreBackup(localStorage, COLLECTIONS, pending!); if (r.ok) location.reload(); else { setBusy(false); setPending(null); setMessage({ ok: false, text: 'This browser has no room for the backup. Your data was left as it was.' }); } };

  return (
    <Workspace title="Settings" data={DATA}>
      <div className="@container max-w-5xl">
        <Group title="Appearance">
          <ToggleGroup<ThemePreference> label="Theme" options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'Match the system' }]} selected={[preference]} onToggle={setPreference} />
          <Switch label="Show the inspector beside each workspace" checked={inspectorOpen} onChange={(v) => update({ inspectorOpen: v })} />
          <Switch label="Show only icons in the sidebar" checked={sidebarCollapsed} onChange={(v) => update({ sidebarCollapsed: v })} />
        </Group>
        <Group title="Start" note="Opened by the logo.">
          <label className="type-metric block text-ink-2">Start workspace<select value={home} onChange={(e) => update({ home: e.target.value })} className={`${SELECT} mt-1 block w-64 max-w-full`}>{NAVIGATION_ITEMS.map((n) => <option key={n.path} value={n.path}>{n.label}</option>)}</select></label>
          <label className="type-metric block text-ink-2">Background map<select value={map.basemap} onChange={(e) => map.update({ basemap: e.target.value })} className={`${SELECT} mt-1 block w-64 max-w-full`}>{BASEMAPS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
        </Group>
        <Group title="Keyboard" note="Turn single-key shortcuts off if they interfere with a screen reader or voice control. Ctrl K always works.">
          <Switch label="Single-key shortcuts" checked={shortcuts} onChange={(v) => update({ shortcuts: v })} />
          <div className="grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">{SHORTCUT_HELP.map((g) => <div key={g.title} className={g.keys.length > 8 ? 'md:row-span-2' : undefined}><h3 className="type-metric mb-1 text-ink-2">{g.title}</h3><dl>{g.keys.map(([k, what]) => <div key={k} className="type-meta flex justify-between gap-4 border-b border-line py-1"><dt className="text-ink">{what}</dt><dd className="font-medium text-ink-2">{k}</dd></div>)}</dl></div>)}</div>
        </Group>
        <Group title="Layouts" note="Open tabs, Command center panels and pane sizes. Save a new one from the Layouts menu in the top bar.">
          <ul className="divide-y divide-line">{[...LAYOUT_PRESETS.map((l) => ({ id: l.id, name: l.name, detail: l.detail, own: false, arrangement: l.arrangement })), ...layouts.map((l) => ({ id: l.id, name: l.name, detail: `Saved by you, ${l.tabs.length} tab${l.tabs.length === 1 ? '' : 's'}`, own: true, arrangement: l }))].map((l) => <li key={l.id} className="flex items-center gap-3 py-1.5"><span className="min-w-0 flex-1"><span className="type-td block text-ink">{l.name}</span><span className="type-caption block text-ink-2">{l.detail}</span></span><Button className="h-8" onClick={() => { applyLayout(l.arrangement); setMessage({ ok: true, text: `${l.name} is in use.` }); }}>Use</Button>{l.own && <Button variant="danger" className="h-8" aria-label={`Delete layout ${l.name}`} onClick={() => removeLayout(l.id)}><Trash2 size={14} /></Button>}</li>)}</ul>
        </Group>
        <Group title="Limits" note="Used for colours, events and alerts.">
          <p className="type-body max-w-[75ch] text-ink-2">Limits are alert rules. Demonstration rules apply only to simulated readings and have no source. Your own rules apply to your data, and each one states where its limit comes from. <Link href="/alerts" className="text-accent underline underline-offset-2">Open Alerts and incidents</Link> and choose Rules.</p>
        </Group>
        <Group title="Your data" note={`${size(total)} in this browser.${room ? ` It offers this site up to about ${size(room)}, less when the disk is nearly full.` : ''}`}>
          <Table caption="Stored data" columns={[{ label: 'What' }, { label: 'Size', numeric: true }]}>{items.map((i) => <tr key={i.key}><RowHead className="py-1.5">{i.label}{i.count !== undefined && <span className="ml-2 font-normal text-ink-2">{i.count}</span>}</RowHead><Cell numeric className="py-1.5">{size(i.bytes)}</Cell></tr>)}</Table>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={async () => { downloadText(`RIVERSIGHT backup ${new Date().toISOString().slice(0, 10)}.json`, await createBackup(localStorage, COLLECTIONS, siteConfig.version, new Date().toISOString()), 'application/json'); refresh((n) => n + 1); }}><Download size={15} aria-hidden />Download backup</Button>
            <Button onClick={() => file.current?.click()}><FileUp size={15} aria-hidden />Restore a backup</Button><input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
            <Button variant="danger" onClick={() => setResetting(true)}><Trash2 size={15} aria-hidden />Delete everything</Button>
          </div>
          {pending && <div id="restore" role="alert" className="space-y-2 border-l-2 border-warn pl-3"><p className="type-body text-ink">Replace everything in this browser with the backup of {pending.createdAt}? It holds {Object.entries(pending.collections).filter(([, l]) => l.length).map(([k, l]) => `${COLLECTIONS[k]?.label.toLowerCase() ?? k}: ${l.length}`).join(', ') || 'no datasets'}, and {pending.items.length} other items. What is here now will be lost.</p><div className="flex gap-2"><Button variant="danger" disabled={busy} onClick={() => void restore()}>{busy ? 'Replacing' : 'Replace my data'}</Button><Button onClick={() => setPending(null)}>Cancel</Button></div></div>}
          {resetting && <div role="alert" className="space-y-2 border-l-2 border-crit pl-3"><p className="type-body text-ink">Delete all datasets, map layers, stations, rules, runs, notes, cases, incidents and settings from this browser? This cannot be undone. Download a backup first if you may need them.</p><div className="flex gap-2"><Button variant="danger" onClick={async () => { await deleteEverything(localStorage, COLLECTIONS); await stopOffline(); location.reload(); }}>Delete everything</Button><Button onClick={() => setResetting(false)}>Keep my data</Button></div></div>}
          {message && <p role="status" className={`type-body ${message.ok ? 'text-ink' : 'text-crit'}`}>{message.text}</p>}
        </Group>
        <Group title="Without a connection" note="For work where the server cannot be reached."><OfflineCopy size={size} /></Group>
        <Group title="Copies on this server" note="On the computer that runs RIVERSIGHT, if its owner has switched storage on. Clearing the browser does not delete them.">
          <ServerCopies size={size} onRestore={(text) => { const r = readBackup(text); if (r.ok) { setPending(r); setMessage(null); document.getElementById('restore')?.scrollIntoView({ block: 'center' }); } else setMessage({ ok: false, text: r.error }); }} />
        </Group>
      </div>
      <Inspector title={siteConfig.name} subtitle={`Version ${siteConfig.version}`}><InspectorSection><p className="type-body text-ink-2">{siteConfig.description}</p><p className="type-caption mt-3 text-ink-2">{siteConfig.attribution}</p></InspectorSection><InspectorSection title="In this browser"><PropertyList items={[['Kinds of data stored', items.length], ['Space used', size(total)], ['Saved layouts', layouts.length]]} /></InspectorSection></Inspector>
    </Workspace>
  );
}
