import LinesChart from '@/components/charts/LinesChart';
import { SERIES } from '@/components/charts/theme';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import type { CurveResult } from '@/lib/river-training';
import { showNumber } from './format';

const unitText = (u: string) => (u === '1' ? '' : `, ${u}`);

/** A result that is a list: drawn, and written out in full beside the drawing. */
export default function CurveResultView({ c }: { c: CurveResult }) {
  return (
    <section>
      <h3 className="type-panel text-ink">{c.title}</h3>
      <p className="type-caption text-ink-2"><span className="type-equation">{c.equation}</span>. {c.source.locator}. {c.points.length} values, each one calculated.</p>
      <div className="mt-2 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {c.points.length > 1 ? <LinesChart rows={c.points.map((p) => ({ x: p.x, v: p.y }))} series={[{ key: 'v', name: c.title, color: SERIES[0] }]} unit={c.unit === '1' ? '' : c.unit} decimals={3} dots={c.points.length <= 60} xLabel={`${c.along.name}${unitText(c.along.unit)}`} yLabel={c.title} height={250} /> : <p className="type-body text-ink-2">A single value is not drawn.</p>}
        <div className="max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-label={`Values of ${c.title}`}>
          <Table caption={c.title} columns={[{ label: `${c.along.symbol}${unitText(c.along.unit)}` }, { label: `${c.id}${unitText(c.unit)}`, numeric: true }]}>{c.points.map((p) => <tr key={p.x}><RowHead className="py-1.5">{showNumber(p.x)}</RowHead><Cell numeric className="py-1.5">{showNumber(p.y)}</Cell></tr>)}</Table>
        </div>
      </div>
    </section>
  );
}
