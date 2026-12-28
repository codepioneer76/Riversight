'use client';
import { useState } from 'react';
import { SearchCheck } from 'lucide-react';
import Button from '@/components/ui/Button';
import Pane from '@/components/ui/Pane';
import Status from '@/components/ui/Status';
import { MOST_SLIPS, NOT_TRIED, scrutinise, type MethodDraft, type Scrutiny } from '@/lib/river-training';
import { showNumber } from './format';

/** Questions the examples of a method: what they cover, and which deliberate mistakes they would have let through. */
export default function ScrutinyPanel({ draft }: { draft: MethodDraft }) {
  const [found, setFound] = useState<Scrutiny | 'not-ready' | null>(null);
  return (
    <Pane title="How much do these examples prove?" note="Deliberate mistakes are put into copies of the method" className="mt-6" actions={<Button className="h-8" onClick={() => setFound(scrutinise(draft) ?? 'not-ready')}><SearchCheck size={14} aria-hidden />{found ? 'Check again' : 'Check the examples'}</Button>}>
      <div role="status">
        {found === null ? <p className="type-body max-w-[75ch] text-ink-2">An example can pass although an equation is wrong, when it never uses that equation or allows too much. This check looks for such gaps.</p>
          : found === 'not-ready' ? <p className="type-body text-ink-2">Every example must be complete and reproduced before this check can say anything.</p>
            : <Findings s={found} />}
      </div>
    </Pane>
  );
}

function Findings({ s }: { s: Scrutiny }) {
  const missed = s.slips.filter((x) => !x.caught), untested = s.results.filter((r) => r.cover === 'untested'), n = (c: string) => s.results.filter((r) => r.cover === c).length;
  const clean = !missed.length && !untested.length && !s.fixed.length && !s.unreached.length && !s.idle.length;
  return (
    <div className="type-body max-w-[90ch] space-y-4 text-ink-2">
      <p><Status tone={clean ? 'ok' : 'warn'}>{clean ? 'No gap found' : 'Gaps found'}</Status></p>
      <p>The examples would have caught <strong className="font-semibold text-ink">{s.slips.length - missed.length} of {s.slips.length}</strong> single mistakes{s.possible > MOST_SLIPS ? ` (a sample of ${s.possible} possible ones)` : ''}: a number 5% off, a wrong sign or operation, or a neighbouring symbol. {NOT_TRIED}</p>
      <p>{n('compared')} of {s.results.length} results are compared with a printed answer, {n('carried')} only feed one that is, {n('untested')} are not tested.</p>
      <Gaps title="Not tested by any example" items={untested.map((r) => `${r.id}, ${r.name}`)} />
      <Gaps title="Mistakes that no example would have caught" items={missed.map((x) => `${x.where}: ${x.what}`)} />
      <Gaps title="Suspicious answers" items={s.fixed} />
      <Gaps title="Cases that no example covers" items={s.unreached} />
      <Gaps title="Inputs that change no compared answer" items={s.idle} />
      <Gaps title="Tolerances wider than the last printed digit" note="This is right when the document itself goes on with rounded values. The reason must say so." items={s.wide.map((w) => `${w.id} in “${w.example}”, ${showNumber(Number(w.times.toPrecision(3)))} times. ${w.reason}`)} />
    </div>
  );
}
const SHOWN = 12;
const Gaps = ({ title, note, items }: { title: string; note?: string; items: string[] }) => items.length > 0 && (
  <section><h3 className="type-metric font-semibold text-ink">{title} ({items.length})</h3>{note && <p className="type-caption">{note}</p>}<ul className="mt-1 list-disc space-y-0.5 pl-5">{items.slice(0, SHOWN).map((t) => <li key={t}>{t}</li>)}{items.length > SHOWN && <li>and {items.length - SHOWN} more, listed in the full report</li>}</ul></section>
);
