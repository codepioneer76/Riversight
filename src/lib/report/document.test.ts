import { describe, expect, it } from 'vitest';
import { ticks, toHtml, toMarkdown, type ReportDocument } from './document';

const doc = (over: Partial<ReportDocument> = {}): ReportDocument => ({ title: 'T', author: '', details: [], blocks: [], ...over });
describe('report document', () => {
  it('shows typed text as text, never as markup', () => {
    const html = toHtml(doc({ title: '<script>alert(1)</script>', blocks: [{ type: 'table', caption: '"x"', head: ['<b>'], rows: [['</td><img src=x onerror=y>']] }, { type: 'figure', caption: '<i>', unit: 'm', xLabels: [[0, '<u>']], series: [{ name: '<s>', points: [[0, 1], [1, 2]] }] }] }));
    expect(html).not.toMatch(/<(script|b|img|i|u|s)[ >]/);
    expect(html).toContain('&lt;script&gt;');
  });
  it('keeps a table in Markdown whole when a cell holds a bar or a new line', () => {
    const row = toMarkdown(doc({ blocks: [{ type: 'table', caption: 'c', head: ['a', 'b'], rows: [['x|y', 'one\ntwo']] }] })).split('\n').find((l) => l.includes('x'))!;
    expect(row).toBe('| x\\|y | one two |');
  });
  it('draws a constant or empty series without NaN', () => {
    const f = (points: Array<[number, number]>) => toHtml(doc({ blocks: [{ type: 'figure', caption: 'c', unit: 'm', xLabels: [], series: [{ name: 's', points }] }] }));
    expect(f([[0, 3], [1, 3]])).not.toContain('NaN');
    expect(f([])).toContain('No values to draw');
  });
  it('uses round ticks', () => { expect(ticks(0, 10)).toEqual([0, 2, 4, 6, 8, 10]); expect(ticks(0.13, 0.41)).toEqual([0.2, 0.3, 0.4]); });
});
