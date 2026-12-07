import type { SQLiteDatabase } from 'expo-sqlite';
import { fromExpo } from './db';
import { migrate } from './schema';

export const DATABASE_NAME = 'sport.db';

/** Passed to <SQLiteProvider onInit>: runs once per app launch before any screen renders. */
export async function initDatabase(sqlite: SQLiteDatabase): Promise<void> {
  await sqlite.execAsync('PRAGMA journal_mode = WAL;');
  await migrate(fromExpo(sqlite));
}
