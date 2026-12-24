'use client';
import dynamic from 'next/dynamic';
import GlassCard from '@/components/ui/GlassCard';
import { Map as MapIcon, Loader2 } from 'lucide-react';

const MapContent = dynamic(() => import('./MapContent'), {
  ssr: false,
  loading: () => (
    <div className="h-[400px] rounded-xl bg-bg-secondary flex items-center justify-center">
      <div className="flex items-center gap-2 text-text-secondary">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Loading GIS Map...</span>
      </div>
    </div>
  ),
});

interface RiverMapProps {
  className?: string;
  height?: string;
}

export default function RiverMap({ className, height = '400px' }: RiverMapProps) {
  return (
    <GlassCard className={className} padding="lg" hover={false}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
          <MapIcon size={16} className="text-accent-cyan" />
          River map
        </h2>
        <span className="text-sm text-text-secondary">Illustrative overlays. The river line does not follow the real channel.</span>
      </div>
      <div style={{ height }} className="relative z-0 rounded-xl overflow-hidden border border-border-glass">
        <MapContent />
      </div>
    </GlassCard>
  );
}
