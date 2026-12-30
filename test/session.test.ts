import type { Db } from '../src/db/db';
import { createEquipment, listExercises, setExerciseAvoided } from '../src/db/equipment';
import { MIGRATIONS, migrate } from '../src/db/schema';
import {
  addHrSamples,
  closeForgottenSessions,
  finishSession,
  getActiveClock,
  getObservedMaxHr,
  getSessionDetail,
  getSetHeartHistory,
  logSet,
  reopenSession,
  saveSetHeart,
  startSession,
  swapSessionExercise,
  touchSession,
} from '../src/db/sessions';
import { findAlternatives, type SwapCandidate } from '../src/domain/alternatives';
import { clockState, elapsedMs, endTime, IDLE_FINISH_MS, IDLE_REMIND_MS, MAX_SESSION_MS } from '../src/domain/sessionClock';
import { buildQuickWorkout, getFocus, suggestFocus } from '../src/domain/workout';
import { createRawTestDb, createTestDb } from './sqljsDb';

const MIN = 60_000;
const HOUR = 60 * MIN;
const T0 = new Date(2026, 11, 28, 18, 0).getTime();

async function gym(db: Db) {
  await createEquipment(db, { name: 'Chest Press Machine', category: 'machine', muscles: ['chest'], source: 'manual', exercises: [{ name: 'Machine Chest Press', primaryMuscle: 'chest', isCompound: true }] });
  await createEquipment(db, {
    name: 'Dumbbells',
    category: 'free_weight',
    muscles: ['chest'],
    source: 'manual',
    exercises: [
      { name: 'Dumbbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps'], isCompound: true },
      { name: 'Flat Dumbbell Fly', primaryMuscle: 'chest' },
      { name: 'Incline Dumbbell Press', primaryMuscle: 'chest', isCompound: true },
      { name: 'Dumbbell Curl', primaryMuscle: 'biceps' },
    ],
  });
  const all = await listExercises(db);
  return (name: string) => all.find((e) => e.name === name)!;
}

describe('workout clock', () => {
  const base = { startedAt: T0, finishedAt: null, lastActivityAt: T0, lastSetAt: null };

  it('pauses after 20 idle minutes and ends after 60', () => {
    const s = { ...base, lastSetAt: T0 + 30 * MIN };
    expect(clockState(s, T0 + 40 * MIN)).toBe('running');
    expect(clockState(s, T0 + 30 * MIN + IDLE_REMIND_MS)).toBe('idle');
    expect(clockState(s, T0 + 30 * MIN + IDLE_FINISH_MS)).toBe('expired');
    expect(elapsedMs(s, T0 + 48 * HOUR)).toBe(50 * MIN);
    expect(endTime(s, T0 + 48 * HOUR)).toBe(T0 + 31 * MIN);
  });

  it('never runs longer than four hours', () => {
    const s = { ...base, lastActivityAt: T0 + 5 * HOUR, lastSetAt: T0 + 5 * HOUR };
    expect(clockState(s, T0 + 5 * HOUR)).toBe('expired');
    expect(elapsedMs(s, T0 + 5 * HOUR)).toBe(MAX_SESSION_MS);
    expect(endTime(s, T0 + 5 * HOUR)).toBe(T0 + MAX_SESSION_MS);
  });
});

describe('forgotten workouts', () => {
  it('ends one at its last set instead of counting for 48 hours', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    const id = await startSession(db, { name: 'Push', exercises: [{ exerciseId: ex('Machine Chest Press').id, targetSets: 3 }] }, T0);
    const row = (await getSessionDetail(db, id))!.exercises[0];
    await logSet(db, row.id, { weight: 40, reps: 10 }, T0 + 5 * MIN);
    await logSet(db, row.id, { weight: 40, reps: 9 }, T0 + 8 * MIN);

    expect(await closeForgottenSessions(db, T0 + 50 * MIN)).toEqual([]);
    const closed = await closeForgottenSessions(db, T0 + 48 * HOUR);
    expect(closed).toEqual([{ id, name: 'Push', startedAt: T0, endedAt: T0 + 9 * MIN, setCount: 2, removed: false }]);
    const { session } = (await getSessionDetail(db, id))!;
    expect(session.finishedAt).toBe(T0 + 9 * MIN);
    expect(session.autoFinished).toBe(true);
    expect(await getActiveClock(db)).toBeNull();
  });

  it('removes a workout in which nothing was logged', async () => {
    const db = await createTestDb();
    const id = await startSession(db, { name: 'Empty', exercises: [] }, T0);
    expect(await closeForgottenSessions(db, T0 + 2 * HOUR)).toMatchObject([{ id, removed: true }]);
    expect(await getSessionDetail(db, id)).toBeNull();
  });

  it('keeps going when the user says so, and can be opened again', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    const id = await startSession(db, { name: 'Push', exercises: [{ exerciseId: ex('Machine Chest Press').id }] }, T0);
    const row = (await getSessionDetail(db, id))!.exercises[0];
    await logSet(db, row.id, { weight: 40, reps: 10 }, T0 + 5 * MIN);
    await touchSession(db, id, T0 + 55 * MIN);
    expect(await closeForgottenSessions(db, T0 + 70 * MIN)).toEqual([]);
    // Pressing Finish late uses the last set as well.
    expect(await finishSession(db, id, T0 + 100 * MIN)).toBe(T0 + 6 * MIN);
    await reopenSession(db, id, T0 + 101 * MIN);
    expect((await getActiveClock(db))?.id).toBe(id);
    expect(await closeForgottenSessions(db, T0 + 110 * MIN)).toEqual([]);
  });

  it('repairs old workouts that already show absurd durations', async () => {
    const raw = await createRawTestDb();
    await raw.execAsync('PRAGMA foreign_keys = ON;');
    await raw.execAsync(MIGRATIONS[0]);
    await raw.execAsync(MIGRATIONS[1]);
    await raw.execAsync('PRAGMA user_version = 2');
    await raw.runAsync("INSERT INTO exercises (id, name, created_at) VALUES (1, 'Leg Press', 0)");
    const add = async (id: number, finished: number) => {
      await raw.runAsync('INSERT INTO sessions (id, name, started_at, finished_at) VALUES (?, ?, ?, ?)', [id, `S${id}`, T0, finished]);
      await raw.runAsync('INSERT INTO session_exercises (id, session_id, exercise_id, position) VALUES (?, ?, 1, 0)', [id, id]);
    };
    await add(1, T0 + 48 * HOUR);
    await add(2, T0 + HOUR);
    await add(3, T0 + 20 * HOUR);
    await raw.runAsync('INSERT INTO set_logs (session_exercise_id, set_index, weight, reps, completed_at) VALUES (1, 1, 100, 10, ?)', [T0 + 40 * MIN]);
    await migrate(raw);
    const rows = await raw.getAllAsync<{ id: number; finished_at: number }>('SELECT id, finished_at FROM sessions ORDER BY id');
    expect(rows).toEqual([
      { id: 1, finished_at: T0 + 41 * MIN },
      { id: 2, finished_at: T0 + HOUR },
      { id: 3, finished_at: T0 },
    ]);
  });
});

describe('swapping an exercise', () => {
  it('offers the same movement on other equipment first and never something for another muscle', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    const source = ex('Machine Chest Press');
    const found = findAlternatives(source, await listExercises(db));
    expect(found.map((a) => a.exercise.name)).toEqual(['Dumbbell Bench Press', 'Incline Dumbbell Press', 'Flat Dumbbell Fly']);
    expect(found[0]).toMatchObject({ match: 'same_movement', reason: 'Same movement, other equipment' });
  });

  it('leaves out what is already in the workout and what the user never wants', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    await setExerciseAvoided(db, ex('Dumbbell Bench Press').id, true);
    const candidates = await listExercises(db);
    const found = findAlternatives(ex('Machine Chest Press'), candidates, [ex('Flat Dumbbell Fly').id]);
    expect(found.map((a) => a.exercise.name)).toEqual(['Incline Dumbbell Press']);
    const draft = buildQuickWorkout(getFocus('chest')!, candidates.map((c) => ({ ...c, lastDoneAt: null })), { minutes: 60, goal: 'hypertrophy', energy: 'normal' });
    expect(draft.exercises.map((e) => e.name)).not.toContain('Dumbbell Bench Press');
  });

  it('works for exercises the user typed in', () => {
    const custom: SwapCandidate = { id: 9, name: 'Hammer Strength Chest Press', primaryMuscle: 'chest', secondaryMuscles: [], isCompound: true, equipmentId: 5, equipmentName: 'Hammer', avoided: false };
    const [first] = findAlternatives({ id: null, name: 'Barbell Bench Press', primaryMuscle: 'chest', equipmentId: 1 }, [custom]);
    expect(first.match).toBe('same_movement');
  });

  it('replaces an untouched exercise in place', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    const id = await startSession(db, { name: 'Push', exercises: [{ exerciseId: ex('Machine Chest Press').id, targetSets: 3 }, { exerciseId: ex('Dumbbell Curl').id, targetSets: 3 }] }, T0);
    const row = (await getSessionDetail(db, id))!.exercises[0];
    expect(await swapSessionExercise(db, row.id, ex('Dumbbell Bench Press').id)).toBe(row.id);
    const after = (await getSessionDetail(db, id))!.exercises;
    expect(after.map((e) => e.exerciseName)).toEqual(['Dumbbell Bench Press', 'Dumbbell Curl']);
  });

  it('keeps logged sets with the old exercise and gives the rest to the new one', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    const id = await startSession(
      db,
      { name: 'Push', exercises: [{ exerciseId: ex('Machine Chest Press').id, targetSets: 4, targetRepMin: 6, targetRepMax: 10, restSeconds: 120 }, { exerciseId: ex('Dumbbell Curl').id, targetSets: 3 }] },
      T0,
    );
    const row = (await getSessionDetail(db, id))!.exercises[0];
    await logSet(db, row.id, { weight: 40, reps: 10 }, T0 + MIN);
    await swapSessionExercise(db, row.id, ex('Dumbbell Bench Press').id);
    const after = (await getSessionDetail(db, id))!.exercises;
    expect(after.map((e) => [e.exerciseName, e.targetSets, e.sets.length])).toEqual([
      ['Machine Chest Press', 1, 1],
      ['Dumbbell Bench Press', 3, 0],
      ['Dumbbell Curl', 3, 0],
    ]);
    expect(after[1]).toMatchObject({ targetRepMin: 6, targetRepMax: 10, restSeconds: 120 });
  });
});

describe('heart rate storage', () => {
  it('keeps the curve with the workout and what was learned with the sets', async () => {
    const db = await createTestDb();
    const ex = await gym(db);
    const id = await startSession(db, { name: 'Push', exercises: [{ exerciseId: ex('Machine Chest Press').id }] }, T0);
    const row = (await getSessionDetail(db, id))!.exercises[0];
    const setId = await logSet(db, row.id, { weight: 40, reps: 10 }, T0 + MIN);
    await saveSetHeart(db, setId, { start: 98, peak: 151, drop: 33 });
    await addHrSamples(db, id, [
      { at: T0, bpm: 90 },
      { at: T0 + 4000, bpm: 203 },
      { at: T0 + 8000, bpm: 150 },
      { at: T0 + 12000, bpm: 148 },
    ]);
    expect(await getSetHeartHistory(db)).toEqual([{ sessionId: id, start: 98, peak: 151, drop: 33 }]);
    expect(await getSetHeartHistory(db, { excludeSessionId: id })).toEqual([]);
    // One wild reading (203) does not become the maximum.
    expect(await getObservedMaxHr(db)).toBe(150);
  });
});

describe('what to train today', () => {
  it('suggests the split that rested longest', () => {
    const at = (days: number) => T0 - days * 24 * HOUR;
    const rows = [
      { completedAt: at(1), primaryMuscle: 'chest' as const },
      { completedAt: at(3), primaryMuscle: 'back' as const },
      { completedAt: at(6), primaryMuscle: 'quads' as const },
    ];
    expect(suggestFocus(rows, T0)).toEqual({ key: 'legs', restDays: 6 });
    expect(suggestFocus(rows.slice(0, 2), T0)).toEqual({ key: 'legs', restDays: null });
    expect(suggestFocus([], T0)).toBeNull();
  });
});
