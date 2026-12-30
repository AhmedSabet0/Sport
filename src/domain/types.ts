export const MUSCLES = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
  'full_body',
  'cardio',
  'other',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT_CATEGORIES = [
  'machine',
  'free_weight',
  'cable',
  'cardio',
  'bench',
  'rack',
  'bodyweight',
  'accessory',
  'other',
] as const;
export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number];

export const GOALS = ['hypertrophy', 'strength', 'fat_loss', 'general_fitness'] as const;
export type Goal = (typeof GOALS)[number];

export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type Level = (typeof LEVELS)[number];

export const SEXES = ['male', 'female', 'unspecified'] as const;
export type Sex = (typeof SEXES)[number];

export const AI_LANGUAGES = ['English', 'Arabic (Egyptian)'] as const;
export type AiLanguage = (typeof AI_LANGUAGES)[number];

export type TrendStatus = 'progressing' | 'plateau' | 'regressing' | 'insufficient_data';

export interface Profile {
  name: string;
  goal: Goal;
  level: Level;
  daysPerWeek: number;
  sessionMinutes: number;
  heightCm: number | null;
  age: number | null;
  sex: Sex;
  notes: string;
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  goal: 'hypertrophy',
  level: 'beginner',
  daysPerWeek: 4,
  sessionMinutes: 60,
  heightCm: null,
  age: null,
  sex: 'unspecified',
  notes: '',
};

export interface AiConfig {
  baseUrl: string;
  visionModel: string;
  textModel: string;
  language: AiLanguage;
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  baseUrl: 'https://openrouter.ai/api/v1',
  visionModel: 'google/gemini-3.5-flash',
  textModel: 'google/gemini-3.5-flash',
  language: 'English',
};

export type EquipmentSource = 'ai' | 'manual' | 'preset';

export interface Equipment {
  id: number;
  name: string;
  category: EquipmentCategory;
  muscles: Muscle[];
  notes: string | null;
  photoUri: string | null;
  source: EquipmentSource;
  /** Set when the item came from (or was matched to) the built-in equipment catalog. */
  catalogKey: string | null;
  createdAt: number;
}

export interface Exercise {
  id: number;
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipmentId: number | null;
  isCompound: boolean;
  archived: boolean;
  /** The user asked never to get this one suggested again. */
  avoided: boolean;
  createdAt: number;
}

export interface Plan {
  id: number;
  name: string;
  goal: string | null;
  notes: string | null;
  isActive: boolean;
  source: string;
  createdAt: number;
}

export interface PlanDay {
  id: number;
  planId: number;
  dayIndex: number;
  name: string;
  focus: string | null;
}

export interface PlanExercise {
  id: number;
  planDayId: number;
  exerciseId: number;
  position: number;
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  notes: string | null;
}

export interface Session {
  id: number;
  planDayId: number | null;
  name: string;
  startedAt: number;
  finishedAt: number | null;
  /** Last thing logged or tapped in it; the clock pauses when this gets old. */
  lastActivityAt: number | null;
  /** True when the app ended it because it was forgotten. */
  autoFinished: boolean;
  notes: string | null;
}

export interface SessionExercise {
  id: number;
  sessionId: number;
  exerciseId: number;
  position: number;
  targetSets: number | null;
  targetRepMin: number | null;
  targetRepMax: number | null;
  restSeconds: number | null;
  notes: string | null;
}

export interface SetLog {
  id: number;
  sessionExerciseId: number;
  setIndex: number;
  weight: number;
  reps: number;
  rpe: number | null;
  completedAt: number;
  hrStart: number | null;
  hrPeak: number | null;
  hrDrop: number | null;
}

export interface BodyMetric {
  id: number;
  date: string;
  weight: number;
  bodyFat: number | null;
  waist: number | null;
  createdAt: number;
}

export interface AiReport {
  id: number;
  kind: string;
  status: string | null;
  content: string;
  model: string | null;
  createdAt: number;
}

export interface SetLike {
  weight: number;
  reps: number;
}

const MUSCLE_SYNONYMS: Record<string, Muscle> = {
  pecs: 'chest',
  pectorals: 'chest',
  upper_chest: 'chest',
  lower_chest: 'chest',
  lats: 'back',
  latissimus_dorsi: 'back',
  upper_back: 'back',
  lower_back: 'back',
  middle_back: 'back',
  traps: 'back',
  trapezius: 'back',
  rhomboids: 'back',
  erector_spinae: 'back',
  delts: 'shoulders',
  deltoids: 'shoulders',
  front_delts: 'shoulders',
  rear_delts: 'shoulders',
  side_delts: 'shoulders',
  shoulder: 'shoulders',
  bicep: 'biceps',
  tricep: 'triceps',
  forearm: 'forearms',
  grip: 'forearms',
  quadriceps: 'quads',
  quad: 'quads',
  legs: 'quads',
  hamstring: 'hamstrings',
  glute: 'glutes',
  gluteus: 'glutes',
  hips: 'glutes',
  calf: 'calves',
  core: 'abs',
  abdominals: 'abs',
  obliques: 'abs',
  ab: 'abs',
  fullbody: 'full_body',
  full: 'full_body',
  total_body: 'full_body',
  whole_body: 'full_body',
  cardiovascular: 'cardio',
  conditioning: 'cardio',
  endurance: 'cardio',
};

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizeMuscle(value: unknown): Muscle {
  if (typeof value !== 'string') return 'other';
  const key = slug(value);
  if ((MUSCLES as readonly string[]).includes(key)) return key as Muscle;
  if (MUSCLE_SYNONYMS[key]) return MUSCLE_SYNONYMS[key];
  for (const muscle of MUSCLES) {
    if (muscle !== 'other' && key.includes(muscle)) return muscle;
  }
  for (const [synonym, muscle] of Object.entries(MUSCLE_SYNONYMS)) {
    if (key.includes(synonym)) return muscle;
  }
  return 'other';
}

const CATEGORY_SYNONYMS: Record<string, EquipmentCategory> = {
  free_weights: 'free_weight',
  dumbbell: 'free_weight',
  dumbbells: 'free_weight',
  barbell: 'free_weight',
  kettlebell: 'free_weight',
  plate_loaded: 'machine',
  selectorized: 'machine',
  cables: 'cable',
  cable_machine: 'cable',
  treadmill: 'cardio',
  bike: 'cardio',
  rower: 'cardio',
  elliptical: 'cardio',
  squat_rack: 'rack',
  power_rack: 'rack',
  smith_machine: 'machine',
  body_weight: 'bodyweight',
  calisthenics: 'bodyweight',
  accessories: 'accessory',
};

export function normalizeCategory(value: unknown): EquipmentCategory {
  if (typeof value !== 'string') return 'other';
  const key = slug(value);
  if ((EQUIPMENT_CATEGORIES as readonly string[]).includes(key)) return key as EquipmentCategory;
  if (CATEGORY_SYNONYMS[key]) return CATEGORY_SYNONYMS[key];
  for (const [synonym, category] of Object.entries(CATEGORY_SYNONYMS)) {
    if (key.includes(synonym)) return category;
  }
  return 'other';
}

export function uniqueMuscles(values: Muscle[]): Muscle[] {
  return Array.from(new Set(values));
}

export function labelize(value: string): string {
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
