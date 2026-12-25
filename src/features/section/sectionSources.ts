'use client';
import { useMemo } from 'react';
import { DEMO_WATER_SURFACE_ELEVATION, mockBathymetryProfiles } from '@/data/mockBathymetry';
import { useDatasets } from '@/data/datasetStore';
import { findStation } from '@/data/stationStore';
import { useReachView } from '@/data/reachStore';
import type { GroundPoint } from '@/lib/section/geometry';

export interface SectionSource { id: string; name: string; group: 'Reach in use' | 'Sample sections' | 'Your surveys'; origin: string; points: GroundPoint[]; waterLevel: number; /** Height reference, as the user gave it. Empty when not stated. */ datum: string; imported: boolean }

/** Every cross-section the user can analyse, with where it came from. */
export function useSectionSources(): SectionSource[] {
  const { reach, station, stage } = useReachView();
  const surveys = useDatasets('cross-section');
  return useMemo(() => [
    { id: 'reach', name: `${reach.name} at ${reach.stations[station].chainage} m`, group: 'Reach in use', origin: reach.synthetic ? 'Synthetic terrain' : reach.source, points: reach.stations[station].section, waterLevel: stage, datum: reach.datum, imported: !reach.synthetic },
    ...mockBathymetryProfiles.map((p): SectionSource => ({ id: p.id, name: `${findStation(p.stationId)?.name.replace(' Station', '')}, sample ${p.surveyDate}`, group: 'Sample sections', origin: 'Simulated by formula', points: p.crossSection.map(({ distance, elevation }) => ({ distance, elevation })), waterLevel: DEMO_WATER_SURFACE_ELEVATION, datum: 'None. The water surface of the sample is given an invented height', imported: false })),
    ...surveys.map((d): SectionSource => {
      const points = d.rows.map(([distance, elevation]) => ({ distance, elevation }));
      return { id: d.id, name: d.name, group: 'Your surveys', origin: d.source, points, waterLevel: Math.round(Math.min(points[0].elevation, points[points.length - 1].elevation) * 10) / 10, datum: d.datum, imported: true };
    }),
  ], [reach, station, stage, surveys]);
}
export const SOURCE_GROUPS = ['Reach in use', 'Sample sections', 'Your surveys'] as const;
