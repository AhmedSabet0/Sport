import { closestCatalogExercise } from './pictures';
import { guideFor, movementOf, type Movement } from './guide';
import type { Muscle } from './types';

/** How hard a part works in an exercise: 3 = high, 2 = medium, 1 = low. */
export type Level = 1 | 2 | 3;
export const LEVELS_DOWN: Level[] = [3, 2, 1];
export const LEVEL_NAMES: Record<Level, string> = { 3: 'High', 2: 'Medium', 1: 'Low' };

/** Close-up pictures (assets/muscles). Each one shows a few neighbouring parts. */
export const MUSCLE_VIEWS = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  quads: 'Quads',
  glutes: 'Glutes and hamstrings',
  calves: 'Calves',
} as const;
export type MuscleView = keyof typeof MUSCLE_VIEWS;

interface PartInfo {
  /** Short name, used on the picture. */
  name: string;
  /** Where it is, in plain words. */
  where: string;
  muscle: Muscle;
  /** Name of the group when all of its parts are meant. */
  group: string;
  /** Pictures it can be seen in, the best one first. */
  views: MuscleView[];
}

export const PARTS = {
  chest_upper: { name: 'Upper chest', where: 'below the collarbone', muscle: 'chest', group: 'Chest', views: ['chest'] },
  chest_middle: { name: 'Middle chest', where: 'the thick middle part', muscle: 'chest', group: 'Chest', views: ['chest'] },
  chest_lower: { name: 'Lower chest', where: 'the lower edge', muscle: 'chest', group: 'Chest', views: ['chest'] },

  traps_upper: { name: 'Upper traps', where: 'from the neck to the shoulder', muscle: 'back', group: 'Traps', views: ['back'] },
  traps_middle: { name: 'Middle traps', where: 'between the shoulder blades', muscle: 'back', group: 'Traps', views: ['back'] },
  traps_lower: { name: 'Lower traps', where: 'the point in the middle of the back', muscle: 'back', group: 'Traps', views: ['back'] },
  teres: { name: 'Teres', where: 'on the shoulder blade, near the armpit', muscle: 'back', group: 'Teres', views: ['back'] },
  lats_upper: { name: 'Upper lats', where: 'below the armpit', muscle: 'back', group: 'Lats', views: ['back'] },
  lats_middle: { name: 'Middle lats', where: 'the side of the back', muscle: 'back', group: 'Lats', views: ['back'] },
  lats_lower: { name: 'Lower lats', where: 'down to the waist', muscle: 'back', group: 'Lats', views: ['back'] },
  lower_back: { name: 'Lower back', where: 'both sides of the spine', muscle: 'back', group: 'Lower back', views: ['back'] },

  delts_front: { name: 'Front delt', where: 'front of the shoulder', muscle: 'shoulders', group: 'Shoulders', views: ['shoulders', 'chest'] },
  delts_side: { name: 'Side delt', where: 'side of the shoulder', muscle: 'shoulders', group: 'Shoulders', views: ['shoulders'] },
  delts_rear: { name: 'Rear delt', where: 'back of the shoulder', muscle: 'shoulders', group: 'Shoulders', views: ['shoulders', 'back'] },

  biceps_long: { name: 'Long head', where: 'outer side of the biceps', muscle: 'biceps', group: 'Biceps', views: ['biceps'] },
  biceps_short: { name: 'Short head', where: 'inner side of the biceps', muscle: 'biceps', group: 'Biceps', views: ['biceps'] },
  brachialis: { name: 'Brachialis', where: 'under the biceps, on the outer arm', muscle: 'biceps', group: 'Brachialis', views: ['biceps'] },

  triceps_long: { name: 'Long head', where: 'inner back of the arm', muscle: 'triceps', group: 'Triceps', views: ['triceps'] },
  triceps_lateral: { name: 'Lateral head', where: 'outer back of the arm', muscle: 'triceps', group: 'Triceps', views: ['triceps'] },
  triceps_medial: { name: 'Medial head', where: 'just above the elbow', muscle: 'triceps', group: 'Triceps', views: ['triceps'] },

  brachioradialis: { name: 'Brachioradialis', where: 'thumb side of the forearm', muscle: 'forearms', group: 'Brachioradialis', views: ['forearms', 'biceps'] },
  forearm_inner: { name: 'Inner forearm', where: 'palm side, closes your hand', muscle: 'forearms', group: 'Inner forearm', views: ['forearms'] },
  forearm_outer: { name: 'Outer forearm', where: 'back of the forearm', muscle: 'forearms', group: 'Outer forearm', views: ['forearms'] },

  abs_upper: { name: 'Upper abs', where: 'above the belly button', muscle: 'abs', group: 'Abs', views: ['abs'] },
  abs_lower: { name: 'Lower abs', where: 'around and below the belly button', muscle: 'abs', group: 'Abs', views: ['abs'] },
  obliques: { name: 'Obliques', where: 'sides of the belly', muscle: 'abs', group: 'Obliques', views: ['abs'] },

  quads_middle: { name: 'Middle quad', where: 'front of the thigh (rectus femoris)', muscle: 'quads', group: 'Quads', views: ['quads'] },
  quads_outer: { name: 'Outer quad', where: 'outer thigh (vastus lateralis)', muscle: 'quads', group: 'Quads', views: ['quads'] },
  quads_inner: { name: 'Inner quad', where: 'the drop above the knee (vastus medialis)', muscle: 'quads', group: 'Quads', views: ['quads'] },
  adductors: { name: 'Inner thigh', where: 'adductors, they close your legs', muscle: 'quads', group: 'Inner thigh', views: ['quads'] },
  hip_flexors: { name: 'Hip flexors', where: 'front of the hip, they lift your knee', muscle: 'quads', group: 'Hip flexors', views: ['quads'] },

  glutes_max: { name: 'Main glute', where: 'the big one (gluteus maximus)', muscle: 'glutes', group: 'Glutes', views: ['glutes'] },
  glutes_side: { name: 'Side glute', where: 'upper outer part (gluteus medius)', muscle: 'glutes', group: 'Glutes', views: ['glutes'] },
  hams_outer: { name: 'Outer hamstring', where: 'outer back of the thigh (biceps femoris)', muscle: 'hamstrings', group: 'Hamstrings', views: ['glutes'] },
  hams_inner: { name: 'Inner hamstring', where: 'inner back of the thigh (semitendinosus)', muscle: 'hamstrings', group: 'Hamstrings', views: ['glutes'] },

  calves_outer: { name: 'Outer calf', where: 'outer head of the gastrocnemius', muscle: 'calves', group: 'Calves', views: ['calves'] },
  calves_inner: { name: 'Inner calf', where: 'inner head of the gastrocnemius', muscle: 'calves', group: 'Calves', views: ['calves'] },
  soleus: { name: 'Soleus', where: 'under the calf, down to the heel', muscle: 'calves', group: 'Soleus', views: ['calves'] },
} as const satisfies Record<string, PartInfo>;
export type Part = keyof typeof PARTS;
export const PART_KEYS = Object.keys(PARTS) as Part[];

export function partInfo(part: Part): PartInfo {
  return PARTS[part];
}

/** Shorthands of the table below. */
const SETS = {
  biceps: ['biceps_long', 'biceps_short'],
  hams: ['hams_outer', 'hams_inner'],
  calves: ['calves_outer', 'calves_inner'],
  vasti: ['quads_outer', 'quads_inner'],
  quads: ['quads_middle', 'quads_outer', 'quads_inner'],
  abs: ['abs_upper', 'abs_lower'],
  press: ['triceps_lateral', 'triceps_medial'],
} as const satisfies Record<string, readonly Part[]>;

/**
 * What every exercise of the catalog works: "high | medium | low".
 *
 * These are estimates from the anatomy of each muscle (which way its fibres pull and which joints it crosses), checked
 * against studies where they exist, for example overhead extensions for the long head of the triceps (Maeo 2023) and
 * rows for the middle traps (Lehman 2004). The parts of the lats differ little between exercises, so those levels mostly
 * follow the direction of the fibres.
 */
const TARGETS: Record<string, string> = {
  // Chest
  'Barbell Bench Press': 'chest_middle | chest_lower chest_upper delts_front press | triceps_long',
  'Dumbbell Bench Press': 'chest_middle | chest_lower chest_upper delts_front press | triceps_long',
  'Machine Chest Press': 'chest_middle | chest_lower chest_upper delts_front press | triceps_long',
  'Plate-Loaded Chest Press': 'chest_middle | chest_lower chest_upper delts_front press | triceps_long',
  'Standing Cable Chest Press': 'chest_middle | chest_lower chest_upper delts_front press | triceps_long obliques abs',
  'Push-up': 'chest_middle | chest_lower chest_upper delts_front press | triceps_long abs',
  'Suspension Push-up': 'chest_middle | chest_lower chest_upper delts_front press abs | triceps_long obliques',
  'Incline Barbell Bench Press': 'chest_upper | chest_middle delts_front press | chest_lower triceps_long',
  'Incline Dumbbell Press': 'chest_upper | chest_middle delts_front press | chest_lower triceps_long',
  'Machine Incline Chest Press': 'chest_upper | chest_middle delts_front press | chest_lower triceps_long',
  'Plate-Loaded Incline Press': 'chest_upper | chest_middle delts_front press | chest_lower triceps_long',
  'Smith Machine Incline Press': 'chest_upper | chest_middle delts_front press | chest_lower triceps_long',
  'Low-to-High Cable Fly': 'chest_upper | chest_middle delts_front | chest_lower biceps_short',
  'Decline Barbell Bench Press': 'chest_lower | chest_middle press | chest_upper delts_front triceps_long',
  'Machine Decline Chest Press': 'chest_lower | chest_middle press | chest_upper delts_front triceps_long',
  'Plate-Loaded Decline Press': 'chest_lower | chest_middle press | chest_upper delts_front triceps_long',
  'Flat Dumbbell Fly': 'chest_middle | chest_lower chest_upper | delts_front biceps_short',
  'Pec Deck Fly': 'chest_middle | chest_lower chest_upper | delts_front biceps_short',
  'Cable Fly': 'chest_middle | chest_lower chest_upper | delts_front biceps_short',
  'Cable Crossover Fly': 'chest_lower | chest_middle | chest_upper delts_front biceps_short',
  'Dumbbell Pullover': 'chest_middle chest_lower | lats_middle lats_lower triceps_long | lats_upper teres',

  // Back
  'Pull-up': 'lats_upper lats_middle | lats_lower teres traps_lower brachialis | traps_middle delts_rear biceps brachioradialis',
  'Assisted Pull-up': 'lats_upper lats_middle | lats_lower teres traps_lower brachialis | traps_middle delts_rear biceps brachioradialis',
  'Chin-up': 'lats_middle lats_lower | lats_upper teres biceps brachialis | traps_lower traps_middle delts_rear chest_lower',
  'Lat Pulldown': 'lats_upper lats_middle | lats_lower teres traps_lower brachialis | traps_middle delts_rear biceps brachioradialis',
  'Plate-Loaded Lat Pulldown': 'lats_upper lats_middle | lats_lower teres traps_lower brachialis | traps_middle delts_rear biceps brachioradialis',
  'Close-Grip Lat Pulldown': 'lats_middle lats_lower | lats_upper teres brachialis biceps | traps_lower traps_middle delts_rear brachioradialis',
  'Machine High Row': 'lats_upper lats_middle | lats_lower teres traps_middle traps_lower | delts_rear brachialis biceps brachioradialis',
  'Plate-Loaded High Row': 'lats_upper lats_middle | lats_lower teres traps_middle traps_lower | delts_rear brachialis biceps brachioradialis',
  'Straight-Arm Pulldown': 'lats_middle lats_lower | lats_upper teres triceps_long | delts_rear chest_lower abs_upper',
  'Machine Pullover': 'lats_middle lats_lower | lats_upper teres | triceps_long chest_lower delts_rear abs_upper',
  'Barbell Bent-Over Row': 'lats_middle traps_middle | lats_upper lats_lower teres traps_lower delts_rear lower_back | brachialis biceps brachioradialis hams glutes_max',
  'T-Bar Row': 'lats_middle traps_middle | lats_upper lats_lower teres traps_lower delts_rear lower_back | brachialis biceps brachioradialis hams glutes_max',
  'Landmine Row': 'lats_middle traps_middle | lats_upper lats_lower teres traps_lower delts_rear lower_back | brachialis biceps brachioradialis hams glutes_max',
  'One-Arm Dumbbell Row': 'lats_middle lats_lower | lats_upper teres traps_middle delts_rear | traps_lower brachialis biceps brachioradialis obliques',
  'Single-Arm Cable Row': 'lats_middle lats_lower | lats_upper teres traps_middle delts_rear | traps_lower brachialis biceps brachioradialis obliques',
  'Plate-Loaded Low Row': 'lats_middle lats_lower | lats_upper teres traps_middle | traps_lower delts_rear brachialis biceps brachioradialis',
  'Chest-Supported Dumbbell Row': 'lats_middle traps_middle | lats_upper lats_lower teres traps_lower delts_rear | brachialis biceps brachioradialis',
  'Chest-Supported T-Bar Row': 'lats_middle traps_middle | lats_upper lats_lower teres traps_lower delts_rear | brachialis biceps brachioradialis',
  'Machine Row': 'lats_middle traps_middle | lats_upper lats_lower teres traps_lower delts_rear | brachialis biceps brachioradialis',
  'Seated Cable Row': 'lats_middle traps_middle | lats_lower lats_upper teres traps_lower delts_rear | brachialis biceps brachioradialis lower_back',
  'Wide-Grip Cable Row': 'traps_middle delts_rear | lats_upper teres traps_lower | lats_middle lats_lower brachialis biceps lower_back',
  'Suspension Row': 'lats_middle traps_middle | lats_upper lats_lower teres delts_rear | traps_lower brachialis biceps abs',
  'Dumbbell Shrug': 'traps_upper | traps_middle | forearm_inner',
  'Trap Bar Shrug': 'traps_upper | traps_middle | forearm_inner',
  'Machine Shrug': 'traps_upper | traps_middle | forearm_inner',
  'Back Extension': 'lower_back | glutes_max hams |',
  'GHD Back Extension': 'lower_back | glutes_max hams |',
  'Machine Back Extension': 'lower_back | glutes_max | hams',

  // Shoulders
  'Barbell Overhead Press': 'delts_front | delts_side press | triceps_long chest_upper traps_upper traps_lower abs',
  'Dumbbell Shoulder Press': 'delts_front | delts_side press | triceps_long chest_upper traps_upper traps_lower abs',
  'Seated Dumbbell Shoulder Press': 'delts_front | delts_side press | triceps_long chest_upper traps_upper traps_lower',
  'Machine Shoulder Press': 'delts_front | delts_side press | triceps_long chest_upper traps_upper',
  'Plate-Loaded Shoulder Press': 'delts_front | delts_side press | triceps_long chest_upper traps_upper',
  'Smith Machine Shoulder Press': 'delts_front | delts_side press | triceps_long chest_upper traps_upper',
  'Landmine Press': 'delts_front chest_upper | press | delts_side chest_middle triceps_long obliques',
  'Dumbbell Lateral Raise': 'delts_side | traps_upper | delts_front delts_rear',
  'Cable Lateral Raise': 'delts_side | traps_upper | delts_front delts_rear',
  'Machine Lateral Raise': 'delts_side | traps_upper | delts_front delts_rear',
  'Fixed Barbell Upright Row': 'delts_side | traps_upper delts_front | traps_middle delts_rear brachialis biceps',
  'Reverse Pec Deck': 'delts_rear | traps_middle teres | traps_lower delts_side',
  'Cable Reverse Fly': 'delts_rear | traps_middle teres | traps_lower delts_side',
  'Cable Face Pull': 'delts_rear | traps_middle teres | traps_upper traps_lower delts_side biceps',
  'Band Pull-Apart': 'delts_rear | traps_middle teres | traps_lower delts_side',
  'Battle Rope Waves': 'delts_front | delts_side abs obliques | forearm_inner forearm_outer lower_back',

  // Biceps and forearms
  'Barbell Curl': 'biceps | brachialis | brachioradialis forearm_inner',
  'Dumbbell Curl': 'biceps | brachialis | brachioradialis forearm_inner',
  'Fixed Barbell Curl': 'biceps | brachialis | brachioradialis forearm_inner',
  'Cable Curl': 'biceps | brachialis | brachioradialis forearm_inner',
  'EZ-Bar Curl': 'biceps | brachialis brachioradialis | forearm_inner',
  'Incline Dumbbell Curl': 'biceps_long | biceps_short brachialis | brachioradialis forearm_inner',
  'EZ-Bar Preacher Curl': 'biceps_short | biceps_long brachialis | brachioradialis forearm_inner',
  'Dumbbell Preacher Curl': 'biceps_short | biceps_long brachialis | brachioradialis forearm_inner',
  'Machine Biceps Curl': 'biceps_short | biceps_long brachialis | brachioradialis forearm_inner',
  'Machine Preacher Curl': 'biceps_short | biceps_long brachialis | brachioradialis forearm_inner',
  'Hammer Curl': 'brachialis | biceps_long brachioradialis | biceps_short forearm_outer',
  'EZ-Bar Reverse Curl': 'brachioradialis | forearm_outer brachialis | biceps',
  'Kettlebell Farmer Carry': 'forearm_inner | traps_upper obliques | traps_middle abs glutes_side brachioradialis',
  'Trap Bar Farmer Carry': 'forearm_inner | traps_upper obliques | traps_middle abs glutes_side brachioradialis',

  // Triceps
  'Close-Grip Bench Press': 'press | triceps_long chest_middle delts_front | chest_upper chest_lower',
  'Parallel Bar Dip': 'press | triceps_long chest_lower delts_front | chest_middle',
  'Assisted Dip': 'press | triceps_long chest_lower delts_front | chest_middle',
  'Bench Dip': 'press | triceps_long delts_front | chest_lower',
  'Seated Dip Machine': 'press | triceps_long chest_lower | delts_front',
  'Cable Triceps Pushdown': 'triceps_lateral | triceps_medial triceps_long |',
  'Cable Rope Pushdown': 'triceps_lateral | triceps_medial triceps_long |',
  'Machine Triceps Extension': 'triceps_lateral | triceps_medial triceps_long |',
  'Overhead Dumbbell Triceps Extension': 'triceps_long | press |',
  'Cable Overhead Triceps Extension': 'triceps_long | press |',
  'Machine Overhead Triceps Extension': 'triceps_long | press |',
  'EZ-Bar Skull Crusher': 'triceps_long | press |',
  'Fixed Barbell Skull Crusher': 'triceps_long | press |',

  // Front of the legs
  'Barbell Back Squat': 'vasti | glutes_max adductors quads_middle | hams lower_back soleus',
  'Barbell Front Squat': 'vasti | glutes_max adductors quads_middle | abs lower_back soleus',
  'Smith Machine Squat': 'vasti | glutes_max adductors quads_middle | hams soleus',
  'Goblet Squat': 'vasti | glutes_max adductors quads_middle | abs lower_back soleus',
  'Kettlebell Goblet Squat': 'vasti | glutes_max adductors quads_middle | abs lower_back soleus',
  'Landmine Squat': 'vasti | glutes_max adductors quads_middle | abs lower_back soleus',
  'Hack Squat': 'vasti | quads_middle glutes_max adductors | hams soleus',
  'Pendulum Squat': 'vasti | quads_middle glutes_max adductors | hams soleus',
  'Machine V-Squat': 'vasti | glutes_max adductors quads_middle | hams soleus',
  'Belt Squat': 'vasti | glutes_max adductors quads_middle | hams soleus',
  'Leg Press': 'vasti | glutes_max adductors quads_middle | hams soleus',
  'Seated Leg Press': 'vasti | glutes_max adductors quads_middle | hams soleus',
  'Leg Extension': 'quads | |',
  'Trap Bar Deadlift': 'vasti glutes_max | hams adductors lower_back traps_upper | quads_middle traps_middle forearm_inner',
  'Bodyweight Walking Lunge': 'vasti glutes_max | adductors quads_middle glutes_side | hams soleus',
  'Barbell Split Squat': 'vasti | glutes_max adductors quads_middle glutes_side | hams soleus',
  'Bulgarian Split Squat': 'vasti glutes_max | adductors quads_middle glutes_side | hams soleus',
  'Box Step-up': 'vasti glutes_max | glutes_side adductors quads_middle | hams soleus calves',
  'Box Jump': 'vasti | glutes_max calves quads_middle | hams soleus',
  'Wall Ball Shot': 'vasti | glutes_max quads_middle delts_front | adductors press abs',
  'Sled Push': 'vasti | glutes_max quads_middle calves soleus | hams abs delts_front',
  'Sled Pull': 'vasti | quads_middle glutes_max soleus | calves hams lats_middle forearm_inner',
  'Hip Adduction Machine': 'adductors | |',

  // Glutes and hamstrings
  'Barbell Deadlift': 'glutes_max lower_back hams | vasti adductors traps_upper traps_middle | lats_middle lats_lower forearm_inner',
  'Barbell Romanian Deadlift': 'hams | glutes_max lower_back | adductors traps_middle forearm_inner',
  'Dumbbell Romanian Deadlift': 'hams | glutes_max lower_back | adductors traps_middle forearm_inner',
  'Kettlebell Swing': 'glutes_max | hams lower_back | vasti delts_front abs forearm_inner',
  'Seated Leg Curl': 'hams | | calves',
  'Lying Leg Curl': 'hams | | calves',
  'Standing Single-Leg Curl': 'hams | | calves',
  'Glute-Ham Raise': 'hams | glutes_max | calves lower_back',
  'Stability Ball Leg Curl': 'hams | glutes_max | calves lower_back abs',
  'Barbell Hip Thrust': 'glutes_max | hams | vasti adductors glutes_side',
  'Smith Machine Hip Thrust': 'glutes_max | hams | vasti adductors glutes_side',
  'Machine Hip Thrust': 'glutes_max | hams | vasti adductors glutes_side',
  'Single-Leg Hip Thrust': 'glutes_max | hams glutes_side | vasti adductors',
  'Glute Bridge': 'glutes_max | hams | glutes_side lower_back',
  'Machine Glute Kickback': 'glutes_max | | hams glutes_side',
  '45-Degree Glute Extension': 'glutes_max | hams | lower_back adductors',
  'Hip Abduction Machine': 'glutes_side | glutes_max |',
  'Band Lateral Walk': 'glutes_side | glutes_max | vasti',

  // Calves
  'Standing Calf Raise': 'calves | soleus |',
  'Leg Press Calf Raise': 'calves | soleus |',
  'Seated Calf Raise': 'soleus | | calves',

  // Abs
  Crunch: 'abs_upper | abs_lower | obliques',
  'Decline Crunch': 'abs_upper | abs_lower | obliques',
  'Cable Crunch': 'abs_upper | abs_lower | obliques',
  'Machine Crunch': 'abs_upper | abs_lower | obliques',
  'Stability Ball Crunch': 'abs_upper | abs_lower obliques |',
  'Decline Sit-up': 'abs_upper | abs_lower hip_flexors | obliques quads_middle',
  'GHD Sit-up': 'abs | hip_flexors quads_middle | obliques',
  'Lying Leg Raise': 'abs_lower | abs_upper hip_flexors | obliques quads_middle',
  'Hanging Knee Raise': 'abs_lower | abs_upper hip_flexors obliques | quads_middle forearm_inner',
  'Captain Chair Leg Raise': 'abs_lower | abs_upper hip_flexors obliques | quads_middle',
  'Suspension Knee Tuck': 'abs_lower | abs_upper hip_flexors obliques | delts_front',
  'Medicine Ball Russian Twist': 'obliques | abs | lower_back hip_flexors',
  'Cable Woodchop': 'obliques | abs | delts_front lats_middle glutes_side',
  'Machine Torso Rotation': 'obliques | | abs lower_back',
  Plank: 'abs | obliques | delts_front glutes_max quads_middle',
  'Ab Wheel Rollout': 'abs | obliques lats_lower | triceps_long hip_flexors',

  // Cardio and full body: long, light work, so mostly medium and low
  'Medicine Ball Slam': 'abs_upper | lats_middle lats_lower triceps_long obliques | delts_front glutes_max vasti',
  'Treadmill Incline Walk': '| glutes_max calves soleus | hams vasti',
  'Stationary Bike Intervals': '| vasti | quads_middle glutes_max hams calves',
  'Spin Bike Intervals': '| quads | glutes_max hams calves',
  'Recumbent Bike Session': '| vasti | quads_middle glutes_max hams calves',
  'Air Bike Sprints': '| vasti | quads_middle glutes_max hams delts_front press lats_middle',
  'Elliptical Session': '| vasti glutes_max | hams calves delts_front lats_middle',
  'Rowing Machine Intervals': '| vasti lats_middle traps_middle | glutes_max hams lower_back delts_rear biceps',
  'Stair Climber Session': '| glutes_max vasti | hams calves soleus quads_middle',
  'Ski Erg Intervals': '| lats_middle lats_lower triceps_long abs_upper | abs_lower teres glutes_max hams',
  'Heavy Bag Rounds': '| delts_front obliques | delts_side press abs chest_middle calves',
  'Jump Rope Intervals': '| calves soleus | vasti forearm_inner delts_side',
};

/** For exercises that are not in the catalog and have no close match there: the usual pattern of the movement. */
const MOVEMENT_EXAMPLE: Partial<Record<Movement, string>> = {
  press_flat: 'Barbell Bench Press',
  press_incline: 'Incline Barbell Bench Press',
  press_decline: 'Decline Barbell Bench Press',
  press_overhead: 'Machine Shoulder Press',
  fly: 'Pec Deck Fly',
  dip: 'Parallel Bar Dip',
  row: 'Machine Row',
  pulldown: 'Lat Pulldown',
  pullover: 'Straight-Arm Pulldown',
  shrug: 'Dumbbell Shrug',
  lateral_raise: 'Dumbbell Lateral Raise',
  rear_fly: 'Reverse Pec Deck',
  upright_row: 'Fixed Barbell Upright Row',
  curl: 'Dumbbell Curl',
  reverse_curl: 'EZ-Bar Reverse Curl',
  pushdown: 'Cable Triceps Pushdown',
  triceps_overhead: 'Cable Overhead Triceps Extension',
  squat: 'Smith Machine Squat',
  lunge: 'Barbell Split Squat',
  leg_press: 'Leg Press',
  leg_extension: 'Leg Extension',
  leg_curl: 'Lying Leg Curl',
  hinge: 'Dumbbell Romanian Deadlift',
  hip_thrust: 'Machine Hip Thrust',
  kickback: 'Machine Glute Kickback',
  abduction: 'Hip Abduction Machine',
  adduction: 'Hip Adduction Machine',
  calf: 'Standing Calf Raise',
  back_extension: 'Back Extension',
  crunch: 'Crunch',
  leg_raise: 'Lying Leg Raise',
  rotation: 'Machine Torso Rotation',
  plank: 'Plank',
  carry: 'Kettlebell Farmer Carry',
};

export type PartLevels = Partial<Record<Part, Level>>;

function parse(line: string): PartLevels {
  const result: PartLevels = {};
  line.split('|').forEach((column, i) => {
    for (const word of column.trim().split(/\s+/).filter(Boolean)) {
      const parts: readonly Part[] = word in SETS ? SETS[word as keyof typeof SETS] : [word as Part];
      for (const part of parts) result[part] = (3 - i) as Level;
    }
  });
  return result;
}

const key = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
const BY_NAME = new Map(Object.entries(TARGETS).map(([name, line]) => [key(name), parse(line)]));

export function hasPartTable(name: string): boolean {
  return BY_NAME.has(key(name));
}

export interface PartsWorked {
  levels: PartLevels;
  /** False when it was taken from a similar exercise. */
  exact: boolean;
}

/** The parts an exercise works and how hard. Null when it trains no muscle (foam rolling) or when nothing is known. */
export function partsWorked(name: string, muscle: Muscle): PartsWorked | null {
  const own = BY_NAME.get(key(name));
  if (own) return { levels: own, exact: true };
  if (guideFor(name)) return null;
  const close = closestCatalogExercise(name, muscle);
  const near = close ? BY_NAME.get(key(close)) : undefined;
  if (near) return { levels: near, exact: false };
  const movement = movementOf(name, muscle);
  const example = movement ? MOVEMENT_EXAMPLE[movement] : undefined;
  const usual = example ? BY_NAME.get(key(example)) : undefined;
  // The movement was guessed from the name, so it only counts when it fits the muscle the exercise was saved with.
  if (usual && PART_KEYS.some((p) => (usual[p] ?? 0) >= 2 && PARTS[p].muscle === muscle)) return { levels: usual, exact: false };
  return null;
}

/** Parts of one level, in the order of the body. */
export function partsAt(levels: PartLevels, level: Level): Part[] {
  return PART_KEYS.filter((p) => levels[p] === level);
}

const WEIGHT: Record<Level, number> = { 3: 9, 2: 3, 1: 1 };

/** Close-ups worth showing, the most important first. Views with only low parts are left out unless there is nothing else. */
export function viewsFor(levels: PartLevels): MuscleView[] {
  const score = new Map<MuscleView, { sum: number; top: number }>();
  for (const part of PART_KEYS) {
    const level = levels[part];
    if (!level) continue;
    const view = partInfo(part).views[0];
    const s = score.get(view) ?? { sum: 0, top: 0 };
    score.set(view, { sum: s.sum + WEIGHT[level], top: Math.max(s.top, level) });
  }
  const all = [...score.entries()].sort((a, b) => b[1].top - a[1].top || b[1].sum - a[1].sum);
  const good = all.filter(([, s]) => s.top >= 2);
  return (good.length ? good : all).map(([view]) => view);
}

/** Name that is clear without a picture: "Long head" alone could be the biceps or the triceps. */
export function fullPartName(part: Part): string {
  const { name, group } = partInfo(part);
  return / head$/.test(name) ? `${group} ${name.toLowerCase()}` : name;
}

/** "Upper and middle lats", "Quads": the parts of one level in as few words as possible. */
export function describeParts(parts: Part[]): string {
  const groups = new Map<string, Part[]>();
  for (const part of parts) {
    const { group } = partInfo(part);
    groups.set(group, [...(groups.get(group) ?? []), part]);
  }
  const texts = [...groups.entries()].map(([group, members]) => {
    const size = PART_KEYS.filter((p) => partInfo(p).group === group).length;
    if (members.length === size) return group;
    if (members.length === 1) return fullPartName(members[0]);
    const last = partInfo(members[0]).name.split(' ').pop() ?? '';
    const words = members.map((p) => partInfo(p).name.split(' ').slice(0, -1).join(' ').toLowerCase());
    return last === 'head' ? `${group} ${words.join(' and ')} heads` : `${words.join(' and ')} ${last}`;
  });
  const text = texts.map((t) => t.charAt(0).toLowerCase() + t.slice(1)).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One line for lists: the part an exercise is mainly for, or null when unknown. */
export function mainTarget(name: string, muscle: Muscle): string | null {
  const worked = partsWorked(name, muscle);
  if (!worked) return null;
  const top = partsAt(worked.levels, 3);
  return describeParts(top.length ? top : partsAt(worked.levels, 2));
}

/** 0..1: how alike two exercises load the parts of the body. */
export function targetOverlap(a: PartLevels, b: PartLevels): number {
  let shared = 0;
  let total = 0;
  for (const part of PART_KEYS) {
    const x = a[part] ? WEIGHT[a[part]] : 0;
    const y = b[part] ? WEIGHT[b[part]] : 0;
    shared += Math.min(x, y);
    total += Math.max(x, y);
  }
  return total ? shared / total : 0;
}
