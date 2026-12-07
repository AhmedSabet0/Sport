import type { SetLike } from './types';

/** Epley estimate of a one-rep max. Reps are capped at 15 because the formula drifts above that. */
export function estimate1RM(weight: number, reps: number): number {
  if (!(weight > 0) || !(reps > 0)) return 0;
  if (reps === 1) return weight;
  return weight * (1 + Math.min(reps, 15) / 30);
}

export function roundTo(value: number, step = 0.5): number {
  if (!(step > 0)) return value;
  return Math.round(value / step) * step;
}

export function totalVolume(sets: SetLike[]): number {
  return sets.reduce((sum, s) => sum + Math.max(0, s.weight) * Math.max(0, s.reps), 0);
}

/** True when every set was done without external load (pull-ups, push-ups, ...). */
export function isBodyweightOnly(sets: SetLike[]): boolean {
  return sets.length > 0 && sets.every((s) => !(s.weight > 0));
}

export function bestSet(sets: SetLike[]): SetLike | null {
  if (sets.length === 0) return null;
  if (isBodyweightOnly(sets)) {
    return sets.reduce((best, s) => (s.reps > best.reps ? s : best), sets[0]);
  }
  return sets.reduce(
    (best, s) => (estimate1RM(s.weight, s.reps) > estimate1RM(best.weight, best.reps) ? s : best),
    sets[0],
  );
}

export type MetricKind = 'e1rm' | 'reps';

/**
 * The number used to track an exercise over time: best estimated 1RM for loaded work,
 * best rep count for bodyweight work.
 */
export function performanceValue(sets: SetLike[], kind: MetricKind): number {
  if (sets.length === 0) return 0;
  if (kind === 'reps') return Math.max(...sets.map((s) => s.reps));
  return Math.max(...sets.map((s) => estimate1RM(s.weight, s.reps)));
}

export function metricKindFor(allSets: SetLike[]): MetricKind {
  return allSets.some((s) => s.weight > 0) ? 'e1rm' : 'reps';
}

export function formatSet(set: SetLike): string {
  const weight = Number.isInteger(set.weight) ? String(set.weight) : set.weight.toFixed(1);
  return set.weight > 0 ? `${weight}×${set.reps}` : `BW×${set.reps}`;
}
