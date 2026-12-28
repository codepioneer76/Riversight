/**
 * Section geometry against HEC-RAS 6.5 on 61 cross-sections of a real river. HEC-RAS counts the water standing against a vertical
 * wall at each end of a section when it is overtopped, and RIVERSIGHT does not, so that height is added here before comparing.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sectionDischarge } from '@/lib/hydraulics/hds4';
import { elevationAt, sectionProperties, type GroundPoint } from './geometry';

interface Row { level: number; area: number; perimeter: number; width: number; channel: { area: number; perimeter: number; n: number; conveyance: number } }
interface Section { rs: string; bank: [number, number]; points: Array<[number, number]>; hecras: Row[]; ineffective: boolean }
const all = (JSON.parse(readFileSync(new URL('../../test/data/hec-ras-muncie/sections.json', import.meta.url), 'utf8')) as { sections: Section[] }).sections, sections = all.filter((s) => !s.ineffective);
const ground = (s: Section): GroundPoint[] => s.points.map(([distance, elevation]) => ({ distance, elevation }));
const walls = (p: GroundPoint[], level: number) => Math.max(0, level - p[0].elevation) + Math.max(0, level - p[p.length - 1].elevation);
const off = (a: number, b: number) => Math.abs(a / b - 1);

describe('White River at Muncie, compared with HEC-RAS', () => {
  it('covers 45 of 61 sections at ten water levels each', () => { expect(all).toHaveLength(61); expect(sections.flatMap((s) => s.hecras)).toHaveLength(450); });
  it('area, wetted perimeter and width agree to 0.02% at every one of 450 levels', () => {
    let worst = { area: 0, perimeter: 0, width: 0 };
    for (const s of sections) { const p = ground(s); for (const h of s.hecras) { const r = sectionProperties(p, h.level); worst = { area: Math.max(worst.area, off(r.area, h.area)), perimeter: Math.max(worst.perimeter, off(r.wettedPerimeter + walls(p, h.level), h.perimeter)), width: Math.max(worst.width, off(r.topWidth, h.width)) }; } }
    expect(worst.area).toBeLessThan(2e-4); expect(worst.perimeter).toBeLessThan(2e-4); expect(worst.width).toBeLessThan(2e-4);
  });
  it('says when water stands above an end of the section, which is where the perimeters differ', () => {
    for (const s of sections) { const p = ground(s); for (const h of s.hecras) expect(sectionProperties(p, h.level).overflowsSurvey).toBe(walls(p, h.level) > 0); }
  });
  it('conveyance of the main channel by Manning’s equation agrees to 0.1%', () => {
    let worst = 0, n = 0;
    for (const s of sections) {
      const p = ground(s), [a, b] = s.bank, channel = [{ distance: a, elevation: elevationAt(p, a)! }, ...p.filter((q) => q.distance > a && q.distance < b), { distance: b, elevation: elevationAt(p, b)! }];
      for (const h of s.hecras) {
        const r = sectionProperties(channel, h.level);
        // Banks at the very ends of a section carry the wall that HEC-RAS adds.
        const P = r.wettedPerimeter + (a <= p[0].distance ? Math.max(0, h.level - p[0].elevation) : 0) + (b >= p[p.length - 1].distance ? Math.max(0, h.level - p[p.length - 1].elevation) : 0);
        // Metric: Q = A·R^(2/3)·√S / n, then cubic metres to cubic feet. With S = 1 the discharge is the conveyance.
        const A = r.area * 0.3048 ** 2, K = sectionDischarge(A, A / (P * 0.3048), h.channel.n, 1) / 0.3048 ** 3;
        worst = Math.max(worst, off(K, h.channel.conveyance)); n++;
      }
    }
    expect(n).toBe(450);
    expect(worst).toBeLessThan(1e-3);
  });
});
