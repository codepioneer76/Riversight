'use client';
import { useState } from 'react';
import Button from '@/components/ui/Button';
import Notice from '@/components/ui/Notice';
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
      <Notice>
        <strong className="text-text-primary">This is rectangle arithmetic, not river engineering.</strong> It checks unit
        conversion, step tracing, iteration and error comparison. Passing says nothing about the river training method.
      </Notice>
      <Button variant="primary" onClick={() => setOutcome(check())}>Run engine check</Button>
      {outcome && (
        <>
          <section><h2 className="font-semibold text-text-primary mb-2">Calculation trace</h2><TraceTable result={outcome.result} /></section>
          <section><h2 className="font-semibold text-text-primary mb-2">Comparison with known answers</h2><VerificationTable reports={outcome.reports} /></section>
        </>
      )}
    </div>
  );
}
