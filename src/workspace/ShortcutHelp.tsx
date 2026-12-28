'use client';
import { useEffect, useRef } from 'react';
import Button from '@/components/ui/Button';
import { SHORTCUT_HELP } from './shortcuts';

export default function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} aria-label="Keyboard shortcuts" onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose(); }} className="animate-reveal m-auto w-[min(860px,calc(100vw-2rem))] rounded-panel border border-line-strong/60 bg-raised p-0 text-ink shadow-pop backdrop:bg-scrim">
      <div className="flex items-center justify-between border-b border-line px-5 py-3"><h2 className="type-section">Keyboard shortcuts</h2><Button onClick={onClose}>Close</Button></div>
      <div className="grid gap-x-10 gap-y-5 p-5 md:grid-cols-[1fr_1fr_1.6fr]">
        {SHORTCUT_HELP.map((g, i) => (
          <section key={g.title}><h3 className="type-th mb-2 text-ink-muted">{g.title}</h3>
            <dl className={i === 2 ? 'gap-x-8 sm:columns-2' : undefined}>{g.keys.map(([k, what]) => <div key={k} className="type-meta flex break-inside-avoid items-baseline justify-between gap-4 py-1"><dt className="order-last whitespace-nowrap rounded-control border border-line-strong/60 px-1.5 text-ink">{k}</dt><dd className="text-ink-2">{what}</dd></div>)}</dl></section>
        ))}
      </div>
      <p className="type-caption border-t border-line px-5 py-3 text-ink-2">Single-key shortcuts can be turned off in Settings.</p>
    </dialog>
  );
}
