'use client';
import { useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface Tab { id: string; label: string; content: ReactNode }

export default function Tabs({ label, tabs, active, onChange }: { label: string; tabs: Tab[]; active: string; onChange: (id: string) => void }) {
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const index = Math.max(0, tabs.findIndex((t) => t.id === active));

  const onKeyDown = (e: React.KeyboardEvent) => {
    const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onChange(tabs[next].id);
    list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[next]?.focus();
  };

  return (
    <div>
      <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto border-b border-line px-1">
        {tabs.map((t, i) => (
          <button
            key={t.id} type="button" role="tab" id={`${base}-${t.id}`} aria-selected={i === index} aria-controls={`${base}-panel`}
            tabIndex={i === index ? 0 : -1} onClick={() => onChange(t.id)}
            className={cn('type-meta h-11 whitespace-nowrap border-b-2 px-4 -outline-offset-2', i === index ? 'border-accent font-medium text-ink' : 'border-transparent text-ink-2 hover:text-ink')}
          >{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-${tabs[index].id}`} className="p-5">{tabs[index].content}</div>
    </div>
  );
}
