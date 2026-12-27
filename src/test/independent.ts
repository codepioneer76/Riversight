/** Compares the program with the results of independent/recalculate.py. Used by a test and by the verification report. */
import { distance, polygonArea, type LngLat } from '@/lib/geo/geodesy';
import { HYDRAULIC_CASES, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { findCrossings, findPulses, trailingMean } from '@/lib/pressure/analysis';
import { reachChange } from '@/lib/reach/change';
import { bestChannel } from '@/lib/reach/navigation';
import type { Reach } from '@/lib/reach/reach';
import { spurGeometry, type Spur } from '@/lib/reach/spur';
import type { ReachStation } from '@/lib/reach/syntheticReach';
import { findZones } from '@/lib/reach/zones';
import { publishedSuites, runCalculation } from '@/lib/river-training';
import { gradationSummary } from '@/lib/sediment/gradation';
import { loadSeries } from '@/lib/sediment/load';
import data from './data/independent.json';

type Pair = [number, number];
interface Results {
  made_with: Record<string, string>;
  channels: Record<string, Record<string, number>>; handbook: Record<'spur' | 'revetment', Record<string, number>>;
  sections: Array<{ chainage: number; before: Pair[]; after: Pair[] }>;
  change: { points: Array<Record<'chainage' | 'risen' | 'lowered' | 'rise' | 'fall', number>>; risen: number; lowered: number };
  zones: { limit: number; least: number; found: Array<Record<'start' | 'end' | 'sections' | 'volume' | 'worst', number>> };
  navigation: { width: number; level: number; fall: number; depth: number[] };
  spurs: Array<{ bank: 'left' | 'right' } & Record<'index' | 'length' | 'angle' | 'crest' | 'stage' | 'root' | 'projection' | 'covered' | 'open' | 'widthOpen' | 'widthCovered', number>>;
  sediment: { discharge: number[]; concentration: number[]; mean: number; total: number; sizes: number[]; finer: number[]; d: Record<string, number>; uniformity: number; curvature: number };
  forecast: Record<'3' | '14', Record<'chosen' | 'plain' | 'log', { penalty: number; log: boolean; runs: number; mae: number[]; rmse: number[]; still: number[]; stillRmse: number[]; inside?: number; insideHigh?: number; rises: Array<Record<'mae' | 'still' | 'share', number>> }>>;
  geodesy: { lines: number[][]; areas: Array<{ size: number; ring: LngLat[]; area: number; /** The same with corners joined by the shortest way over the ground. */ shortest: number }> };
  pressure: { t: number[]; v: number[]; baseline: number; limits: number[]; pulses: Array<Record<'start' | 'end' | 'peakAt' | 'peak' | 'readings' | 'rise' | 'fall', number> & { cut: boolean }>; crossings: Record<string, number>; trailing: number[] };
}
export const INDEPENDENT = data as unknown as Results;

export interface GroupDifference { group: string; how: string; values: number; /** Largest difference: relative above 1, absolute below. */ worst: number; allowed: number }

/** Relative for numbers above 1, absolute for smaller ones, so that a value near zero does not exaggerate. */
const apart = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));

export function worstDifferences(): GroupDifference[] {
  const I = INDEPENDENT, out: GroupDifference[] = [];
  const group = (name: string, how: string, allowed: number, pairs: Array<[number, number]>) => out.push({ group: name, how, values: pairs.length, worst: Math.max(...pairs.map(([a, b]) => (Number.isFinite(a) ? apart(a, b) : Infinity))), allowed });
  const outputs = (r: ReturnType<typeof runCalculation>, want: Record<string, number>): Array<[number, number]> => Object.entries(want).map(([k, v]) => [r.status === 'completed' ? r.outputs[k]?.value ?? NaN : NaN, v]);

  group('Open-channel hydraulics (HDS-4), every step of eight examples', 'Polygons for the section, Brent’s method for the normal depth, least specific energy for the critical depth. The program stops within 0.1 mm of depth', 2e-4,
    HYDRAULIC_CASES.flatMap((c) => outputs(runCalculation(HYDRAULIC_METHODS.find((m) => m.id === c.methodologyId)!, c.inputs), I.channels[c.id])));
  group('CWC handbook 2012, every step of two examples', 'Written again from the equations, in degrees and cube roots', 1e-12,
    publishedSuites.flatMap((s) => outputs(runCalculation(s.method, s.cases[0].inputs), I.handbook[s.method.id.includes('spur') ? 'spur' : 'revetment'])));

  const section = (p: Pair[]) => p.map(([distance, elevation]) => ({ distance, elevation }));
  const reach = (k: 'before' | 'after') => ({ stations: I.sections.map((s, index) => ({ index, chainage: s.chainage, section: section(s[k]), x: s.chainage, y: 0, nx: 0, ny: -1 }) satisfies ReachStation) }) as unknown as Reach;
  const before = reach('before'), change = reachChange(before, reach('after'));
  group('Change between two surveys', 'Areas gained and lost cut out as polygons (GEOS), volumes by NumPy', 1e-9,
    [[change.risen, I.change.risen], [change.lowered, I.change.lowered], ...I.change.points.flatMap((p, i): Pair[] => (['risen', 'lowered', 'rise', 'fall'] as const).map((k) => [change.points[i][k], p[k]]))]);
  const zones = findZones(change, { change: 'risen', measure: 'mean', limit: I.zones.limit, least: I.zones.least, basis: 'Test' });
  group('Zones of change', 'Runs of sections labelled in an array (SciPy)', 1e-9, zones.length === I.zones.found.length ? I.zones.found.flatMap((z, i): Pair[] => [[zones[i].from, z.start], [zones[i].to, z.end], [zones[i].sections, z.sections], [zones[i].volume, z.volume], [zones[i].worst, z.worst]]) : [[NaN, 0]]);
  group('Navigable depth along a reach', 'The level is raised until a stretch of the wanted width is free', 1e-8,
    I.sections.map((s, i): Pair => [bestChannel(section(s.before), I.navigation.width, I.navigation.level - (I.navigation.fall * (s.chainage - I.sections[0].chainage)) / 1000)?.depth ?? NaN, I.navigation.depth[i]]));
  group('Shape of a spur in a section', 'The wall as a box, cut with the water as polygons (GEOS)', 1e-5, I.spurs.flatMap((s): Pair[] => {
    const wall: Spur = { id: 's', reachId: 'r', name: 'S', bank: s.bank, chainage: I.sections[s.index].chainage, length: s.length, angle: s.angle, crest: s.crest, crestWidth: 1 }, g = spurGeometry(wall, s.stage, before.stations);
    return [[g?.root ?? NaN, s.root], [g?.projection ?? NaN, s.projection], [g?.areaCovered ?? NaN, s.covered], [g?.areaOpen ?? NaN, s.open], [g?.widthOpen ?? NaN, s.widthOpen], [g?.widthCovered ?? NaN, s.widthCovered]];
  }));

  const load = loadSeries(I.sediment.discharge.map((discharge, i) => ({ timestamp: i * 86_400_000, discharge, sedimentConcentration: I.sediment.concentration[i] }))), sieves = gradationSummary(I.sediment.sizes.map((size, i) => ({ size, finer: I.sediment.finer[i] })));
  group('Suspended load and grain sizes', 'Sums and interpolation by NumPy, on base-10 logarithms', 1e-10,
    [[load.reduce((s, l) => s + l.load, 0) / load.length, I.sediment.mean], [load.at(-1)!.cumulative, I.sediment.total], [sieves.uniformity ?? NaN, I.sediment.uniformity], [sieves.curvature ?? NaN, I.sediment.curvature], ...Object.entries(I.sediment.d).map(([p, v]): Pair => [sieves.d[Number(p) as 50] ?? NaN, v])]);

  const P = I.pressure, points = P.t.map((t, i) => ({ t, v: P.v[i] })), pulses = findPulses(points, P.baseline), crossings = findCrossings(points, P.limits.map((value) => ({ name: String(value), value })));
  group('Pressure pulses, crossings and trailing mean', 'Runs labelled in an array (SciPy), slopes and a convolution by NumPy', 1e-10,
    [...(pulses.length === P.pulses.length ? P.pulses.flatMap((p, i): Pair[] => { const q = pulses[i]; return [[q.start, p.start], [q.end, p.end], [q.peakAt, p.peakAt], [q.peak, p.peak], [q.readings, p.readings], [q.steepestRise, p.rise], [q.steepestFall, p.fall], [Number(q.cut), Number(p.cut)]]; }) : [[NaN, 0] as Pair]),
      ...P.limits.map((l): Pair => [crossings.filter((c) => c.limit.value === l).length, P.crossings[l.toFixed(1)]]), ...trailingMean(points, 12).map((v, i): Pair => [v, P.trailing[i]])]);
  // Vincenty's formula is good to half a millimetre, which is much of a short distance and nothing of a long one.
  group('Distances on the map, in metres', 'Geodesics of GeographicLib, through PROJ, from 1 m to 18,000 km', 1e-3, I.geodesy.lines.map(([a, b, c, d, metres]): Pair => [distance([a, b], [c, d]) - metres, 0]));
  group('Areas on the map', 'Sides straight in longitude and latitude, cut into 200 pieces each, then GeographicLib through PROJ; up to 50 km across. The pieces themselves leave 2e-8', 1e-7, I.geodesy.areas.map((p): Pair => [polygonArea(p.ring), p.area]));
  return out;
}
