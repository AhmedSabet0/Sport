import type { ExerciseSession, MuscleSetRow } from '../domain/analysis';
import { normalizeMuscle, type Muscle } from '../domain/types';
import type { Db } from './db';

export interface ExerciseSeries {
  exerciseId: number;
  name: string;
  primaryMuscle: Muscle;
  sessions: ExerciseSession[];
}

/** Every logged set since `sinceMs`, grouped by exercise and then by workout (oldest first). */
export async function getExerciseSeries(db: Db, sinceMs: number): Promise<ExerciseSeries[]> {
  const rows = await db.getAllAsync<{
    exercise_id: number;
    name: string;
    primary_muscle: string;
    session_id: number;
    started_at: number;
    weight: number;
    reps: number;
  }>(
    `SELECT se.exercise_id, x.name, x.primary_muscle, s.id AS session_id, s.started_at, sl.weight, sl.reps
     FROM set_logs sl
     JOIN session_exercises se ON se.id = sl.session_exercise_id
     JOIN sessions s ON s.id = se.session_id
     JOIN exercises x ON x.id = se.exercise_id
     WHERE s.started_at >= ?
     ORDER BY se.exercise_id, s.started_at, s.id, sl.set_index, sl.id`,
    [sinceMs],
  );
  const byExercise = new Map<number, ExerciseSeries>();
  for (const row of rows) {
    let series = byExercise.get(row.exercise_id);
    if (!series) {
      series = {
        exerciseId: row.exercise_id,
        name: row.name,
        primaryMuscle: normalizeMuscle(row.primary_muscle),
        sessions: [],
      };
      byExercise.set(row.exercise_id, series);
    }
    let session = series.sessions.find((s) => s.sessionId === row.session_id);
    if (!session) {
      session = { sessionId: row.session_id, startedAt: row.started_at, sets: [] };
      series.sessions.push(session);
    }
    session.sets.push({ weight: row.weight, reps: row.reps });
  }
  return Array.from(byExercise.values());
}

export async function getMuscleSetRows(db: Db, sinceMs: number): Promise<MuscleSetRow[]> {
  const rows = await db.getAllAsync<{ completed_at: number; primary_muscle: string }>(
    `SELECT sl.completed_at, x.primary_muscle
     FROM set_logs sl
     JOIN session_exercises se ON se.id = sl.session_exercise_id
     JOIN exercises x ON x.id = se.exercise_id
     WHERE sl.completed_at >= ?`,
    [sinceMs],
  );
  return rows.map((r) => ({ completedAt: r.completed_at, primaryMuscle: normalizeMuscle(r.primary_muscle) }));
}

/** Start times of workouts since `sinceMs` that have at least one logged set. */
export async function getSessionStartTimes(db: Db, sinceMs: number): Promise<number[]> {
  const rows = await db.getAllAsync<{ started_at: number }>(
    `SELECT s.started_at FROM sessions s
     WHERE s.started_at >= ?
       AND EXISTS (
         SELECT 1 FROM session_exercises se
         JOIN set_logs sl ON sl.session_exercise_id = se.id
         WHERE se.session_id = s.id
       )
     ORDER BY s.started_at`,
    [sinceMs],
  );
  return rows.map((r) => r.started_at);
}

export async function getDataCounts(db: Db): Promise<Record<string, number>> {
  const row = await db.getFirstAsync<Record<string, number>>(
    `SELECT
       (SELECT COUNT(*) FROM equipment) AS equipment,
       (SELECT COUNT(*) FROM exercises WHERE archived = 0) AS exercises,
       (SELECT COUNT(*) FROM plans) AS plans,
       (SELECT COUNT(*) FROM sessions) AS sessions,
       (SELECT COUNT(*) FROM set_logs) AS sets,
       (SELECT COUNT(*) FROM body_metrics) AS bodyMetrics,
       (SELECT COUNT(*) FROM ai_reports) AS reports`,
  );
  return row ?? {};
}
