/**
 * Published river training calculations that are NOT known to be the professor's methodology. They are a dress
 * rehearsal: a real document with printed answers, taken through the same tools that will take the real one.
 * They stay apart from `registry.ts`, and nothing here counts towards the assignment.
 */
import { compileDraft, emptyDraft, type DraftCase, type DraftConstant, type DraftExpected, type DraftParameter, type DraftStep, type MethodDraft } from './draft';
import type { Unit } from './units';

const READ = 'Read twice from the text of the PDF on 27 December 2026, each time without the other result at hand. The two readings agree. The page numbers were corrected against the table of contents. Nobody has looked at the printed page yet.';
const AT = '2026-12-27T00:00:00.000Z';
/** Recognises a method that came from this document, also after it was changed. */
export const isPublished = (d: Pick<MethodDraft, 'reference'>) => d.reference.title === REFERENCE.title;
const REFERENCE = { title: 'Handbook for Flood Protection, Anti Erosion & River Training Works', authors: 'Central Water Commission, Flood Management Organisation, New Delhi', edition: 'June 2012', year: '2012' };

const input = (id: string, name: string, unit: Unit, locator: string, min = '', max = ''): DraftParameter => ({ key: `p-${id}`, id, name, unit, locator, min, max });
const constant = (id: string, name: string, value: string, unit: Unit, locator: string): DraftConstant => ({ key: `n-${id}`, id, name, value, unit, locator });
const step = (id: string, name: string, unit: Unit, locator: string, equation: string, expression: string): DraftStep => ({ key: `s-${id}`, id, name, unit, locator, equation, expression, solve: null });
const answer = (id: string, value: string, unit: Unit, tolerance: string, reason: string, relative = false): DraftExpected => ({ id, value, unit, tolerance, relative, reason });

const PRINTED = 'Printed to two decimals.';
/** The handbook goes on with rounded values, so its later answers carry that rounding. */
const FROM_K = 'The handbook goes on with K = 0.447, cut off after three decimals. That alone changes the weight by 0.12 %.';
const FROM_F = 'The handbook goes on with f = 0.96, rounded from 0.9640. That alone changes the depth by 0.14 %.';

const shared = (page: string) => ({
  parameters: [
    input('Q', 'Design discharge', 'm³/s', page, '0'),
    input('V', 'Velocity of flow', 'm/s', page, '0'),
    input('HFL', 'Design high flood level', 'm', page),
    input('LWL', 'Low water level', 'm', page),
    input('d', 'Mean diameter of the bed material', 'mm', '§4.9.4, Eq. 7', '0'),
    input('theta', 'Angle of the sloping bank', '°', '§4.5.1', '0', '90'),
    input('phi', 'Angle of repose of the protection material', '°', '§4.5.1', '0', '90'),
    input('Ss', 'Specific gravity of the stones', '1', '§4.5.1', '1'),
    input('t1', 'Thickness of one layer, as adopted by the designer', 'm', `${page}. The value 0.3 m is used there without a rule`, '0'),
  ],
  constants: [
    constant('g', 'Acceleration due to gravity', '9.81', 'm/s²', page),
    constant('layers', 'Layers of pitching', '2', '1', `§4.5.3 and ${page}`),
  ],
  before: [
    step('f', 'Silt factor', '1', '§4.9.4, Eq. 7', 'f = 1.76 d^(1/2)', '1.76*sqrt(d)'),
    step('K', 'Factor for the slope of the bank', '1', '§4.5.1', 'K = [1 − sin²θ / sin²Φ]^(1/2)', 'sqrt(1 - sin(theta*pi/180)^2 / sin(phi*pi/180)^2)'),
    step('W', 'Weight of a stone', 'kg', '§4.5.1, Eq. 1', 'W = 0.02323 Ss V⁶ / (K (Ss − 1)³)', '0.02323*Ss*V^6 / (K*(Ss - 1)^3)'),
    step('Ds', 'Size of a stone', 'm', '§4.5.2, Eq. 2', 'Ds = 0.124 (W / Ss)^(1/3)', '0.124*(W/Ss)^(1/3)'),
    step('t', 'Least thickness of the pitching, against uplift', 'm', '§4.5.3, Eq. 3', 't = V² / (2g (Ss − 1))', 'V^2 / (2*g*(Ss - 1))'),
    step('T', 'Thickness of the pitching, as adopted', 'm', page, 'T = 2 × 0.3', 'layers*t1'),
    step('D', 'Depth of scour below the high flood level', 'm', '§4.9.4, Eq. 6.1', 'D = 0.473 (Q / f)^(1/3)', '0.473*(Q/f)^(1/3)'),
  ],
  conditions: [
    { key: 'k-t', title: 'The pitching is thicker than the least thickness', locator: '§4.5.3', expression: 'T >= t', severity: 'warn' as const },
    { key: 'k-d', title: 'One layer is thicker than the stone size', locator: '§4.5.2 and §4.5.3', expression: 't1 >= Ds', severity: 'warn' as const },
    { key: 'k-l', title: 'The flood level is above the low water level', locator: `${page}, from the meaning of the two levels`, expression: 'HFL > LWL', severity: 'stop' as const },
  ],
  assumptions: [
    { key: 'a-1', text: 'Discharge, levels, velocity and grain size in the example are assumed by the handbook, not measured.', locator: page },
    { key: 'a-2', text: 'Equation 6.1 is the general case. For some rivers, such as braided ones, the handbook uses Equation 6.2 with the discharge for each metre of width.', locator: '§4.9.4' },
    { key: 'a-3', text: 'UNCLEAR: Equation 3 is typed as “V2/2g (Ss-1)”. Only division by (Ss − 1) gives the printed 0.28 m, so it is read that way. Multiplying would give 0.76 m.', locator: `§4.5.3 and ${page}` },
  ],
  given: { Q: { value: '20000', unit: 'm³/s' }, V: { value: '3', unit: 'm/s' }, HFL: { value: '100', unit: 'm' }, LWL: { value: '96', unit: 'm' }, d: { value: '0.3', unit: 'mm' }, theta: { value: '26.56', unit: '°' }, phi: { value: '30', unit: '°' }, Ss: { value: '2.65', unit: '1' }, t1: { value: '0.3', unit: 'm' } } satisfies DraftCase['inputs'],
  answers: [
    answer('f', '0.96', '1', '0.005', PRINTED),
    answer('K', '0.447', '1', '0.001', 'Printed to three decimals, cut off and not rounded.'),
    answer('W', '22.349', 'kg', '0.15', FROM_K, true),
    answer('Ds', '0.25', 'm', '0.005', PRINTED),
    answer('t', '0.28', 'm', '0.005', PRINTED),
    answer('T', '0.60', 'm', '0.005', PRINTED),
    answer('D', '13.015', 'm', '0.15', FROM_F, true),
  ],
});

export function cwcRevetment(id = 'cwc-2012-revetment'): MethodDraft {
  const page = '§4.6, p. 43', s = shared(page);
  return {
    ...emptyDraft(id, 'CWC 2012: bank revetment with launching apron', AT), version: '1.0.0', reference: { ...REFERENCE },
    parameters: s.parameters, constants: s.constants, conditions: s.conditions, assumptions: s.assumptions,
    steps: [
      ...s.before,
      step('Dmax', 'Greatest depth of scour below the high flood level', 'm', '§4.9.4', 'Dmax = 1.5 D', '1.5*D'),
      step('A', 'Width of the launching apron', 'm', page, 'A = 1.5 [Dmax − (HFL − LWL)]', '1.5*(Dmax - (HFL - LWL))'),
      step('Ta', 'Thickness of the launching apron', 'm', '§4.9.4', 'Ta = 1.5 T', '1.5*T'),
    ],
    cases: [{
      key: 'c-1', title: 'Design of bank revetment: an illustration', locator: '§4.6, p. 43', inputs: { ...s.given },
      expected: [...s.answers, answer('Dmax', '19.523', 'm', '0.15', FROM_F, true), answer('A', '23.285', 'm', '0.2', 'Follows from D, whose rounding weighs more after 4 m are taken away.', true), answer('Ta', '0.900', 'm', '0.0005', 'Printed to three decimals.')],
      notes: `${READ} Not compared: the handbook then adopts 16 crates of 1.5 m, 24.000 m in all. It prints no rule for choosing the number.`,
    }],
  };
}

export function cwcSpur(id = 'cwc-2012-boulder-spur'): MethodDraft {
  const page = '§5.7, p. 57–58', s = shared(page);
  return {
    ...emptyDraft(id, 'CWC 2012: boulder spur with launching apron', AT), version: '1.0.0', reference: { ...REFERENCE },
    parameters: [...s.parameters, input('kn', 'Scour factor at the nose, chosen between 2.0 and 2.5', '1', page, '2', '2.5')],
    constants: s.constants, conditions: s.conditions,
    assumptions: [...s.assumptions, { key: 'a-4', text: 'UNCLEAR: §5.6.1 gives the width of the apron at the nose as 2 to 2.5 times the depth of scour below low water. The worked example applies 2 to the scour depth and then 1.5 to the width. The example is followed here.', locator: '§5.6.1, p. 56 against §5.7, p. 57–58' }],
    steps: [
      ...s.before,
      step('Dn', 'Scour below flood level at the nose', 'm', page, 'Dmax = (2.0–2.5) D', 'kn*D'),
      step('Dt', 'Scour below flood level from nose to shank, and the first 30 to 60 m upstream', 'm', page, 'D′max = 1.5 D', '1.5*D'),
      step('Du', 'Scour below flood level in the next 30 to 60 m upstream', 'm', page, 'D″max = 1.0 D', '1.0*D'),
      step('Dd', 'Scour below flood level from nose to shank, and the first 15 to 30 m downstream', 'm', page, 'D‴max = 1.0 D', '1.0*D'),
      step('An', 'Width of the apron at the nose', 'm', page, '1.5 [Dmax − (HFL − LWL)]', '1.5*(Dn - (HFL - LWL))'),
      step('At', 'Width of the apron from nose to shank', 'm', page, '1.5 [D′max − (HFL − LWL)]', '1.5*(Dt - (HFL - LWL))'),
      step('Au', 'Width of the apron in the next 30 to 60 m upstream', 'm', page, '1.0 [D″max − (HFL − LWL)]', '1.0*(Du - (HFL - LWL))'),
      step('Ad', 'Width of the apron in the first 15 to 30 m downstream', 'm', page, '1.0 [D‴max − (HFL − LWL)]', '1.0*(Dd - (HFL - LWL))'),
      step('Ta', 'Thickness of the launching apron', 'm', page, 'Ta = 1.5 T', '1.5*T'),
    ],
    cases: [{
      key: 'c-1', title: 'Design of boulder spur: an illustration', locator: '§5.7, p. 57–58', inputs: { ...s.given, kn: { value: '2', unit: '1' } },
      expected: [
        ...s.answers, answer('Dn', '26.030', 'm', '0.15', FROM_F, true), answer('Dt', '19.523', 'm', '0.15', FROM_F, true), answer('Du', '13.015', 'm', '0.15', FROM_F, true), answer('Dd', '13.015', 'm', '0.15', FROM_F, true),
        answer('An', '33.045', 'm', '0.2', 'Follows from D, whose rounding weighs more after 4 m are taken away.', true), answer('At', '23.285', 'm', '0.2', 'Follows from D, whose rounding weighs more after 4 m are taken away.', true),
        answer('Au', '9.015', 'm', '0.25', 'Follows from D, whose rounding weighs more after 4 m are taken away.', true), answer('Ad', '9.015', 'm', '0.25', 'Follows from D, whose rounding weighs more after 4 m are taken away.', true), answer('Ta', '0.900', 'm', '0.0005', 'Printed to three decimals.'),
      ],
      notes: `${READ} Not compared: the handbook adopts 23, 16, 6 and 6 crates of 1.5 m. It prints no rule for the number, and 6 crates (9.000 m) fall 0.015 m short of the calculated 9.015 m.`,
    }],
  };
}

export const PUBLISHED = [cwcSpur, cwcRevetment] as const;
export const PUBLISHED_NOTICE = 'A published method with printed answers. It is not known to be the professor’s methodology, and it does not count as the assignment. The equations were read from the text of the PDF, not from the printed page.';
/** Ready for the verification laboratory. The definitions are fixed, so compiling once is enough. */
export const publishedSuites = PUBLISHED.map((make) => { const c = compileDraft(make()); if (!c.method) throw new Error(`Published method does not compile: ${c.problems.map((p) => `${p.where} ${p.message}`).join(' ')}`); return { method: c.method, cases: c.cases }; });
