import type { CatalogItem } from '../domain/catalog';
import type { Db } from './db';
import { insertEquipment } from './equipment';

export type CatalogAnswer = 'have' | 'no';

export interface CatalogState {
  /** catalog key -> id of the equipment you have */
  have: Map<string, number>;
  declined: Set<string>;
}

export async function getCatalogState(db: Db): Promise<CatalogState> {
  const [haveRows, declinedRows] = await Promise.all([
    db.getAllAsync<{ id: number; catalog_key: string }>(
      'SELECT id, catalog_key FROM equipment WHERE catalog_key IS NOT NULL ORDER BY id',
    ),
    db.getAllAsync<{ key: string }>('SELECT key FROM catalog_declined'),
  ]);
  const have = new Map<string, number>();
  for (const row of haveRows) if (!have.has(row.catalog_key)) have.set(row.catalog_key, row.id);
  return { have, declined: new Set(declinedRows.map((r) => r.key)) };
}

/**
 * Records "I have this" (adds the equipment with its typical exercises) or "I don't have it"
 * (removes it if present; its exercises are archived so workout history stays).
 * Returns photo URIs that are no longer referenced, for the caller to delete.
 */
export async function answerCatalogItem(
  db: Db,
  item: CatalogItem,
  answer: CatalogAnswer,
  now = Date.now(),
): Promise<string[]> {
  const orphanPhotos: string[] = [];
  await db.withTransactionAsync(async () => {
    const existing = await db.getAllAsync<{ id: number; photo_uri: string | null }>(
      'SELECT id, photo_uri FROM equipment WHERE catalog_key = ?',
      [item.key],
    );
    if (answer === 'have') {
      await db.runAsync('DELETE FROM catalog_declined WHERE key = ?', [item.key]);
      if (existing.length === 0) {
        await insertEquipment(
          db,
          {
            name: item.name,
            category: item.category,
            muscles: item.muscles,
            source: 'preset',
            catalogKey: item.key,
            exercises: item.exercises,
          },
          now,
        );
      }
      return;
    }
    for (const row of existing) {
      await db.runAsync('UPDATE exercises SET archived = 1 WHERE equipment_id = ?', [row.id]);
      await db.runAsync('DELETE FROM equipment WHERE id = ?', [row.id]);
      if (row.photo_uri) orphanPhotos.push(row.photo_uri);
    }
    await db.runAsync(
      'INSERT INTO catalog_declined (key, declined_at) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET declined_at = excluded.declined_at',
      [item.key, now],
    );
  });
  const stillUsed = new Set<string>();
  for (const uri of orphanPhotos) {
    const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM equipment WHERE photo_uri = ?', [uri]);
    if ((row?.n ?? 0) > 0) stillUsed.add(uri);
  }
  return orphanPhotos.filter((uri) => !stillUsed.has(uri));
}
