import type { ExerciseSession } from '../domain/analysis';
import type { HrSample, SetHeart, SetHeartRecord } from '../domain/heart';
import { clockState, endTime, type ClockInput } from '../domain/sessionClock';
import { normalizeMuscle, type Muscle, type Session, type SessionExercise, type SetLog } from '../domain/types';
import { parseJsonArray, placeholders, toBool, type Db } from './db';
import { resolvePlannedExercise, type PlannedExerciseRef } from './equipment';
import type { PlanDayDetail } from './plans';

interface SessionRow {
  id: number;
  plan_day_id: number | null;
  name: string;
  started_at: number;
  finished_at: number | null;
  last_activity_at: number | null;
  auto_finished: number;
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
  secondary_muscles: string;
  is_compound: number;
  equipment_id: number | null;
  equipment_name: string | null;
  catalog_key: string | null;
  photo_uri: string | null;
}

interface SetRow {
  id: number;
  session_exercise_id: number;
  set_index: number;
  weight: number;
  reps: number;
  rpe: number | null;
  completed_at: number;
  hr_start: number | null;
  hr_peak: number | null;
  hr_drop: number | null;
}

export interface SessionExerciseDetail extends SessionExercise {
  exerciseName: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  isCompound: boolean;
  equipmentId: number | null;
  equipmentName: string | null;
  catalogKey: string | null;
  photoUri: string | null;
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
    lastActivityAt: row.last_activity_at,
    autoFinished: toBool(row.auto_finished),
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
    hrStart: row.hr_start,
    hrPeak: row.hr_peak,
    hrDrop: row.hr_drop,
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
    const result = await db.runAsync('INSERT INTO sessions (plan_day_id, name, started_at, last_activity_at, notes) VALUES (?, ?, ?, ?, ?)', [
      input.planDayId ?? null,
      input.name.trim() || 'Workout',
      now,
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
    const result = await db.runAsync('INSERT INTO sessions (plan_day_id, name, started_at, last_activity_at, notes) VALUES (NULL, ?, ?, ?, ?)', [
      input.name.trim() || 'Workout',
      now,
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
    `SELECT se.*, x.name AS exercise_name, x.primary_muscle, x.secondary_muscles, x.is_compound, x.equipment_id,
       e.name AS equipment_name, e.catalog_key, e.photo_uri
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
      secondaryMuscles: parseJsonArray<string>(e.secondary_muscles).map(normalizeMuscle),
      isCompound: toBool(e.is_compound),
      equipmentId: e.equipment_id,
      equipmentName: e.equipment_name,
      catalogKey: e.catalog_key,
      photoUri: e.photo_uri,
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

/**
 * Replaces an exercise in a workout. Sets already logged stay with the old exercise:
 * then the new one comes right after it and takes over the sets that were left.
 */
export async function swapSessionExercise(db: Db, sessionExerciseId: number, exerciseId: number): Promise<number> {
  let resultId = sessionExerciseId;
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{
      session_id: number;
      position: number;
      target_sets: number | null;
      target_rep_min: number | null;
      target_rep_max: number | null;
      rest_seconds: number | null;
      done: number;
    }>(
      `SELECT se.*, (SELECT COUNT(*) FROM set_logs sl WHERE sl.session_exercise_id = se.id) AS done
       FROM session_exercises se WHERE se.id = ?`,
      [sessionExerciseId],
    );
    if (!row) throw new Error('This exercise is no longer in the workout.');
    if (row.done === 0) {
      await db.runAsync('UPDATE session_exercises SET exercise_id = ?, notes = NULL WHERE id = ?', [exerciseId, sessionExerciseId]);
      return;
    }
    await db.runAsync('UPDATE session_exercises SET target_sets = ? WHERE id = ?', [row.done, sessionExerciseId]);
    await db.runAsync('UPDATE session_exercises SET position = position + 1 WHERE session_id = ? AND position > ?', [
      row.session_id,
      row.position,
    ]);
    resultId = await insertSessionExercise(db, row.session_id, row.position + 1, {
      exerciseId,
      targetSets: Math.max(1, (row.target_sets ?? 3) - row.done),
      targetRepMin: row.target_rep_min,
      targetRepMax: row.target_rep_max,
      restSeconds: row.rest_seconds,
    });
  });
  return resultId;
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
  await db.runAsync(
    `UPDATE sessions SET last_activity_at = ?
     WHERE finished_at IS NULL AND id = (SELECT session_id FROM session_exercises WHERE id = ?)`,
    [now, sessionExerciseId],
  );
  return result.lastInsertRowId;
}

export async function deleteSet(db: Db, setId: number): Promise<void> {
  await db.runAsync('DELETE FROM set_logs WHERE id = ?', [setId]);
}

interface ClockRow {
  id: number;
  name: string;
  started_at: number;
  finished_at: number | null;
  last_activity_at: number | null;
  last_set_at: number | null;
  set_count: number;
}

const CLOCK_SELECT = `
  SELECT s.id, s.name, s.started_at, s.finished_at, s.last_activity_at,
    MAX(sl.completed_at) AS last_set_at, COUNT(sl.id) AS set_count
  FROM sessions s
  LEFT JOIN session_exercises se ON se.session_id = s.id
  LEFT JOIN set_logs sl ON sl.session_exercise_id = se.id`;

function toClock(row: ClockRow): ClockInput {
  return {
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    lastActivityAt: row.last_activity_at,
    lastSetAt: row.last_set_at,
  };
}

/** "I'm still here": keeps an open workout from pausing or ending by itself. */
export async function touchSession(db: Db, sessionId: number, now = Date.now()): Promise<void> {
  await db.runAsync('UPDATE sessions SET last_activity_at = ? WHERE id = ? AND finished_at IS NULL', [now, sessionId]);
}

/** Ends a workout. If it sat idle, the end time is the last set, not the moment you remembered the button. */
export async function finishSession(db: Db, sessionId: number, now = Date.now()): Promise<number> {
  const row = await db.getFirstAsync<ClockRow>(`${CLOCK_SELECT} WHERE s.id = ? GROUP BY s.id`, [sessionId]);
  if (!row) throw new Error('This workout no longer exists.');
  if (row.finished_at !== null) return row.finished_at;
  const end = endTime(toClock(row), now);
  await db.runAsync('UPDATE sessions SET finished_at = ?, auto_finished = 0 WHERE id = ?', [end, sessionId]);
  return end;
}

/** Opens a finished workout again, e.g. when the app ended it but you were only on a long break. */
export async function reopenSession(db: Db, sessionId: number, now = Date.now()): Promise<void> {
  const open = await getActiveSession(db);
  if (open && open.id !== sessionId) throw new Error(`Finish “${open.name}” first.`);
  await db.runAsync('UPDATE sessions SET finished_at = NULL, auto_finished = 0, last_activity_at = ? WHERE id = ?', [now, sessionId]);
}

export interface ClosedSession {
  id: number;
  name: string;
  startedAt: number;
  endedAt: number;
  setCount: number;
  /** Nothing was logged in it, so it was removed instead of saved. */
  removed: boolean;
}

/** Ends every forgotten workout at its last set and drops the ones where nothing was logged. */
export async function closeForgottenSessions(db: Db, now = Date.now()): Promise<ClosedSession[]> {
  const rows = await db.getAllAsync<ClockRow>(`${CLOCK_SELECT} WHERE s.finished_at IS NULL GROUP BY s.id ORDER BY s.started_at`);
  const closed: ClosedSession[] = [];
  for (const row of rows) {
    const clock = toClock(row);
    if (clockState(clock, now) !== 'expired') continue;
    const removed = row.set_count === 0;
    const endedAt = endTime(clock, now);
    if (removed) await db.runAsync('DELETE FROM sessions WHERE id = ?', [row.id]);
    else await db.runAsync('UPDATE sessions SET finished_at = ?, auto_finished = 1 WHERE id = ?', [endedAt, row.id]);
    closed.push({ id: row.id, name: row.name, startedAt: row.started_at, endedAt, setCount: row.set_count, removed });
  }
  return closed;
}

/** The open workout with what the clock and the notifications need. */
export async function getActiveClock(
  db: Db,
): Promise<(ClockInput & { id: number; name: string; setCount: number }) | null> {
  const row = await db.getFirstAsync<ClockRow>(
    `${CLOCK_SELECT} WHERE s.finished_at IS NULL GROUP BY s.id ORDER BY s.started_at DESC, s.id DESC LIMIT 1`,
  );
  return row ? { ...toClock(row), id: row.id, name: row.name, setCount: row.set_count } : null;
}

export async function addHrSamples(db: Db, sessionId: number, samples: HrSample[]): Promise<void> {
  if (samples.length === 0) return;
  await db.runAsync(
    `INSERT INTO hr_samples (session_id, at, bpm) VALUES ${samples.map(() => '(?, ?, ?)').join(', ')}`,
    samples.flatMap((s) => [sessionId, s.at, Math.round(s.bpm)]),
  );
}

export async function getHrSamples(db: Db, sessionId: number): Promise<HrSample[]> {
  return db.getAllAsync<HrSample>('SELECT at, bpm FROM hr_samples WHERE session_id = ? ORDER BY at, id', [sessionId]);
}

export async function saveSetHeart(db: Db, setId: number, heart: SetHeart): Promise<void> {
  await db.runAsync('UPDATE set_logs SET hr_start = ?, hr_peak = ?, hr_drop = ? WHERE id = ?', [
    heart.start,
    heart.peak,
    heart.drop,
    setId,
  ]);
}

/** Pulse around past sets, newest first: what the app learns your normal from. */
export async function getSetHeartHistory(db: Db, options: { limit?: number; excludeSessionId?: number } = {}): Promise<SetHeartRecord[]> {
  const rows = await db.getAllAsync<{ session_id: number; hr_start: number | null; hr_peak: number; hr_drop: number | null }>(
    `SELECT se.session_id, sl.hr_start, sl.hr_peak, sl.hr_drop
     FROM set_logs sl JOIN session_exercises se ON se.id = sl.session_exercise_id
     WHERE sl.hr_peak IS NOT NULL AND se.session_id != ?
     ORDER BY sl.completed_at DESC LIMIT ?`,
    [options.excludeSessionId ?? -1, options.limit ?? 300],
  );
  return rows.map((r) => ({ sessionId: r.session_id, start: r.hr_start, peak: r.hr_peak, drop: r.hr_drop }));
}

/** Pulse of every measured set since `sinceMs`, for the progress analysis. */
export async function getSetHeartsSince(db: Db, sinceMs: number): Promise<{ at: number; peak: number; drop: number | null }[]> {
  return db.getAllAsync('SELECT completed_at AS at, hr_peak AS peak, hr_drop AS "drop" FROM set_logs WHERE hr_peak IS NOT NULL AND completed_at >= ?', [
    sinceMs,
  ]);
}

/** Highest pulse that held for at least two readings in a row, so one bad reading cannot raise your maximum. */
export async function getObservedMaxHr(db: Db): Promise<number | null> {
  const row = await db.getFirstAsync<{ best: number | null }>(
    `SELECT MAX(MIN(a.bpm, b.bpm)) AS best
     FROM hr_samples a JOIN hr_samples b ON b.id = a.id + 1 AND b.session_id = a.session_id AND b.at - a.at < 15000`,
  );
  return row?.best ?? null;
}

/** Raw pulse curves are only needed for a while; what was learned from them stays on the sets. */
export async function pruneHrSamples(db: Db, before: number): Promise<void> {
  await db.runAsync('DELETE FROM hr_samples WHERE at < ?', [before]);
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
