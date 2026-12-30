import * as Notifications from 'expo-notifications';
import { openDatabaseAsync } from 'expo-sqlite';
import * as TaskManager from 'expo-task-manager';
import { fromExpo } from '../db/db';
import { DATABASE_NAME } from '../db/expoDb';
import { ACTION_STILL_TRAINING } from '../lib/notify';
import { stillTraining } from './engine';

const TASK = 'notification-actions';

/** "Still training" is answered from the notification itself, also when the app is not running. */
TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
  if (!data || !('actionIdentifier' in data) || data.actionIdentifier !== ACTION_STILL_TRAINING) return;
  const sessionId = data.notification.request.content.data?.sessionId;
  if (typeof sessionId !== 'number') return;
  const sqlite = await openDatabaseAsync(DATABASE_NAME);
  await stillTraining(fromExpo(sqlite), sessionId);
});

Notifications.registerTaskAsync(TASK).catch(() => undefined);
