'use client';
import { useEffect, useRef, useState } from 'react';
import { LayoutTemplate, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { LAYOUT_PRESETS } from './layoutPresets';
import { MAX_LAYOUTS, applyLayout, removeLayout, saveLayout, useWorkspace, type Arrangement } from './workspaceStore';

export const ICON_BUTTON = 'grid size-9 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink';

export default function LayoutMenu() {
  const { layouts } = useWorkspace();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); root.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);

  const use = (a: Arrangement) => { applyLayout(a); setOpen(false); router.push(a.tabs[0]); };
  return (
    <div ref={root} className="relative max-lg:hidden">
      <button type="button" aria-expanded={open} aria-label="Layouts" title="Layouts" onClick={() => { setOpen(!open); setMessage(''); }} className={cn(ICON_BUTTON, open && 'bg-interactive text-ink')}><LayoutTemplate size={18} /></button>
      {open && (
        <div role="dialog" aria-label="Layouts" className="animate-reveal absolute right-0 top-11 z-50 w-80 rounded-panel border border-line-strong/60 bg-raised shadow-pop">
          <p className="type-th px-4 pb-1 pt-3 text-ink-muted">Layouts</p>
          <ul>{LAYOUT_PRESETS.map((l) => <li key={l.id}><button type="button" onClick={() => use(l.arrangement)} className="w-full px-4 py-1.5 text-left -outline-offset-2 hover:bg-interactive"><span className="type-td block text-ink">{l.name}</span><span className="type-caption block text-ink-2">{l.detail}</span></button></li>)}</ul>
          {layouts.length > 0 && <><p className="type-th border-t border-line px-4 pb-1 pt-3 text-ink-muted">Saved by you</p>
            <ul className="max-h-56 overflow-y-auto">{layouts.map((l) => <li key={l.id} className="flex items-center pr-2 hover:bg-interactive"><button type="button" onClick={() => use(l)} className="type-td min-w-0 flex-1 truncate px-4 py-1.5 text-left text-ink -outline-offset-2">{l.name}</button><button type="button" aria-label={`Delete layout ${l.name}`} onClick={() => removeLayout(l.id)} className="grid size-8 place-items-center rounded-control text-ink-2 hover:text-crit"><Trash2 size={14} /></button></li>)}</ul></>}
          <form className="mt-2 border-t border-line p-4" onSubmit={(e) => { e.preventDefault(); const ok = saveLayout(name); setMessage(ok ? `Saved “${name.trim()}”.` : name.trim() ? `You can keep ${MAX_LAYOUTS} layouts. Delete one first.` : 'Enter a name.'); if (ok) setName(''); }}>
            <label className="type-metric text-ink-2">Save open tabs, panels and pane sizes as<span className="mt-1 flex gap-2"><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={cn(CONTROL, 'h-9')} /><Button type="submit">Save</Button></span></label>
            {message && <p role="status" className="type-caption mt-1.5 text-ink-2">{message}</p>}
          </form>
        </div>
      )}
    </div>
  );
}
