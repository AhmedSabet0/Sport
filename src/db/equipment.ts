import {
  normalizeCategory,
  normalizeMuscle,
  uniqueMuscles,
  type Equipment,
  type EquipmentCategory,
  type EquipmentSource,
  type Exercise,
  type Muscle,
} from '../domain/types';
import { parseJsonArray, toBool, type Db } from './db';

interface EquipmentRow {
  id: number;
  name: string;
  category: string;
  muscles: string;
  notes: string | null;
  photo_uri: string | null;
  source: string;
  created_at: number;
  exercise_count?: number;
}

interface ExerciseRow {
  id: number;
  name: string;
  primary_muscle: string;
  secondary_muscles: string;
  equipment_id: number | null;
  is_compound: number;
  archived: number;
  created_at: number;
  equipment_name?: string | null;
}

export interface EquipmentWithCount extends Equipment {
  exerciseCount: number;
}

export interface ExerciseWithEquipment extends Exercise {
  equipmentName: string | null;
}

function mapEquipment(row: EquipmentRow): EquipmentWithCount {
  const source: EquipmentSource = row.source === 'ai' || row.source === 'preset' ? row.source : 'manual';
  return {
    id: row.id,
    name: row.name,
    category: normalizeCategory(row.category),
    muscles: parseJsonArray<string>(row.muscles).map(normalizeMuscle),
    notes: row.notes,
    photoUri: row.photo_uri,
    source,
    createdAt: row.created_at,
    exerciseCount: row.exercise_count ?? 0,
  };
}

function mapExercise(row: ExerciseRow): ExerciseWithEquipment {
  return {
    id: row.id,
    name: row.name,
    primaryMuscle: normalizeMuscle(row.primary_muscle),
    secondaryMuscles: parseJsonArray<string>(row.secondary_muscles).map(normalizeMuscle),
    equipmentId: row.equipment_id,
    isCompound: toBool(row.is_compound),
    archived: toBool(row.archived),
    createdAt: row.created_at,
    equipmentName: row.equipment_name ?? null,
  };
}

export interface NewExercise {
  name: string;
  primaryMuscle: Muscle;
  secondaryMuscles?: Muscle[];
  isCompound?: boolean;
}

export interface NewEquipment {
  name: string;
  category: EquipmentCategory;
  muscles: Muscle[];
  notes?: string | null;
  photoUri?: string | null;
  source: EquipmentSource;
  exercises?: NewExercise[];
}

const EQUIPMENT_SELECT = `
  SELECT e.*,
    (SELECT COUNT(*) FROM exercises x WHERE x.equipment_id = e.id AND x.archived = 0) AS exercise_count
  FROM equipment e`;

export async function listEquipment(db: Db): Promise<EquipmentWithCount[]> {
  const rows = await db.getAllAsync<EquipmentRow>(`${EQUIPMENT_SELECT} ORDER BY e.created_at DESC, e.id DESC`);
  return rows.map(mapEquipment);
}

export async function getEquipment(db: Db, id: number): Promise<EquipmentWithCount | null> {
  const row = await db.getFirstAsync<EquipmentRow>(`${EQUIPMENT_SELECT} WHERE e.id = ?`, [id]);
  return row ? mapEquipment(row) : null;
}

/** Finds an exercise by name (case-insensitive) on the same equipment, or creates it. Does not open a transaction. */
export async function findOrCreateExercise(
  db: Db,
  input: NewExercise & { equipmentId: number | null },
  now = Date.now(),
): Promise<number> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Exercise name is required');
  const existing = await db.getFirstAsync<{ id: number; archived: number }>(
    'SELECT id, archived FROM exercises WHERE lower(name) = lower(?) AND equipment_id IS ? ORDER BY archived ASC, id ASC LIMIT 1',
    [name, input.equipmentId],
  );
  if (existing) {
    if (toBool(existing.archived)) {
      await db.runAsync('UPDATE exercises SET archived = 0 WHERE id = ?', [existing.id]);
    }
    return existing.id;
  }
  const secondary = uniqueMuscles((input.secondaryMuscles ?? []).filter((m) => m !== input.primaryMuscle));
  const result = await db.runAsync(
    `INSERT INTO exercises (name, primary_muscle, secondary_muscles, equipment_id, is_compound, archived, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [name, input.primaryMuscle, JSON.stringify(secondary), input.equipmentId, input.isCompound ? 1 : 0, now],
  );
  return result.lastInsertRowId;
}

/** Inserts equipment and its exercises. Does not open a transaction. */
export async function insertEquipment(db: Db, input: NewEquipment, now = Date.now()): Promise<number> {
  const name = input.name.trim();
  if (!name) throw new Error('Equipment name is required');
  const result = await db.runAsync(
    `INSERT INTO equipment (name, category, muscles, notes, photo_uri, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      input.category,
      JSON.stringify(uniqueMuscles(input.muscles)),
      input.notes ?? null,
      input.photoUri ?? null,
      input.source,
      now,
    ],
  );
  const equipmentId = result.lastInsertRowId;
  for (const exercise of input.exercises ?? []) {
    if (exercise.name.trim()) await findOrCreateExercise(db, { ...exercise, equipmentId }, now);
  }
  return equipmentId;
}

export async function createEquipment(db: Db, input: NewEquipment, now = Date.now()): Promise<number> {
  let id = 0;
  await db.withTransactionAsync(async () => {
    id = await insertEquipment(db, input, now);
  });
  return id;
}

export async function createManyEquipment(db: Db, inputs: NewEquipment[], now = Date.now()): Promise<number[]> {
  const ids: number[] = [];
  await db.withTransactionAsync(async () => {
    for (const input of inputs) ids.push(await insertEquipment(db, input, now));
  });
  return ids;
}

export async function updateEquipment(
  db: Db,
  id: number,
  patch: { name?: string; category?: EquipmentCategory; muscles?: Muscle[]; notes?: string | null },
): Promise<void> {
  const current = await getEquipment(db, id);
  if (!current) throw new Error('Equipment not found');
  await db.runAsync('UPDATE equipment SET name = ?, category = ?, muscles = ?, notes = ? WHERE id = ?', [
    (patch.name ?? current.name).trim() || current.name,
    patch.category ?? current.category,
    JSON.stringify(uniqueMuscles(patch.muscles ?? current.muscles)),
    patch.notes === undefined ? current.notes : patch.notes,
    id,
  ]);
}

/**
 * Deletes equipment. Its exercises are archived (not deleted) so workout history stays intact.
 * Returns the photo URI so the caller can delete the file.
 */
export async function deleteEquipment(db: Db, id: number): Promise<string | null> {
  const current = await getEquipment(db, id);
  if (!current) return null;
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE exercises SET archived = 1 WHERE equipment_id = ?', [id]);
    await db.runAsync('DELETE FROM equipment WHERE id = ?', [id]);
  });
  return current.photoUri;
}

/** Several items scanned from one photo share the file, so only delete it when nothing references it. */
export async function isPhotoInUse(db: Db, uri: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM equipment WHERE photo_uri = ?', [uri]);
  return (row?.n ?? 0) > 0;
}

const EXERCISE_SELECT = `
  SELECT x.*, e.name AS equipment_name
  FROM exercises x
  LEFT JOIN equipment e ON e.id = x.equipment_id`;

export async function listExercises(
  db: Db,
  options: { includeArchived?: boolean; equipmentId?: number } = {},
): Promise<ExerciseWithEquipment[]> {
  const where: string[] = [];
  const params: (number | string)[] = [];
  if (!options.includeArchived) where.push('x.archived = 0');
  if (options.equipmentId !== undefined) {
    where.push('x.equipment_id = ?');
    params.push(options.equipmentId);
  }
  const sql = `${EXERCISE_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY x.name COLLATE NOCASE`;
  const rows = await db.getAllAsync<ExerciseRow>(sql, params);
  return rows.map(mapExercise);
}

export async function getExercise(db: Db, id: number): Promise<ExerciseWithEquipment | null> {
  const row = await db.getFirstAsync<ExerciseRow>(`${EXERCISE_SELECT} WHERE x.id = ?`, [id]);
  return row ? mapExercise(row) : null;
}

export async function createExercise(
  db: Db,
  input: NewExercise & { equipmentId: number | null },
  now = Date.now(),
): Promise<number> {
  return findOrCreateExercise(db, input, now);
}

export async function setExerciseArchived(db: Db, id: number, archived: boolean): Promise<void> {
  await db.runAsync('UPDATE exercises SET archived = ? WHERE id = ?', [archived ? 1 : 0, id]);
}
