import { describe, expect, it } from 'vitest';
import { BOARD_LIMITS, exportBoard, importBoard, newTile, placeBefore, readBoard, readBoards } from './boards';

describe('boards', () => {
  const board = { id: 'b', name: 'Flood', tiles: [newTile('value', '1'), { ...newTile('chart', '2'), stations: ['a', 'b'], metric: 'lad' as const }, newTile('text', '3')] };
  it('survives saving and reading', () => { expect(readBoard(JSON.parse(JSON.stringify(board)))).toEqual(board); expect(importBoard(exportBoard(board), 'new')).toEqual({ ...board, id: 'new' }); });
  it('drops what it cannot use and keeps the rest', () => {
    const b = readBoard({ id: 'b', name: ' Flood ', tiles: [{ id: '1', type: 'video' }, { id: '2', type: 'value', width: 5, metric: 'salt', stations: ['a', 4, 'b', 'c', 'd'] }, { id: '2', type: 'text' }, null] })!;
    expect(b).toEqual({ id: 'b', name: 'Flood', tiles: [{ ...newTile('value', '2'), stations: ['a', 'b', 'c'] }] });
    expect(readBoard({ id: 'b', name: '  ' })).toBeNull();
    expect(importBoard('{"format":"other"}', 'x')).toBeNull(); expect(importBoard('not json', 'x')).toBeNull();
    expect(readBoards({ list: Array.from({ length: 40 }, (_, i) => ({ id: String(i), name: 'x' })), open: '39' })).toMatchObject({ open: '', list: { length: BOARD_LIMITS.boards } });
  });
  it('moves a tile before another, or to the end', () => {
    const ids = (id: string, before: string | null) => placeBefore(board.tiles, id, before).map((t) => t.id).join('');
    expect([ids('3', '1'), ids('1', '3'), ids('1', null), ids('2', '2'), ids('9', '1')]).toEqual(['312', '213', '231', '123', '123']);
  });
});
