import { bestSet, metricKindFor, performanceValue, totalVolume, type MetricKind } from './strength';
import { MUSCLES, type Muscle, type SetLike, type TrendStatus } from './types';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const WEEK_MS = 7 * DAY_MS;

export interface Point {
  t: number;
  v: number;
}

export function linearRegression(points: Point[]): { slopePerDay: number; intercept: number } | null {
  if (points.length < 2) return null;
  const t0 = points[0].t;
  const xs = points.map((p) => (p.t - t0) / DAY_MS);
  const ys = points.map((p) => p.v);
  const n = points.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  if (den === 0) return null;
  const slopePerDay = num / den;
  return { slopePerDay, intercept: meanY - slopePerDay * meanX };
}

export interface TrendResult {
  status: TrendStatus;
  n: number;
  spanDays: number;
  slopePerWeek: number;
  pctPerWeek: number;
  first: number;
  last: number;
  changePct: number;
}

export interface TrendOptions {
  minPoints?: number;
  minSpanDays?: number;
  thresholdPctPerWeek?: number;
}

/** Classify a time series by the slope of a least-squares line, as % of its mean per week. */
export function classifyTrend(input: Point[], options: TrendOptions = {}): TrendResult {
  const { minPoints = 3, minSpanDays = 10, thresholdPctPerWeek = 0.5 } = options;
  const points = [...input].filter((p) => Number.isFinite(p.v)).sort((a, b) => a.t - b.t);
  const n = points.length;
  const first = n ? points[0].v : 0;
  const last = n ? points[n - 1].v : 0;
  const spanDays = n > 1 ? (points[n - 1].t - points[0].t) / DAY_MS : 0;
  const changePct = first > 0 ? ((last - first) / first) * 100 : 0;
  const base = { n, spanDays, first, last, changePct };

  const fit = linearRegression(points);
  if (n < minPoints || spanDays < minSpanDays || !fit) {
    return { ...base, status: 'insufficient_data', slopePerWeek: 0, pctPerWeek: 0 };
  }
  const mean = points.reduce((a, p) => a + p.v, 0) / n;
  const slopePerWeek = fit.slopePerDay * 7;
  const pctPerWeek = mean > 0 ? (slopePerWeek / mean) * 100 : 0;
  let status: TrendStatus = 'plateau';
  if (pctPerWeek > thresholdPctPerWeek) status = 'progressing';
  else if (pctPerWeek < -thresholdPctPerWeek) status = 'regressing';
  return { ...base, status, slopePerWeek, pctPerWeek };
}

export interface ExerciseSession {
  sessionId: number;
  startedAt: number;
  sets: SetLike[];
}

export interface ExerciseProgress {
  kind: MetricKind;
  points: Point[];
  trend: TrendResult;
  best: SetLike | null;
  bestValue: number;
  lastSets: SetLike[];
  sessions: number;
  totalVolume: number;
}

/** @param sessions any order; each holds the sets logged for this exercise in one workout. */
export function analyzeExercise(sessions: ExerciseSession[], options?: TrendOptions): ExerciseProgress {
  const ordered = sessions.filter((s) => s.sets.length > 0).sort((a, b) => a.startedAt - b.startedAt);
  const allSets = ordered.flatMap((s) => s.sets);
  const kind = metricKindFor(allSets);
  const points = ordered.map((s) => ({ t: s.startedAt, v: performanceValue(s.sets, kind) }));
  const trend = classifyTrend(points, options);
  const best = bestSet(allSets);
  return {
    kind,
    points,
    trend,
    best,
    bestValue: points.length ? Math.max(...points.map((p) => p.v)) : 0,
    lastSets: ordered.length ? ordered[ordered.length - 1].sets : [],
    sessions: ordered.length,
    totalVolume: totalVolume(allSets),
  };
}

export interface MuscleSetRow {
  completedAt: number;
  primaryMuscle: Muscle;
}

export function emptyMuscleRecord(): Record<Muscle, number> {
  return Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
}

/** Number of logged working sets per primary muscle in the window [now - days, now]. */
export function setsByMuscle(rows: MuscleSetRow[], now: number, days = 7): Record<Muscle, number> {
  const from = now - days * DAY_MS;
  const result = emptyMuscleRecord();
  for (const row of rows) {
    if (row.completedAt >= from && row.completedAt <= now) result[row.primaryMuscle] += 1;
  }
  return result;
}

/** Average sets per week per muscle over the last `weeks` weeks. */
export function avgWeeklySetsByMuscle(rows: MuscleSetRow[], now: number, weeks = 4): Record<Muscle, number> {
  const totals = setsByMuscle(rows, now, weeks * 7);
  const result = emptyMuscleRecord();
  for (const m of MUSCLES) result[m] = totals[m] / weeks;
  return result;
}

export function countInWindow(timestamps: number[], now: number, days: number): number {
  const from = now - days * DAY_MS;
  return timestamps.filter((t) => t >= from && t <= now).length;
}

/** Trailing moving average over a time window (not a point count), so gaps between weigh-ins are handled. */
export function movingAverage(points: Point[], windowDays = 7): Point[] {
  const ordered = [...points].sort((a, b) => a.t - b.t);
  return ordered.map((p) => {
    const from = p.t - (windowDays - 1) * DAY_MS;
    const window = ordered.filter((q) => q.t >= from && q.t <= p.t);
    return { t: p.t, v: window.reduce((a, q) => a + q.v, 0) / window.length };
  });
}

export interface BodyWeightTrend {
  latest: number | null;
  average7: number | null;
  kgPerWeek: number;
  direction: 'gaining' | 'losing' | 'stable' | 'insufficient_data';
  entries: number;
}

/** Body-weight direction from the last `days` days; ±0.1 kg/week counts as stable. */
export function bodyWeightTrend(points: Point[], now: number, days = 28): BodyWeightTrend {
  const ordered = [...points].sort((a, b) => a.t - b.t);
  const latest = ordered.length ? ordered[ordered.length - 1].v : null;
  const ma = movingAverage(ordered);
  const average7 = ma.length ? ma[ma.length - 1].v : null;
  const recent = ordered.filter((p) => p.t >= now - days * DAY_MS);
  const span = recent.length > 1 ? (recent[recent.length - 1].t - recent[0].t) / DAY_MS : 0;
  const fit = recent.length >= 3 && span >= 7 ? linearRegression(recent) : null;
  if (!fit) {
    return { latest, average7, kgPerWeek: 0, direction: 'insufficient_data', entries: ordered.length };
  }
  const kgPerWeek = fit.slopePerDay * 7;
  const direction = kgPerWeek > 0.1 ? 'gaining' : kgPerWeek < -0.1 ? 'losing' : 'stable';
  return { latest, average7, kgPerWeek, direction, entries: ordered.length };
}

/** Did this session beat everything before it? Returns the improvement, or null. */
export function detectPR(previous: SetLike[], current: SetLike[]): { kind: MetricKind; before: number; after: number } | null {
  if (current.length === 0 || previous.length === 0) return null;
  const kind = metricKindFor([...previous, ...current]);
  const before = performanceValue(previous, kind);
  const after = performanceValue(current, kind);
  return after > before ? { kind, before, after } : null;
}
