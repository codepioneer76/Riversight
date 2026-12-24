/**
 * SIMULATED cross-sections: a parabola with reproducible noise. Not survey data.
 * Survey dates are placeholders that identify each sample section.
 */
import type { BathymetryProfile, CrossSectionPoint } from '@/types/bathymetry';
import { hashToUnit } from '@/lib/simulation/seededRandom';
import { summariseSection } from '@/lib/bathymetry';

/** Assumed water-surface elevation for every sample section. Datum undefined. */
export const DEMO_WATER_SURFACE_ELEVATION = 65;

function generateCrossSection(id: string, width: number, shapeDepth: number, asymmetry: number, roughness: number): CrossSectionPoint[] {
  const steps = 40;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const x = (i * width) / steps;
    const s = (x / width) * 2 - 1 + asymmetry * 0.3;
    let depth = shapeDepth * (1 - s * s);
    depth = Math.max(0, depth + (hashToUnit(`${id}:${i}`) - 0.5) * roughness * shapeDepth);
    if (Math.abs(s - 0.2) < 0.15) depth *= 1.15;
    if (Math.abs(s + 0.5) < 0.1 && shapeDepth > 4) depth *= 0.6;
    return {
      distance: Math.round(x * 10) / 10,
      depth: Math.round(depth * 100) / 100,
      elevation: Math.round((DEMO_WATER_SURFACE_ELEVATION - depth) * 100) / 100,
    };
  });
}

function sample(id: string, stationId: string, surveyDate: string, width: number, shapeDepth: number, asymmetry: number, roughness: number): BathymetryProfile {
  const crossSection = generateCrossSection(id, width, shapeDepth, asymmetry, roughness);
  return { id, stationId, surveyDate, crossSection, ...summariseSection(crossSection), remarks: 'Simulated sample section.' };
}

export const mockBathymetryProfiles: BathymetryProfile[] = [
  sample('bath-001', 'STN-001', '2026-01-15', 250, 6.5, -0.1, 0.25),
  sample('bath-002', 'STN-001', '2025-09-20', 280, 8.2, -0.15, 0.3),
  sample('bath-003', 'STN-001', '2025-03-10', 240, 5.8, -0.05, 0.2),
  sample('bath-004', 'STN-002', '2026-01-15', 300, 7.0, 0.1, 0.35),
];
