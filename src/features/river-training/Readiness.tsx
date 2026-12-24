import Status, { type Tone } from '@/components/ui/Status';
import { REFERENCE_CASES, RIVER_TRAINING_METHODOLOGY as m, summarise, verifyCase } from '@/lib/river-training';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '@/lib/river-training/selfTest';

const engine = summarise(SELF_TEST_CASES.map((c) => verifyCase(SELF_TEST_METHOD, c)));
const cases = summarise(REFERENCE_CASES.map((c) => verifyCase(m, c)));
/** In the order the work must happen. Every state is read from the program, not typed in. */
const STAGES: Array<[string, Tone, string]> = [
  ['Calculation engine', engine.verified ? 'ok' : 'crit', engine.verified ? `${engine.passed} of ${SELF_TEST_CASES.length} checks pass` : 'A check fails'],
  ['Reference document', m.reference ? 'ok' : 'warn', m.reference ? m.reference.title : 'Not supplied'],
  ['Equations entered', m.steps.length ? 'ok' : 'unavailable', String(m.steps.length)],
  ['Published examples', REFERENCE_CASES.length ? 'ok' : 'unavailable', String(REFERENCE_CASES.length)],
  ['Examples reproduced', cases.verified ? 'ok' : 'unavailable', cases.verified ? `${cases.passed}` : 'Cannot run yet'],
  ['Reviewed and approved', m.status === 'approved' ? 'ok' : 'unavailable', m.status === 'approved' ? 'Yes' : 'No'],
];

export default function Readiness() {
  return (
    <ol aria-label="Progress towards a verified method" className="grid grid-cols-2 gap-px border-b border-line bg-line md:grid-cols-3 2xl:grid-cols-6">
      {STAGES.map(([label, tone, text]) => <li key={label} className="bg-surface px-4 py-2.5"><p className="type-metric text-ink-2">{label}</p><Status tone={tone} className="mt-0.5 whitespace-normal">{text}</Status></li>)}
    </ol>
  );
}
