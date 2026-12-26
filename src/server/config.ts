import type { StorageState } from '@/lib/api/storageTypes';

/**
 * Storage on the computer that runs this site. It is off until its owner turns it on with two settings,
 * so that a copy running somewhere else never starts collecting data by itself.
 */
export const MIN_TOKEN = 24;
export interface ServerConfig { state: StorageState; folder: string; token: string }

type Sqlite = { DatabaseSync: new (path: string) => Database };
export interface Statement { run: (...p: unknown[]) => { changes: number | bigint; lastInsertRowid: number | bigint }; get: (...p: unknown[]) => Record<string, unknown> | undefined; all: (...p: unknown[]) => Array<Record<string, unknown>> }
export interface Database { exec: (sql: string) => void; prepare: (sql: string) => Statement; close: () => void }

/** SQLite is part of Node.js from version 22.13. Nothing is installed for it. */
export const sqlite = (): Sqlite | null => (process as unknown as { getBuiltinModule?: (id: string) => Sqlite | undefined }).getBuiltinModule?.('node:sqlite') ?? null;

/** Read at every request, so a test or a restart with other settings needs no rebuild. */
export function serverConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const folder = env.RIVERSIGHT_DATA_DIR?.trim() ?? '', token = env.RIVERSIGHT_TOKEN?.trim() ?? '';
  return { folder, token, state: !folder ? 'off' : token.length < MIN_TOKEN ? 'no-token' : !sqlite() ? 'old-node' : 'ready' };
}
