'use client';
import { useMemo } from 'react';
import { DEMO_WATER_SURFACE_ELEVATION, mockBathymetryProfiles } from '@/data/mockBathymetry';
import { useDatasets } from '@/data/datasetStore';
import { findStation } from '@/data/mockStations';
import { useReachView } from '@/data/reachStore';
import { syntheticReach } from '@/lib/reach/syntheticReach';
import type { GroundPoint } from '@/lib/section/geometry';

export interface SectionSource { id: string; name: string; group: 'Synthetic reach' | 'Sample sections' | 'Your surveys'; origin: string; points: GroundPoint[]; waterLevel: number }

/** Every cross-section the user can analyse, with where it came from. */
export function useSectionSources(): SectionSource[] {
  const { station, stage } = useReachView();
  const surveys = useDatasets('cross-section');
  return useMemo(() => [
    { id: 'reach', name: `Reach section at ${syntheticReach[station].chainage} m`, group: 'Synthetic reach', origin: 'Synthetic terrain', points: syntheticReach[station].section, waterLevel: stage },
    ...mockBathymetryProfiles.map((p): SectionSource => ({ id: p.id, name: `${findStation(p.stationId)?.name.replace(' Station', '')}, sample ${p.surveyDate}`, group: 'Sample sections', origin: 'Simulated by formula', points: p.crossSection.map(({ distance, elevation }) => ({ distance, elevation })), waterLevel: DEMO_WATER_SURFACE_ELEVATION })),
    ...surveys.map((d): SectionSource => {
      const points = d.rows.map(([distance, elevation]) => ({ distance, elevation }));
      return { id: d.id, name: d.name, group: 'Your surveys', origin: d.source, points, waterLevel: Math.round(Math.min(points[0].elevation, points[points.length - 1].elevation) * 10) / 10 };
    }),
  ], [station, stage, surveys]);
}
export const SOURCE_GROUPS = ['Synthetic reach', 'Sample sections', 'Your surveys'] as const;
