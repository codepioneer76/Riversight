'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { search, type SearchResult } from '@/lib/search';

export default function SearchBox() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = search(query);
  const showing = open && query.trim() !== '';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (r: SearchResult) => {
    setQuery('');
    setOpen(false);
    input.current?.blur();
    router.push(r.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return setOpen(false);
    if (results.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % results.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + results.length) % results.length); }
    else if (e.key === 'Enter') go(results[active]);
  };

  return (
    <div className="relative w-full max-w-md">
      <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
      <input
        ref={input}
        role="combobox"
        aria-label="Search pages, stations and metrics"
        aria-expanded={showing}
        aria-controls={listId}
        aria-activedescendant={showing && results[active] ? `${listId}-${active}` : undefined}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder="Search"
        className="w-full h-10 pl-9 pr-16 rounded-lg bg-bg-tertiary/50 border border-border-glass text-sm text-text-primary placeholder:text-text-tertiary"
      />
      <kbd className="hidden md:block absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-tertiary">Ctrl K</kbd>
      {showing && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 top-12 rounded-lg border border-border-glass bg-bg-secondary shadow-xl py-1 max-h-80 overflow-y-auto">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-text-tertiary">Nothing found</li>}
          {results.map((r, i) => (
            <li
              key={r.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); go(r); }}
              onMouseEnter={() => setActive(i)}
              className={cn('flex justify-between gap-3 px-3 py-2 text-sm cursor-pointer', i === active && 'bg-white/[0.06]')}
            >
              <span className="truncate text-text-primary">{r.label}</span>
              <span className="shrink-0 text-text-tertiary">{r.kind}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
