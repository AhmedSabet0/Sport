import { exportAll, importAll } from '../src/db/backup';
import { listBodyMetrics, upsertBodyMetric } from '../src/db/body';
import type { Db } from '../src/db/db';
import {
  createEquipment,
  createManyEquipment,
  deleteEquipment,
  findOrCreateExercise,
  getEquipment,
  listEquipment,
  listExercises,
} from '../src/db/equipment';
import { activatePlan, getActivePlan, getNextPlanDay, listPlans, savePlan } from '../src/db/plans';
import { getLatestReport, listReports, saveReport } from '../src/db/reports';
import { migrate } from '../src/db/schema';
import {
  addExerciseToSession,
  deleteSession,
  finishSession,
  getActiveSession,
  getExerciseHistory,
  getSessionDetail,
  listSessions,
  logSet,
  startSession,
  startSessionFromPlanDay,
} from '../src/db/sessions';
import { getAiConfig, getProfile, saveAiConfig, saveProfile } from '../src/db/settings';
import { getDataCounts, getExerciseSeries, getMuscleSetRows, getSessionStartTimes } from '../src/db/stats';
import { DEFAULT_AI_CONFIG, DEFAULT_PROFILE } from '../src/domain/types';
import { createRawTestDb, createTestDb } from './sqljsDb';

const DAY = 86400000;
const T0 = new Date(2026, 10, 1, 18, 0).getTime();

let db: Db;
beforeEach(async () => {
  db = await createTestDb();
});

async function seedGym(target: Db) {
  const [rackId, cableId] = await createManyEquipment(target, [
    {
      name: 'Squat Rack',
      category: 'rack',
      muscles: ['quads', 'glutes'],
      source: 'ai',
      exercises: [
        { name: 'Back Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: true },
        { name: 'Bench Press', primaryMuscle: 'chest', isCompound: true },
      ],
    },
    {
      name: 'Cable Station',
      category: 'cable',
      muscles: ['back'],
      source: 'manual',
      exercises: [{ name: 'Lat Pulldown', primaryMuscle: 'back' }],
    },
  ]);
  const exercises = await listExercises(target);
  const id = (name: string) => exercises.find((e) => e.name === name)!.id;
  return { rackId, cableId, squat: id('Back Squat'), bench: id('Bench Press'), pulldown: id('Lat Pulldown') };
}

describe('schema', () => {
  it('migrates once and is idempotent', async () => {
    const raw = await createRawTestDb();
    expect(await migrate(raw)).toBe(1);
    expect(await migrate(raw)).toBe(1);
    const row = await raw.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(1);
    const fk = await raw.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');
    expect(fk?.foreign_keys).toBe(1);
  });
});

describe('settings', () => {
  it('returns defaults, then sanitized saved values', async () => {
    expect(await getProfile(db)).toEqual(DEFAULT_PROFILE);
    expect(await getAiConfig(db)).toEqual(DEFAULT_AI_CONFIG);
    await saveProfile(db, { ...DEFAULT_PROFILE, name: 'Sabet', daysPerWeek: 12, goal: 'strength' });
    const profile = await getProfile(db);
    expect(profile).toMatchObject({ name: 'Sabet', daysPerWeek: 7, goal: 'strength' });
    await saveAiConfig(db, { ...DEFAULT_AI_CONFIG, baseUrl: 'https://proxy.example.com/v1///', textModel: '  ' });
    const config = await getAiConfig(db);
    expect(config.baseUrl).toBe('https://proxy.example.com/v1');
    expect(config.textModel).toBe(DEFAULT_AI_CONFIG.textModel);
  });
});

describe('equipment and exercises', () => {
  it('stores equipment with exercises and counts them', async () => {
    const { rackId } = await seedGym(db);
    const list = await listEquipment(db);
    expect(list).toHaveLength(2);
    const rack = await getEquipment(db, rackId);
    expect(rack).toMatchObject({ name: 'Squat Rack', category: 'rack', muscles: ['quads', 'glutes'], exerciseCount: 2 });
  });

  it('dedupes exercises by name per equipment, case-insensitively', async () => {
    const { rackId, squat, cableId } = await seedGym(db);
    expect(await findOrCreateExercise(db, { name: '  back   SQUAT ', primaryMuscle: 'quads', equipmentId: rackId })).toBe(squat);
    const other = await findOrCreateExercise(db, { name: 'Back Squat', primaryMuscle: 'quads', equipmentId: cableId });
    expect(other).not.toBe(squat);
    const bodyweight = await findOrCreateExercise(db, { name: 'Push-up', primaryMuscle: 'chest', equipmentId: null });
    expect(await findOrCreateExercise(db, { name: 'push-up', primaryMuscle: 'chest', equipmentId: null })).toBe(bodyweight);
  });

  it('archives exercises instead of losing history when equipment is deleted', async () => {
    const { rackId, squat } = await seedGym(db);
    const sessionId = await startSession(db, { name: 'Legs', exercises: [{ exerciseId: squat }] });
    const detail = await getSessionDetail(db, sessionId);
    await logSet(db, detail!.exercises[0].id, { weight: 100, reps: 5 });
    await createEquipment(db, { name: 'Bench', category: 'bench', muscles: [], source: 'manual', photoUri: 'file:///x.jpg' });
    expect(await deleteEquipment(db, rackId)).toBeNull();
    expect((await listExercises(db)).map((e) => e.name)).toEqual(['Lat Pulldown']);
    expect((await listExercises(db, { includeArchived: true })).length).toBe(3);
    const history = await getExerciseHistory(db, squat);
    expect(history[0].sets).toEqual([{ weight: 100, reps: 5 }]);
  });
});

describe('plans', () => {
  it('saves a plan, resolving ids, names and invalid equipment', async () => {
    const { squat, cableId } = await seedGym(db);
    const planId = await savePlan(db, {
      name: 'Full Body',
      goal: 'hypertrophy',
      days: [
        {
          name: 'Day A',
          exercises: [
            { exerciseId: squat, name: 'ignored', primaryMuscle: 'quads', equipmentId: null, sets: 3, repMin: 6, repMax: 10, restSeconds: 120 },
            { name: 'Straight-Arm Pulldown', primaryMuscle: 'back', equipmentId: cableId, sets: 3, repMin: 15, repMax: 10, restSeconds: 60 },
            { name: 'Push-up', primaryMuscle: 'chest', equipmentId: 999, sets: 2, repMin: 10, repMax: 20, restSeconds: 60 },
          ],
        },
        { name: 'Empty', exercises: [] },
      ],
    });
    const plan = await getActivePlan(db);
    expect(plan?.id).toBe(planId);
    expect(plan?.days).toHaveLength(1);
    const [a, b, c] = plan!.days[0].exercises;
    expect(a).toMatchObject({ exerciseId: squat, exerciseName: 'Back Squat', equipmentName: 'Squat Rack' });
    expect(b).toMatchObject({ exerciseName: 'Straight-Arm Pulldown', repMin: 10, repMax: 15, equipmentName: 'Cable Station' });
    expect(c).toMatchObject({ exerciseName: 'Push-up', equipmentName: null });
  });

  it('keeps one active plan and rotates through its days', async () => {
    const { squat, bench, pulldown } = await seedGym(db);
    const day = (name: string, exerciseId: number) => ({
      name,
      exercises: [{ exerciseId, name, primaryMuscle: 'quads' as const, equipmentId: null, sets: 3, repMin: 8, repMax: 12, restSeconds: 90 }],
    });
    const first = await savePlan(db, { name: 'Old', days: [day('X', squat)] });
    await savePlan(db, { name: 'PPL', days: [day('Push', bench), day('Pull', pulldown), day('Legs', squat)] });
    expect((await listPlans(db)).filter((p) => p.isActive).map((p) => p.name)).toEqual(['PPL']);

    let plan = (await getActivePlan(db))!;
    expect((await getNextPlanDay(db, plan))?.name).toBe('Push');
    await startSessionFromPlanDay(db, plan.days[0], T0);
    expect((await getNextPlanDay(db, plan))?.name).toBe('Pull');
    await startSessionFromPlanDay(db, plan.days[2], T0 + DAY);
    expect((await getNextPlanDay(db, plan))?.name).toBe('Push');

    await activatePlan(db, first);
    plan = (await getActivePlan(db))!;
    expect(plan.name).toBe('Old');
  });
});

describe('sessions', () => {
  it('logs sets in order and reports history excluding the live session', async () => {
    const { bench } = await seedGym(db);
    const s1 = await startSession(db, { name: 'Push', exercises: [{ exerciseId: bench, targetSets: 3, targetRepMin: 8, targetRepMax: 12 }] }, T0);
    const se1 = (await getSessionDetail(db, s1))!.exercises[0].id;
    await logSet(db, se1, { weight: 60, reps: 10 }, T0 + 60000);
    await logSet(db, se1, { weight: 60, reps: 9 }, T0 + 120000);
    await finishSession(db, s1, T0 + 3600000);

    const s2 = await startSession(db, { name: 'Push', exercises: [] }, T0 + 3 * DAY);
    const se2 = await addExerciseToSession(db, s2, { exerciseId: bench });
    await logSet(db, se2, { weight: 62.5, reps: 8 }, T0 + 3 * DAY + 60000);

    const detail = (await getSessionDetail(db, s1))!;
    expect(detail.session.finishedAt).toBe(T0 + 3600000);
    expect(detail.exercises[0].sets.map((s) => s.setIndex)).toEqual([1, 2]);
    expect(detail.exercises[0]).toMatchObject({ exerciseName: 'Bench Press', targetSets: 3 });

    expect((await getActiveSession(db))?.id).toBe(s2);
    const history = await getExerciseHistory(db, bench, { excludeSessionId: s2 });
    expect(history).toEqual([{ sessionId: s1, startedAt: T0, sets: [{ weight: 60, reps: 10 }, { weight: 60, reps: 9 }] }]);
    expect((await getExerciseHistory(db, bench)).map((h) => h.sessionId)).toEqual([s2, s1]);
    expect(await getExerciseHistory(db, bench, { before: T0 + DAY })).toHaveLength(1);
    expect(await getExerciseHistory(db, bench, { limit: 1 })).toHaveLength(1);

    const sessions = await listSessions(db);
    expect(sessions[0]).toMatchObject({ id: s2, setCount: 1, volume: 500, exerciseCount: 1 });
    expect(sessions[1]).toMatchObject({ id: s1, setCount: 2, volume: 1140 });

    await expect(logSet(db, se2, { weight: 50, reps: 0 })).rejects.toThrow();
    await deleteSession(db, s2);
    expect(await getActiveSession(db)).toBeNull();
    const orphanSets = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM set_logs WHERE session_exercise_id = ?', [se2]);
    expect(orphanSets?.n).toBe(0);
  });
});

describe('progress stats', () => {
  it('groups sets by exercise and workout, and ignores empty workouts', async () => {
    const { bench, squat } = await seedGym(db);
    const s1 = await startSession(db, { name: 'A', exercises: [{ exerciseId: bench }, { exerciseId: squat }] }, T0);
    const [b1, q1] = (await getSessionDetail(db, s1))!.exercises;
    await logSet(db, b1.id, { weight: 60, reps: 8 }, T0 + 1000);
    await logSet(db, q1.id, { weight: 100, reps: 5 }, T0 + 2000);
    await logSet(db, q1.id, { weight: 100, reps: 5 }, T0 + 3000);
    await startSession(db, { name: 'Empty', exercises: [{ exerciseId: bench }] }, T0 + DAY);

    const series = await getExerciseSeries(db, T0 - DAY);
    const squatSeries = series.find((s) => s.exerciseId === squat)!;
    expect(squatSeries.primaryMuscle).toBe('quads');
    expect(squatSeries.sessions).toEqual([{ sessionId: s1, startedAt: T0, sets: [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }] }]);
    expect((await getMuscleSetRows(db, T0)).filter((r) => r.primaryMuscle === 'quads')).toHaveLength(2);
    expect(await getSessionStartTimes(db, T0 - DAY)).toEqual([T0]);
    expect(await getDataCounts(db)).toMatchObject({ equipment: 2, sessions: 2, sets: 3 });
  });
});

describe('body metrics and reports', () => {
  it('keeps one body-weight entry per day', async () => {
    await upsertBodyMetric(db, { date: '2026-11-01', weight: 82 });
    await upsertBodyMetric(db, { date: '2026-11-01', weight: 81.6, waist: 88 });
    await upsertBodyMetric(db, { date: '2026-11-03', weight: 81.2 });
    const all = await listBodyMetrics(db);
    expect(all.map((m) => m.weight)).toEqual([81.6, 81.2]);
    expect(all[0].waist).toBe(88);
    expect(await listBodyMetrics(db, '2026-11-02')).toHaveLength(1);
    await expect(upsertBodyMetric(db, { date: '01/11/2026', weight: 80 })).rejects.toThrow();
    await expect(upsertBodyMetric(db, { date: '2026-11-04', weight: 5 })).rejects.toThrow();
  });

  it('stores AI reports newest first', async () => {
    await saveReport(db, { kind: 'coach', status: 'plateau', content: { headline: 'old' }, model: 'm' }, T0);
    await saveReport(db, { kind: 'coach', status: 'progressing', content: { headline: 'new' }, model: 'm' }, T0 + DAY);
    expect((await listReports(db, 'coach')).map((r) => r.status)).toEqual(['progressing', 'plateau']);
    expect(JSON.parse((await getLatestReport(db, 'coach'))!.content)).toEqual({ headline: 'new' });
  });
});

describe('backup', () => {
  it('round-trips all data into a fresh database', async () => {
    const { bench } = await seedGym(db);
    await saveProfile(db, { ...DEFAULT_PROFILE, name: 'Sabet' });
    const s = await startSession(db, { name: 'A', exercises: [{ exerciseId: bench }] }, T0);
    await logSet(db, (await getSessionDetail(db, s))!.exercises[0].id, { weight: 70, reps: 6 });
    await upsertBodyMetric(db, { date: '2026-11-01', weight: 80 });

    const backup = JSON.parse(JSON.stringify(await exportAll(db)));
    const fresh = await createTestDb();
    await seedGym(fresh);
    const counts = await importAll(fresh, backup);
    expect(counts).toMatchObject({ equipment: 2, exercises: 3, sessions: 1, set_logs: 1, body_metrics: 1 });
    expect((await getProfile(fresh)).name).toBe('Sabet');
    expect(await getDataCounts(fresh)).toEqual(await getDataCounts(db));
  });

  it('rejects foreign files and ignores unknown columns', async () => {
    await expect(importAll(db, { hello: 'world' })).rejects.toThrow('not a Sport AI backup');
    const crafted = {
      app: 'sport-ai',
      schemaVersion: 1,
      exportedAt: '',
      tables: { settings: [{ key: 'k', value: '"v"', 'value) VALUES (1,2); DROP TABLE plans; --': 'x' }] },
    };
    await importAll(db, crafted);
    expect(await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', ['k'])).toEqual({ value: '"v"' });
    expect(await listPlans(db)).toEqual([]);
  });
});
