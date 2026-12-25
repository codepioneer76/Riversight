/** Checks on an evenly spaced series. They flag values to look at. They change nothing. */
import { percentile } from '@/lib/stats';

export interface QualityFlag { kind: 'stuck' | 'spike' | 'missing'; from: number; to: number; detail: string }

const median = (v: number[]) => percentile([...v].sort((a, b) => a - b), 0.5);

export interface QualityOptions {
  /** Readings in a row with exactly the same value. */
  stuckRun: number;
  /** How many times the usual step a reading must jump, and come back, to be a spike. */
  spikeFactor: number;
  /** Real sensors for these can read zero for days, as a rain gauge does. */
  zeroIsNormal?: boolean;
}
export const QUALITY_DEFAULTS: QualityOptions = { stuckRun: 6, spikeFactor: 8 };

export function checkQuality(rows: Array<{ t: number; v: number }>, step: number, o: QualityOptions): QualityFlag[] {
  const flags: QualityFlag[] = [];
  for (let i = 1; i < rows.length; i++) {
    const gap = Math.round((rows[i].t - rows[i - 1].t) / step) - 1;
    if (gap > 0) flags.push({ kind: 'missing', from: rows[i - 1].t, to: rows[i].t, detail: `${gap} reading${gap === 1 ? '' : 's'} missing` });
  }
  for (let i = 0; i < rows.length;) {
    let j = i + 1;
    while (j < rows.length && rows[j].v === rows[i].v) j++;
    if (j - i >= o.stuckRun && !(o.zeroIsNormal && rows[i].v === 0)) flags.push({ kind: 'stuck', from: rows[i].t, to: rows[j - 1].t, detail: `Exactly ${Number(rows[i].v.toPrecision(6))} for ${j - i} readings` });
    i = j;
  }
  const steps = rows.slice(1).map((r, i) => Math.abs(r.v - rows[i].v));
  const usual = steps.length > 2 ? median(steps) : 0;
  if (usual > 0 && !o.zeroIsNormal) for (let i = 1; i < rows.length - 1; i++) {
    const up = rows[i].v - rows[i - 1].v, down = rows[i].v - rows[i + 1].v;
    if (up * down > 0 && Math.min(Math.abs(up), Math.abs(down)) > o.spikeFactor * usual) flags.push({ kind: 'spike', from: rows[i].t, to: rows[i].t, detail: `Jumps by ${Number(Math.abs(up).toPrecision(3))} and returns; the usual step is ${Number(usual.toPrecision(2))}` });
  }
  return flags.sort((a, b) => a.from - b.from);
}
