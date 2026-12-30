import type { Db, SqlValue } from './db';
import { REPAIR_DURATIONS, SCHEMA_VERSION } from './schema';

/** Insert order respects foreign keys; deletes run in reverse. */
export const BACKUP_TABLES = [
  'settings',
  'equipment',
  'catalog_declined',
  'exercises',
  'plans',
  'plan_days',
  'plan_exercises',
  'sessions',
  'session_exercises',
  'set_logs',
  'hr_samples',
  'body_metrics',
  'ai_reports',
] as const;

export interface Backup {
  app: 'sport-ai';
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, Record<string, SqlValue>[]>;
}

export async function exportAll(db: Db, now = new Date()): Promise<Backup> {
  const tables: Backup['tables'] = {};
  for (const table of BACKUP_TABLES) {
    tables[table] = await db.getAllAsync<Record<string, SqlValue>>(`SELECT * FROM ${table}`);
  }
  return { app: 'sport-ai', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), tables };
}

function isBackup(value: unknown): value is Backup {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<Backup>;
  return v.app === 'sport-ai' && typeof v.schemaVersion === 'number' && !!v.tables && typeof v.tables === 'object';
}

function isSqlValue(value: unknown): value is SqlValue {
  return value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
}

/**
 * Replaces all local data with a backup. Column names come from the live schema, never from the file,
 * so a crafted backup cannot inject SQL. Runs in one transaction: a bad file leaves the data untouched.
 */
export async function importAll(db: Db, raw: unknown): Promise<Record<string, number>> {
  if (!isBackup(raw)) throw new Error('This is not a Sport AI backup file.');
  if (raw.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This backup comes from a newer app version. Update the app first.');
  }
  const counts: Record<string, number> = {};
  await db.withTransactionAsync(async () => {
    for (const table of [...BACKUP_TABLES].reverse()) await db.runAsync(`DELETE FROM ${table}`);
    for (const table of BACKUP_TABLES) {
      const rows = raw.tables[table];
      counts[table] = 0;
      if (!Array.isArray(rows) || rows.length === 0) continue;
      const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
      const columns = info.map((c) => c.name);
      for (const row of rows) {
        if (!row || typeof row !== 'object') continue;
        const cols = columns.filter((c) => c in row && isSqlValue((row as Record<string, unknown>)[c]));
        if (cols.length === 0) continue;
        const values = cols.map((c) => (row as Record<string, SqlValue>)[c]);
        await db.runAsync(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          values,
        );
        counts[table] += 1;
      }
    }
    if (raw.schemaVersion < 3) await db.runAsync(REPAIR_DURATIONS);
  });
  return counts;
}
