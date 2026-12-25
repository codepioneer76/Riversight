'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { telemetryStore } from '@/hooks/telemetryStore';
import { cn } from '@/lib/cn';
import { themeStore } from '@/theme/themeStore';
import { allRiverScenarios } from '@/data/scenarioStore';
import { savedItems, searchCommands, type Command } from './commands';
import { LAYOUT_PRESETS } from './layoutPresets';
import { applyLayout, togglePanel, workspaceStore } from './workspaceStore';

export default function CommandPalette({ onClose, onHelp }: { onClose: () => void; onHelp: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [own] = useState(savedItems);
  const results = searchCommands(query, own);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active, listId]);

  const run = ({ action: a }: Command) => {
    onClose();
    const set = workspaceStore.set;
    switch (a.type) {
      case 'go': return router.push(a.path);
      case 'station': return void set((p) => ({ ...p, stationId: a.id }));
      case 'condition': return telemetryStore.setCondition(a.id);
      case 'theme': return themeStore.setPreference(a.value);
      case 'feed': { const t = telemetryStore.getSnapshot(); return t.mode === 'record' ? telemetryStore.setPlaying(!t.playing) : telemetryStore.setLive(!t.isLive); }
      case 'mode': return telemetryStore.setMode(a.value);
      case 'seek': telemetryStore.setMode('record'); return telemetryStore.seek(a.at);
      case 'help': return onHelp();
      case 'scenario': { const r = allRiverScenarios().find((x) => x.id === a.id); if (!r) return; telemetryStore.setMode('record'); return telemetryStore.setScenario(r.id, r.shape); }
      case 'layout': { const l = LAYOUT_PRESETS.find((x) => x.id === a.id)?.arrangement ?? workspaceStore.getSnapshot().layouts.find((x) => x.id === a.id); if (!l) return; applyLayout(l); return router.push(l.tabs[0]); }
      case 'sidebar': return void set((p) => ({ ...p, sidebarCollapsed: !p.sidebarCollapsed }));
      case 'inspector': return void set((p) => ({ ...p, inspectorOpen: !p.inspectorOpen }));
      case 'reset-tabs': return void set((p) => ({ ...p, tabs: [pathname] }));
      case 'panel':
        togglePanel(a.id);
        return router.push('/');
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (results.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + results.length) % results.length); }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[active]); }
  };

  return (
    <dialog ref={dialog} aria-label="Commands" onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose(); }}
      className="animate-reveal mx-auto mt-[12vh] w-[min(620px,calc(100vw-2rem))] rounded-panel border border-line-strong/60 bg-raised p-0 text-ink shadow-pop backdrop:bg-scrim">
      <input autoFocus role="combobox" aria-expanded aria-controls={listId} aria-activedescendant={results[active] ? `${listId}-${active}` : undefined} aria-label="Search or run a command"
        value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} onKeyDown={onKeyDown} placeholder="Search workspaces, stations, datasets, notes, equations and actions"
        className="type-body h-12 w-full border-b border-line bg-transparent px-4 text-ink -outline-offset-2 placeholder:text-ink-muted" />
      <ul id={listId} role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto py-1.5">
        {results.length === 0 && <li className="type-body px-4 py-3 text-ink-2">Nothing matches “{query.slice(0, 40)}”.</li>}
        {results.map((c, i) => (
          <li key={c.id} id={`${listId}-${i}`} role="option" aria-selected={i === active} onClick={() => run(c)} onMouseMove={() => setActive(i)}
            className={cn('type-body flex justify-between gap-4 px-4 py-1.5', i === active && 'bg-interactive')}>
            <span>{c.label}</span><span className="type-caption text-ink-muted">{c.group}</span>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
