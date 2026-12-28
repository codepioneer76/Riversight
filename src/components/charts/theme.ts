/** Chart styling. SVG attributes accept CSS variables, so charts follow the theme with no re-render. */
export const SERIES = ['var(--rs-series-1)', 'var(--rs-series-2)', 'var(--rs-series-3)'] as const;
export const GRID = 'var(--rs-grid)';
export const REFERENCE = 'var(--rs-ink-2)';
export const AXIS_TICK = { fontSize: 12, fill: 'var(--rs-ink-muted)' };
export const AXIS_LINE = { stroke: 'var(--rs-line-strong)' };
export const AXIS_LABEL = { fontSize: 12, fill: 'var(--rs-ink-2)' };
export const TOOLTIP = {
  contentStyle: {
    background: 'var(--rs-raised)', border: '1px solid var(--rs-line-strong)', borderRadius: 4,
    boxShadow: 'var(--rs-shadow-pop)', fontSize: 13, color: 'var(--rs-ink)', padding: '8px 10px',
  },
  labelStyle: { color: 'var(--rs-ink-2)' },
  itemStyle: { color: 'var(--rs-ink)' },
  cursor: { stroke: 'var(--rs-line-strong)', strokeWidth: 1 },
};

/** The name of a line inside a chart, with a rim in the colour of the page, so that a curve that passes behind it leaves it readable. */
export const LINE_NAME = { fill: REFERENCE, fontSize: 12, stroke: 'var(--rs-surface)', strokeWidth: 4, paintOrder: 'stroke', strokeLinejoin: 'round' } as const;
