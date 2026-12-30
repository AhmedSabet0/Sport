import type { Db } from '../src/db/db';
import { createEquipment, listExercises } from '../src/db/equipment';
import { getSessionDetail, logSet, startSession } from '../src/db/sessions';
import { saveHeartSettings, saveProfile, saveWatch } from '../src/db/settings';
import { DEFAULT_PROFILE } from '../src/domain/types';
import type { OutgoingNotification } from '../src/lib/notify';
import { createTestDb } from './sqljsDb';

const mockApp = { currentState: 'background' };
const mockScheduled = new Map<string, OutgoingNotification>();
const mockLive: { title: string; countDown: boolean }[] = [];
const mockConnected: string[] = [];
let mockHidden = 0;

jest.mock('react-native', () => ({
  get AppState() {
    return mockApp;
  },
}));
jest.mock('../src/lib/notify', () => ({
  IDLE_CATEGORY: 'idle_workout',
  notify: async (n: OutgoingNotification) => void mockScheduled.set(n.id, n),
  cancel: async (...ids: string[]) => ids.forEach((id) => mockScheduled.delete(id)),
  notificationsAllowed: async () => true,
  scheduledIds: async () => [...mockScheduled.keys()],
}));
jest.mock('../src/live/service', () => ({ showLive: (o: { title: string; countDown: boolean }) => mockLive.push(o), hideLive: () => (mockHidden += 1) }));
jest.mock('../src/watch/manager', () => ({
  watchStore: { get: () => ({ device: null }) },
  isConnected: () => false,
  connect: async (w: { id: string }) => void mockConnected.push(w.id),
  disconnect: async () => void mockConnected.push('off'),
}));

// eslint-disable-next-line import/first
import { applyAdvice, dismissAdvice, endWorkout, pulse, refreshLive, setLogged } from '../src/live/engine';
// eslint-disable-next-line import/first
import { liveStore } from '../src/live/store';

const S = 1000;
const MIN = 60 * S;
let now = 0;
let db: Db;
let sessionId: number;
let row: number;

async function log(weight: number, reps: number, earlier: { weight: number; reps: number }[] = []) {
  const setId = await logSet(db, row, { weight, reps }, now);
  await setLogged(db, { setId, sessionExerciseId: row, restSeconds: 90, repMin: 8, sets: [...earlier, { weight, reps }], next: 'Set 2 of 3, Leg Press' }, now);
  return setId;
}

/** Feeds one pulse value every four seconds while the clock moves on. */
async function beat(seconds: number, from: number, to: number) {
  for (let t = 0; t < seconds; t += 4) {
    now += 4 * S;
    await pulse(Math.round(from + ((to - from) * t) / seconds), now);
  }
}

beforeEach(async () => {
  now = new Date(2026, 11, 30, 19, 0).getTime();
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  mockScheduled.clear();
  mockLive.length = 0;
  mockConnected.length = 0;
  mockHidden = 0;
  mockApp.currentState = 'background';
  db = await createTestDb();
  await saveProfile(db, { ...DEFAULT_PROFILE, age: 30 });
  await saveHeartSettings(db, { resting: 60 });
  await createEquipment(db, { name: 'Leg Press Machine', category: 'machine', muscles: ['quads'], source: 'manual', exercises: [{ name: 'Leg Press', primaryMuscle: 'quads' }] });
  const [exercise] = await listExercises(db);
  sessionId = await startSession(db, { name: 'Legs', exercises: [{ exerciseId: exercise.id, targetSets: 3, targetRepMin: 8, targetRepMax: 12 }] }, now);
  row = (await getSessionDetail(db, sessionId))!.exercises[0].id;
  await refreshLive(db, now);
});

afterEach(async () => {
  if (liveStore.get().sessionId !== null) await endWorkout(db, sessionId);
  liveStore.set({ closed: [] });
  jest.restoreAllMocks();
});

describe('a running workout', () => {
  it('shows itself and plans the reminder and the automatic end', () => {
    expect(liveStore.get().sessionId).toBe(sessionId);
    expect(mockLive[mockLive.length - 1]).toMatchObject({ title: 'Legs', countDown: false });
    expect(mockScheduled.get('idle')).toMatchObject({ at: now + 20 * MIN, category: 'idle_workout', sessionId });
    expect(mockScheduled.get('auto-finish')).toMatchObject({ at: now + 60 * MIN, title: '“Legs” was removed' });
  });

  it('starts the rest timer with a set and moves the reminders along', async () => {
    now += 5 * MIN;
    await log(100, 10);
    expect(liveStore.get().rest).toEqual({ end: now + 90 * S, total: 90, extra: 0 });
    expect(mockScheduled.get('rest')).toMatchObject({ at: now + 90 * S, body: 'Set 2 of 3, Leg Press' });
    expect(mockLive[mockLive.length - 1]).toMatchObject({ title: 'Rest', countDown: true });
    expect(mockScheduled.get('idle')?.at).toBe(now + 20 * MIN);
    expect(mockScheduled.get('auto-finish')?.body).toContain('19:06: 6m, 1 sets');
  });

  it('ends by itself when it was forgotten and tells the user', async () => {
    now += 5 * MIN;
    await log(100, 10);
    const lastSet = now;
    now += 48 * 60 * MIN;
    await refreshLive(db, now);
    expect(liveStore.get()).toMatchObject({ sessionId: null, rest: null, closed: [{ id: sessionId, endedAt: lastSet + MIN, setCount: 1, removed: false }] });
    expect(mockScheduled.has('idle')).toBe(false);
    expect(mockHidden).toBeGreaterThan(0);
    expect(mockConnected).toContain('off');
  });

  it('connects the saved watch when the workout begins', async () => {
    await endWorkout(db, sessionId);
    await saveWatch(db, { id: 'AA:BB', name: 'JR-FV1' });
    const [exercise] = await listExercises(db);
    sessionId = await startSession(db, { name: 'Legs 2', exercises: [{ exerciseId: exercise.id }] }, now);
    await refreshLive(db, now);
    expect(mockConnected).toContain('AA:BB');
  });
});

describe('the coach', () => {
  it('extends the rest while the pulse is still high, at most three times', async () => {
    await log(100, 10);
    const planned = liveStore.get().rest!.end;
    await beat(88, 165, 140);
    expect(liveStore.get().advice).toMatchObject({ kind: 'rest_more', applied: true });
    expect(liveStore.get().rest).toMatchObject({ end: planned + 30 * S, extra: 30 });
    expect(mockScheduled.get('rest')?.at).toBe(planned + 30 * S);
    expect(mockScheduled.get('coach')).toMatchObject({ title: 'Not recovered yet' });
    expect(mockScheduled.get('coach')?.body).toContain('I added 30 seconds of rest.');
    await beat(200, 140, 138);
    expect(liveStore.get().rest?.extra).toBe(90);
  });

  it('only suggests when the user wants to decide', async () => {
    await saveHeartSettings(db, { auto: false });
    await endWorkout(db, sessionId);
    const [exercise] = await listExercises(db);
    sessionId = await startSession(db, { name: 'Legs 2', exercises: [{ exerciseId: exercise.id, targetSets: 3 }] }, now);
    row = (await getSessionDetail(db, sessionId))!.exercises[0].id;
    await refreshLive(db, now);
    await log(100, 5);
    expect(liveStore.get()).toMatchObject({ advice: { kind: 'lighten', applied: false }, lighter: null });
    applyAdvice();
    expect(liveStore.get()).toMatchObject({ advice: { applied: true }, lighter: { sessionExerciseId: row, factor: 0.9 } });
    dismissAdvice(true);
    expect(liveStore.get()).toMatchObject({ advice: null, lighter: null });
  });

  it('stays quiet in the notification bar while the app is open', async () => {
    mockApp.currentState = 'active';
    await log(100, 5);
    expect(liveStore.get().advice?.kind).toBe('lighten');
    expect(mockScheduled.has('coach')).toBe(false);
  });

  it('stores the curve and what the pulse did on each set', async () => {
    await beat(70, 95, 100);
    await beat(40, 100, 155);
    await log(100, 10);
    await beat(100, 155, 105);
    await beat(30, 105, 150);
    await log(100, 9, [{ weight: 100, reps: 10 }]);
    await endWorkout(db, sessionId);
    const detail = (await getSessionDetail(db, sessionId))!;
    const [first, second] = detail.exercises[0].sets;
    expect(first.hrPeak).toBeGreaterThanOrEqual(150);
    expect(first.hrDrop).toBeGreaterThan(20);
    expect(second.hrPeak).toBeGreaterThan(140);
    expect(second.hrDrop).toBeNull();
    const stored = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM hr_samples WHERE session_id = ?', [sessionId]);
    expect(stored?.n).toBeGreaterThan(50);
  });

  it('does not end a workout while the heart is clearly working', async () => {
    await log(100, 10);
    for (let i = 0; i < 80; i++) {
      now += MIN;
      await pulse(150, now);
    }
    expect(liveStore.get().sessionId).toBe(sessionId);
  });

  it('ends it from the background when nothing happens for an hour', async () => {
    await log(100, 10);
    for (let i = 0; i < 61; i++) {
      now += MIN;
      await pulse(72, now);
    }
    expect(liveStore.get().sessionId).toBeNull();
    expect((await getSessionDetail(db, sessionId))?.session.autoFinished).toBe(true);
  });
});
