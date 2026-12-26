'use client';
import { useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import Button from '@/components/ui/Button';
import { addBoard, changeBoard, openBoard, removeBoard, useBoards } from '@/data/boardStore';
import { BOARD_LIMITS, exportBoard, importBoard, type Board } from '@/lib/boards';
import { downloadText, fileName } from '@/lib/download';

const PICK = 'type-td max-w-56 h-9 rounded-control border border-line-strong bg-canvas px-2 text-ink';

/** Switches between the command center and the user's boards, and holds what can be done to a board. */
export default function BoardBar({ board, arranging, onArrange }: { board?: Board; arranging: boolean; onArrange: (on: boolean) => void }) {
  const { list } = useBoards(), file = useRef<HTMLInputElement>(null), [message, setMessage] = useState(''), [asking, setAsking] = useState(false);
  const full = `You can keep ${BOARD_LIMITS.boards} boards. Delete one first.`;
  const add = (name: string, from?: Board) => { if (addBoard(name, from)) { onArrange(!from); setMessage(''); } else setMessage(full); };
  const choose = (v: string) => { setMessage(''); setAsking(false); if (v === 'new') add(`Board ${list.length + 1}`); else if (v === 'file') file.current?.click(); else { openBoard(v); onArrange(false); } };
  const read = async (f?: File) => { if (!f) return; const b = f.size < 1e6 ? importBoard(await f.text(), 'file') : null; if (b) add(b.name, b); else setMessage('This is not a board saved by RIVERSIGHT.'); };
  return (
    <>
      <select aria-label="Board" value={board?.id ?? ''} onChange={(e) => choose(e.target.value)} className={PICK}>
        <option value="">Command center</option>{list.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}<option value="new">New board…</option><option value="file">Board from a file…</option>
      </select>
      <input ref={file} type="file" accept=".json" aria-label="Board file" className="hidden" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} />
      {board && <>
        {arranging && <input key={board.id} aria-label="Board name" maxLength={BOARD_LIMITS.name} defaultValue={board.name} onBlur={(e) => { const name = e.target.value.trim(); if (name) changeBoard(board.id, (b) => ({ ...b, name })); else e.target.value = board.name; }} className={PICK} />}
        <Button aria-pressed={arranging} onClick={() => onArrange(!arranging)}><SlidersHorizontal size={15} aria-hidden />{arranging ? 'Finish arranging' : 'Arrange tiles'}</Button>
        {arranging && <><Button onClick={() => add(`${board.name} copy`, board)}>Copy</Button><Button onClick={() => downloadText(fileName(board.name, 'json'), exportBoard(board), 'application/json')}>Save as file</Button>
          {asking ? <><Button variant="danger" onClick={() => { removeBoard(board.id); onArrange(false); }}>Delete this board</Button><Button onClick={() => setAsking(false)}>Keep it</Button></> : <Button onClick={() => setAsking(true)}>Delete</Button>}</>}
      </>}
      {message && <p role="status" className="type-caption text-ink">{message}</p>}
    </>
  );
}
