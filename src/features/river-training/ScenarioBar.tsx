'use client';
import { useRef, useState } from 'react';
import { Archive, ArchiveRestore, Copy, Download, Plus, Trash2, Upload } from 'lucide-react';
import Button from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import { LIMITS, exportScenario, importScenario, type Scenario } from '@/lib/river-training';
import { downloadText, fileName } from '@/lib/download';
import { scenarioStore } from './scenarioStore';

const MAX_FILE_BYTES = 1_000_000;
const FULL = `You can keep up to ${LIMITS.scenarios} cases. Delete one first.`;

export default function ScenarioBar({ scenarios, active }: { scenarios: Scenario[]; active: Scenario | null }) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const run = (added: boolean) => setMessage(added ? null : FULL);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) return setMessage('This file is too large to be a case.');
    const r = importScenario(await f.text());
    if (r.ok) run(scenarioStore.import(r.scenario));
    else setMessage(r.error);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {scenarios.length > 0 && (
          <SelectField label="Engineering case" className="w-full sm:w-72" value={active?.id ?? ''} onChange={(e) => { setConfirming(null); scenarioStore.select(e.target.value); }}>
            {scenarios.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            {scenarios.some((s) => s.archived) && <optgroup label="Archived">{scenarios.filter((s) => s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>}
          </SelectField>
        )}
        <Button variant={scenarios.length === 0 ? 'primary' : 'secondary'} onClick={() => run(scenarioStore.create())}><Plus size={16} aria-hidden />New case</Button>
        {active && <Button onClick={() => run(scenarioStore.duplicate(active))}><Copy size={16} aria-hidden />Duplicate</Button>}
        {active && <Button onClick={() => downloadText(fileName(active.name, 'json'), exportScenario(active), 'application/json')}><Download size={16} aria-hidden />Export</Button>}
        <Button onClick={() => file.current?.click()}><Upload size={16} aria-hidden />Import</Button>
        {active && <Button onClick={() => scenarioStore.update(active.id, { archived: !active.archived })}>{active.archived ? <><ArchiveRestore size={16} aria-hidden />Bring back</> : <><Archive size={16} aria-hidden />Archive</>}</Button>}
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Case file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        {active && (confirming === active.id ? (
          <>
            <Button variant="danger" onClick={() => { scenarioStore.remove(active.id); setConfirming(null); }}>Delete “{active.name.slice(0, 40)}”</Button>
            <Button onClick={() => setConfirming(null)}>Keep it</Button>
          </>
        ) : <Button variant="danger" onClick={() => setConfirming(active.id)}><Trash2 size={16} aria-hidden />Delete</Button>)}
      </div>
      {message && <p role="alert" className="type-warning text-crit">{message}</p>}
    </div>
  );
}
