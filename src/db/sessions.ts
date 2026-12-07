import type { ExerciseSession } from '../domain/analysis';
import { normalizeMuscle, type Muscle, type Session, type SessionExercise, type SetLog } from '../domain/types';
import { placeholders, type Db } from './db';
import { resolvePlannedExercise, type PlannedExerciseRef } from './equipment';
import type { PlanDayDetail } from './plans';

interface SessionRow {
  id: number;
  plan_day_id: number | null;
  name: string;
  started_at: number;
  finished_at: number | null;
  notes: string | null;
}

interface SessionExerciseRow {
  id: number;
  session_id: number;
  exercise_id: number;
  position: number;
  target_sets: number | null;
  target_rep_min: number | null;
  target_rep_max: number | null;
  rest_seconds: number | null;
  notes: string | null;
  exercise_name: string;
  primary_muscle: string;
  equipment_name: string | null;
}

interface SetRow {
  id: number;
  session_exercise_id: number;
  set_index: number;
  weight: number;
  reps: number;
  rpe: number | null;
  completed_at: number;
}

export interface SessionExerciseDetail extends SessionExercise {
  exerciseName: string;
  primaryMuscle: Muscle;
  equipmentName: string | null;
  sets: SetLog[];
}

export interface SessionDetail {
  session: Session;
  exercises: SessionExerciseDetail[];
}

export interface SessionSummary extends Session {
  exerciseCount: number;
  setCount: number;
  volume: number;
}

export interface NewSessionExercise {
  exerciseId: number;
  targetSets?: number | null;
  targetRepMin?: number | null;
  targetRepMax?: number | null;
  restSeconds?: number | null;
  notes?: string | null;
}

function mapSession(row: SessionRow): Session {
  return {
    id: row.id,
    planDayId: row.plan_day_id,
    name: row.name,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    notes: row.notes,
  };
}

function mapSet(row: SetRow): SetLog {
  return {
    id: row.id,
    sessionExerciseId: row.session_exercise_id,
    setIndex: row.set_index,
    weight: row.weight,
    reps: row.reps,
    rpe: row.rpe,
    completedAt: row.completed_at,
  };
}

async function insertSessionExercise(
  db: Db,
  sessionId: number,
  position: number,
  ex: NewSessionExercise,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO session_exercises (session_id, exercise_id, position, target_sets, target_rep_min, target_rep_max, rest_seconds, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sessionId,
      ex.exerciseId,
      position,
      ex.targetSets ?? null,
      ex.targetRepMin ?? null,
      ex.targetRepMax ?? null,
      ex.restSeconds ?? null,
      ex.notes?.trim() ? ex.notes.trim() : null,
    ],
  );
  return result.lastInsertRowId;
}

export async function startSession(
  db: Db,
  input: { name: string; planDayId?: number | null; notes?: string | null; exercises: NewSessionExercise[] },
  now = Date.now(),
): Promise<number> {
  let sessionId = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync('INSERT INTO sessions (plan_day_id, name, started_at, notes) VALUES (?, ?, ?, ?)', [
      input.planDayId ?? null,
      input.name.trim() || 'Workout',
      now,
      input.notes?.trim() ? input.notes.trim() : null,
    ]);
    sessionId = result.lastInsertRowId;
    for (let i = 0; i < input.exercises.length; i++) {
      await insertSessionExercise(db, sessionId, i, input.exercises[i]);
    }
  });
  return sessionId;
}

export function startSessionFromPlanDay(db: Db, day: PlanDayDetail, now = Date.now()): Promise<number> {
  return startSession(
    db,
    {
      name: day.name,
      planDayId: day.id,
      exercises: day.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        targetSets: e.sets,
        targetRepMin: e.repMin,
        targetRepMax: e.repMax,
        restSeconds: e.restSeconds,
        notes: e.notes,
      })),
    },
    now,
  );
}

export interface PlannedWorkoutExercise extends PlannedExerciseRef {
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  notes?: string | null;
}

/** Creates a live workout from an AI or quick-built session, resolving each exercise to the library. */
export async function startPlannedWorkout(
  db: Db,
  input: { name: string; notes?: string | null; exercises: PlannedWorkoutExercise[] },
  now = Date.now(),
): Promise<number> {
  if (input.exercises.length === 0) throw new Error('The workout has no exercises.');
  let sessionId = 0;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync('INSERT INTO sessions (plan_day_id, name, started_at, notes) VALUES (NULL, ?, ?, ?)', [
      input.name.trim() || 'Workout',
      now,
      input.notes?.trim() ? input.notes.trim() : null,
    ]);
    sessionId = result.lastInsertRowId;
    for (let i = 0; i < input.exercises.length; i++) {
      const ex = input.exercises[i];
      const exerciseId = await resolvePlannedExercise(db, ex, now);
      await insertSessionExercise(db, sessionId, i, {
        exerciseId,
        targetSets: ex.sets,
        targetRepMin: Math.min(ex.repMin, ex.repMax),
        targetRepMax: Math.max(ex.repMin, ex.repMax),
        restSeconds: ex.restSeconds,
        notes: ex.notes,
      });
    }
  });
  return sessionId;
}

export async function getActiveSession(db: Db): Promise<Session | null> {
  const row = await db.getFirstAsync<SessionRow>(
    'SELECT * FROM sessions WHERE finished_at IS NULL ORDER BY started_at DESC, id DESC LIMIT 1',
  );
  return row ? mapSession(row) : null;
}

export async function getSessionDetail(db: Db, sessionId: number): Promise<SessionDetail | null> {
  const row = await db.getFirstAsync<SessionRow>('SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!row) return null;
  const exRows = await db.getAllAsync<SessionExerciseRow>(
    `SELECT se.*, x.name AS exercise_name, x.primary_muscle, e.name AS equipment_name
     FROM session_exercises se
     JOIN exercises x ON x.id = se.exercise_id
     LEFT JOIN equipment e ON e.id = x.equipment_id
     WHERE se.session_id = ?
     ORDER BY se.position, se.id`,
    [sessionId],
  );
  const ids = exRows.map((e) => e.id);
  const setRows = ids.length
    ? await db.getAllAsync<SetRow>(
        `SELECT * FROM set_logs WHERE session_exercise_id IN (${placeholders(ids.length)}) ORDER BY set_index, id`,
        ids,
      )
    : [];
  return {
    session: mapSession(row),
    exercises: exRows.map((e) => ({
      id: e.id,
      sessionId: e.session_id,
      exerciseId: e.exercise_id,
      position: e.position,
      targetSets: e.target_sets,
      targetRepMin: e.target_rep_min,
      targetRepMax: e.target_rep_max,
      restSeconds: e.rest_seconds,
      notes: e.notes,
      exerciseName: e.exercise_name,
      primaryMuscle: normalizeMuscle(e.primary_muscle),
      equipmentName: e.equipment_name,
      sets: setRows.filter((s) => s.session_exercise_id === e.id).map(mapSet),
    })),
  };
}

export async function addExerciseToSession(db: Db, sessionId: number, ex: NewSessionExercise): Promise<number> {
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM session_exercises WHERE session_id = ?',
    [sessionId],
  );
  return insertSessionExercise(db, sessionId, row?.next ?? 0, ex);
}

export async function removeSessionExercise(db: Db, sessionExerciseId: number): Promise<void> {
  await db.runAsync('DELETE FROM session_exercises WHERE id = ?', [sessionExerciseId]);
}

export async function logSet(
  db: Db,
  sessionExerciseId: number,
  set: { weight: number; reps: number; rpe?: number | null },
  now = Date.now(),
): Promise<number> {
  if (!(set.reps > 0)) throw new Error('Reps must be at least 1');
  if (!(set.weight >= 0)) throw new Error('Weight cannot be negative');
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(set_index), 0) + 1 AS next FROM set_logs WHERE session_exercise_id = ?',
    [sessionExerciseId],
  );
  const result = await db.runAsync(
    'INSERT INTO set_logs (session_exercise_id, set_index, weight, reps, rpe, completed_at) VALUES (?, ?, ?, ?, ?, ?)',
    [sessionExerciseId, row?.next ?? 1, set.weight, Math.round(set.reps), set.rpe ?? null, now],
  );
  return result.lastInsertRowId;
}

export async function deleteSet(db: Db, setId: number): Promise<void> {
  await db.runAsync('DELETE FROM set_logs WHERE id = ?', [setId]);
}

export async function finishSession(db: Db, sessionId: number, now = Date.now()): Promise<void> {
  await db.runAsync('UPDATE sessions SET finished_at = ? WHERE id = ?', [now, sessionId]);
}

export async function deleteSession(db: Db, sessionId: number): Promise<void> {
  await db.runAsync('DELETE FROM sessions WHERE id = ?', [sessionId]);
}

export async function listSessions(db: Db, limit = 20): Promise<SessionSummary[]> {
  const rows = await db.getAllAsync<SessionRow & { exercise_count: number; set_count: number; volume: number }>(
    `SELECT s.*,
       COUNT(DISTINCT se.id) AS exercise_count,
       COUNT(sl.id) AS set_count,
       COALESCE(SUM(sl.weight * sl.reps), 0) AS volume
     FROM sessions s
     LEFT JOIN session_exercises se ON se.session_id = s.id
     LEFT JOIN set_logs sl ON sl.session_exercise_id = se.id
     GROUP BY s.id
     ORDER BY s.started_at DESC, s.id DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map((r) => ({
    ...mapSession(r),
    exerciseCount: r.exercise_count,
    setCount: r.set_count,
    volume: r.volume,
  }));
}

/**
 * Past sessions for one exercise, most recent first, each with its sets in order.
 * `before` limits to sessions that started earlier (used for PR checks); `excludeSessionId` skips the live session.
 */
export async function getExerciseHistory(
  db: Db,
  exerciseId: number,
  options: { limit?: number; excludeSessionId?: number; before?: number } = {},
): Promise<ExerciseSession[]> {
  const limit = options.limit ?? 10;
  const exclude = options.excludeSessionId ?? -1;
  const before = options.before ?? Number.MAX_SAFE_INTEGER;
  const rows = await db.getAllAsync<{ session_id: number; started_at: number; weight: number; reps: number }>(
    `SELECT s.id AS session_id, s.started_at, sl.weight, sl.reps
     FROM set_logs sl
     JOIN session_exercises se ON se.id = sl.session_exercise_id
     JOIN sessions s ON s.id = se.session_id
     WHERE se.exercise_id = ? AND s.id != ? AND s.started_at < ?
       AND s.id IN (
         SELECT s2.id FROM sessions s2
         JOIN session_exercises se2 ON se2.session_id = s2.id
         JOIN set_logs sl2 ON sl2.session_exercise_id = se2.id
         WHERE se2.exercise_id = ? AND s2.id != ? AND s2.started_at < ?
         GROUP BY s2.id
         ORDER BY s2.started_at DESC
         LIMIT ?
       )
     ORDER BY s.started_at DESC, s.id DESC, sl.set_index ASC, sl.id ASC`,
    [exerciseId, exclude, before, exerciseId, exclude, before, limit],
  );
  const sessions: ExerciseSession[] = [];
  for (const row of rows) {
    let current = sessions[sessions.length - 1];
    if (!current || current.sessionId !== row.session_id) {
      current = { sessionId: row.session_id, startedAt: row.started_at, sets: [] };
      sessions.push(current);
    }
    current.sets.push({ weight: row.weight, reps: row.reps });
  }
  return sessions;
}
