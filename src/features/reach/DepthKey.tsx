import { DEPTH_CLASSES } from '@/lib/reach/depthScale';

export default function DepthKey() {
  return (
    <ul aria-label="Water depth in metres" className="type-caption flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-2">
      <li>Depth, m</li>
      {DEPTH_CLASSES.map((c) => <li key={c.label} className="flex items-center gap-1.5"><span aria-hidden className="size-3 border border-line-strong/50" style={{ background: `var(${c.token})` }} />{c.label}</li>)}
    </ul>
  );
}
