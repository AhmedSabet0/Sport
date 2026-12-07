import type { AiReport } from '../domain/types';
import type { Db } from './db';

interface ReportRow {
  id: number;
  kind: string;
  status: string | null;
  content: string;
  model: string | null;
  created_at: number;
}

function mapReport(row: ReportRow): AiReport {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    content: row.content,
    model: row.model,
    createdAt: row.created_at,
  };
}

export async function saveReport(
  db: Db,
  input: { kind: string; status: string | null; content: unknown; model: string | null },
  now = Date.now(),
): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO ai_reports (kind, status, content, model, created_at) VALUES (?, ?, ?, ?, ?)',
    [input.kind, input.status, JSON.stringify(input.content), input.model, now],
  );
  return result.lastInsertRowId;
}

export async function listReports(db: Db, kind: string, limit = 20): Promise<AiReport[]> {
  const rows = await db.getAllAsync<ReportRow>(
    'SELECT * FROM ai_reports WHERE kind = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [kind, limit],
  );
  return rows.map(mapReport);
}

export async function getLatestReport(db: Db, kind: string): Promise<AiReport | null> {
  const [latest] = await listReports(db, kind, 1);
  return latest ?? null;
}

export async function deleteReport(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM ai_reports WHERE id = ?', [id]);
}
