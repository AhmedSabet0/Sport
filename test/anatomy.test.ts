import { findAlternatives, type SwapCandidate } from '../src/domain/alternatives';
import { describeParts, fullPartName, hasPartTable, mainTarget, MUSCLE_VIEWS, PART_KEYS, partInfo, partsAt, partsWorked, viewsFor } from '../src/domain/anatomy';
import { EQUIPMENT_CATALOG } from '../src/domain/catalog';
import { MUSCLE_IMAGES } from '../src/ui/muscleImages';

const CATALOG = [...new Map(EQUIPMENT_CATALOG.flatMap((i) => i.exercises).map((e) => [e.name, e])).values()];

describe('muscle parts', () => {
  it('knows the parts of every catalog exercise except rolling', () => {
    const missing = CATALOG.filter((e) => !hasPartTable(e.name)).map((e) => e.name);
    expect(missing).toEqual(['Foam Roll Quads']);
    expect(partsWorked('Foam Roll Quads', 'quads')).toBeNull();
  });

  it('uses only parts that exist', () => {
    for (const e of CATALOG) {
      const worked = partsWorked(e.name, e.primaryMuscle);
      if (!worked) continue;
      for (const part of Object.keys(worked.levels)) expect([e.name, part, PART_KEYS.includes(part as never)]).toEqual([e.name, part, true]);
    }
  });

  it('agrees with the main and extra muscles of the catalog', () => {
    for (const e of CATALOG) {
      const worked = partsWorked(e.name, e.primaryMuscle);
      if (!worked || e.primaryMuscle === 'cardio' || e.primaryMuscle === 'full_body') continue;
      const of = (muscle: string, min: number) => PART_KEYS.some((p) => partInfo(p).muscle === muscle && (worked.levels[p] ?? 0) >= min);
      expect([e.name, e.primaryMuscle, of(e.primaryMuscle, 3)]).toEqual([e.name, e.primaryMuscle, true]);
      for (const m of e.secondaryMuscles ?? []) expect([e.name, m, of(m, 1)]).toEqual([e.name, m, true]);
    }
  });

  it('tells the heads apart', () => {
    expect(mainTarget('Incline Dumbbell Press', 'chest')).toBe('Upper chest');
    expect(mainTarget('Lat Pulldown', 'back')).toBe('Upper and middle lats');
    expect(mainTarget('Cable Overhead Triceps Extension', 'triceps')).toBe('Triceps long head');
    expect(mainTarget('Cable Triceps Pushdown', 'triceps')).toBe('Triceps lateral head');
    expect(mainTarget('Parallel Bar Dip', 'triceps')).toBe('Triceps lateral and medial heads');
    expect(mainTarget('Barbell Curl', 'biceps')).toBe('Biceps');
    expect(mainTarget('Leg Extension', 'quads')).toBe('Quads');
    expect(mainTarget('Leg Press', 'quads')).toBe('Outer and inner quad');
    expect(describeParts(['traps_middle', 'lats_middle'])).toBe('Middle traps, middle lats');
    expect(fullPartName('triceps_long')).toBe('Triceps long head');
  });

  it('shows the main close-up first and leaves out the unimportant ones', () => {
    expect(viewsFor(partsWorked('Barbell Bench Press', 'chest')!.levels)).toEqual(['chest', 'triceps', 'shoulders']);
    expect(viewsFor(partsWorked('Leg Extension', 'quads')!.levels)).toEqual(['quads']);
    expect(viewsFor(partsWorked('Treadmill Incline Walk', 'cardio')!.levels)[0]).toBe('calves');
  });

  it('finds the parts of exercises added by hand, but does not guess against the saved muscle', () => {
    const own = partsWorked('Incline DB Press', 'chest');
    expect(own?.exact).toBe(false);
    expect(partsAt(own!.levels, 3)).toEqual(['chest_upper']);
    expect(partsWorked('Seated Row', 'calves')).toBeNull();
    expect(partsWorked('Mystery thing', 'other')).toBeNull();
  });

  it('puts the alternative that hits the same part first', () => {
    const make = (id: number, name: string): SwapCandidate => ({ id, name, primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true, equipmentId: id, equipmentName: 'x', avoided: false });
    const list = findAlternatives({ id: 1, name: 'Lat Pulldown', primaryMuscle: 'back', secondaryMuscles: ['biceps'], isCompound: true, equipmentId: 1 }, [make(2, 'Close-Grip Lat Pulldown'), make(3, 'Plate-Loaded Lat Pulldown')]);
    expect(list.map((a) => a.exercise.name)).toEqual(['Plate-Loaded Lat Pulldown', 'Close-Grip Lat Pulldown']);
  });

  it('has a picture for every part and level', () => {
    for (const view of Object.keys(MUSCLE_VIEWS)) expect(MUSCLE_IMAGES[view as keyof typeof MUSCLE_VIEWS].body).toBeTruthy();
    for (const part of PART_KEYS) {
      for (const view of partInfo(part).views) {
        const layer = MUSCLE_IMAGES[view].parts[part];
        expect([part, view, Boolean(layer?.[1] && layer[2] && layer[3]), (layer?.spots.length ?? 0) > 0]).toEqual([part, view, true, true]);
      }
    }
  });
});
