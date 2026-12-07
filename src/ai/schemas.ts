import { z } from 'zod';
import { isCatalogKey } from '../domain/catalog';
import { EQUIPMENT_CATEGORIES, MUSCLES, normalizeCategory, normalizeMuscle, uniqueMuscles } from '../domain/types';

/** Trimmed string; missing/blank values become `fallback`. */
const text = (fallback = '') =>
  z.preprocess((v) => {
    const s = typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
    return s.length > 0 ? s : fallback;
  }, z.string());

const requiredText = z.preprocess((v) => (typeof v === 'string' ? v.trim() : ''), z.string().min(1, 'is required'));

// preprocess (not transform) so a missing key still gets a default under zod v4.
const muscle = z.preprocess((v) => normalizeMuscle(v), z.enum(MUSCLES));

const category = z.preprocess((v) => normalizeCategory(v), z.enum(EQUIPMENT_CATEGORIES));

const muscles = z
  .preprocess((v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []), z.array(z.unknown()))
  .transform((arr) => uniqueMuscles(arr.map((m) => normalizeMuscle(m))));

const toNumber = (v: unknown): number => (typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN);

const intIn = (min: number, max: number, fallback: number) =>
  z.preprocess((v) => {
    const n = toNumber(v);
    return Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n))) : fallback;
  }, z.number());

const numIn = (min: number, max: number, fallback: number) =>
  z.preprocess((v) => {
    const n = toNumber(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  }, z.number());

/** Accepts 12, "12" or "E12"; anything else becomes null. */
const optionalId = z.preprocess((v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'string' ? Number(v.trim().replace(/^[A-Za-z#]+/, '')) : v;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null;
}, z.number().nullable());

const bool = z.preprocess((v) => v === true || v === 'true' || v === 1, z.boolean());

const stringList = z.preprocess(
  (v) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim())
      : typeof v === 'string' && v.trim()
        ? [v.trim()]
        : [],
  z.array(z.string()),
);

/** Keeps the valid items of an array and drops broken ones, instead of failing the whole reply. */
function lenientArray<T>(item: z.ZodType<T>) {
  return z
    .preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.unknown()))
    .transform((arr) =>
      arr.flatMap((value) => {
        const parsed = item.safeParse(value);
        return parsed.success ? [parsed.data] : [];
      }),
    );
}

export const ScannedExerciseSchema = z.object({
  name: requiredText,
  primary_muscle: muscle,
  secondary_muscles: muscles,
  is_compound: bool,
});

/** Only keys that exist in the built-in catalog survive; anything else becomes null. */
const catalogKey = z.preprocess((v) => (isCatalogKey(v) ? v : null), z.string().nullable());

export const ScannedItemSchema = z.object({
  name: requiredText,
  catalog_key: catalogKey,
  category,
  primary_muscles: muscles,
  description: text(),
  confidence: numIn(0, 1, 0.5),
  exercises: lenientArray(ScannedExerciseSchema),
});

export const EquipmentScanSchema = z.object({
  items: lenientArray(ScannedItemSchema),
  notes: text(),
});

export const PlanExerciseSchema = z
  .object({
    exercise_id: optionalId,
    name: requiredText,
    equipment_id: optionalId,
    primary_muscle: muscle,
    sets: intIn(1, 10, 3),
    rep_min: intIn(1, 50, 8),
    rep_max: intIn(1, 50, 12),
    rest_seconds: intIn(15, 600, 90),
    notes: text(),
  })
  .transform((e) => (e.rep_min > e.rep_max ? { ...e, rep_min: e.rep_max, rep_max: e.rep_min } : e));

export const PlanDaySchema = z.object({
  name: text('Day'),
  focus: text(),
  exercises: lenientArray(PlanExerciseSchema),
});

export const PlanSchema = z
  .object({
    name: text('AI plan'),
    notes: text(),
    days: lenientArray(PlanDaySchema).transform((days) => days.filter((d) => d.exercises.length > 0)),
  })
  .refine((p) => p.days.length > 0, { message: 'the plan has no days with exercises' });

export const WorkoutSchema = z
  .object({
    name: text('Workout'),
    notes: text(),
    exercises: lenientArray(PlanExerciseSchema),
  })
  .refine((w) => w.exercises.length > 0, { message: 'the workout has no exercises' });

export const REPORT_STATUSES = ['progressing', 'plateau', 'regressing', 'insufficient_data'] as const;

export const CoachReportSchema = z.object({
  overall_status: z
    .preprocess(
      (v) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/[\s-]+/g, '_') : v),
      z.enum(REPORT_STATUSES),
    )
    .catch('insufficient_data'),
  headline: text(),
  summary: text(),
  wins: stringList,
  concerns: stringList,
  recommendations: lenientArray(z.object({ title: requiredText, detail: text() })),
  next_week_focus: text(),
});

export type ScannedItem = z.output<typeof ScannedItemSchema>;
export type EquipmentScan = z.output<typeof EquipmentScanSchema>;
export type GeneratedPlan = z.output<typeof PlanSchema>;
export type GeneratedWorkout = z.output<typeof WorkoutSchema>;
export type CoachReport = z.output<typeof CoachReportSchema>;
