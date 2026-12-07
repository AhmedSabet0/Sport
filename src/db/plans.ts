import { normalizeMuscle, type Muscle, type Plan, type PlanDay, type PlanExercise } from '../domain/types';
import { toBool, type Db } from './db';
import { findOrCreateExercise } from './equipment';

interface PlanRow {
  id: number;
  name: string;
  goal: string | null;
  notes: string | null;
  is_active: number;
  source: string;
  created_at: number;
}

interface PlanDayRow {
  id: number;
  plan_id: number;
  day_index: number;
  name: string;
  focus: string | null;
}

interface PlanExerciseRow {
  id: number;
  plan_day_id: number;
  exercise_id: number;
  position: number;
  sets: number;
  rep_min: number;
  rep_max: number;
  rest_seconds: number;
  notes: string | null;
  exercise_name: string;
  primary_muscle: string;
  equipment_name: string | null;
}

export interface NewPlanExercise {
  exerciseId?: number | null;
  name: string;
  primaryMuscle: Muscle;
  equipmentId: number | null;
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  notes?: string | null;
}

export interface NewPlanDay {
  name: string;
  focus?: string | null;
  exercises: NewPlanExercise[];
}

export interface NewPlan {
  name: string;
  goal?: string | null;
  notes?: string | null;
  source?: string;
  days: NewPlanDay[];
}

export interface PlanExerciseDetail extends PlanExercise {
  exerciseName: string;
  primaryMuscle: Muscle;
  equipmentName: string | null;
}

export interface PlanDayDetail extends PlanDay {
  exercises: PlanExerciseDetail[];
}

export interface PlanDetail extends Plan {
  days: PlanDayDetail[];
}

function mapPlan(row: PlanRow): Plan {
  return {
    id: row.id,
    name: row.name,
    goal: row.goal,
    notes: row.notes,
    isActive: toBool(row.is_active),
    source: row.source,
    createdAt: row.created_at,
  };
}

async function resolveExerciseId(db: Db, ex: NewPlanExercise, now: number): Promise<number> {
  if (ex.exerciseId) {
    const found = await db.getFirstAsync<{ id: number; archived: number }>(
      'SELECT id, archived FROM exercises WHERE id = ?',
      [ex.exerciseId],
    );
    if (found) {
      if (toBool(found.archived)) await db.runAsync('UPDATE exercises SET archived = 0 WHERE id = ?', [found.id]);
      return found.id;
    }
  }
  let equipmentId: number | null = null;
  if (ex.equipmentId) {
    const eq = await db.getFirstAsync<{ id: number }>('SELECT id FROM equipment WHERE id = ?', [ex.equipmentId]);
    equipmentId = eq ? eq.id : null;
  }
  return findOrCreateExercise(db, { name: ex.name, primaryMuscle: ex.primaryMuscle, equipmentId }, now);
}

/** Saves a plan, makes it the only active plan, and returns its id. */
export async function savePlan(db: Db, plan: NewPlan, now = Date.now()): Promise<number> {
  const days = plan.days.filter((d) => d.exercises.length > 0);
  if (days.length === 0) throw new Error('A plan needs at least one day with exercises');
  let planId = 0;
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE plans SET is_active = 0');
    const result = await db.runAsync(
      'INSERT INTO plans (name, goal, notes, is_active, source, created_at) VALUES (?, ?, ?, 1, ?, ?)',
      [plan.name.trim() || 'My plan', plan.goal ?? null, plan.notes ?? null, plan.source ?? 'ai', now],
    );
    planId = result.lastInsertRowId;
    for (let d = 0; d < days.length; d++) {
      const day = days[d];
      const dayResult = await db.runAsync(
        'INSERT INTO plan_days (plan_id, day_index, name, focus) VALUES (?, ?, ?, ?)',
        [planId, d, day.name.trim() || `Day ${d + 1}`, day.focus ?? null],
      );
      for (let p = 0; p < day.exercises.length; p++) {
        const ex = day.exercises[p];
        const exerciseId = await resolveExerciseId(db, ex, now);
        const repMin = Math.min(ex.repMin, ex.repMax);
        const repMax = Math.max(ex.repMin, ex.repMax);
        await db.runAsync(
          `INSERT INTO plan_exercises (plan_day_id, exercise_id, position, sets, rep_min, rep_max, rest_seconds, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [dayResult.lastInsertRowId, exerciseId, p, ex.sets, repMin, repMax, ex.restSeconds, ex.notes ?? null],
        );
      }
    }
  });
  return planId;
}

export async function listPlans(db: Db): Promise<Plan[]> {
  const rows = await db.getAllAsync<PlanRow>('SELECT * FROM plans ORDER BY created_at DESC, id DESC');
  return rows.map(mapPlan);
}

export async function getPlanDetail(db: Db, planId: number): Promise<PlanDetail | null> {
  const row = await db.getFirstAsync<PlanRow>('SELECT * FROM plans WHERE id = ?', [planId]);
  if (!row) return null;
  const dayRows = await db.getAllAsync<PlanDayRow>('SELECT * FROM plan_days WHERE plan_id = ? ORDER BY day_index', [
    planId,
  ]);
  const exRows = await db.getAllAsync<PlanExerciseRow>(
    `SELECT pe.*, x.name AS exercise_name, x.primary_muscle, e.name AS equipment_name
     FROM plan_exercises pe
     JOIN plan_days d ON d.id = pe.plan_day_id
     JOIN exercises x ON x.id = pe.exercise_id
     LEFT JOIN equipment e ON e.id = x.equipment_id
     WHERE d.plan_id = ?
     ORDER BY d.day_index, pe.position`,
    [planId],
  );
  const days: PlanDayDetail[] = dayRows.map((d) => ({
    id: d.id,
    planId: d.plan_id,
    dayIndex: d.day_index,
    name: d.name,
    focus: d.focus,
    exercises: exRows
      .filter((e) => e.plan_day_id === d.id)
      .map((e) => ({
        id: e.id,
        planDayId: e.plan_day_id,
        exerciseId: e.exercise_id,
        position: e.position,
        sets: e.sets,
        repMin: e.rep_min,
        repMax: e.rep_max,
        restSeconds: e.rest_seconds,
        notes: e.notes,
        exerciseName: e.exercise_name,
        primaryMuscle: normalizeMuscle(e.primary_muscle),
        equipmentName: e.equipment_name,
      })),
  }));
  return { ...mapPlan(row), days };
}

export async function getActivePlan(db: Db): Promise<PlanDetail | null> {
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM plans WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1',
  );
  return row ? getPlanDetail(db, row.id) : null;
}

export async function activatePlan(db: Db, planId: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE plans SET is_active = 0');
    await db.runAsync('UPDATE plans SET is_active = 1 WHERE id = ?', [planId]);
  });
}

export async function deletePlan(db: Db, planId: number): Promise<void> {
  await db.runAsync('DELETE FROM plans WHERE id = ?', [planId]);
}

/** The day after the most recently trained day of this plan (wrapping), or the first day. */
export async function getNextPlanDay(db: Db, plan: PlanDetail): Promise<PlanDayDetail | null> {
  if (plan.days.length === 0) return null;
  const row = await db.getFirstAsync<{ day_index: number }>(
    `SELECT d.day_index FROM sessions s
     JOIN plan_days d ON d.id = s.plan_day_id
     WHERE d.plan_id = ?
     ORDER BY s.started_at DESC, s.id DESC LIMIT 1`,
    [plan.id],
  );
  if (!row) return plan.days[0];
  const index = plan.days.findIndex((d) => d.dayIndex === row.day_index);
  return plan.days[(index + 1) % plan.days.length];
}
