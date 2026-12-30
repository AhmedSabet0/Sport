import { EQUIPMENT_CATALOG } from '../src/domain/catalog';
import { guideFor, movementOf } from '../src/domain/guide';
import { closestCatalogExercise, machineSlugs, pictureSlug } from '../src/domain/pictures';
import { MUSCLES } from '../src/domain/types';
import { FOCUSES } from '../src/domain/workout';
import { BODY_IMAGES, EXERCISE_IMAGES } from '../src/ui/exerciseImages';

const exercises = EQUIPMENT_CATALOG.flatMap((i) => i.exercises);
const names = Array.from(new Set(exercises.map((e) => e.name)));

describe('exercise guide', () => {
  it('explains every exercise of the catalog in three short steps', () => {
    const missing = names.filter((n) => !guideFor(n));
    expect(missing).toEqual([]);
    for (const n of names) {
      const guide = guideFor(n)!;
      expect(guide.steps).toHaveLength(3);
      for (const step of guide.steps) {
        expect(step.length).toBeGreaterThan(10);
        expect(step.length).toBeLessThan(110);
      }
    }
  });

  it('guesses the movement of exercises that are not in the catalog', () => {
    expect(movementOf('Hammer Strength Chest Press')).toBe('press_flat');
    expect(movementOf('Reverse-Grip Lat Pull-Down')).toBe('pulldown');
    expect(movementOf('Nordic Hamstring Curl')).toBe('leg_curl');
    expect(movementOf('Incline Hammer Press')).toBe('press_incline');
    expect(movementOf('Something nobody knows')).toBeNull();
    expect(movementOf('Zone 2', 'cardio')).toBe('cardio');
  });
});

describe('pictures', () => {
  it('has both frames of a 3D picture for every exercise', () => {
    expect(names.filter((n) => !EXERCISE_IMAGES[pictureSlug(n)])).toEqual([]);
  });

  it('has a picture for every machine', () => {
    expect(EQUIPMENT_CATALOG.filter((i) => !machineSlugs(i.key).some((s) => EXERCISE_IMAGES[s])).map((i) => i.key)).toEqual([]);
  });

  it('has a body figure for every muscle and every workout', () => {
    const wanted = [...MUSCLES, ...FOCUSES.map((f) => (f.key === 'core' ? 'abs' : f.key))].map((k) => k.replace('_', '-'));
    expect(wanted.filter((k) => !BODY_IMAGES[k])).toEqual([]);
  });

  it('reuses a picture only for the same movement of the same muscle', () => {
    expect(closestCatalogExercise('DB Bench Press', 'chest')).toBe('Dumbbell Bench Press');
    expect(closestCatalogExercise('Seated Row Machine', 'back')).toBe('Machine Row');
    expect(closestCatalogExercise('Dumbbell Curl', 'triceps')).toBeNull();
    expect(closestCatalogExercise('Zercher Squat', 'quads')).toBeNull();
  });
});
