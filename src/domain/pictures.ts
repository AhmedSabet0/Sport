import { EQUIPMENT_CATALOG } from './catalog';
import { movementOf } from './guide';
import type { Muscle } from './types';

/** File name part of a picture, the same rule as in art/render.py. */
export function pictureSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Picture slug of a machine: its own cover, or its first exercise. */
export function machineSlugs(catalogKey: string): string[] {
  const item = EQUIPMENT_CATALOG.find((i) => i.key === catalogKey);
  return [`machine-${pictureSlug(catalogKey)}`, ...(item?.exercises.map((e) => pictureSlug(e.name)) ?? [])];
}

const FILLER = new Set(['the', 'a', 'with', 'on', 'and', 'machine', 'seated', 'standing', 'grip', 'exercise']);
const SYNONYMS: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell', dumbbells: 'dumbbell', rows: 'row', curls: 'curl', presses: 'press', flyes: 'fly', flys: 'fly', flye: 'fly', raises: 'raise', squats: 'squat', pullup: 'pull', pullups: 'pull', pulldowns: 'pulldown' };

function words(name: string): Set<string> {
  return new Set(
    name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .map((w) => SYNONYMS[w] ?? w)
      .filter((w) => w && !FILLER.has(w)),
  );
}

/**
 * The catalog exercise that shows the same movement as an exercise added by the user or the AI, or null.
 * It has to be the same muscle and the same movement with most words in common, so the picture is never wrong.
 */
export function closestCatalogExercise(name: string, muscle: Muscle): string | null {
  const movement = movementOf(name, muscle);
  if (!movement) return null;
  const mine = words(name);
  let best: { name: string; score: number } | null = null;
  for (const e of EQUIPMENT_CATALOG.flatMap((i) => i.exercises)) {
    if (e.primaryMuscle !== muscle || movementOf(e.name, muscle) !== movement) continue;
    const theirs = words(e.name);
    const shared = [...mine].filter((w) => theirs.has(w)).length;
    const score = shared / new Set([...mine, ...theirs]).size;
    if (score >= 0.5 && (!best || score > best.score)) best = { name: e.name, score };
  }
  return best?.name ?? null;
}
