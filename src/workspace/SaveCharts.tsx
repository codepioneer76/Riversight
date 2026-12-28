'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ImageDown } from 'lucide-react';
import Button from '@/components/ui/Button';
import { downloadBlob, downloadText, fileName } from '@/lib/download';
import { chartsIn, toPng, toSvg, type Found } from '@/lib/picture';

const QUERY = 'main .recharts-wrapper > svg.recharts-surface, main svg[data-picture]';
const present = () => document.querySelector(QUERY) !== null;
function watch(tell: () => void) {
  const main = document.querySelector('main');
  if (!main) return () => {};
  // Charts are drawn after the page, and come and go with what the user opens.
  let last = present();
  const o = new MutationObserver(() => { const now = present(); if (now !== last) { last = now; tell(); } });
  o.observe(main, { childList: true, subtree: true });
  return () => o.disconnect();
}

/** Shown where a workspace has charts. Each one can be saved as a picture that says where its numbers come from. */
export default function SaveCharts() {
  const some = useSyncExternalStore(watch, present, () => false), [list, setList] = useState<Found[] | null>(null);
  if (!some && !list) return null;
  return (
    <>
      <Button aria-label="Save a chart as a picture" title="Save a chart as a picture" className="px-2.5" onClick={() => setList(chartsIn(document.querySelector('main')!))}><ImageDown size={15} aria-hidden /></Button>
      {list && <Choice list={list} onClose={() => setList(null)} />}
    </>
  );
}

function Choice({ list, onClose }: { list: Found[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), [problem, setProblem] = useState('');
  useEffect(() => { dialog.current?.showModal(); }, []);
  const png = async (f: Found) => { try { downloadBlob(fileName(f.text.title, 'png'), await toPng(f)); setProblem(''); } catch { setProblem('This browser could not make the PNG. SVG works without it.'); } };
  return (
    <dialog ref={dialog} aria-label="Save a chart as a picture" onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose(); }} className="animate-reveal m-auto w-[min(620px,calc(100vw-2rem))] rounded-panel border border-line-strong/60 bg-raised p-0 text-ink shadow-pop backdrop:bg-scrim">
      <div className="flex items-center justify-between border-b border-line px-5 py-3"><h2 className="type-section">Save a chart as a picture</h2><Button onClick={onClose}>Close</Button></div>
      <ul className="max-h-[60dvh] divide-y divide-line overflow-y-auto">{list.map((f, i) => (
        <li key={i} className="flex items-center justify-between gap-4 px-5 py-2.5"><span className="type-body min-w-0 text-ink">{f.text.title}{f.text.simulated && <span className="type-caption ml-2 text-simulated">Simulated</span>}</span>
          <span className="flex shrink-0 gap-2"><Button className="h-8" onClick={() => void png(f)}>PNG<span className="sr-only"> of {f.text.title}</span></Button><Button className="h-8" onClick={() => downloadText(fileName(f.text.title, 'svg'), toSvg(f).markup, 'image/svg+xml')}>SVG<span className="sr-only"> of {f.text.title}</span></Button></span></li>))}</ul>
      {list.length === 0 && <p className="type-body p-5 text-ink-2">No chart is wide enough to save.</p>}
      {problem && <p role="alert" className="type-body px-5 py-2 text-crit">{problem}</p>}
      <p className="type-caption border-t border-line px-5 py-3 text-ink-2">Each picture carries its title, its source and, for simulated values, a line that says so. It shows the chart as it is now, in the colours of the theme.</p>
    </dialog>
  );
}
