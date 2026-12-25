/**
 * A report as a list of blocks, written out as Markdown or as one HTML page that
 * needs no other file. Colours are for white paper, so they do not follow the theme.
 */
export interface FigureSeries { name: string; points: Array<[number, number]> }
export type Block =
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'notice'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; caption: string; head: string[]; rows: Array<Array<string | number>>; numeric?: number[] }
  | { type: 'figure'; caption: string; unit: string; xLabels: Array<[number, string]>; limit?: { value: number; label: string }; series: FigureSeries[] };
export interface ReportDocument { title: string; author: string; details: Array<[string, string]>; blocks: Block[] }

const PAPER = ['steelblue', 'chocolate', 'seagreen', 'purple', 'dimgray', 'crimson'];
const DASH = ['', '7 4', '2 3', '9 3 2 3', '4 4', '12 4'];
export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Characters that Markdown would act on, so text the user typed is shown as typed. */
const md = (s: string) => s.replace(/([\\`*_[\]<>|#])/g, '\\$1').replace(/\r?\n/g, ' ');

/** Round steps of 1, 2 or 5 that cover the range. */
export function ticks(lo: number, hi: number, count = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].find((m) => m * p >= raw)! * p;
  const out: number[] = [];
  for (let k = Math.ceil(lo / step); k * step <= hi + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)));
  return out;
}

function figure(b: Extract<Block, { type: 'figure' }>): string {
  const W = 700, H = 250, L = 58, R = 12, T = 12, B = 30;
  const all = b.series.flatMap((s) => s.points);
  if (all.length === 0) return '<p>No values to draw.</p>';
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of all) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (b.limit) { y0 = Math.min(y0, b.limit.value); y1 = Math.max(y1, b.limit.value); }
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const pad = (y1 - y0) * 0.05;
  y0 -= pad; y1 += pad;
  const X = (x: number) => (L + ((x - x0) / (x1 - x0 || 1)) * (W - L - R)).toFixed(1), Y = (y: number) => (H - B - ((y - y0) / (y1 - y0)) * (H - T - B)).toFixed(1);
  const parts = [
    ...ticks(y0, y1).map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="gainsboro"/><text x="${L - 6}" y="${Number(Y(v)) + 4}" text-anchor="end">${v}</text>`),
    ...b.xLabels.filter(([x]) => x >= x0 && x <= x1).map(([x, t]) => `<text x="${X(x)}" y="${H - 9}" text-anchor="middle">${escapeHtml(t)}</text>`),
    ...(b.limit ? [`<line x1="${L}" x2="${W - R}" y1="${Y(b.limit.value)}" y2="${Y(b.limit.value)}" stroke="dimgray" stroke-dasharray="6 4"/><text x="${L + 6}" y="${Number(Y(b.limit.value)) - 5}">${escapeHtml(b.limit.label)}</text>`] : []),
    ...b.series.map((s, i) => `<polyline fill="none" stroke="${PAPER[i % PAPER.length]}" stroke-width="1.6" stroke-dasharray="${DASH[i % DASH.length]}" points="${s.points.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}"/>`),
  ];
  const key = b.series.map((s, i) => `<span><svg width="26" height="8" aria-hidden="true"><line x1="0" x2="26" y1="4" y2="4" stroke="${PAPER[i % PAPER.length]}" stroke-width="2" stroke-dasharray="${DASH[i % DASH.length]}"/></svg> ${escapeHtml(s.name)}</span>`).join('');
  return `<figure><figcaption>${escapeHtml(b.caption)}, ${escapeHtml(b.unit)}</figcaption><p class="key">${key}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(b.caption)}">${parts.join('')}</svg></figure>`;
}

function blockHtml(b: Block): string {
  const e = escapeHtml;
  switch (b.type) {
    case 'heading': return `<h2>${e(b.text)}</h2>`;
    case 'text': return b.text.split(/\n{2,}/).map((p) => `<p>${e(p).replace(/\n/g, '<br>')}</p>`).join('');
    case 'notice': return `<p class="notice">${e(b.text)}</p>`;
    case 'list': return `<ul>${b.items.map((i) => `<li>${e(i)}</li>`).join('')}</ul>`;
    case 'table': { const c = (i: number) => (b.numeric?.includes(i) ? ' class="n"' : ''); return `<table><caption>${e(b.caption)}</caption><thead><tr>${b.head.map((h, i) => `<th${c(i)}>${e(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((v, i) => `<td${c(i)}>${e(String(v))}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
    case 'figure': return figure(b);
  }
}

const STYLE = `body{font:15px/1.5 "Segoe UI",system-ui,sans-serif;color:black;background:white;max-width:760px;margin:0 auto;padding:36px 28px}
h1{font-size:26px;line-height:1.2;margin:0 0 4px}h2{font-size:18px;margin:30px 0 8px;break-after:avoid}
p{margin:8px 0}dl{display:grid;grid-template-columns:max-content 1fr;gap:2px 18px;margin:14px 0;font-size:14px}dt{color:dimgray}dd{margin:0}
.notice{border-left:3px solid dimgray;padding:4px 0 4px 12px}
table{border-collapse:collapse;width:100%;margin:12px 0;font-size:13px;font-variant-numeric:tabular-nums}caption,figcaption{text-align:left;font-weight:600;font-size:14px;padding:4px 0}
th,td{text-align:left;vertical-align:top;border-bottom:1px solid gainsboro;padding:5px 10px 5px 0}th{border-bottom-color:dimgray}.n{text-align:right}tr,figure{break-inside:avoid}
figure{margin:14px 0}svg{max-width:100%}figure svg text{font-size:12px;fill:black}.key{display:flex;flex-wrap:wrap;gap:2px 16px;font-size:13px;margin:2px 0}
@page{margin:16mm}@media print{body{padding:0;max-width:none}}`;

export function toHtml(d: ReportDocument): string {
  const e = escapeHtml;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(d.title)}</title><style>${STYLE}</style></head>
<body><h1>${e(d.title)}</h1>${d.author ? `<p>${e(d.author)}</p>` : ''}<dl>${d.details.map(([k, v]) => `<dt>${e(k)}</dt><dd>${e(v)}</dd>`).join('')}</dl>
${d.blocks.map(blockHtml).join('\n')}
</body></html>`;
}

export function toMarkdown(d: ReportDocument): string {
  const block = (b: Block): string => {
    switch (b.type) {
      case 'heading': return `## ${md(b.text)}`;
      case 'text': return b.text.split(/\n{2,}/).map(md).join('\n\n');
      case 'notice': return `> ${md(b.text)}`;
      case 'list': return b.items.map((i) => `- ${md(i)}`).join('\n');
      case 'table': return `**${md(b.caption)}**\n\n| ${b.head.map(md).join(' | ')} |\n|${b.head.map((_, i) => (b.numeric?.includes(i) ? '---:' : '---')).join('|')}|\n${b.rows.map((r) => `| ${r.map((v) => md(String(v))).join(' | ')} |`).join('\n')}`;
      // Markdown cannot draw. The figure's data range is given so nothing is hidden.
      case 'figure': return `**${md(b.caption)}, ${md(b.unit)}** (drawn in the HTML version)\n\n${b.series.filter((s) => s.points.length).map((s) => { const v = s.points.map((p) => p[1]); return `- ${md(s.name)}: ${Math.min(...v)} to ${Math.max(...v)}`; }).join('\n')}`;
    }
  };
  return [`# ${md(d.title)}`, ...(d.author ? [md(d.author)] : []), d.details.map(([k, v]) => `- ${md(k)}: ${md(v)}`).join('\n'), ...d.blocks.map(block)].join('\n\n') + '\n';
}
