import { Layers } from 'lucide-react';
import GlassCard from '@/components/ui/GlassCard';
import StatusBadge from '@/components/ui/StatusBadge';
import { sedimentZones } from '@/data/riverGeoJSON';
import { getRiskColor } from '@/lib/formatters';

const zones = [...sedimentZones].sort((a, b) => b.riskScore - a.riskScore);

export default function HotspotPanel() {
  return (
    <GlassCard padding="lg" hover={false}>
      <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
        <Layers size={18} className="text-accent-amber" aria-hidden /> Sample sediment zones
      </h2>
      <p className="text-sm text-text-secondary mt-1 mb-5">{zones.length} illustrative zones. Scores and rates are fixed sample values with no survey behind them.</p>
      <ul className="divide-y divide-border-glass">
        {zones.map((zone) => (
          <li key={zone.id} className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-x-8 gap-y-2 items-center">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-text-primary">{zone.name}</span>
              <StatusBadge pulse={false} status={zone.severity === 'critical' ? 'critical' : zone.severity === 'low' ? 'safe' : 'warning'} label={zone.severity.charAt(0).toUpperCase() + zone.severity.slice(1)} />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${zone.riskScore}%`, backgroundColor: getRiskColor(zone.riskScore) }} />
              </div>
              <span className="text-sm font-mono text-text-secondary">{zone.riskScore}/100</span>
            </div>
            <span className="text-sm font-mono text-text-secondary md:text-right">{zone.accumulationRate} mm/yr</span>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
