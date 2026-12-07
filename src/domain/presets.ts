import type { EquipmentCategory, Muscle } from './types';

export interface PresetExercise {
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles?: Muscle[];
  isCompound?: boolean;
}

export interface EquipmentPreset {
  key: string;
  name: string;
  category: EquipmentCategory;
  muscles: Muscle[];
  exercises: PresetExercise[];
}

export const EQUIPMENT_PRESETS: EquipmentPreset[] = [
  {
    key: 'dumbbells',
    name: 'Dumbbells',
    category: 'free_weight',
    muscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'glutes'],
    exercises: [
      { name: 'Dumbbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: true },
      { name: 'One-Arm Dumbbell Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
      { name: 'Dumbbell Shoulder Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: true },
      { name: 'Dumbbell Lateral Raise', primaryMuscle: 'shoulders' },
      { name: 'Dumbbell Curl', primaryMuscle: 'biceps' },
      { name: 'Overhead Dumbbell Triceps Extension', primaryMuscle: 'triceps' },
      { name: 'Dumbbell Romanian Deadlift', primaryMuscle: 'hamstrings', secondaryMuscles: ['glutes'], isCompound: true },
      { name: 'Goblet Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: true },
    ],
  },
  {
    key: 'barbell',
    name: 'Barbell & Plates',
    category: 'free_weight',
    muscles: ['chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders'],
    exercises: [
      { name: 'Barbell Back Squat', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: true },
      { name: 'Barbell Deadlift', primaryMuscle: 'hamstrings', secondaryMuscles: ['back', 'glutes'], isCompound: true },
      { name: 'Barbell Bench Press', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: true },
      { name: 'Barbell Bent-Over Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
      { name: 'Barbell Overhead Press', primaryMuscle: 'shoulders', secondaryMuscles: ['triceps'], isCompound: true },
      { name: 'Barbell Curl', primaryMuscle: 'biceps' },
    ],
  },
  {
    key: 'adjustable_bench',
    name: 'Adjustable Bench',
    category: 'bench',
    muscles: ['chest', 'shoulders'],
    exercises: [
      { name: 'Incline Dumbbell Press', primaryMuscle: 'chest', secondaryMuscles: ['shoulders', 'triceps'], isCompound: true },
      { name: 'Chest-Supported Dumbbell Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
    ],
  },
  {
    key: 'pullup_bar',
    name: 'Pull-up Bar',
    category: 'bodyweight',
    muscles: ['back', 'biceps', 'abs'],
    exercises: [
      { name: 'Pull-up', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
      { name: 'Chin-up', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
      { name: 'Hanging Knee Raise', primaryMuscle: 'abs' },
    ],
  },
  {
    key: 'dip_station',
    name: 'Dip Station',
    category: 'bodyweight',
    muscles: ['chest', 'triceps'],
    exercises: [{ name: 'Parallel Bar Dip', primaryMuscle: 'triceps', secondaryMuscles: ['chest', 'shoulders'], isCompound: true }],
  },
  {
    key: 'floor',
    name: 'Bodyweight (floor)',
    category: 'bodyweight',
    muscles: ['chest', 'abs', 'quads', 'glutes'],
    exercises: [
      { name: 'Push-up', primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'], isCompound: true },
      { name: 'Plank', primaryMuscle: 'abs' },
      { name: 'Bodyweight Walking Lunge', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: true },
      { name: 'Glute Bridge', primaryMuscle: 'glutes', secondaryMuscles: ['hamstrings'] },
    ],
  },
  {
    key: 'cable_station',
    name: 'Cable Station',
    category: 'cable',
    muscles: ['back', 'chest', 'triceps', 'biceps', 'shoulders'],
    exercises: [
      { name: 'Lat Pulldown', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
      { name: 'Seated Cable Row', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true },
      { name: 'Cable Triceps Pushdown', primaryMuscle: 'triceps' },
      { name: 'Cable Fly', primaryMuscle: 'chest' },
      { name: 'Cable Face Pull', primaryMuscle: 'shoulders', secondaryMuscles: ['back'] },
      { name: 'Cable Curl', primaryMuscle: 'biceps' },
    ],
  },
  {
    key: 'leg_press',
    name: 'Leg Press Machine',
    category: 'machine',
    muscles: ['quads', 'glutes'],
    exercises: [
      { name: 'Leg Press', primaryMuscle: 'quads', secondaryMuscles: ['glutes'], isCompound: true },
      { name: 'Leg Press Calf Raise', primaryMuscle: 'calves' },
    ],
  },
  {
    key: 'treadmill',
    name: 'Treadmill',
    category: 'cardio',
    muscles: ['cardio'],
    exercises: [{ name: 'Treadmill Incline Walk', primaryMuscle: 'cardio' }],
  },
];
