import initSqlJs from 'sql.js';
import type { Db, SqlValue } from '../src/db/db';
import { migrate } from '../src/db/schema';

type Row = Record<string, SqlValue>;

/** In-memory SQLite (sql.js) implementing the same Db interface the app uses with expo-sqlite. */
export async function createRawTestDb(): Promise<Db> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();

  const getAll = async <T>(sql: string, params: SqlValue[] = []): Promise<T[]> => {
    const stmt = raw.prepare(sql);
    try {
      stmt.bind(params);
      const rows: Row[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as Row);
      return rows as T[];
    } finally {
      stmt.free();
    }
  };

  return {
    async execAsync(sql) {
      raw.exec(sql);
    },
    async runAsync(sql, params = []) {
      raw.run(sql, params);
      const changes = raw.getRowsModified();
      const result = raw.exec('SELECT last_insert_rowid()');
      const lastInsertRowId = Number(result[0]?.values[0]?.[0] ?? 0);
      return { lastInsertRowId, changes };
    },
    getAllAsync: getAll,
    async getFirstAsync<T>(sql: string, params: SqlValue[] = []) {
      const rows = await getAll<T>(sql, params);
      return rows[0] ?? null;
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

export async function createTestDb(): Promise<Db> {
  const db = await createRawTestDb();
  await migrate(db);
  return db;
}
