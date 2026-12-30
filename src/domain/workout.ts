import { DAY_MS, type MuscleSetRow } from './analysis';
import type { Goal, Muscle } from './types';

export const FOCUSES = [
  { key: 'push', label: 'Push', muscles: ['chest', 'shoulders', 'triceps'] },
  { key: 'pull', label: 'Pull', muscles: ['back', 'biceps', 'forearms'] },
  { key: 'legs', label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { key: 'chest', label: 'Chest', muscles: ['chest', 'triceps'] },
  { key: 'back', label: 'Back', muscles: ['back', 'biceps'] },
  { key: 'shoulders', label: 'Shoulders', muscles: ['shoulders'] },
  { key: 'arms', label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  { key: 'upper', label: 'Upper body', muscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
  { key: 'lower', label: 'Lower body', muscles: ['quads', 'hamstrings', 'glutes', 'calves', 'abs'] },
  { key: 'full_body', label: 'Full body', muscles: ['quads', 'chest', 'back', 'hamstrings', 'shoulders', 'abs'] },
  { key: 'core', label: 'Abs', muscles: ['abs'] },
] as const satisfies readonly { key: string; label: string; muscles: readonly Muscle[] }[];

export type FocusKey = (typeof FOCUSES)[number]['key'];
export type Focus = (typeof FOCUSES)[number];

export function getFocus(key: string): Focus | null {
  return FOCUSES.find((f) => f.key === key) ?? null;
}

export const ENERGY_LEVELS = ['low', 'normal', 'high'] as const;
export type Energy = (typeof ENERGY_LEVELS)[number];

export interface CandidateExercise {
  id: number;
  name: string;
  primaryMuscle: Muscle;
  isCompound: boolean;
  equipmentId: number | null;
  /** The user asked never to get this one again. */
  avoided?: boolean;
  /** When it was last logged, if ever. */
  lastDoneAt: number | null;
}

export interface WorkoutExercise {
  exerciseId: number | null;
  name: string;
  primaryMuscle: Muscle;
  equipmentId: number | null;
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  notes: string;
}

export interface WorkoutDraft {
  name: string;
  notes: string;
  exercises: WorkoutExercise[];
}

interface Scheme {
  repMin: number;
  repMax: number;
  rest: number;
  sets: number;
}

/** Rep ranges and rest by goal, for big lifts and for isolation work. */
export function repScheme(goal: Goal, compound: boolean): Scheme {
  const table: Record<Goal, { compound: Scheme; isolation: Scheme }> = {
    strength: { compound: { repMin: 4, repMax: 6, rest: 150, sets: 4 }, isolation: { repMin: 8, repMax: 12, rest: 90, sets: 3 } },
    hypertrophy: { compound: { repMin: 6, repMax: 10, rest: 120, sets: 3 }, isolation: { repMin: 10, repMax: 15, rest: 75, sets: 3 } },
    fat_loss: { compound: { repMin: 8, repMax: 12, rest: 75, sets: 3 }, isolation: { repMin: 12, repMax: 15, rest: 45, sets: 3 } },
    general_fitness: { compound: { repMin: 8, repMax: 12, rest: 90, sets: 3 }, isolation: { repMin: 10, repMax: 15, rest: 60, sets: 2 } },
  };
  return compound ? table[goal].compound : table[goal].isolation;
}

/** Working-set budget for a session: about 3 minutes per set including rest, scaled by how you feel. */
export function setBudget(minutes: number, energy: Energy): number {
  const base = minutes / 3;
  const scale = energy === 'low' ? 0.75 : energy === 'high' ? 1.1 : 1;
  return Math.max(6, Math.min(30, Math.round(base * scale)));
}

/**
 * Offline workout builder (no AI): one main lift per target muscle, then accessories round-robin,
 * until the set budget is used. Lifts you have done before are preferred so progress stays trackable.
 */
export function buildQuickWorkout(
  focus: Focus,
  candidates: CandidateExercise[],
  options: { minutes: number; goal: Goal; energy: Energy },
): WorkoutDraft {
  const budget = setBudget(options.minutes, options.energy);
  const muscles = focus.muscles as readonly Muscle[];
  const pool = candidates.filter((c) => !c.avoided && muscles.includes(c.primaryMuscle));
  const rank = (a: CandidateExercise, b: CandidateExercise) =>
    (b.lastDoneAt ?? -1) - (a.lastDoneAt ?? -1) || a.name.localeCompare(b.name);
  const used = new Set<number>();
  const chosen: WorkoutExercise[] = [];
  let sets = 0;

  const add = (c: CandidateExercise) => {
    const scheme = repScheme(options.goal, c.isCompound);
    const extra = options.energy === 'high' && c.isCompound ? 1 : 0;
    const count = Math.max(2, Math.min(scheme.sets + extra, budget - sets));
    used.add(c.id);
    sets += count;
    chosen.push({
      exerciseId: c.id,
      name: c.name,
      primaryMuscle: c.primaryMuscle,
      equipmentId: c.equipmentId,
      sets: count,
      repMin: scheme.repMin,
      repMax: scheme.repMax,
      restSeconds: scheme.rest,
      notes: '',
    });
  };

  for (const muscle of muscles) {
    if (sets >= budget || chosen.length >= 8) break;
    const main = pool.filter((c) => c.primaryMuscle === muscle && c.isCompound && !used.has(c.id)).sort(rank)[0];
    if (main) add(main);
  }
  let progress = true;
  while (sets < budget && chosen.length < 8 && progress) {
    progress = false;
    for (const muscle of muscles) {
      if (sets >= budget || chosen.length >= 8) break;
      const next = pool.filter((c) => c.primaryMuscle === muscle && !used.has(c.id)).sort((a, b) => Number(a.isCompound) - Number(b.isCompound) || rank(a, b))[0];
      if (next) {
        add(next);
        progress = true;
      }
    }
  }

  // Compound lifts first, isolation last.
  chosen.sort((a, b) => {
    const ca = candidates.find((c) => c.id === a.exerciseId)?.isCompound ? 0 : 1;
    const cb = candidates.find((c) => c.id === b.exerciseId)?.isCompound ? 0 : 1;
    return ca - cb;
  });

  return {
    name: `${focus.label} workout`,
    notes: chosen.length ? '' : 'No exercises for these muscles in your gym yet. Add equipment first.',
    exercises: chosen,
  };
}

export interface MuscleRecency {
  muscle: Muscle;
  sets: number;
  daysAgo: number;
}

/** Muscles trained in the last `days` days, most recent first. */
export function recentlyTrained(rows: MuscleSetRow[], now: number, days = 3): MuscleRecency[] {
  const from = now - days * DAY_MS;
  const byMuscle = new Map<Muscle, { sets: number; last: number }>();
  for (const row of rows) {
    if (row.completedAt < from || row.completedAt > now || row.primaryMuscle === 'other') continue;
    const entry = byMuscle.get(row.primaryMuscle) ?? { sets: 0, last: 0 };
    entry.sets += 1;
    entry.last = Math.max(entry.last, row.completedAt);
    byMuscle.set(row.primaryMuscle, entry);
  }
  return Array.from(byMuscle.entries())
    .map(([muscle, e]) => ({ muscle, sets: e.sets, daysAgo: Math.floor((now - e.last) / DAY_MS) }))
    .sort((a, b) => a.daysAgo - b.daysAgo || b.sets - a.sets);
}

/** Share of a focus's muscles that were hit in the last 48 hours (0 = fully fresh). */
export function focusFatigue(focus: Focus, recent: MuscleRecency[]): number {
  const muscles = focus.muscles as readonly Muscle[];
  const tired = muscles.filter((m) => recent.some((r) => r.muscle === m && r.daysAgo < 2 && r.sets >= 3));
  return tired.length / muscles.length;
}

/**
 * What to train today: the split whose muscles have rested longest. Only the three classic days are
 * compared, so the advice stays easy to follow. Null when there is no history yet.
 */
export function suggestFocus(rows: MuscleSetRow[], now: number): { key: FocusKey; restDays: number | null } | null {
  if (rows.length === 0) return null;
  const last = new Map<Muscle, number>();
  for (const r of rows) last.set(r.primaryMuscle, Math.max(last.get(r.primaryMuscle) ?? 0, r.completedAt));
  const options = (['push', 'pull', 'legs'] as const).map((key) => {
    const focus = getFocus(key) as Focus;
    const times = (focus.muscles as readonly Muscle[]).map((m) => last.get(m)).filter((t): t is number => t !== undefined);
    return { key, at: times.length ? Math.max(...times) : null };
  });
  options.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const best = options[0];
  return { key: best.key, restDays: best.at === null ? null : Math.floor((now - best.at) / DAY_MS) };
}
