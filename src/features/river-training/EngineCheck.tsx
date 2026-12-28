'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import { runCalculation, verifyCase } from '@/lib/river-training';
import { SELF_TEST_CASES, SELF_TEST_METHOD } from '@/lib/river-training/selfTest';
import TraceTable from './TraceTable';
import VerificationTable from './VerificationTable';

const check = () => ({
  result: runCalculation(SELF_TEST_METHOD, SELF_TEST_CASES[0].inputs),
  reports: SELF_TEST_CASES.map((c) => verifyCase(SELF_TEST_METHOD, c)),
});

export default function EngineCheck() {
  const [outcome, setOutcome] = useState<ReturnType<typeof check> | null>(null);
  return (
    <div className="space-y-6">
      <p className="type-body max-w-[75ch] text-ink-2">
        <strong className="font-semibold text-ink">This is rectangle arithmetic, not river engineering.</strong> It checks unit
        conversion, step tracing, iteration and error comparison. Passing says nothing about the river training method.
      </p>
      <Button variant="primary" onClick={() => setOutcome(check())}>Run engine check</Button>
      {outcome && (
        <>
          <section><h2 className="type-section mb-2 text-ink">Calculation trace</h2><TraceTable result={outcome.result} /></section>
          <section><h2 className="type-section mb-2 text-ink">Comparison with known answers</h2><VerificationTable reports={outcome.reports} /></section>
        </>
      )}
    </div>
  );
}
