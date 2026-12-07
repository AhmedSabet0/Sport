import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { exportAll, importAll } from '../db/backup';
import type { Db } from '../db/db';
import { toDateKey } from './dates';

/** Writes a JSON backup to the cache folder and opens the share sheet (Drive, WhatsApp, Files...). */
export async function shareBackup(db: Db): Promise<void> {
  const backup = await exportAll(db);
  const file = new File(Paths.cache, `sport-ai-backup-${toDateKey()}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(backup));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save Sport AI backup' });
}

/** Lets the user pick a backup file and replaces local data with it. Returns null if cancelled. */
export async function restoreBackup(db: Db): Promise<Record<string, number> | null> {
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  const text = await picked.result.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  return importAll(db, parsed);
}
