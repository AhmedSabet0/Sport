import { partsWorked, targetOverlap } from './anatomy';
import { movementOf, movementsRelated } from './guide';
import type { Muscle } from './types';

export interface SwapCandidate {
  id: number;
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  isCompound: boolean;
  equipmentId: number | null;
  equipmentName: string | null;
  avoided: boolean;
  /** When it was last logged, if ever. */
  lastDoneAt?: number | null;
}

export interface SwapSource {
  id: number | null;
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles?: Muscle[];
  isCompound?: boolean;
  equipmentId: number | null;
}

export type SwapMatch = 'same_movement' | 'similar' | 'same_muscle';

export interface Alternative {
  exercise: SwapCandidate;
  match: SwapMatch;
  reason: string;
  score: number;
}

const REASONS: Record<SwapMatch, string> = {
  same_movement: 'Same movement',
  similar: 'Very close',
  same_muscle: 'Same muscle, different movement',
};

/**
 * Replacements for one exercise, best first, only from the equipment the user has.
 * The same movement on a different machine wins, then close movements, then anything for the same muscle.
 */
export function findAlternatives(source: SwapSource, candidates: SwapCandidate[], exclude: number[] = []): Alternative[] {
  const skip = new Set([...exclude, ...(source.id === null ? [] : [source.id])]);
  const movement = movementOf(source.name, source.primaryMuscle);
  const worked = partsWorked(source.name, source.primaryMuscle);
  const result: Alternative[] = [];
  for (const c of candidates) {
    if (skip.has(c.id) || c.avoided || c.name.trim().toLowerCase() === source.name.trim().toLowerCase()) continue;
    const other = movementOf(c.name, c.primaryMuscle);
    const sameMuscle = c.primaryMuscle === source.primaryMuscle;
    let match: SwapMatch;
    if (movement && other === movement && (sameMuscle || movement === 'hinge' || movement === 'squat')) match = 'same_movement';
    else if (sameMuscle && movement && other && movementsRelated(movement, other)) match = 'similar';
    else if (sameMuscle) match = 'same_muscle';
    else continue;

    const otherMachine = c.equipmentId !== source.equipmentId;
    let score = match === 'same_movement' ? 60 : match === 'similar' ? 35 : 10;
    if (otherMachine) score += 15;
    if (sameMuscle) score += 5;
    if (source.isCompound !== undefined && c.isCompound === source.isCompound) score += 8;
    score += 3 * c.secondaryMuscles.filter((m) => source.secondaryMuscles?.includes(m)).length;
    // Same muscle is good, the same part of it is better: upper chest for upper chest.
    const theirs = worked ? partsWorked(c.name, c.primaryMuscle) : null;
    if (worked && theirs) score += Math.round(16 * targetOverlap(worked.levels, theirs.levels));
    if (c.lastDoneAt) score += 6;
    // A loaded exercise is a better stand-in for a loaded one than a bodyweight move.
    if (/bodyweight/i.test(c.equipmentName ?? '')) score -= 5;
    result.push({ exercise: c, match, score, reason: otherMachine ? `${REASONS[match]}, other equipment` : `${REASONS[match]}, same equipment` });
  }
  return result.sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name));
}
