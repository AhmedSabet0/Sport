import {
  DAY_MS,
  analyzeExercise,
  avgWeeklySetsByMuscle,
  bodyWeightTrend,
  countInWindow,
  setsByMuscle,
  type BodyWeightTrend,
  type ExerciseSession,
  type MuscleSetRow,
  type Point,
} from './analysis';
import { formatSet, type MetricKind } from './strength';
import { MUSCLES, type Muscle, type Profile, type SetLike, type TrendStatus } from './types';

export interface ExerciseSeriesInput {
  exerciseId: number;
  name: string;
  primaryMuscle: Muscle;
  sessions: ExerciseSession[];
}

export interface ExerciseSummary {
  exerciseId: number;
  name: string;
  primaryMuscle: Muscle;
  status: TrendStatus;
  kind: MetricKind;
  pctPerWeek: number;
  first: number;
  last: number;
  best: number;
  bestSet: SetLike | null;
  sessions: number;
  lastSets: SetLike[];
  points: Point[];
}

export interface ProgressSnapshot {
  generatedAt: number;
  overallStatus: TrendStatus;
  counts: Record<TrendStatus, number>;
  sessions: { last7: number; last28: number; targetPerWeek: number; consistencyPct: number };
  exercises: ExerciseSummary[];
  weeklySets: Record<Muscle, number>;
  avgWeeklySets: Record<Muscle, number>;
  bodyWeight: BodyWeightTrend;
}

export function overallStatusFrom(counts: Record<TrendStatus, number>): TrendStatus {
  const rated = counts.progressing + counts.plateau + counts.regressing;
  if (rated === 0) return 'insufficient_data';
  const score = (counts.progressing - counts.regressing) / rated;
  if (score >= 0.34) return 'progressing';
  if (score <= -0.34) return 'regressing';
  return 'plateau';
}

export function buildSnapshot(input: {
  now: number;
  daysPerWeek: number;
  series: ExerciseSeriesInput[];
  muscleRows: MuscleSetRow[];
  sessionTimes: number[];
  bodyPoints: Point[];
}): ProgressSnapshot {
  const { now } = input;
  const exercises: ExerciseSummary[] = input.series
    .map((s) => {
      const a = analyzeExercise(s.sessions);
      return {
        exerciseId: s.exerciseId,
        name: s.name,
        primaryMuscle: s.primaryMuscle,
        status: a.trend.status,
        kind: a.kind,
        pctPerWeek: a.trend.pctPerWeek,
        first: a.trend.first,
        last: a.trend.last,
        best: a.bestValue,
        bestSet: a.best,
        sessions: a.sessions,
        lastSets: a.lastSets,
        points: a.points,
      };
    })
    .filter((e) => e.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));

  const counts: Record<TrendStatus, number> = { progressing: 0, plateau: 0, regressing: 0, insufficient_data: 0 };
  for (const e of exercises) counts[e.status] += 1;

  const last7 = countInWindow(input.sessionTimes, now, 7);
  const last28 = countInWindow(input.sessionTimes, now, 28);
  const target28 = Math.max(1, input.daysPerWeek * 4);

  return {
    generatedAt: now,
    overallStatus: overallStatusFrom(counts),
    counts,
    sessions: {
      last7,
      last28,
      targetPerWeek: input.daysPerWeek,
      consistencyPct: Math.min(100, Math.round((last28 / target28) * 100)),
    },
    exercises,
    weeklySets: setsByMuscle(input.muscleRows, now, 7),
    avgWeeklySets: avgWeeklySetsByMuscle(input.muscleRows, now, 4),
    bodyWeight: bodyWeightTrend(input.bodyPoints, now),
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function nonZero(record: Record<Muscle, number>): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const m of MUSCLES) if (record[m] > 0) out[m] = round1(record[m]);
  return out;
}

/** Compact, already-computed facts for the AI coach. The model interprets numbers; it never computes them. */
export function snapshotForAi(snapshot: ProgressSnapshot, profile: Profile, maxExercises = 15) {
  return {
    athlete: {
      goal: profile.goal,
      level: profile.level,
      planned_days_per_week: profile.daysPerWeek,
      session_minutes: profile.sessionMinutes,
      age: profile.age,
      sex: profile.sex,
      height_cm: profile.heightCm,
      notes: profile.notes || undefined,
    },
    period: 'last 8 weeks (trend), last 4 weeks (consistency and volume)',
    overall_status_computed: snapshot.overallStatus,
    exercise_status_counts: snapshot.counts,
    consistency: {
      workouts_last_7_days: snapshot.sessions.last7,
      workouts_last_28_days: snapshot.sessions.last28,
      planned_per_week: snapshot.sessions.targetPerWeek,
      adherence_pct: snapshot.sessions.consistencyPct,
    },
    exercises: snapshot.exercises.slice(0, maxExercises).map((e) => ({
      name: e.name,
      muscle: e.primaryMuscle,
      metric: e.kind === 'e1rm' ? 'estimated 1RM (kg)' : 'max reps (bodyweight)',
      status: e.status,
      change_pct_per_week: round1(e.pctPerWeek),
      first: round1(e.first),
      latest: round1(e.last),
      best: round1(e.best),
      workouts: e.sessions,
      last_workout_sets: e.lastSets.map(formatSet).join(', '),
    })),
    hard_sets_per_muscle_last_7_days: nonZero(snapshot.weeklySets),
    avg_hard_sets_per_muscle_per_week_last_4_weeks: nonZero(snapshot.avgWeeklySets),
    body_weight: {
      latest_kg: snapshot.bodyWeight.latest === null ? null : round1(snapshot.bodyWeight.latest),
      avg_7_day_kg: snapshot.bodyWeight.average7 === null ? null : round1(snapshot.bodyWeight.average7),
      change_kg_per_week: round1(snapshot.bodyWeight.kgPerWeek),
      direction: snapshot.bodyWeight.direction,
      entries: snapshot.bodyWeight.entries,
    },
  };
}

export const SNAPSHOT_WINDOW_MS = 56 * DAY_MS;
