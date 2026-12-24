/** Built from the methods themselves, so the register cannot disagree with what the program calculates. */
import { HDS4, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';

export interface EquationEntry { id: string; title: string; equation: string; result: string; unit: string; source: string; usedIn: string[] }

export const EQUATIONS: EquationEntry[] = (() => {
  const out: EquationEntry[] = [];
  for (const m of HYDRAULIC_METHODS) for (const s of m.steps) {
    const same = out.find((e) => e.equation === s.equation && e.title === s.title);
    if (same) same.usedIn.push(m.title);
    else out.push({ id: `${m.id}:${s.id}`, title: s.title, equation: s.equation, result: s.result.name, unit: s.result.unit === '1' ? 'none' : s.result.unit, source: `${s.source.documentId}, ${s.source.locator}`, usedIn: [m.title] });
  }
  const own = (id: string, title: string, equation: string, result: string, unit: string, source: string, usedIn: string) => out.push({ id, title, equation, result, unit, source, usedIn: [usedIn] });
  own('geo', 'Distance on a sphere', 'haversine, mean Earth radius 6 371 008.8 m', 'Distance', 'm', 'Spherical geometry; IUGG mean radius', 'GIS workstation');
  own('section', 'Area under a water level', 'A = Σ of trapezoids between survey points', 'Flow area', 'm²', 'Plane geometry', 'Section lab');
  own('load', 'Suspended load', 'Load = C·Q / 1000', 'Load', 'kg/s', 'Unit conversion', 'Sediment');
  own('d50', 'Grain size at a percentage', 'linear in log(size) between sieves', 'Dₙ', 'mm', 'Interpolation, no extrapolation', 'Sediment');
  own('r', 'Correlation', 'r = Σ(x−x̄)(y−ȳ) / √(Σ(x−x̄)²·Σ(y−ȳ)²)', 'r', 'none', 'Pearson coefficient', 'Telemetry explorer');
  return out;
})();

export interface SourceEntry { title: string; detail: string; use: string; link?: string; status: 'used' | 'missing' }
export const SOURCES: SourceEntry[] = [
  { title: 'River training works design methodology', detail: 'To be supplied by the supervising professor', use: 'The main research objective. Nothing is calculated without it.', status: 'missing' },
  { title: HDS4.title, detail: `${HDS4.authors}, ${HDS4.edition}`, use: 'Hydraulics calculators and four verification examples. Read by automatic text extraction, so check against the printed page. A fourth edition (FHWA-NHI-08-090, 2008) has replaced this one.', link: 'https://rosap.ntl.bts.gov/view/dot/49977', status: 'used' },
  { title: 'OpenStreetMap', detail: '© OpenStreetMap contributors, Open Database License', use: 'Background map, and the river centreline traced from it by hand (50 to 100 m accuracy).', link: 'https://www.openstreetmap.org/copyright', status: 'used' },
  { title: 'RFC 7946, The GeoJSON Format', detail: 'IETF, 2016', use: 'Map import and export.', link: 'https://www.rfc-editor.org/rfc/rfc7946', status: 'used' },
];
