import Status, { type Tone } from '@/components/ui/Status';
import type { ActiveMethod } from '@/data/methodStore';
import { summarise, verifyCase, type CaseReport } from '@/lib/river-training';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '@/lib/river-training/selfTest';

const engine = summarise(SELF_TEST_CASES.map((c) => verifyCase(SELF_TEST_METHOD, c)));

/** In the order the work must happen. Every state is read from the program, not typed in. */
export default function Readiness({ active: { method, draft, cases, problems }, reports }: { active: ActiveMethod; reports: CaseReport[] }) {
  const errors = problems.filter((p) => p.level === 'error').length;
  const reference = draft ? draft.reference.title.trim() : method?.reference?.title;
  const steps = draft?.steps.length ?? method?.steps.length ?? 0, n = summarise(reports);
  const stages: Array<[string, Tone, string]> = [
    ['Engine self-check', engine.verified ? 'ok' : 'crit', engine.verified ? 'Passes' : 'Fails'],
    ['Reference document', reference ? 'ok' : 'warn', reference || 'Not supplied'],
    ['Equations', errors ? 'crit' : steps ? 'ok' : 'unavailable', errors ? `${errors} to fix` : `${steps} entered`],
    ['Published examples', cases.length ? 'ok' : 'unavailable', `${cases.length} entered`],
    ['Reproduced', n.verified ? 'ok' : reports.length ? 'crit' : 'unavailable', reports.length ? `${n.passed} of ${reports.length}` : 'Cannot run yet'],
    ['Approved', method?.status === 'approved' ? 'ok' : 'unavailable', method?.status === 'approved' ? 'Yes' : 'No'],
  ];
  return (
    <ol aria-label="Progress towards a verified method" className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
      {stages.map(([label, tone, text]) => <li key={label} className="min-w-0 bg-surface px-3 py-1.5 first:pl-4"><p className="type-caption truncate text-ink-2">{label}</p><Status tone={tone} className="max-w-full"><span className="truncate" title={text}>{text}</span></Status></li>)}
    </ol>
  );
}
