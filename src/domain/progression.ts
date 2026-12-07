import { roundTo } from './strength';
import type { SetLike } from './types';

export interface Target {
  sets: number;
  repMin: number;
  repMax: number;
}

export type SuggestionReason = 'no_history' | 'increase_weight' | 'add_reps' | 'repeat' | 'deload';

export interface Suggestion {
  /** null means "no history, pick a weight you can do for the target reps". */
  weight: number | null;
  reps: number;
  reason: SuggestionReason;
  message: string;
}

export function weightIncrement(weight: number): number {
  return weight >= 20 ? 2.5 : 1;
}

function topWeightSets(sets: SetLike[]): { top: number; work: SetLike[] } {
  const top = Math.max(...sets.map((s) => s.weight));
  return { top, work: sets.filter((s) => s.weight === top) };
}

function fmt(weight: number): string {
  return Number.isInteger(weight) ? String(weight) : weight.toFixed(1);
}

/**
 * Double progression: stay at a weight until every working set reaches the top of the rep range,
 * then add load. Two sessions in a row below the bottom of the range trigger a ~10% deload.
 *
 * @param history previous sessions for this exercise, most recent first; each entry is that session's sets.
 */
export function suggestNext(target: Target, history: SetLike[][]): Suggestion {
  const repMin = Math.max(1, Math.min(target.repMin, target.repMax));
  const repMax = Math.max(target.repMin, target.repMax);
  const sessions = history.filter((s) => s.length > 0);
  const last = sessions[0];

  if (!last) {
    return {
      weight: null,
      reps: repMin,
      reason: 'no_history',
      message: `First time: pick a weight you can lift for ${repMin}-${repMax} clean reps.`,
    };
  }

  const { top, work } = topWeightSets(last);
  const minReps = Math.min(...work.map((s) => s.reps));
  const neededSets = Math.max(1, target.sets);

  if (!(top > 0)) {
    const reps = Math.max(repMin, minReps + 1);
    return {
      weight: 0,
      reps,
      reason: 'add_reps',
      message: `Bodyweight: aim for ${reps} reps per set.`,
    };
  }

  const countedSets = work.slice(0, neededSets);
  const allAtTop = work.length >= neededSets && countedSets.every((s) => s.reps >= repMax);
  if (allAtTop) {
    const next = roundTo(top + weightIncrement(top), 0.25);
    return {
      weight: next,
      reps: repMin,
      reason: 'increase_weight',
      message: `You hit ${repMax} reps on every set last time. Go up to ${fmt(next)} kg.`,
    };
  }

  const missedMin = work.some((s) => s.reps < repMin);
  if (missedMin) {
    const previous = sessions[1];
    if (previous) {
      const prev = topWeightSets(previous);
      const prevMissed = prev.top === top && prev.work.some((s) => s.reps < repMin);
      if (prevMissed) {
        const deload = roundTo(top * 0.9, 0.5);
        return {
          weight: deload,
          reps: repMax,
          reason: 'deload',
          message: `Two sessions below ${repMin} reps at ${fmt(top)} kg. Deload to ${fmt(deload)} kg and rebuild.`,
        };
      }
    }
    return {
      weight: top,
      reps: repMin,
      reason: 'repeat',
      message: `Repeat ${fmt(top)} kg and get at least ${repMin} reps on every set.`,
    };
  }

  const reps = Math.min(repMax, minReps + 1);
  return {
    weight: top,
    reps,
    reason: 'add_reps',
    message: `Stay at ${fmt(top)} kg and add a rep: aim for ${reps}+ per set.`,
  };
}
