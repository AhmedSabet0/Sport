import {
  buildHeartProfile,
  currentBpm,
  fatigue,
  lighterWeight,
  liveAdvice,
  maxHrForAge,
  readyBpm,
  repsAdvice,
  restingFrom,
  setHeart,
  startAdvice,
  summarizeHeart,
  zoneOf,
  type HrSample,
  type LiveState,
  type SetHeartRecord,
} from '../src/domain/heart';
import { recoveryTrend } from '../src/domain/snapshot';

const S = 1000;
const T0 = 1_800_000_000_000;

/** One value every five seconds, linear between the given points (seconds, bpm). */
function curve(...points: [number, number][]): HrSample[] {
  const out: HrSample[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, x] = points[i];
    const [b, y] = points[i + 1];
    for (let t = a; t < b; t += 5) out.push({ at: T0 + t * S, bpm: Math.round(x + ((y - x) * (t - a)) / (b - a)) });
  }
  const last = points[points.length - 1];
  out.push({ at: T0 + last[0] * S, bpm: last[1] });
  return out;
}

function history(workouts: number, perWorkout: number, set: Omit<SetHeartRecord, 'sessionId'>): SetHeartRecord[] {
  return Array.from({ length: workouts * perWorkout }, (_, i) => ({ ...set, sessionId: Math.floor(i / perWorkout) }));
}

const fresh = buildHeartProfile({ age: 30, resting: 60, history: [] });
const learned = buildHeartProfile({ age: 30, resting: 60, history: history(3, 8, { start: 105, peak: 150, drop: 32 }) });

describe('learning what is normal', () => {
  it('starts from the age formula and says that it is still learning', () => {
    expect(maxHrForAge(30)).toBe(187);
    expect(fresh).toMatchObject({ max: 187, maxSource: 'age', learned: false, resting: 60 });
    expect(buildHeartProfile({ age: null, history: [] })).toMatchObject({ maxSource: 'default', restingKnown: false, resting: 70 });
  });

  it('needs both enough workouts and enough sets', () => {
    expect(buildHeartProfile({ age: 30, history: history(2, 20, { start: 100, peak: 150, drop: 30 }) }).learned).toBe(false);
    expect(buildHeartProfile({ age: 30, history: history(3, 5, { start: 100, peak: 150, drop: 30 }) }).learned).toBe(false);
    expect(learned).toMatchObject({ learned: true, typicalPeak: 150, typicalDrop: 32, typicalStart: 105, workouts: 3, sets: 24 });
  });

  it('raises the maximum when a higher pulse was really seen, and trusts a typed one most', () => {
    expect(buildHeartProfile({ age: 30, observedMax: 194, history: [] })).toMatchObject({ max: 194, maxSource: 'observed' });
    expect(buildHeartProfile({ age: 30, observedMax: 160, history: [] }).max).toBe(187);
    expect(buildHeartProfile({ age: 30, observedMax: 194, manualMax: 180, history: [] })).toMatchObject({ max: 180, maxSource: 'manual' });
  });

  it('waits for your usual pulse once learned', () => {
    expect(readyBpm(fresh)).toBe(117);
    expect(readyBpm(learned)).toBe(110);
  });
});

describe('reading a set from the curve', () => {
  const samples = curve([0, 95], [30, 100], [70, 152], [80, 155], [140, 118], [200, 100]);

  it('finds start, peak and how far it fell in a minute', () => {
    expect(setHeart(samples, T0 + 75 * S)).toEqual({ start: 95, peak: 155, drop: 37 });
  });

  it('does not measure the fall when the next set began too early', () => {
    expect(setHeart(samples, T0 + 75 * S, T0 + 110 * S)?.drop).toBeNull();
  });

  it('gives up without a signal', () => {
    expect(setHeart([], T0)).toBeNull();
    expect(currentBpm(samples, T0 + 600 * S)).toBeNull();
  });
});

describe('advice while training', () => {
  const state = (patch: Partial<LiveState> & { samples: HrSample[]; now: number }): LiveState => ({
    profile: fresh,
    lastSetAt: T0,
    restEnd: T0 + 90 * S,
    extraRest: 0,
    sets: [],
    given: [],
    ...patch,
  });

  it('adds rest when the pulse is still high at the end of the timer', () => {
    const samples = curve([0, 160], [90, 138]);
    expect(liveAdvice(state({ samples, now: T0 + 60 * S }))).toBeNull();
    expect(liveAdvice(state({ samples, now: T0 + 87 * S }))).toMatchObject({ kind: 'rest_more', addRest: 30 });
    expect(liveAdvice(state({ samples, now: T0 + 87 * S, extraRest: 90 }))).toBeNull();
  });

  it('says when you are ready early, once', () => {
    const samples = curve([0, 150], [60, 105], [90, 100]);
    expect(liveAdvice(state({ samples, now: T0 + 65 * S }))?.kind).toBe('ready');
    expect(liveAdvice(state({ samples, now: T0 + 70 * S, given: ['ready'] }))).toBeNull();
  });

  it('stops you close to the maximum', () => {
    const samples = curve([0, 181], [30, 183]);
    expect(liveAdvice(state({ samples, now: T0 + 30 * S }))).toMatchObject({ kind: 'stop', addRest: 60 });
  });

  it('says nothing without a fresh pulse', () => {
    expect(liveAdvice(state({ samples: curve([0, 180], [20, 180]), now: T0 + 120 * S }))).toBeNull();
  });

  it('calls it fatigue only against your own normal', () => {
    const slow = { start: 110, peak: 152, drop: 15 };
    expect(fatigue([slow, slow], fresh)).toBeNull();
    expect(fatigue([slow], learned)).toBeNull();
    expect(fatigue([slow, slow], learned)).toMatchObject({ kind: 'lighten', weightFactor: 0.9 });
    expect(fatigue([{ start: 110, peak: 168, drop: 20 }], learned)?.kind).toBe('lighten');
    expect(fatigue([slow, { start: 110, peak: 150, drop: 31 }], learned)).toBeNull();
  });

  it('notices a tired start of the day', () => {
    expect(startAdvice(112, [92, 95])).toBeNull();
    expect(startAdvice(112, [92, 95, 94, 90])?.kind).toBe('high_start');
    expect(startAdvice(99, [92, 95, 94, 90])).toBeNull();
  });
});

describe('advice without a watch', () => {
  it('lowers the weight when reps fall well under the target', () => {
    expect(repsAdvice([{ weight: 60, reps: 5 }], 8)).toMatchObject({ kind: 'lighten', weightFactor: 0.9 });
    expect(repsAdvice([{ weight: 60, reps: 7 }], 8)).toBeNull();
  });

  it('suggests more rest when reps drop at the same weight', () => {
    expect(repsAdvice([{ weight: 60, reps: 12 }, { weight: 60, reps: 8 }], 8)).toMatchObject({ kind: 'rest_more', addRest: 30 });
    expect(repsAdvice([{ weight: 60, reps: 12 }, { weight: 70, reps: 8 }], 8)).toBeNull();
    expect(repsAdvice([{ weight: 0, reps: 3 }], 8)).toBeNull();
  });

  it('rounds the lighter weight to plates that exist', () => {
    expect(lighterWeight(60)).toBe(55);
    expect(lighterWeight(100)).toBe(90);
    expect(lighterWeight(12)).toBe(11);
    expect(lighterWeight(2)).toBe(2);
    expect(lighterWeight(0)).toBe(0);
  });
});

describe('recovery over the weeks', () => {
  const DAY = 86_400_000;
  const sets = (from: number, drop: number, n = 12) => Array.from({ length: n }, (_, i) => ({ at: T0 - (from + (i % 10)) * DAY, peak: 150, drop }));

  it('compares the last two weeks with the weeks before', () => {
    expect(recoveryTrend([...sets(1, 34), ...sets(20, 28)], T0)).toEqual({ dropNow: 34, dropBefore: 28, peakNow: 150, peakBefore: 150 });
    expect(recoveryTrend(sets(1, 34), T0)).toBeNull();
    expect(recoveryTrend([...sets(1, 34, 5), ...sets(20, 28)], T0)).toBeNull();
  });
});

describe('totals', () => {
  it('counts minutes per zone and ignores gaps in the signal', () => {
    const samples = [...curve([0, 70], [300, 70]), ...curve([900, 170], [1200, 170])];
    const summary = summarizeHeart(samples, fresh)!;
    expect(summary).toMatchObject({ avg: 120, max: 170 });
    expect(summary.minutes.map(Math.round)).toEqual([5, 0, 0, 5, 0]);
    expect(summary.load).toBe(25);
    expect(zoneOf(170, fresh).key).toBe('hard');
    expect(summarizeHeart([], fresh)).toBeNull();
  });

  it('takes the calmest stretch as resting pulse', () => {
    const samples = curve([0, 80], [30, 66], [90, 64], [120, 75]);
    expect(restingFrom(samples)).toBe(65);
    expect(restingFrom(samples.slice(0, 5))).toBeNull();
  });
});
