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
  catalog_key: string | null;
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
  avoided: number;
  created_at: number;
  equipment_name?: string | null;
  catalog_key?: string | null;
  photo_uri?: string | null;
}

export interface EquipmentWithCount extends Equipment {
  exerciseCount: number;
}

export interface ExerciseWithEquipment extends Exercise {
  equipmentName: string | null;
  catalogKey: string | null;
  photoUri: string | null;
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
    catalogKey: row.catalog_key ?? null,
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
    avoided: toBool(row.avoided),
    createdAt: row.created_at,
    equipmentName: row.equipment_name ?? null,
    catalogKey: row.catalog_key ?? null,
    photoUri: row.photo_uri ?? null,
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
  catalogKey?: string | null;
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
  if (input.equipmentId !== null) {
    // Equipment that was removed and added back: reattach its old exercise so the history continues.
    const orphan = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM exercises WHERE lower(name) = lower(?) AND equipment_id IS NULL AND archived = 1 ORDER BY id LIMIT 1',
      [name],
    );
    if (orphan) {
      await db.runAsync('UPDATE exercises SET equipment_id = ?, archived = 0 WHERE id = ?', [input.equipmentId, orphan.id]);
      return orphan.id;
    }
  }
  const secondary = uniqueMuscles((input.secondaryMuscles ?? []).filter((m) => m !== input.primaryMuscle));
  const result = await db.runAsync(
    `INSERT INTO exercises (name, primary_muscle, secondary_muscles, equipment_id, is_compound, archived, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [name, input.primaryMuscle, JSON.stringify(secondary), input.equipmentId, input.isCompound ? 1 : 0, now],
  );
  return result.lastInsertRowId;
}

export interface PlannedExerciseRef {
  exerciseId?: number | null;
  name: string;
  primaryMuscle: Muscle;
  equipmentId: number | null;
}

/**
 * Turns an exercise chosen by the AI (or a plan) into a row id: a known id is used as-is,
 * otherwise the exercise is found or created by name on a piece of equipment that really exists.
 * Does not open a transaction.
 */
export async function resolvePlannedExercise(db: Db, ex: PlannedExerciseRef, now = Date.now()): Promise<number> {
  if (ex.exerciseId) {
    const found = await db.getFirstAsync<{ id: number; archived: number }>(
      'SELECT id, archived FROM exercises WHERE id = ?',
      [ex.exerciseId],
    );
    if (found) {
      if (toBool(found.archived)) await db.runAsync('UPDATE exercises SET archived = 0 WHERE id = ?', [found.id]);
      return found.id;
    }
  }
  let equipmentId: number | null = null;
  if (ex.equipmentId) {
    const eq = await db.getFirstAsync<{ id: number }>('SELECT id FROM equipment WHERE id = ?', [ex.equipmentId]);
    equipmentId = eq ? eq.id : null;
  }
  return findOrCreateExercise(db, { name: ex.name, primaryMuscle: ex.primaryMuscle, equipmentId }, now);
}

/** Inserts equipment and its exercises. Does not open a transaction. */
export async function insertEquipment(db: Db, input: NewEquipment, now = Date.now()): Promise<number> {
  const name = input.name.trim();
  if (!name) throw new Error('Equipment name is required');
  const result = await db.runAsync(
    `INSERT INTO equipment (name, category, muscles, notes, photo_uri, source, catalog_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      name,
      input.category,
      JSON.stringify(uniqueMuscles(input.muscles)),
      input.notes ?? null,
      input.photoUri ?? null,
      input.source,
      input.catalogKey ?? null,
      now,
    ],
  );
  if (input.catalogKey) await db.runAsync('DELETE FROM catalog_declined WHERE key = ?', [input.catalogKey]);
  const equipmentId = result.lastInsertRowId;
  for (const exercise of input.exercises ?? []) {
    if (exercise.name.trim()) await findOrCreateExercise(db, { ...exercise, equipmentId }, now);
  }
  return equipmentId;
}

export async function findEquipmentByCatalogKey(db: Db, catalogKey: string): Promise<EquipmentWithCount | null> {
  const row = await db.getFirstAsync<EquipmentRow>(`${EQUIPMENT_SELECT} WHERE e.catalog_key = ? ORDER BY e.id LIMIT 1`, [
    catalogKey,
  ]);
  return row ? mapEquipment(row) : null;
}

/**
 * Inserts equipment, or — when it maps to a catalog item the user already has — merges into it:
 * new exercises are added and a photo is kept if the existing entry has none. Does not open a transaction.
 */
export async function insertOrMergeEquipment(
  db: Db,
  input: NewEquipment,
  now = Date.now(),
): Promise<{ id: number; merged: boolean }> {
  const existing = input.catalogKey ? await findEquipmentByCatalogKey(db, input.catalogKey) : null;
  if (!existing) return { id: await insertEquipment(db, input, now), merged: false };
  if (!existing.photoUri && input.photoUri) {
    await db.runAsync('UPDATE equipment SET photo_uri = ? WHERE id = ?', [input.photoUri, existing.id]);
  }
  for (const exercise of input.exercises ?? []) {
    if (exercise.name.trim()) await findOrCreateExercise(db, { ...exercise, equipmentId: existing.id }, now);
  }
  return { id: existing.id, merged: true };
}

export async function createEquipment(db: Db, input: NewEquipment, now = Date.now()): Promise<number> {
  let id = 0;
  await db.withTransactionAsync(async () => {
    id = await insertEquipment(db, input, now);
  });
  return id;
}

/** Saves several items in one transaction; catalog matches merge into equipment you already have. */
export async function createManyEquipment(db: Db, inputs: NewEquipment[], now = Date.now()): Promise<number[]> {
  const ids: number[] = [];
  await db.withTransactionAsync(async () => {
    for (const input of inputs) ids.push((await insertOrMergeEquipment(db, input, now)).id);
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
  SELECT x.*, e.name AS equipment_name, e.catalog_key, e.photo_uri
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

/** "Never suggest this again" (or undo it). Avoided exercises stay in the library and in the history. */
export async function setExerciseAvoided(db: Db, id: number, avoided: boolean): Promise<void> {
  await db.runAsync('UPDATE exercises SET avoided = ? WHERE id = ?', [avoided ? 1 : 0, id]);
}

export async function setExerciseArchived(db: Db, id: number, archived: boolean): Promise<void> {
  await db.runAsync('UPDATE exercises SET archived = ? WHERE id = ?', [archived ? 1 : 0, id]);
}
