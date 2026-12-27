'use client';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileUp, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { CONTROL } from '@/components/ui/Field';
import { addReference, citedPages, removeReference, setOffset, useReferenceFiles } from '@/data/referenceFiles';
import { cn } from '@/lib/cn';
import type { MethodDraft } from '@/lib/river-training';

/** The document beside the form, so that a number can be compared with the page it comes from. */
export default function ReferencePane({ draft }: { draft: MethodDraft | null }) {
  const files = useReferenceFiles(), input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState(''), [page, setPage] = useState(1), [message, setMessage] = useState('');
  const file = files.find((f) => f.id === chosen) ?? files[files.length - 1] ?? null;
  const inFile = Math.max(1, page + (file?.offset ?? 0)), blob = file && file.pages[file.kind === 'pdf' ? 0 : Math.min(file.pages.length, inFile) - 1];
  // The address of the file in memory is made when the page is shown, and given back when it is not.
  const show = useCallback((el: HTMLImageElement | HTMLIFrameElement | null) => { if (!el || !blob) return; const u = URL.createObjectURL(blob); el.src = el instanceof HTMLIFrameElement ? `${u}#page=${inFile}` : u; return () => URL.revokeObjectURL(u); }, [blob, inFile]);
  const pages = useMemo(() => citedPages(draft ? [...draft.parameters, ...draft.constants, ...draft.steps, ...draft.tables, ...draft.conditions, ...draft.assumptions, ...draft.cases, ...(draft.curves ?? [])].map((x) => x.locator) : []), [draft]);
  const add = async (l: FileList | null) => { const files = [...(l ?? [])]; setMessage((await addReference(files)) ?? ''); };
  return (
    <section aria-label="Reference pages" className="flex min-h-[60dvh] min-w-0 flex-1 flex-col bg-surface lg:min-h-0">
      <div className="flex min-h-11 flex-wrap items-center gap-2 border-b border-line px-3 py-1.5">
        {files.length > 1 && <select aria-label="Document" value={file?.id} onChange={(e) => setChosen(e.target.value)} className={cn(CONTROL, 'h-8 max-w-48 px-2')}>{files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}
        {file && <>
          <button type="button" aria-label="Previous page" title="Previous page" disabled={inFile <= 1} onClick={() => setPage(page - 1)} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-35"><ChevronLeft size={16} /></button>
          <label className="type-caption flex items-center gap-1.5 text-ink-2">Printed page<input type="number" min={1} max={9999} value={page} onChange={(e) => setPage(Math.max(1, Math.min(9999, Math.round(Number(e.target.value)) || 1)))} className={cn(CONTROL, 'h-8 w-20 px-2')} /></label>
          <button type="button" aria-label="Next page" title="Next page" disabled={file.kind === 'images' && inFile >= file.pages.length} onClick={() => setPage(page + 1)} className="grid size-8 place-items-center rounded-control text-ink-2 hover:bg-interactive hover:text-ink disabled:opacity-35"><ChevronRight size={16} /></button>
          <label className="type-caption flex items-center gap-1.5 text-ink-2" title="Number of file pages before printed page 1, such as a cover and a table of contents">Pages before page 1<input type="number" min={-999} max={999} value={file.offset} onChange={(e) => void setOffset(file.id, Math.max(-999, Math.min(999, Math.round(Number(e.target.value)) || 0)))} className={cn(CONTROL, 'h-8 w-18 px-2')} /></label>
        </>}
        <Button className="ml-auto h-8" onClick={() => input.current?.click()}><FileUp size={14} aria-hidden />{file ? 'Add another' : 'Choose the document'}</Button>
        {file && <Button variant="danger" aria-label={`Remove ${file.name}`} title="Remove from this browser" className="h-8 px-2" onClick={() => void removeReference(file.id)}><Trash2 size={14} /></Button>}
        <input ref={input} type="file" multiple hidden aria-label="Reference document" accept="application/pdf,.pdf,image/png,image/jpeg,image/webp" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
      </div>
      {message && <p role="alert" className="type-caption border-b border-line px-3 py-2 text-crit">{message}</p>}
      {file && pages.length > 0 && <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-1.5"><span className="type-caption text-ink-2">Pages cited in this method</span>{pages.map((p) => <button key={p} type="button" aria-pressed={p === page} onClick={() => setPage(p)} className={cn('type-caption h-6 min-w-6 rounded-control border px-1.5', p === page ? 'border-accent bg-interactive text-ink' : 'border-line-strong text-ink-2 hover:text-ink')}>{p}</button>)}</div>}
      {!file ? <p className="type-body max-w-[60ch] p-4 text-ink-2">Choose the PDF of the reference, or photographs of its pages. It is shown here beside the form and kept in this browser only. It is never sent anywhere, and it is not part of the backup file.</p>
        : file.kind === 'images' ? <div className="min-h-0 flex-1 overflow-auto bg-canvas p-2" tabIndex={0} role="region" aria-label="Page">
            {/* A local picture that is never sent through the image optimiser. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={show} alt={`Page ${page} of ${file.name}`} className="w-full" /></div>
          // A new key makes the browser's own PDF reader go to the page.
          : <iframe key={`${file.id}${inFile}`} ref={show} title={`Page ${page} of ${file.name}`} className="min-h-0 w-full flex-1 bg-canvas" />}
      {file && <p className="type-caption truncate border-t border-line px-3 py-1 text-ink-2" title={file.sha256}>{file.name}, {(file.size / 1e6).toFixed(1)} MB{file.sha256 && `. Mark of the file: ${file.sha256.slice(0, 12)}`}</p>}
    </section>
  );
}
