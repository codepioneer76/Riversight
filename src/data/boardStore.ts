'use client';
import { useSyncExternalStore } from 'react';
import { BOARD_LIMITS, newTile, placeBefore, readBoards, type Board, type Boards, type Tile, type TileType } from '@/lib/boards';
import { createPersistentStore } from '@/lib/persistentStore';

const INITIAL: Boards = { list: [], open: '' };
const store = createPersistentStore<Boards>('riversight.boards.v1', INITIAL, readBoards);
export const useBoards = () => useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
export const openBoard = (open: string) => store.set((s) => ({ ...s, open }));

/** Adds a board and opens it. False when there is no room. */
export function addBoard(name: string, from?: Board): boolean {
  if (store.getSnapshot().list.length >= BOARD_LIMITS.boards) return false;
  const id = crypto.randomUUID(), tiles = (from?.tiles ?? []).map((t) => ({ ...t, id: crypto.randomUUID() }));
  store.set((s) => ({ list: [...s.list, { id, name: name.trim().slice(0, BOARD_LIMITS.name) || 'New board', tiles }], open: id }));
  return true;
}
export const removeBoard = (id: string) => store.set((s) => ({ list: s.list.filter((b) => b.id !== id), open: s.open === id ? '' : s.open }));
export const changeBoard = (id: string, change: (b: Board) => Board) => store.set((s) => ({ ...s, list: s.list.map((b) => (b.id === id ? change(b) : b)) }));
export const addTile = (id: string, type: TileType) => changeBoard(id, (b) => (b.tiles.length >= BOARD_LIMITS.tiles ? b : { ...b, tiles: [...b.tiles, newTile(type, crypto.randomUUID())] }));
export const changeTile = (id: string, tile: string, change: Partial<Tile>) => changeBoard(id, (b) => ({ ...b, tiles: b.tiles.map((t) => (t.id === tile ? { ...t, ...change } : t)) }));
export const removeTile = (id: string, tile: string) => changeBoard(id, (b) => ({ ...b, tiles: b.tiles.filter((t) => t.id !== tile) }));
export const moveTile = (id: string, tile: string, before: string | null) => changeBoard(id, (b) => ({ ...b, tiles: placeBefore(b.tiles, tile, before) }));
