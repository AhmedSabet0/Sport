import type { BodyMetric } from '../domain/types';
import type { Db } from './db';

interface BodyMetricRow {
  id: number;
  date: string;
  weight: number;
  body_fat: number | null;
  waist: number | null;
  created_at: number;
}

function mapBodyMetric(row: BodyMetricRow): BodyMetric {
  return {
    id: row.id,
    date: row.date,
    weight: row.weight,
    bodyFat: row.body_fat,
    waist: row.waist,
    createdAt: row.created_at,
  };
}

export const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** One entry per day: logging the same date again replaces it. */
export async function upsertBodyMetric(
  db: Db,
  input: { date: string; weight: number; bodyFat?: number | null; waist?: number | null },
  now = Date.now(),
): Promise<void> {
  if (!DATE_KEY_RE.test(input.date)) throw new Error('Date must be YYYY-MM-DD');
  if (!(input.weight > 20 && input.weight < 400)) throw new Error('Weight must be between 20 and 400 kg');
  await db.runAsync(
    `INSERT INTO body_metrics (date, weight, body_fat, waist, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET weight = excluded.weight, body_fat = excluded.body_fat, waist = excluded.waist`,
    [input.date, input.weight, input.bodyFat ?? null, input.waist ?? null, now],
  );
}

export async function listBodyMetrics(db: Db, sinceDate?: string): Promise<BodyMetric[]> {
  const rows = sinceDate
    ? await db.getAllAsync<BodyMetricRow>('SELECT * FROM body_metrics WHERE date >= ? ORDER BY date', [sinceDate])
    : await db.getAllAsync<BodyMetricRow>('SELECT * FROM body_metrics ORDER BY date');
  return rows.map(mapBodyMetric);
}

export async function deleteBodyMetric(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM body_metrics WHERE id = ?', [id]);
}
