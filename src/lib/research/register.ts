/** Built from the methods themselves, so the register cannot disagree with what the program calculates. */
import { AR_ORDER, HOLT } from '@/lib/analysis/forecast';
import { HDS4, HYDRAULIC_METHODS } from '@/lib/hydraulics/hds4';
import { publishedSuites } from '@/lib/river-training';

export interface EquationEntry { id: string; title: string; equation: string; result: string; unit: string; source: string; usedIn: string[]; /** For the general formulas: the file that calculates it, the test that checks it, and where its fixed numbers come from. */ code?: string; test?: string; numbers?: string }

export const EQUATIONS: EquationEntry[] = (() => {
  const out: EquationEntry[] = [];
  for (const m of HYDRAULIC_METHODS) for (const s of m.steps) {
    const same = out.find((e) => e.equation === s.equation && e.title === s.title);
    if (same) same.usedIn.push(m.title);
    else out.push({ id: `${m.id}:${s.id}`, title: s.title, equation: s.equation, result: s.result.name, unit: s.result.unit === '1' ? 'none' : s.result.unit, source: `${s.source.documentId}, ${s.source.locator}`, usedIn: [m.title] });
  }
  const own = (id: string, title: string, equation: string, result: string, unit: string, source: string, usedIn: string, code: string, test: string, numbers = 'None') => out.push({ id, title, equation, result, unit, source, usedIn: [usedIn], code, test, numbers });
  for (const { method: m } of publishedSuites) for (const s of m.steps) if (s.uses.length) {
    const same = out.find((e) => e.equation === s.equation && e.title === s.title);
    if (same) same.usedIn.push(m.title);
    else out.push({ id: `${m.id}:${s.id}`, title: s.title, equation: s.equation, result: s.result.name, unit: s.result.unit === '1' ? 'none' : s.result.unit, source: `CWC handbook 2012, ${s.source.locator}. Not known to be the professor’s method`, usedIn: [m.title] });
  }
  own('geo', 'Distance on the ellipsoid', 'inverse formula of Vincenty on WGS 84; on a sphere (haversine) only for places almost opposite each other', 'Distance', 'm', 'T. Vincenty, Survey Review 23, 1975, pp. 88–93', 'GIS studio', 'src/lib/geo/geodesy.ts', 'src/test/independent.test.ts', 'WGS 84: a = 6 378 137 m, 1/f = 298.257223563');
  own('geo-area', 'Area on the map', 'planar area on the authalic sphere of WGS 84; sides straight in longitude and latitude, averaged at three Gauss points', 'Area', 'm²', 'Snyder, USGS Professional Paper 1395, 1987, eqs. 3-11 to 3-13', 'GIS studio', 'src/lib/geo/geodesy.ts', 'src/test/independent.test.ts', 'WGS 84');
  own('utm', 'UTM coordinates', 'transverse Mercator projection by the series of Krüger to sixth order, scale 0.9996, false easting 500 000 m', 'Easting and northing', 'm', 'C. F. F. Karney, Journal of Geodesy 85, 2011, eqs. 7 to 36', 'GIS studio, Data studio', 'src/lib/geo/project.ts', 'src/lib/geo/geo.test.ts', 'WGS 84; scale 0.9996 and false easting 500 000 m by definition of UTM');
  own('buffer', 'Buffer', 'union of the ground within a distance, on a transverse Mercator plane; circles as 64-sided polygons', 'Area', 'm²', 'Plane geometry; union by the polygon-clipping library', 'GIS studio', 'src/lib/geo/analyse.ts', 'src/lib/geo/geo.test.ts', '64 sides for a circle, chosen here; the area is 0.16% too small at most');
  own('idw', 'Surface between points', 'z = Σ zᵢ·dᵢ⁻ᵖ / Σ dᵢ⁻ᵖ over all points', 'Value', 'as measured', 'D. Shepard, Proc. 23rd ACM National Conference, 1968, pp. 517–524', 'GIS studio', 'src/lib/geo/analyse.ts', 'src/lib/geo/geo.test.ts', 'The power is chosen by the user');
  own('zones', 'Zones of change', 'neighbouring sections whose change of bed is at least the limit that the user enters', 'Length, volume', 'm, m³', 'The user’s own limit, with its source; volumes by the trapezoidal rule', 'Bathymetric lab', 'src/lib/reach/zones.ts', 'src/lib/reach/zones.test.ts', 'The limit is entered by the user');
  own('change', 'Change between two surveys', 'risen = Σ of trapezoids where the new bed is higher; lowered where it is lower; volumes by trapezoids along the river', 'Area, volume', 'm², m³', 'Plane geometry and the trapezoidal rule', 'Bathymetric lab', 'src/lib/reach/change.ts', 'src/test/independent.test.ts');
  own('depth', 'Navigable depth at a section', 'water level less the highest ground under the channel, at the place across the river where that ground is lowest', 'Depth', 'm', 'Plane geometry. No allowance for bends, squat or waves', 'Navigable depth', 'src/lib/reach/navigation.ts', 'src/test/independent.test.ts');
  own('spur', 'Area that a sketched wall covers', 'flow area without the wall less flow area with the ground raised to its crest', 'Area', 'm²', 'Plane geometry. No flow, scour or strength', 'Design studio, 3D reach', 'src/lib/reach/spur.ts', 'src/test/independent.test.ts');
  own('ridge', 'Trained model', 'change at each lead = c₀ + Σ wⱼ·zⱼ, with w = (ZᵀZ + λnI)⁻¹Zᵀy; z the standardised present values and their differences from earlier ones, on the values or on their logarithms', 'Forecast', 'as measured', 'A. E. Hoerl and R. W. Kennard, Technometrics 12, 1970, pp. 55–67', 'Forecast lab', 'src/lib/analysis/regression.ts', 'src/lib/analysis/regression.test.ts', 'λ from seven values, and the scale, by the validation part');
  own('pulse', 'Pressure pulse', 'a run of readings above a baseline; steepest rise and fall = greatest Δv/Δt within it', 'Peak, rate', 'as measured', 'Description of a series. No pipe or wave model', 'Pressure analysis', 'src/lib/pressure/analysis.ts', 'src/test/independent.test.ts', 'The baseline is chosen by the user');
  own('section', 'Area under a water level', 'A = Σ of trapezoids between survey points', 'Flow area', 'm²', 'Plane geometry', 'Bathymetric lab', 'src/lib/section/geometry.ts', 'src/lib/section/hecras.test.ts', 'None');
  own('load', 'Suspended load', 'Load = C·Q / 1000', 'Load', 'kg/s', 'Unit conversion', 'Sediment', 'src/lib/sediment/load.ts', 'src/lib/core.test.ts', '1000, from mg/L to g/m³ to kg');
  own('d50', 'Grain size at a percentage', 'linear in log(size) between sieves', 'Dₙ', 'mm', 'Interpolation, no extrapolation', 'Sediment', 'src/lib/sediment/gradation.ts', 'src/lib/core.test.ts', 'None');
  own('r', 'Correlation', 'r = Σ(x−x̄)(y−ȳ) / √(Σ(x−x̄)²·Σ(y−ȳ)²)', 'r', 'none', 'Pearson coefficient', 'Telemetry, Data studio', 'src/lib/stats.ts', 'src/lib/core.test.ts', 'None');
  own('exceed', 'Exceedance', 'P = rank / (n + 1), largest value first', 'Share of hours', '%', 'Weibull plotting position', 'Historical analytics', 'src/lib/analysis/history.ts', 'src/lib/analysis/analysis.test.ts', 'None');
  own('lag', 'Delay between two series', 'the shift k that gives the largest r(xₜ, yₜ₊ₖ)', 'Delay', 'h', 'Cross-correlation', 'Historical analytics', 'src/lib/analysis/history.ts', 'src/lib/analysis/analysis.test.ts', 'None');
  own('holt', 'Damped trend forecast', `lₜ = αyₜ + (1−α)(lₜ₋₁ + φbₜ₋₁); bₜ = β(lₜ − lₜ₋₁) + (1−β)φbₜ₋₁; α ${HOLT.level}, β ${HOLT.trend}, φ ${HOLT.damping}`, 'Forecast', 'as measured', 'Holt smoothing with a damped trend. The three constants were chosen here and not fitted.', 'Forecast lab', 'src/lib/analysis/forecast.ts', 'src/lib/analysis/analysis.test.ts', 'Chosen here, or on the training part when the user asks for it');
  own('ar', 'Autoregression of changes', `Δyₜ = c + Σ aᵢ·Δyₜ₋ᵢ, i = 1 to ${AR_ORDER}, by least squares`, 'Forecast', 'as measured', 'Least squares with a small ridge of 0.1% of the mean diagonal', 'Forecast lab', 'src/lib/analysis/forecast.ts', 'src/lib/analysis/analysis.test.ts', 'Order and ridge chosen here');
  own('skill', 'Skill against no change', '1 − MAE / MAE of the last value repeated', 'Skill', 'none', 'Comparison with persistence', 'Forecast lab', 'src/lib/analysis/forecast.ts', 'src/lib/analysis/analysis.test.ts', 'None');
  return out;
})();

export interface SourceEntry { title: string; detail: string; use: string; link?: string; status: 'used' | 'missing' }
export const SOURCES: SourceEntry[] = [
  { title: 'River training works design methodology', detail: 'To be supplied by the supervising professor', use: 'The main research objective. Nothing is calculated without it.', status: 'missing' },
  { title: HDS4.title, detail: `${HDS4.authors}, ${HDS4.edition}`, use: 'Hydraulics calculators and eight verification examples, compared with pictures of the printed pages. A fourth edition (FHWA-NHI-08-090, 2008) has replaced this one.', link: 'https://rosap.ntl.bts.gov/view/dot/49977', status: 'used' },
  { title: 'Handbook for Flood Protection, Anti Erosion & River Training Works', detail: 'Central Water Commission, New Delhi, June 2012', use: 'Two worked examples, spur and bank revetment, that rehearse the design studio. Read as text; the printed pages could not be opened. Not known to be the professor’s method.', link: 'https://www.nwm.gov.in/sites/default/files/waterwiki/8.pdf', status: 'used' },
  { title: 'OpenStreetMap', detail: '© OpenStreetMap contributors, Open Database License', use: 'Background map, and the river centreline traced from it by hand (50 to 100 m accuracy).', link: 'https://www.openstreetmap.org/copyright', status: 'used' },
  { title: 'RFC 7946, The GeoJSON Format', detail: 'IETF, 2016', use: 'Map import and export.', link: 'https://www.rfc-editor.org/rfc/rfc7946', status: 'used' },
];
