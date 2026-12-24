import { ArrowRight } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import Notice from '@/components/ui/Notice';
import { samplePredictions } from '@/data/mockPredictions';
import { formatNumber } from '@/lib/formatters';
import type { SamplePrediction } from '@/types/prediction';

const LEVELS: Record<SamplePrediction['sampleLevel'], string> = {
  low: 'text-emerald-300 border-emerald-500/30',
  moderate: 'text-amber-300 border-amber-500/30',
  high: 'text-red-300 border-red-500/30',
};

export default function PredictionCards() {
  return (
    <div className="space-y-6">
      <Notice>
        These are fixed sample records. No model has been trained or connected, so no confidence or accuracy is shown.
        Nothing here is a forecast or a recommendation.
      </Notice>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {samplePredictions.map((p) => <Card key={p.id} p={p} />)}
      </div>
    </div>
  );
}

function Card({ p }: { p: SamplePrediction }) {
  return (
    <GlassCard hover={false} className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-semibold text-text-primary">{p.title}</h2>
        <span className={`shrink-0 px-2 py-0.5 rounded-full border text-xs ${LEVELS[p.sampleLevel]}`}>Sample: {p.sampleLevel}</span>
      </div>
      <p className="text-sm text-text-secondary mt-1.5">{p.description}</p>
      <p className="flex flex-wrap items-baseline gap-2.5 mt-5 font-mono text-xl text-text-primary">
        {formatNumber(p.currentValue, 1)}
        <ArrowRight size={16} aria-label="to" className="self-center text-text-tertiary" />
        {formatNumber(p.predictedValue, 1)}
        <span className="text-sm font-sans text-text-secondary">{p.unit} over {p.horizon}</span>
      </p>
      <dl className="mt-5 mb-5 space-y-1.5 text-sm">
        {p.factors.map((f) => (
          <div key={f.name} className="flex justify-between gap-4"><dt className="text-text-secondary">{f.name}</dt><dd className="font-mono text-text-primary">{f.value} {f.unit}</dd></div>
        ))}
      </dl>
      <p className="mt-auto pt-3 border-t border-border-glass text-xs text-text-tertiary">Model: not connected. {p.intendedModel}.</p>
    </GlassCard>
  );
}
