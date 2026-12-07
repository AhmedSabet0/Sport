import {
  DAY_MS,
  analyzeExercise,
  bodyWeightTrend,
  classifyTrend,
  detectPR,
  movingAverage,
  setsByMuscle,
  type Point,
} from '../src/domain/analysis';
import { suggestNext } from '../src/domain/progression';
import { buildSnapshot, overallStatusFrom, snapshotForAi } from '../src/domain/snapshot';
import { bestSet, estimate1RM, formatSet, performanceValue } from '../src/domain/strength';
import { CATALOG_SECTIONS, EQUIPMENT_CATALOG, isCatalogKey } from '../src/domain/catalog';
import {
  DEFAULT_PROFILE,
  EQUIPMENT_CATEGORIES,
  MUSCLES,
  normalizeCategory,
  normalizeMuscle,
  type Muscle,
} from '../src/domain/types';
import { buildQuickWorkout, focusFatigue, getFocus, recentlyTrained, setBudget } from '../src/domain/workout';

const T0 = new Date(2026, 10, 1, 18, 0).getTime();
const day = (n: number) => T0 + n * DAY_MS;

describe('strength', () => {
  it('estimates 1RM with Epley and handles edge cases', () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 1);
    expect(estimate1RM(0, 10)).toBe(0);
    expect(estimate1RM(50, 0)).toBe(0);
    expect(estimate1RM(100, 30)).toBeCloseTo(estimate1RM(100, 15));
  });

  it('picks the best set by e1RM, or by reps for bodyweight', () => {
    expect(bestSet([{ weight: 100, reps: 3 }, { weight: 90, reps: 8 }])).toEqual({ weight: 90, reps: 8 });
    expect(bestSet([{ weight: 0, reps: 8 }, { weight: 0, reps: 12 }])).toEqual({ weight: 0, reps: 12 });
    expect(bestSet([])).toBeNull();
    expect(performanceValue([{ weight: 0, reps: 9 }], 'reps')).toBe(9);
    expect(formatSet({ weight: 62.5, reps: 8 })).toBe('62.5×8');
    expect(formatSet({ weight: 0, reps: 10 })).toBe('BW×10');
  });
});

describe('normalizers', () => {
  it('maps synonyms to known muscles and categories', () => {
    expect(normalizeMuscle('Lats')).toBe('back');
    expect(normalizeMuscle('Quadriceps')).toBe('quads');
    expect(normalizeMuscle('rear delts')).toBe('shoulders');
    expect(normalizeMuscle('Core')).toBe('abs');
    expect(normalizeMuscle('full body')).toBe('full_body');
    expect(normalizeMuscle(42)).toBe('other');
    expect(normalizeCategory('Free weights')).toBe('free_weight');
    expect(normalizeCategory('Smith machine')).toBe('machine');
    expect(normalizeCategory('Treadmill')).toBe('cardio');
    expect(normalizeCategory(undefined)).toBe('other');
  });
});

describe('suggestNext (double progression)', () => {
  const target = { sets: 3, repMin: 8, repMax: 12 };

  it('asks for a starting weight without history', () => {
    const s = suggestNext(target, []);
    expect(s).toMatchObject({ weight: null, reps: 8, reason: 'no_history' });
  });

  it('adds weight when every set hit the top of the range', () => {
    const s = suggestNext(target, [[{ weight: 60, reps: 12 }, { weight: 60, reps: 12 }, { weight: 60, reps: 13 }]]);
    expect(s).toMatchObject({ weight: 62.5, reps: 8, reason: 'increase_weight' });
  });

  it('uses a smaller jump for light weights', () => {
    const s = suggestNext(target, [[{ weight: 10, reps: 12 }, { weight: 10, reps: 12 }, { weight: 10, reps: 12 }]]);
    expect(s.weight).toBe(11);
  });

  it('does not add weight if fewer sets than planned were done', () => {
    const s = suggestNext(target, [[{ weight: 60, reps: 12 }, { weight: 60, reps: 12 }]]);
    expect(s).toMatchObject({ weight: 60, reason: 'add_reps', reps: 12 });
  });

  it('adds a rep while inside the range', () => {
    const s = suggestNext(target, [[{ weight: 60, reps: 10 }, { weight: 60, reps: 9 }, { weight: 60, reps: 9 }]]);
    expect(s).toMatchObject({ weight: 60, reps: 10, reason: 'add_reps' });
  });

  it('repeats the weight after one session below the range', () => {
    const s = suggestNext(target, [[{ weight: 60, reps: 8 }, { weight: 60, reps: 6 }]]);
    expect(s).toMatchObject({ weight: 60, reps: 8, reason: 'repeat' });
  });

  it('deloads after two sessions below the range at the same weight', () => {
    const history = [
      [{ weight: 60, reps: 7 }, { weight: 60, reps: 6 }],
      [{ weight: 60, reps: 8 }, { weight: 60, reps: 6 }],
    ];
    expect(suggestNext(target, history)).toMatchObject({ weight: 54, reason: 'deload', reps: 12 });
  });

  it('judges the top working weight, not warm-ups', () => {
    const s = suggestNext(target, [
      [{ weight: 40, reps: 12 }, { weight: 60, reps: 12 }, { weight: 60, reps: 12 }, { weight: 60, reps: 12 }],
    ]);
    expect(s).toMatchObject({ weight: 62.5, reason: 'increase_weight' });
  });

  it('progresses bodyweight work by reps', () => {
    const s = suggestNext(target, [[{ weight: 0, reps: 9 }, { weight: 0, reps: 8 }]]);
    expect(s).toMatchObject({ weight: 0, reps: 9, reason: 'add_reps' });
  });
});

describe('trend analysis', () => {
  const series = (values: number[], gapDays = 4): Point[] => values.map((v, i) => ({ t: day(i * gapDays), v }));

  it('detects progress, plateau and regression', () => {
    expect(classifyTrend(series([100, 102, 104, 106, 108])).status).toBe('progressing');
    expect(classifyTrend(series([100, 100.2, 99.9, 100.1, 100])).status).toBe('plateau');
    expect(classifyTrend(series([100, 97, 95, 92])).status).toBe('regressing');
  });

  it('needs enough points and time', () => {
    expect(classifyTrend(series([100, 110])).status).toBe('insufficient_data');
    expect(classifyTrend(series([100, 105, 110], 1)).status).toBe('insufficient_data');
  });

  it('reports change per week as a percentage', () => {
    const r = classifyTrend([
      { t: day(0), v: 100 },
      { t: day(7), v: 102 },
      { t: day(14), v: 104 },
    ]);
    expect(r.slopePerWeek).toBeCloseTo(2);
    expect(r.pctPerWeek).toBeCloseTo(1.96, 1);
    expect(r.changePct).toBeCloseTo(4);
  });

  it('analyzes an exercise from its sessions', () => {
    const a = analyzeExercise([
      { sessionId: 3, startedAt: day(14), sets: [{ weight: 65, reps: 10 }] },
      { sessionId: 1, startedAt: day(0), sets: [{ weight: 60, reps: 10 }, { weight: 60, reps: 9 }] },
      { sessionId: 2, startedAt: day(7), sets: [{ weight: 62.5, reps: 10 }] },
    ]);
    expect(a.kind).toBe('e1rm');
    expect(a.sessions).toBe(3);
    expect(a.trend.status).toBe('progressing');
    expect(a.lastSets).toEqual([{ weight: 65, reps: 10 }]);
    expect(a.best).toEqual({ weight: 65, reps: 10 });
  });

  it('computes a time-window moving average', () => {
    const ma = movingAverage([
      { t: day(0), v: 80 },
      { t: day(1), v: 82 },
      { t: day(10), v: 78 },
    ]);
    expect(ma.map((p) => p.v)).toEqual([80, 81, 78]);
  });

  it('classifies body-weight direction', () => {
    const points = [0, 7, 14, 21].map((d, i) => ({ t: day(d), v: 90 - i * 0.5 }));
    const trend = bodyWeightTrend(points, day(21));
    expect(trend.direction).toBe('losing');
    expect(trend.kgPerWeek).toBeCloseTo(-0.5);
    expect(trend.latest).toBe(88.5);
    expect(bodyWeightTrend(points.slice(0, 2), day(21)).direction).toBe('insufficient_data');
  });

  it('counts sets per muscle inside the window only', () => {
    const now = day(10);
    const result = setsByMuscle(
      [
        { completedAt: day(9), primaryMuscle: 'chest' },
        { completedAt: day(8), primaryMuscle: 'chest' },
        { completedAt: day(1), primaryMuscle: 'chest' },
        { completedAt: day(9), primaryMuscle: 'back' },
      ],
      now,
    );
    expect(result.chest).toBe(2);
    expect(result.back).toBe(1);
    expect(result.quads).toBe(0);
  });

  it('detects personal records', () => {
    expect(detectPR([{ weight: 100, reps: 5 }], [{ weight: 100, reps: 6 }])).toMatchObject({ kind: 'e1rm' });
    expect(detectPR([{ weight: 100, reps: 5 }], [{ weight: 95, reps: 5 }])).toBeNull();
    expect(detectPR([], [{ weight: 95, reps: 5 }])).toBeNull();
    expect(detectPR([{ weight: 0, reps: 8 }], [{ weight: 0, reps: 10 }])).toMatchObject({ kind: 'reps', after: 10 });
  });
});

describe('snapshot', () => {
  it('summarizes progress and feeds the AI only computed facts', () => {
    const now = day(28);
    const snapshot = buildSnapshot({
      now,
      daysPerWeek: 3,
      series: [
        {
          exerciseId: 1,
          name: 'Bench Press',
          primaryMuscle: 'chest',
          sessions: [0, 7, 14, 21].map((d, i) => ({
            sessionId: i + 1,
            startedAt: day(d),
            sets: [{ weight: 60 + i * 2.5, reps: 8 }],
          })),
        },
        {
          exerciseId: 2,
          name: 'Pull-up',
          primaryMuscle: 'back',
          sessions: [{ sessionId: 9, startedAt: day(21), sets: [{ weight: 0, reps: 8 }] }],
        },
      ],
      muscleRows: [
        { completedAt: day(27), primaryMuscle: 'chest' },
        { completedAt: day(20), primaryMuscle: 'back' },
      ],
      sessionTimes: [day(0), day(7), day(14), day(21), day(27)],
      bodyPoints: [{ t: day(27), v: 80 }],
    });
    expect(snapshot.exercises[0].name).toBe('Bench Press');
    expect(snapshot.exercises[0].status).toBe('progressing');
    expect(snapshot.counts.insufficient_data).toBe(1);
    expect(snapshot.overallStatus).toBe('progressing');
    expect(snapshot.sessions.last7).toBe(2);
    expect(snapshot.sessions.last28).toBe(5);
    expect(snapshot.sessions.consistencyPct).toBe(42);

    const forAi = snapshotForAi(snapshot, { ...DEFAULT_PROFILE, goal: 'strength' });
    expect(forAi.athlete.goal).toBe('strength');
    expect(forAi.exercises[1].metric).toContain('reps');
    expect(forAi.hard_sets_per_muscle_last_7_days).toEqual({ chest: 1 });
    expect(JSON.stringify(forAi)).not.toContain('points');
  });

  it('derives the overall status from per-exercise trends', () => {
    expect(overallStatusFrom({ progressing: 0, plateau: 0, regressing: 0, insufficient_data: 4 })).toBe('insufficient_data');
    expect(overallStatusFrom({ progressing: 3, plateau: 1, regressing: 0, insufficient_data: 0 })).toBe('progressing');
    expect(overallStatusFrom({ progressing: 1, plateau: 2, regressing: 1, insufficient_data: 0 })).toBe('plateau');
    expect(overallStatusFrom({ progressing: 0, plateau: 1, regressing: 3, insufficient_data: 0 })).toBe('regressing');
  });
});

describe('equipment catalog', () => {
  it('has unique keys, valid data and keeps the v1 preset keys', () => {
    const keys = EQUIPMENT_CATALOG.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const item of EQUIPMENT_CATALOG) {
      expect(CATALOG_SECTIONS).toContain(item.section);
      expect(EQUIPMENT_CATEGORIES).toContain(item.category);
      expect(item.exercises.length).toBeGreaterThan(0);
      for (const m of item.muscles) expect(MUSCLES).toContain(m);
      for (const e of item.exercises) expect(MUSCLES).toContain(e.primaryMuscle);
    }
    for (const key of ['dumbbells', 'barbell', 'adjustable_bench', 'pullup_bar', 'dip_station', 'floor', 'cable_station', 'leg_press', 'treadmill']) {
      expect(isCatalogKey(key)).toBe(true);
    }
    expect(isCatalogKey('made_up')).toBe(false);
  });
});

describe('workout of the day', () => {
  const now = day(30);
  const ex = (id: number, name: string, primaryMuscle: Muscle, isCompound: boolean, lastDoneAt: number | null = null) => ({
    id,
    name,
    primaryMuscle,
    isCompound,
    equipmentId: 1,
    lastDoneAt,
  });
  const library = [
    ex(1, 'Machine Chest Press', 'chest', true),
    ex(2, 'Barbell Bench Press', 'chest', true, day(25)),
    ex(3, 'Pec Deck Fly', 'chest', false),
    ex(4, 'Machine Shoulder Press', 'shoulders', true),
    ex(5, 'Cable Lateral Raise', 'shoulders', false),
    ex(6, 'Cable Triceps Pushdown', 'triceps', false),
    ex(7, 'Lat Pulldown', 'back', true),
    ex(8, 'Leg Press', 'quads', true),
  ];

  it('budgets working sets from time and energy', () => {
    expect(setBudget(60, 'normal')).toBe(20);
    expect(setBudget(60, 'low')).toBe(15);
    expect(setBudget(60, 'high')).toBe(22);
    expect(setBudget(10, 'normal')).toBe(6);
    expect(setBudget(300, 'high')).toBe(30);
  });

  it('builds a push session: main lifts first, only push muscles, inside the budget', () => {
    const w = buildQuickWorkout(getFocus('push')!, library, { minutes: 45, goal: 'hypertrophy', energy: 'normal' });
    const names = w.exercises.map((e) => e.name);
    expect(names[0]).toBe('Barbell Bench Press');
    expect(names).toContain('Machine Shoulder Press');
    expect(names).toContain('Cable Triceps Pushdown');
    expect(names).not.toContain('Lat Pulldown');
    expect(names).not.toContain('Leg Press');
    const sets = w.exercises.reduce((a, e) => a + e.sets, 0);
    expect(sets).toBeLessThanOrEqual(setBudget(45, 'normal') + 1);
    const firstIsolation = w.exercises.findIndex((e) => ['Pec Deck Fly', 'Cable Lateral Raise', 'Cable Triceps Pushdown'].includes(e.name));
    const lastCompound = Math.max(...w.exercises.map((e, i) => (['Barbell Bench Press', 'Machine Chest Press', 'Machine Shoulder Press'].includes(e.name) ? i : -1)));
    expect(lastCompound).toBeLessThan(firstIsolation);
    expect(w.exercises[0]).toMatchObject({ repMin: 6, repMax: 10, restSeconds: 120 });
  });

  it('explains when the gym has nothing for the focus', () => {
    const w = buildQuickWorkout(getFocus('legs')!, library.filter((e) => e.primaryMuscle !== 'quads'), {
      minutes: 60,
      goal: 'strength',
      energy: 'normal',
    });
    expect(w.exercises).toEqual([]);
    expect(w.notes).toMatch(/No exercises/);
  });

  it('knows what was trained recently and flags tired focuses', () => {
    const rows = [
      ...Array.from({ length: 6 }, () => ({ completedAt: now - 0.5 * DAY_MS, primaryMuscle: 'chest' as Muscle })),
      ...Array.from({ length: 4 }, () => ({ completedAt: now - 0.6 * DAY_MS, primaryMuscle: 'triceps' as Muscle })),
      { completedAt: now - 2.5 * DAY_MS, primaryMuscle: 'quads' as Muscle },
      { completedAt: now - 9 * DAY_MS, primaryMuscle: 'back' as Muscle },
    ];
    const recent = recentlyTrained(rows, now);
    expect(recent.map((r) => [r.muscle, r.sets, r.daysAgo])).toEqual([
      ['chest', 6, 0],
      ['triceps', 4, 0],
      ['quads', 1, 2],
    ]);
    expect(focusFatigue(getFocus('push')!, recent)).toBeCloseTo(2 / 3);
    expect(focusFatigue(getFocus('pull')!, recent)).toBe(0);
  });
});
