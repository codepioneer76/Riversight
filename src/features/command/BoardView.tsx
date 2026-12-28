'use client';
import { useState } from 'react';
import { SelectField, TextArea, TextField } from '@/components/ui/Field';
import { addTile, changeTile, moveTile, removeTile } from '@/data/boardStore';
import { useModels } from '@/data/modelStore';
import { useTelemetryFrame } from '@/hooks/useTelemetry';
import { BOARD_LIMITS, TILES, type Board, type Tile, type TileType } from '@/lib/boards';
import { SENSOR_METRICS } from '@/lib/constants';
import DockPanel, { type Dock } from './DockPanel';
import TileBody, { useTileName } from './Tiles';

/** A board of the user's own. Every tile follows the clock, the range and the data chosen for the whole application. */
export default function BoardView({ board, arranging }: { board: Board; arranging: boolean }) {
  const [dragged, setDragged] = useState<string | null>(null), dock: Dock = { arranging, dragged, setDragged };
  return (
    <div className="flex-1 bg-surface lg:overflow-y-auto">
      {arranging && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-chrome px-4 py-2.5">
          <label className="type-metric flex min-w-0 max-w-full flex-wrap items-center gap-2 text-ink-2">Add a tile
            <select value="" disabled={board.tiles.length >= BOARD_LIMITS.tiles} onChange={(e) => addTile(board.id, e.target.value as TileType)} className="type-td h-9 min-w-0 max-w-full rounded-control border border-line-strong bg-canvas px-2 text-ink"><option value="">Choose what it shows</option>{Object.entries(TILES).map(([k, v]) => <option key={k} value={k}>{v.label}: {v.detail.toLowerCase()}</option>)}</select></label>
          <p className="type-caption text-ink-2">{board.tiles.length >= BOARD_LIMITS.tiles ? `A board holds ${BOARD_LIMITS.tiles} tiles.` : 'Drag a tile by its title, or use its arrows. Changes are kept as you make them.'}</p>
        </div>)}
      <div className="grid grid-cols-1 gap-px bg-line xl:grid-cols-12">
        {board.tiles.map((t, i) => <TilePanel key={t.id} board={board} tile={t} index={i} dock={dock} />)}
        {board.tiles.length === 0 && <p className="type-body bg-surface p-6 text-ink-2 xl:col-span-12">This board is empty. {arranging ? 'Add the first tile above.' : 'Choose Arrange tiles to add some.'}</p>}
      </div>
    </div>
  );
}

function TilePanel({ board, tile: t, index, dock }: { board: Board; tile: Tile; index: number; dock: Dock }) {
  const { title, note } = useTileName(t), name = t.title.trim() || title, next = board.tiles[index + 2]?.id ?? null, before = board.tiles[index - 1]?.id ?? null;
  return (
    <DockPanel id={t.id} name={`${name}${note ? `, ${note}` : ''}`} dock={dock} first={index === 0} last={index === board.tiles.length - 1} width={t.width} title={name} note={t.title.trim() && title !== t.title.trim() && t.type !== 'text' ? [title, note].filter(Boolean).join(', ') : note} removeWord="Remove"
      onDropBefore={(id) => moveTile(board.id, id, t.id)} onNudge={(by) => moveTile(board.id, t.id, by < 0 ? before : next)} onWidth={(width) => changeTile(board.id, t.id, { width })} onRemove={() => removeTile(board.id, t.id)}>
      {dock.arranging ? <TileSettings boardId={board.id} tile={t} /> : <TileBody tile={t} />}
    </DockPanel>
  );
}

function TileSettings({ boardId, tile: t }: { boardId: string; tile: Tile }) {
  const { allStations } = useTelemetryFrame(), models = useModels(), change = (c: Partial<Tile>) => changeTile(boardId, t.id, c);
  const several = t.type === 'chart' || t.type === 'statistics', slots = t.type === 'value' || t.type === 'events' ? 1 : several ? BOARD_LIMITS.stations : 0;
  const setStation = (i: number, id: string) => { const l = [...t.stations]; if (id) l[i] = id; else l.splice(i, 1); change({ stations: [...new Set(l.filter(Boolean))] }); };
  return (
    <div className="@container p-4"><div className="grid grid-cols-1 gap-3 @sm:grid-cols-2">
      <TextField label="Title, optional" maxLength={BOARD_LIMITS.title} value={t.title} onChange={(e) => change({ title: e.target.value })} />
      {['value', 'chart', 'statistics', 'map'].includes(t.type) && <SelectField label="Measure" value={t.metric ?? ''} onChange={(e) => change({ metric: SENSOR_METRICS.find((m) => m.key === e.target.value)?.key ?? null })}><option value="">The one on the timeline</option>{SENSOR_METRICS.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}</SelectField>}
      {Array.from({ length: Math.min(slots, t.stations.length + 1) }, (_, i) => <SelectField key={i} label={several ? `Station ${i + 1}` : 'Station'} value={t.stations[i] ?? ''} onChange={(e) => setStation(i, e.target.value)}>
        <option value="">{i > 0 ? 'None' : t.type === 'events' ? 'Every station' : 'The one chosen in the application'}</option>{allStations.filter((s) => s.id === t.stations[i] || !t.stations.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</SelectField>)}
      {t.type === 'forecast' && <SelectField label="Model" value={models.some((m) => m.id === t.modelId) ? t.modelId : ''} onChange={(e) => change({ modelId: e.target.value })}><option value="">{models.length ? 'Choose' : 'None trained yet'}</option>{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</SelectField>}
      {t.type === 'text' && <TextArea label="Text" className="@sm:col-span-2" maxLength={BOARD_LIMITS.text} value={t.text} onChange={(e) => change({ text: e.target.value })} />}
    </div></div>
  );
}
