import type { MethodDraft } from '@/lib/river-training';
import { ExpressionError, namesIn, parseExpression } from '@/lib/river-training/expression';

const names = (text: string, tables: Record<string, number>): string[] => { try { return namesIn(parseExpression(text, tables)); } catch (e) { if (e instanceof ExpressionError) return []; throw e; } };
const BOX = { w: 92, h: 30, dx: 142, dy: 42 };

/** Which value feeds which equation. Read from the expressions, so it cannot disagree with the calculation. */
export default function MethodGraph({ draft, selected, onSelect }: { draft: MethodDraft; selected: string | null; onSelect: (id: string) => void }) {
  const level = new Map<string, number>([...draft.parameters, ...draft.constants].map((p) => [p.id, 0]));
  const links: Array<[string, string]> = [], tables = Object.fromEntries(draft.tables.map((t) => [t.id, t.twoWay ? 2 : 1]));
  for (const s of draft.steps) {
    const uses = [...new Set([s.expression, s.solve?.low ?? '', s.solve?.high ?? ''].flatMap((t) => (t.trim() ? names(t, tables) : [])))].filter((u) => u !== s.id && level.has(u));
    uses.forEach((u) => links.push([u, s.id]));
    if (!level.has(s.id)) level.set(s.id, 1 + Math.max(0, ...uses.map((u) => level.get(u)!)));
  }
  const columns: string[][] = [];
  level.forEach((l, id) => { (columns[l] ??= []).push(id); });
  const at = new Map<string, [number, number]>();
  const rows = Math.max(1, ...columns.filter(Boolean).map((c) => c.length));
  columns.forEach((c, x) => c?.forEach((id, y) => at.set(id, [8 + x * BOX.dx, 8 + (y + (rows - c.length) / 2) * BOX.dy])));
  if (at.size === 0) return <p className="type-body text-ink-2">The links between inputs and equations are drawn here as you add them.</p>;
  const [W, H] = [columns.length * BOX.dx - (BOX.dx - BOX.w) + 16, rows * BOX.dy + 6];
  const steps = new Set(draft.steps.map((s) => s.id));
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Links between inputs and equations">
      <svg width={W} height={H} className="block">
        {links.map(([a, b], i) => { const [x1, y1] = at.get(a)!, [x2, y2] = at.get(b)!, on = selected === a || selected === b; return <path key={i} d={`M${x1 + BOX.w} ${y1 + BOX.h / 2}C${x1 + BOX.w + 28} ${y1 + BOX.h / 2} ${x2 - 28} ${y2 + BOX.h / 2} ${x2} ${y2 + BOX.h / 2}`} fill="none" stroke={on ? 'var(--rs-accent)' : 'var(--rs-line-strong)'} strokeWidth={on ? 2 : 1.25} />; })}
        {[...at].map(([id, [x, y]]) => (
          <g key={id} role="button" tabIndex={0} aria-label={`${steps.has(id) ? 'Result' : draft.constants.some((c) => c.id === id) ? 'Constant' : 'Input'} ${id}`} className="cursor-pointer" onClick={() => onSelect(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id); } }}>
            <rect x={x} y={y} width={BOX.w} height={BOX.h} rx={steps.has(id) ? 4 : 15} fill={steps.has(id) ? 'var(--rs-interactive)' : 'var(--rs-surface)'} stroke={selected === id ? 'var(--rs-accent)' : 'var(--rs-line-strong)'} strokeWidth={selected === id ? 2 : 1} />
            <text x={x + BOX.w / 2} y={y + 20} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--rs-ink)">{id.length > 11 ? `${id.slice(0, 10)}…` : id || '?'}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
