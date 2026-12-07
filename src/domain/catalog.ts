import type { EquipmentCategory, Muscle } from './types';

export interface CatalogExercise {
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles?: Muscle[];
  isCompound?: boolean;
}

export interface CatalogItem {
  key: string;
  name: string;
  section: CatalogSection;
  category: EquipmentCategory;
  muscles: Muscle[];
  /** How to recognize it on the gym floor. */
  hint: string;
  exercises: CatalogExercise[];
}

export const CATALOG_SECTIONS = [
  'Free weights & benches',
  'Racks & stations',
  'Cables',
  'Upper-body machines',
  'Leg machines',
  'Cardio',
  'Accessories',
] as const;
export type CatalogSection = (typeof CATALOG_SECTIONS)[number];

const C = true;

/**
 * Common commercial-gym equipment. Keys are stored in the database: never rename a key.
 * The first nine keys match the v1 "Quick add" presets so old data maps onto them.
 */
export const EQUIPMENT_CATALOG: CatalogItem[] = [
  // Free weights & benches
  {
    key: 'dumbbells',
    name: 'Dumbbells',
    section: 'Free weights & benches',
    category: 'free_weight',
    muscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'glutes'],
    hint: 'A rack of pairs of hand weights, usually 2.5 to 40+ kg.',
    exercises: [
      { name: 'Dumbbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: C },
      { name: 'One-Arm Dumbbell Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Dumbbell Shoulder Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: C },
      { name: 'Dumbbell Lateral Raise', primaryMuscle: 'shoulders' },
      { name: 'Dumbbell Curl', primaryMuscle: 'biceps' },
      { name: 'Hammer Curl', primaryMuscle: 'biceps', secondaryMuscles: ['forearms'] },
      { name: 'Overhead Dumbbell Triceps Extension', primaryMuscle: 'triceps' },
      { name: 'Dumbbell Romanian Deadlift', primaryMuscle: 'hamstrings', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Goblet Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Dumbbell Shrug', primaryMuscle: 'back' },
    ],
  },
  {
    key: 'barbell',
    name: 'Barbell & Plates',
    section: 'Free weights & benches',
    category: 'free_weight',
    muscles: ['chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders'],
    hint: 'A long 20 kg Olympic bar with weight plates you load yourself.',
    exercises: [
      { name: 'Barbell Bent-Over Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Barbell Deadlift', primaryMuscle: 'hamstrings', secondaryMuscles: ['back', 'glutes'], isCompound: C },
      { name: 'Barbell Romanian Deadlift', primaryMuscle: 'hamstrings', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Barbell Curl', primaryMuscle: 'biceps' },
      { name: 'Barbell Hip Thrust', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'], isCompound: C },
    ],
  },
  {
    key: 'ez_bar',
    name: 'EZ Curl Bar',
    section: 'Free weights & benches',
    category: 'free_weight',
    muscles: ['biceps', 'triceps'],
    hint: 'A short bar with zig-zag bends in the middle for the wrists.',
    exercises: [
      { name: 'EZ-Bar Curl', primaryMuscle: 'biceps' },
      { name: 'EZ-Bar Skull Crusher', primaryMuscle: 'triceps' },
      { name: 'EZ-Bar Reverse Curl', primaryMuscle: 'forearms', secondaryMuscles: ['biceps'] },
    ],
  },
  {
    key: 'fixed_barbells',
    name: 'Fixed-Weight Barbells',
    section: 'Free weights & benches',
    category: 'free_weight',
    muscles: ['biceps', 'triceps', 'shoulders'],
    hint: 'A rack of short barbells (straight or EZ) with the weight welded on.',
    exercises: [
      { name: 'Fixed Barbell Curl', primaryMuscle: 'biceps' },
      { name: 'Fixed Barbell Upright Row', primaryMuscle: 'shoulders', secondaryMuscles: ['back'] },
      { name: 'Fixed Barbell Skull Crusher', primaryMuscle: 'triceps' },
    ],
  },
  {
    key: 'kettlebells',
    name: 'Kettlebells',
    section: 'Free weights & benches',
    category: 'free_weight',
    muscles: ['glutes', 'hamstrings', 'shoulders', 'full_body'],
    hint: 'Round cast-iron weights with a handle on top.',
    exercises: [
      { name: 'Kettlebell Swing', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings', 'back'], isCompound: C },
      { name: 'Kettlebell Goblet Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Kettlebell Farmer Carry', primaryMuscle: 'forearms', secondaryMuscles: ['abs'] },
    ],
  },
  {
    key: 'adjustable_bench',
    name: 'Adjustable Bench',
    section: 'Free weights & benches',
    category: 'bench',
    muscles: ['chest', 'shoulders', 'back'],
    hint: 'A bench whose backrest tilts from flat to upright.',
    exercises: [
      { name: 'Incline Dumbbell Press', primaryMuscle: 'chest', secondaryMuscles: ['shoulders', 'triceps'], isCompound: C },
      { name: 'Chest-Supported Dumbbell Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Seated Dumbbell Shoulder Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: C },
      { name: 'Incline Dumbbell Curl', primaryMuscle: 'biceps' },
    ],
  },
  {
    key: 'flat_bench',
    name: 'Flat Bench',
    section: 'Free weights & benches',
    category: 'bench',
    muscles: ['chest', 'triceps'],
    hint: 'A plain padded bench that does not tilt.',
    exercises: [
      { name: 'Flat Dumbbell Fly', primaryMuscle: 'chest' },
      { name: 'Dumbbell Pullover', primaryMuscle: 'chest', secondaryMuscles: ['back'] },
      { name: 'Bench Dip', primaryMuscle: 'triceps' },
    ],
  },
  {
    key: 'preacher_bench',
    name: 'Preacher Curl Bench',
    section: 'Free weights & benches',
    category: 'bench',
    muscles: ['biceps'],
    hint: 'A seat with an angled arm pad in front to rest your upper arms on.',
    exercises: [
      { name: 'EZ-Bar Preacher Curl', primaryMuscle: 'biceps' },
      { name: 'Dumbbell Preacher Curl', primaryMuscle: 'biceps' },
    ],
  },
  {
    key: 'ab_bench',
    name: 'Decline Ab Bench',
    section: 'Free weights & benches',
    category: 'bench',
    muscles: ['abs'],
    hint: 'A slanted bench with foot rollers at the high end for sit-ups.',
    exercises: [
      { name: 'Decline Crunch', primaryMuscle: 'abs' },
      { name: 'Decline Sit-up', primaryMuscle: 'abs' },
      { name: 'Lying Leg Raise', primaryMuscle: 'abs' },
    ],
  },
  // Racks & stations
  {
    key: 'flat_bench_press',
    name: 'Flat Bench Press Station',
    section: 'Racks & stations',
    category: 'rack',
    muscles: ['chest', 'triceps', 'shoulders'],
    hint: 'A flat bench with fixed uprights that hold a barbell over your chest.',
    exercises: [
      { name: 'Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: C },
      { name: 'Close-Grip Bench Press', primaryMuscle: 'triceps', secondaryMuscles: ['chest'], isCompound: C },
    ],
  },
  {
    key: 'incline_bench_press',
    name: 'Incline Bench Press Station',
    section: 'Racks & stations',
    category: 'rack',
    muscles: ['chest', 'shoulders'],
    hint: 'An inclined bench with a seat and barbell uprights.',
    exercises: [
      { name: 'Incline Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['shoulders', 'triceps'], isCompound: C },
    ],
  },
  {
    key: 'decline_bench_press',
    name: 'Decline Bench Press Station',
    section: 'Racks & stations',
    category: 'rack',
    muscles: ['chest', 'triceps'],
    hint: 'A head-down bench with leg hooks and barbell uprights.',
    exercises: [
      { name: 'Decline Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps'], isCompound: C },
    ],
  },
  {
    key: 'squat_rack',
    name: 'Squat Rack / Power Rack',
    section: 'Racks & stations',
    category: 'rack',
    muscles: ['quads', 'glutes', 'hamstrings', 'shoulders'],
    hint: 'A tall steel cage or two uprights with hooks to rack a barbell at shoulder height.',
    exercises: [
      { name: 'Barbell Back Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Barbell Front Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes', 'abs'], isCompound: C },
      { name: 'Barbell Overhead Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: C },
      { name: 'Barbell Split Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
    ],
  },
  {
    key: 'smith_machine',
    name: 'Smith Machine',
    section: 'Racks & stations',
    category: 'machine',
    muscles: ['chest', 'quads', 'shoulders', 'glutes'],
    hint: 'A barbell fixed on vertical rails that slides up and down.',
    exercises: [
      { name: 'Smith Machine Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Smith Machine Incline Press', primaryMuscle: 'chest', secondaryMuscles: ['shoulders', 'triceps'], isCompound: C },
      { name: 'Smith Machine Shoulder Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: C },
      { name: 'Smith Machine Hip Thrust', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'], isCompound: C },
    ],
  },
  {
    key: 'pullup_bar',
    name: 'Pull-up Bar',
    section: 'Racks & stations',
    category: 'bodyweight',
    muscles: ['back', 'biceps', 'abs'],
    hint: 'A horizontal bar overhead (often on a rack or a tower).',
    exercises: [
      { name: 'Pull-up', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Chin-up', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Hanging Knee Raise', primaryMuscle: 'abs' },
    ],
  },
  {
    key: 'dip_station',
    name: 'Dip Station',
    section: 'Racks & stations',
    category: 'bodyweight',
    muscles: ['chest', 'triceps'],
    hint: 'Two parallel handles at waist height (often on a power tower).',
    exercises: [
      { name: 'Parallel Bar Dip', primaryMuscle: 'triceps', secondaryMuscles: ['chest', 'shoulders'], isCompound: C },
      { name: 'Captain Chair Leg Raise', primaryMuscle: 'abs' },
    ],
  },
  {
    key: 'assisted_pullup',
    name: 'Assisted Pull-up / Dip Machine',
    section: 'Racks & stations',
    category: 'machine',
    muscles: ['back', 'biceps', 'triceps'],
    hint: 'A tower with a knee pad that pushes you up, using a weight stack as help.',
    exercises: [
      { name: 'Assisted Pull-up', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Assisted Dip', primaryMuscle: 'triceps', secondaryMuscles: ['chest'], isCompound: C },
    ],
  },
  {
    key: 'roman_chair',
    name: 'Back Extension (Roman Chair)',
    section: 'Racks & stations',
    category: 'bench',
    muscles: ['back', 'glutes', 'hamstrings'],
    hint: 'A 45-degree frame with a hip pad and ankle rollers.',
    exercises: [
      { name: 'Back Extension', primaryMuscle: 'back', secondaryMuscles: ['glutes', 'hamstrings'] },
      { name: '45-Degree Glute Extension', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'] },
    ],
  },
  {
    key: 'floor',
    name: 'Bodyweight (floor)',
    section: 'Racks & stations',
    category: 'bodyweight',
    muscles: ['chest', 'abs', 'quads', 'glutes'],
    hint: 'An open floor or mat area — no equipment needed.',
    exercises: [
      { name: 'Push-up', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: C },
      { name: 'Plank', primaryMuscle: 'abs' },
      { name: 'Bodyweight Walking Lunge', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Glute Bridge', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'] },
      { name: 'Crunch', primaryMuscle: 'abs' },
    ],
  },
  // Cables
  {
    key: 'cable_station',
    name: 'Cable Station',
    section: 'Cables',
    category: 'cable',
    muscles: ['back', 'chest', 'triceps', 'biceps', 'shoulders'],
    hint: 'A single tower with an adjustable pulley and a weight stack.',
    exercises: [
      { name: 'Cable Triceps Pushdown', primaryMuscle: 'triceps' },
      { name: 'Cable Overhead Triceps Extension', primaryMuscle: 'triceps' },
      { name: 'Cable Curl', primaryMuscle: 'biceps' },
      { name: 'Cable Face Pull', primaryMuscle: 'shoulders', secondaryMuscles: ['back'] },
      { name: 'Cable Lateral Raise', primaryMuscle: 'shoulders' },
      { name: 'Cable Crunch', primaryMuscle: 'abs' },
    ],
  },
  {
    key: 'cable_crossover',
    name: 'Cable Crossover',
    section: 'Cables',
    category: 'cable',
    muscles: ['chest', 'shoulders', 'triceps', 'biceps'],
    hint: 'Two tall cable towers facing each other, joined by a frame.',
    exercises: [
      { name: 'Cable Crossover Fly', primaryMuscle: 'chest' },
      { name: 'Low-to-High Cable Fly', primaryMuscle: 'chest', secondaryMuscles: ['shoulders'] },
      { name: 'Cable Reverse Fly', primaryMuscle: 'shoulders', secondaryMuscles: ['back'] },
      { name: 'Cable Rope Pushdown', primaryMuscle: 'triceps' },
    ],
  },
  {
    key: 'lat_pulldown',
    name: 'Lat Pulldown Machine',
    section: 'Cables',
    category: 'cable',
    muscles: ['back', 'biceps'],
    hint: 'A seat with thigh pads and a long bar you pull down from overhead.',
    exercises: [
      { name: 'Lat Pulldown', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Close-Grip Lat Pulldown', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Straight-Arm Pulldown', primaryMuscle: 'back' },
    ],
  },
  {
    key: 'seated_cable_row',
    name: 'Seated Cable Row',
    section: 'Cables',
    category: 'cable',
    muscles: ['back', 'biceps'],
    hint: 'A low bench with a foot plate and a cable handle at the front.',
    exercises: [
      { name: 'Seated Cable Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Wide-Grip Cable Row', primaryMuscle: 'back', secondaryMuscles: ['shoulders'], isCompound: C },
    ],
  },
  // Upper-body machines
  {
    key: 'chest_press_machine',
    name: 'Chest Press Machine',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['chest', 'triceps', 'shoulders'],
    hint: 'Seated, back against a pad, pushing two handles forward.',
    exercises: [
      { name: 'Machine Chest Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: C },
      { name: 'Machine Incline Chest Press', primaryMuscle: 'chest', secondaryMuscles: ['shoulders'], isCompound: C },
    ],
  },
  {
    key: 'pec_deck',
    name: 'Pec Deck / Rear Delt Fly',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['chest', 'shoulders'],
    hint: 'Seated with two arms that swing together in front of your chest.',
    exercises: [
      { name: 'Pec Deck Fly', primaryMuscle: 'chest' },
      { name: 'Reverse Pec Deck', primaryMuscle: 'shoulders', secondaryMuscles: ['back'] },
    ],
  },
  {
    key: 'shoulder_press_machine',
    name: 'Shoulder Press Machine',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['shoulders', 'triceps'],
    hint: 'Seated with handles beside your shoulders that you press overhead.',
    exercises: [{ name: 'Machine Shoulder Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: C }],
  },
  {
    key: 'lateral_raise_machine',
    name: 'Lateral Raise Machine',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['shoulders'],
    hint: 'Seated with pads on the outside of your arms that lift sideways.',
    exercises: [{ name: 'Machine Lateral Raise', primaryMuscle: 'shoulders' }],
  },
  {
    key: 'row_machine',
    name: 'Seated Row Machine',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['back', 'biceps'],
    hint: 'Seated with a chest pad, pulling handles toward you (plate-loaded or stack).',
    exercises: [
      { name: 'Machine Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
      { name: 'Machine High Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C },
    ],
  },
  {
    key: 't_bar_row',
    name: 'T-Bar Row',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['back', 'biceps'],
    hint: 'A bar pivoting at one end on the floor, with a handle and plates at the other.',
    exercises: [{ name: 'T-Bar Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: C }],
  },
  {
    key: 'biceps_curl_machine',
    name: 'Biceps Curl Machine',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['biceps'],
    hint: 'A seat with an arm pad and handles that curl up toward you.',
    exercises: [{ name: 'Machine Biceps Curl', primaryMuscle: 'biceps' }],
  },
  {
    key: 'triceps_machine',
    name: 'Triceps Extension / Dip Machine',
    section: 'Upper-body machines',
    category: 'machine',
    muscles: ['triceps'],
    hint: 'Seated, pushing handles down beside you or extending over an arm pad.',
    exercises: [
      { name: 'Machine Triceps Extension', primaryMuscle: 'triceps' },
      { name: 'Seated Dip Machine', primaryMuscle: 'triceps', secondaryMuscles: ['chest'], isCompound: C },
    ],
  },
  // Leg machines
  {
    key: 'leg_press',
    name: 'Leg Press Machine',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['quads', 'glutes'],
    hint: 'You lie back on a sled and push a big foot platform away.',
    exercises: [
      { name: 'Leg Press', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C },
      { name: 'Leg Press Calf Raise', primaryMuscle: 'calves' },
    ],
  },
  {
    key: 'hack_squat',
    name: 'Hack Squat Machine',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['quads', 'glutes'],
    hint: 'You stand on an angled platform with shoulder pads and squat along rails.',
    exercises: [{ name: 'Hack Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: C }],
  },
  {
    key: 'leg_extension',
    name: 'Leg Extension',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['quads'],
    hint: 'Seated, a roller pad on your shins that you kick up.',
    exercises: [{ name: 'Leg Extension', primaryMuscle: 'quads' }],
  },
  {
    key: 'leg_curl_seated',
    name: 'Seated Leg Curl',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['hamstrings'],
    hint: 'Seated, a roller pad behind your ankles that you pull down and back.',
    exercises: [{ name: 'Seated Leg Curl', primaryMuscle: 'hamstrings' }],
  },
  {
    key: 'leg_curl_lying',
    name: 'Lying Leg Curl',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['hamstrings'],
    hint: 'Face down on a bench, curling a roller pad toward your glutes.',
    exercises: [{ name: 'Lying Leg Curl', primaryMuscle: 'hamstrings' }],
  },
  {
    key: 'hip_abductor',
    name: 'Hip Abductor / Adductor Machine',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['glutes', 'quads'],
    hint: 'Seated with pads on your knees that push out (abductor) or squeeze in (adductor).',
    exercises: [
      { name: 'Hip Abduction Machine', primaryMuscle: 'glutes' },
      { name: 'Hip Adduction Machine', primaryMuscle: 'quads' },
    ],
  },
  {
    key: 'glute_machine',
    name: 'Hip Thrust / Glute Machine',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['glutes', 'hamstrings'],
    hint: 'A machine with a hip belt or pad for hip thrusts or kickbacks.',
    exercises: [
      { name: 'Machine Hip Thrust', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'], isCompound: C },
      { name: 'Machine Glute Kickback', primaryMuscle: 'glutes' },
    ],
  },
  {
    key: 'calf_raise',
    name: 'Calf Raise Machine',
    section: 'Leg machines',
    category: 'machine',
    muscles: ['calves'],
    hint: 'Standing with shoulder pads or seated with knee pads, raising on your toes.',
    exercises: [
      { name: 'Standing Calf Raise', primaryMuscle: 'calves' },
      { name: 'Seated Calf Raise', primaryMuscle: 'calves' },
    ],
  },
  // Cardio
  {
    key: 'treadmill',
    name: 'Treadmill',
    section: 'Cardio',
    category: 'cardio',
    muscles: ['cardio'],
    hint: 'A running belt with a console.',
    exercises: [{ name: 'Treadmill Incline Walk', primaryMuscle: 'cardio' }],
  },
  {
    key: 'bike',
    name: 'Stationary Bike',
    section: 'Cardio',
    category: 'cardio',
    muscles: ['cardio'],
    hint: 'An upright or recumbent exercise bike.',
    exercises: [{ name: 'Stationary Bike Intervals', primaryMuscle: 'cardio' }],
  },
  {
    key: 'elliptical',
    name: 'Elliptical / Cross Trainer',
    section: 'Cardio',
    category: 'cardio',
    muscles: ['cardio'],
    hint: 'Foot pedals moving in an oval with moving handles.',
    exercises: [{ name: 'Elliptical Session', primaryMuscle: 'cardio' }],
  },
  {
    key: 'rower',
    name: 'Rowing Machine',
    section: 'Cardio',
    category: 'cardio',
    muscles: ['cardio', 'back'],
    hint: 'A low rail with a sliding seat and a handle on a chain or strap.',
    exercises: [{ name: 'Rowing Machine Intervals', primaryMuscle: 'cardio', secondaryMuscles: ['back'] }],
  },
  {
    key: 'stair_climber',
    name: 'Stair Climber',
    section: 'Cardio',
    category: 'cardio',
    muscles: ['cardio', 'glutes'],
    hint: 'A machine with a revolving staircase or two step pedals.',
    exercises: [{ name: 'Stair Climber Session', primaryMuscle: 'cardio', secondaryMuscles: ['glutes'] }],
  },
  // Accessories
  {
    key: 'resistance_bands',
    name: 'Resistance Bands',
    section: 'Accessories',
    category: 'accessory',
    muscles: ['shoulders', 'glutes', 'back'],
    hint: 'Elastic loops or tubes in different strengths.',
    exercises: [
      { name: 'Band Pull-Apart', primaryMuscle: 'shoulders', secondaryMuscles: ['back'] },
      { name: 'Band Lateral Walk', primaryMuscle: 'glutes' },
    ],
  },
  {
    key: 'ab_wheel',
    name: 'Ab Wheel',
    section: 'Accessories',
    category: 'accessory',
    muscles: ['abs'],
    hint: 'A small wheel with handles on both sides.',
    exercises: [{ name: 'Ab Wheel Rollout', primaryMuscle: 'abs' }],
  },
];

const BY_KEY = new Map(EQUIPMENT_CATALOG.map((item) => [item.key, item]));

export function getCatalogItem(key: string | null | undefined): CatalogItem | null {
  return key ? (BY_KEY.get(key) ?? null) : null;
}

export function isCatalogKey(key: unknown): key is string {
  return typeof key === 'string' && BY_KEY.has(key);
}
