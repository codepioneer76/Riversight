/**
 * Charts as pictures. The picture carries what a reader needs once it has left the program: a title, the names of the
 * lines, where the numbers come from, and in large letters whether they are simulated.
 */
export interface PictureText { title: string; unit: string; source: string; simulated: boolean; /** What the shaded part is. */ band: string; made: string; keys: Array<{ name: string; color: string; dashed: boolean }> }
export interface Found { svg: SVGSVGElement; text: PictureText }

const SVG = 'http://www.w3.org/2000/svg';
/** What the page's style sheet decides, which the copy must carry itself. */
const CARRIED = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-opacity', 'opacity', 'font-size', 'font-weight', 'text-anchor', 'visibility', 'display'] as const;
const words = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The charts on the page, each with the texts around it. */
export function chartsIn(root: ParentNode, now = new Date()): Found[] {
  const seen = new Map<string, number>(), page = root.querySelector('[data-page-source]'), said = words(page?.querySelector('[data-page-text]')), kind = page?.getAttribute('data-page-source');
  return [...root.querySelectorAll<SVGSVGElement>('.recharts-wrapper > svg.recharts-surface, svg[data-picture]')].filter((s) => s.getBoundingClientRect().width >= 200).map((svg) => {
    const pane = svg.closest('section'), about = svg.closest('[data-source]'), label = svg.getAttribute('aria-label')?.split(':')[0];
    const title = svg.closest('[data-chart-title]')?.getAttribute('data-chart-title') || words(pane?.querySelector('h2, h3')) || label || words(root.querySelector('h1')), n = (seen.get(title) ?? 0) + 1;
    seen.set(title, n);
    const charts = pane ? pane.querySelectorAll('.recharts-wrapper > svg.recharts-surface').length : 1;
    // A key in the head of a pane speaks for all its charts, one in the body only for a chart that is alone there.
    const key = pane?.firstElementChild?.querySelector('[data-chart-key]') ?? (charts === 1 ? pane?.querySelector('[data-chart-key]') : null);
    const keys = [...(key?.children ?? [])].map((li) => { const s = getComputedStyle(li.firstElementChild ?? li); return { name: words(li), color: s.borderTopColor, dashed: s.borderTopStyle === 'dashed' }; });
    return { svg, text: { title: n > 1 ? `${title}, ${n}` : title, unit: svg.closest('[data-unit]')?.getAttribute('data-unit') ?? '', source: about?.getAttribute('data-source') || said, simulated: about ? about.getAttribute('data-nature') === 'simulated' : kind === 'simulated', band: svg.closest('[data-band]')?.getAttribute('data-band') ?? '', made: now.toLocaleDateString('en-IN', { dateStyle: 'long' }), keys } };
  });
}

/** Breaks a text into lines of at most `most` letters, at spaces. */
export function wrap(text: string, most: number): string[] {
  const lines: string[] = [];
  for (const w of text.split(' ')) { const last = lines.length - 1; if (last >= 0 && lines[last].length + w.length < most) lines[last] += ` ${w}`; else lines.push(w); }
  return lines;
}

/** One chart as an SVG document that needs nothing else. */
export function toSvg({ svg, text }: Found): { markup: string; width: number; height: number } {
  const box = svg.getBoundingClientRect(), root = getComputedStyle(document.documentElement), css = (n: string, d: string) => root.getPropertyValue(n).trim() || d;
  const ink = css('--rs-ink', '#111'), quiet = css('--rs-ink-2', '#444'), family = getComputedStyle(document.body).fontFamily || 'sans-serif', pad = 20;
  const copy = svg.cloneNode(true) as SVGSVGElement, from = [svg, ...svg.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((e, i) => { const s = getComputedStyle(e), target = to[i] as SVGElement; target.removeAttribute('class'); for (const p of CARRIED) { const v = s.getPropertyValue(p); if (v) target.setAttribute(p, v); } target.removeAttribute('style'); });
  const width = Math.max(420, Math.round(box.width) + 2 * pad), perLine = Math.floor((width - 2 * pad) / 6.2);
  const out = document.createElementNS(SVG, 'svg'), add = (tag: string, a: Record<string, string | number>, content?: string) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (content !== undefined) e.textContent = content; out.append(e); return e; };
  const back = add('rect', { x: 0, y: 0, width: '100%', height: '100%', fill: css('--rs-surface', '#fff') });
  let y = pad + 14;
  const line = (t: string, size: number, fill: string, weight = 400) => { add('text', { x: pad, y, 'font-size': size, fill, 'font-weight': weight, 'font-family': family }, t); y += size + 6; };
  for (const t of wrap(`${text.title}${text.unit && !text.title.includes(text.unit) ? `, ${text.unit}` : ''}`, Math.floor(perLine * 0.75))) line(t, 16, ink, 600);
  if (text.simulated) line('Simulated data. It describes no real river.', 14, css('--rs-simulated', '#7a4ed0'), 600);
  let x = pad;
  for (const k of text.keys) {
    const w = 24 + k.name.length * 6.6 + 18;
    if (x > pad && x + w > width - pad) { x = pad; y += 18; }
    add('line', { x1: x, x2: x + 18, y1: y - 4, y2: y - 4, stroke: k.color, 'stroke-width': 2, ...(k.dashed && { 'stroke-dasharray': '6 4' }) }); add('text', { x: x + 24, y, 'font-size': 12, fill: quiet, 'font-family': family }, k.name); x += w;
  }
  y += text.keys.length ? 12 : -4;
  copy.setAttribute('x', String(pad)); copy.setAttribute('y', String(y)); copy.setAttribute('width', String(box.width)); copy.setAttribute('height', String(box.height)); copy.setAttribute('font-family', family);
  out.append(copy);
  y += box.height + 22;
  if (text.band) line(`Shaded: ${text.band}.`, 12, quiet);
  for (const t of wrap(`Source: ${text.source || 'not stated'}`, perLine)) line(t, 12, quiet);
  line(`Made with RIVERSIGHT 2.0, a student research project, on ${text.made}. Not reviewed.`, 12, quiet);
  const height = Math.round(y + 4);
  for (const [k, v] of Object.entries({ width, height, viewBox: `0 0 ${width} ${height}` })) out.setAttribute(k, String(v));
  back.setAttribute('width', String(width)); back.setAttribute('height', String(height));
  return { markup: new XMLSerializer().serializeToString(out), width, height };
}

/** The same picture as pixels, twice as fine as on the screen. */
export async function toPng(f: Found): Promise<Blob> {
  const { markup, width, height } = toSvg(f), image = new Image(), canvas = document.createElement('canvas');
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  canvas.width = width * 2; canvas.height = height * 2;
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made.'))), 'image/png'));
}
