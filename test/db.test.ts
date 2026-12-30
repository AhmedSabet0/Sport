import { exportAll, importAll } from '../src/db/backup';
import { answerCatalogItem, getCatalogState } from '../src/db/catalog';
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
import { MIGRATIONS, migrate } from '../src/db/schema';
import {
  addExerciseToSession,
  deleteSession,
  finishSession,
  getActiveSession,
  getExerciseHistory,
  getSessionDetail,
  listSessions,
  logSet,
  startPlannedWorkout,
  startSession,
  startSessionFromPlanDay,
} from '../src/db/sessions';
import { getAiConfig, getProfile, saveAiConfig, saveProfile } from '../src/db/settings';
import { getDataCounts, getExerciseSeries, getMuscleSetRows, getSessionStartTimes } from '../src/db/stats';
import { getCatalogItem } from '../src/domain/catalog';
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
    expect(await migrate(raw)).toBe(3);
    expect(await migrate(raw)).toBe(3);
    const row = await raw.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(3);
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
    // Finished long after the last set: the workout ends a minute after that set, not when the button was pressed.
    expect(detail.session.finishedAt).toBe(T0 + 180000);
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

describe('schema v2 upgrade', () => {
  it('upgrades a v1 database in place and maps old quick-add presets to the catalog', async () => {
    const raw = await createRawTestDb();
    await raw.execAsync('PRAGMA foreign_keys = ON;');
    await raw.execAsync(MIGRATIONS[0]);
    await raw.execAsync('PRAGMA user_version = 1');
    await raw.runAsync(
      "INSERT INTO equipment (name, category, muscles, source, created_at) VALUES ('Dumbbells', 'free_weight', '[]', 'preset', 1), ('Leg Press Machine', 'machine', '[]', 'preset', 1), ('My Rack', 'rack', '[]', 'manual', 1)",
    );
    await raw.runAsync("INSERT INTO sessions (name, started_at) VALUES ('Old workout', 5)");

    expect(await migrate(raw)).toBe(3);
    const rows = await raw.getAllAsync<{ name: string; catalog_key: string | null }>('SELECT name, catalog_key FROM equipment ORDER BY id');
    expect(rows).toEqual([
      { name: 'Dumbbells', catalog_key: 'dumbbells' },
      { name: 'Leg Press Machine', catalog_key: 'leg_press' },
      { name: 'My Rack', catalog_key: null },
    ]);
    expect(await raw.getFirstAsync('SELECT name FROM sessions')).toEqual({ name: 'Old workout' });
    const version = await raw.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(version?.user_version).toBe(3);
  });
});

describe('gym checklist (catalog)', () => {
  it('adds equipment with its exercises on "have", once', async () => {
    const item = getCatalogItem('lat_pulldown')!;
    await answerCatalogItem(db, item, 'have');
    await answerCatalogItem(db, item, 'have');
    const state = await getCatalogState(db);
    expect(state.have.has('lat_pulldown')).toBe(true);
    const equipment = await listEquipment(db);
    expect(equipment).toHaveLength(1);
    expect(equipment[0]).toMatchObject({ name: 'Lat Pulldown Machine', catalogKey: 'lat_pulldown', source: 'preset' });
    expect((await listExercises(db)).map((e) => e.name)).toEqual(['Close-Grip Lat Pulldown', 'Lat Pulldown', 'Straight-Arm Pulldown']);
  });

  it('removes equipment on "no", keeps history, and reattaches it when added back', async () => {
    const item = getCatalogItem('leg_extension')!;
    await answerCatalogItem(db, item, 'have');
    const [exercise] = await listExercises(db);
    const s = await startSession(db, { name: 'Legs', exercises: [{ exerciseId: exercise.id }] }, T0);
    await logSet(db, (await getSessionDetail(db, s))!.exercises[0].id, { weight: 40, reps: 12 });

    await answerCatalogItem(db, item, 'no');
    let state = await getCatalogState(db);
    expect(state.have.has('leg_extension')).toBe(false);
    expect(state.declined.has('leg_extension')).toBe(true);
    expect(await listEquipment(db)).toHaveLength(0);
    expect(await listExercises(db)).toHaveLength(0);
    expect((await getExerciseHistory(db, exercise.id))[0].sets).toEqual([{ weight: 40, reps: 12 }]);

    await answerCatalogItem(db, item, 'have');
    state = await getCatalogState(db);
    expect(state.declined.has('leg_extension')).toBe(false);
    const again = await listExercises(db);
    expect(again.map((e) => e.id)).toEqual([exercise.id]);
    expect(again[0].equipmentId).toBe(state.have.get('leg_extension'));
  });

  it('merges a scanned label into checklist equipment instead of duplicating it', async () => {
    await answerCatalogItem(db, getCatalogItem('pec_deck')!, 'have');
    await answerCatalogItem(db, getCatalogItem('hack_squat')!, 'no');
    const ids = await createManyEquipment(db, [
      {
        name: 'Technogym Pectoral Machine',
        category: 'machine',
        muscles: ['chest'],
        source: 'ai',
        catalogKey: 'pec_deck',
        photoUri: 'file:///label.jpg',
        exercises: [{ name: 'Pec Deck Fly', primaryMuscle: 'chest' }, { name: 'Single-Arm Pec Deck', primaryMuscle: 'chest' }],
      },
      { name: 'Hack Squat', category: 'machine', muscles: ['quads'], source: 'ai', catalogKey: 'hack_squat', exercises: [] },
    ]);
    const equipment = await listEquipment(db);
    expect(equipment).toHaveLength(2);
    const pec = equipment.find((e) => e.catalogKey === 'pec_deck')!;
    expect(ids[0]).toBe(pec.id);
    expect(pec).toMatchObject({ name: 'Pec Deck / Rear Delt Fly', photoUri: 'file:///label.jpg', exerciseCount: 3 });
    expect((await getCatalogState(db)).declined.has('hack_squat')).toBe(false);
  });
});

describe('planned workouts (AI or quick build)', () => {
  it('starts a workout, resolving exercises and keeping coaching notes', async () => {
    const { bench, cableId } = await seedGym(db);
    const id = await startPlannedWorkout(
      db,
      {
        name: 'Push day',
        notes: 'Heavy pressing, light triceps.',
        exercises: [
          { exerciseId: bench, name: 'Bench Press', primaryMuscle: 'chest', equipmentId: null, sets: 4, repMin: 6, repMax: 8, restSeconds: 150, notes: 'Pause on the chest' },
          { exerciseId: null, name: 'Cable Triceps Pushdown', primaryMuscle: 'triceps', equipmentId: cableId, sets: 3, repMin: 15, repMax: 10, restSeconds: 60 },
          { exerciseId: 9999, name: 'Push-up', primaryMuscle: 'chest', equipmentId: 4242, sets: 2, repMin: 10, repMax: 20, restSeconds: 60, notes: '  ' },
        ],
      },
      T0,
    );
    const detail = (await getSessionDetail(db, id))!;
    expect(detail.session).toMatchObject({ name: 'Push day', notes: 'Heavy pressing, light triceps.', planDayId: null });
    expect(detail.exercises.map((e) => [e.exerciseName, e.equipmentName, e.notes])).toEqual([
      ['Bench Press', 'Squat Rack', 'Pause on the chest'],
      ['Cable Triceps Pushdown', 'Cable Station', null],
      ['Push-up', null, null],
    ]);
    expect(detail.exercises[1]).toMatchObject({ targetRepMin: 10, targetRepMax: 15, targetSets: 3 });
    await expect(startPlannedWorkout(db, { name: 'Empty', exercises: [] })).rejects.toThrow();
  });

  it('carries plan notes into the workout', async () => {
    const { squat } = await seedGym(db);
    await savePlan(db, {
      name: 'P',
      days: [{ name: 'Legs', exercises: [{ exerciseId: squat, name: 'Back Squat', primaryMuscle: 'quads', equipmentId: null, sets: 3, repMin: 5, repMax: 5, restSeconds: 180, notes: 'Brace hard' }] }],
    });
    const plan = (await getActivePlan(db))!;
    const id = await startSessionFromPlanDay(db, plan.days[0]);
    expect((await getSessionDetail(db, id))!.exercises[0].notes).toBe('Brace hard');
  });

  it('includes checklist answers in backups', async () => {
    await answerCatalogItem(db, getCatalogItem('rower')!, 'no');
    const backup = await exportAll(db);
    expect(backup.tables.catalog_declined).toHaveLength(1);
    const fresh = await createTestDb();
    await importAll(fresh, JSON.parse(JSON.stringify(backup)));
    expect((await getCatalogState(fresh)).declined.has('rower')).toBe(true);
  });
});
