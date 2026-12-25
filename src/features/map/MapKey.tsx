const STATIONS = [
  ['Normal', 'var(--rs-ok)', <circle key="a" cx="8" cy="8" r="3.5" />],
  ['Warning', 'var(--rs-warn)', <path key="b" d="M8 3.6 12.4 11.4H3.6Z" />],
  ['Critical', 'var(--rs-crit)', <rect key="c" x="4.5" y="4.5" width="7" height="7" />],
  ['No rule set', 'var(--rs-info)', <path key="e" d="M8 3.8 12.2 8 8 12.2 3.8 8Z" />],
  ['No reading', 'var(--rs-unavailable)', <rect key="d" x="3.5" y="6.8" width="9" height="2.4" />],
] as const;

export default function MapKey() {
  return (
    <ul className="type-caption flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-1.5 text-ink-2">
      {STATIONS.map(([label, color, shape]) => <li key={label} className="flex items-center gap-1.5"><svg width="16" height="16" aria-hidden fill={color}><circle cx="8" cy="8" r="7" fill="none" stroke={color} strokeWidth="1.5" />{shape}</svg>{label}</li>)}
      <li className="flex items-center gap-1.5"><span aria-hidden className="h-0.5 w-4 bg-series-1" />Centreline, 50 to 100 m accuracy</li>
      <li className="flex items-center gap-1.5"><span aria-hidden className="size-3 border border-dashed border-ink-2" />Sample sediment zone</li>
    </ul>
  );
}
