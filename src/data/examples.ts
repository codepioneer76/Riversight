import type { DatasetKind, Nature } from '@/lib/datasets/dataset';

/** What the program knows about a record that it brings along. A file of the user's own never gets this. */
export interface About { name: string; source: string; nature?: Nature; /** Minutes ahead of UTC in which its dates are written. */ offset?: number; /** EPSG code of its positions. */ crs?: string; datum?: string }
/** Records that were really measured, elsewhere in the world, to try the tools on. Sources and licences: public/examples/README.md. */
export const REAL_EXAMPLES: Partial<Record<DatasetKind, About & { file: string; what: string }>> = {
  'time-series': { file: '/examples/choptank-river-daily-discharge.csv', what: '12 years of daily discharge, USA', name: 'Choptank River, daily discharge', source: 'US Geological Survey gauge 01491000, Greensboro, Maryland, USA. Public domain, from the EGRET package', nature: 'observed', offset: -300 },
  'reach-survey': { file: '/examples/white-river-muncie-sections.csv', what: '61 sections with positions, USA', name: 'White River at Muncie', source: 'Example model of HEC-RAS, US Army Corps of Engineers, from the rashdf repository (MIT). Model geometry, not a hydrographic survey', crs: '32616', datum: 'Not stated in the model' },
};
