import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { AppState } from 'react-native';
import { colors } from '../ui/theme';

export type NotificationKind = 'rest' | 'workout' | 'coach' | 'reminder';

/** One Android channel per kind, so each can also be silenced in the system settings. */
const CHANNELS: Record<NotificationKind, { name: string; description: string; importance: AndroidImportance; vibration: number[] }> = {
  rest: {
    name: 'Rest timer',
    description: 'Tells you when the rest between sets is over',
    importance: AndroidImportance.HIGH,
    vibration: [0, 250, 120, 250],
  },
  coach: {
    name: 'Pulse and fatigue',
    description: 'Advice from your heart rate while you train',
    importance: AndroidImportance.HIGH,
    vibration: [0, 400],
  },
  workout: {
    name: 'Forgotten workout',
    description: 'Asks if you are still training, and tells you when a workout was ended for you',
    importance: AndroidImportance.HIGH,
    vibration: [0, 200],
  },
  reminder: {
    name: 'Training reminders',
    description: 'Training days, comebacks and the weekly summary',
    importance: AndroidImportance.DEFAULT,
    vibration: [0, 200],
  },
};

export const IDLE_CATEGORY = 'idle_workout';
export const ACTION_FINISH = 'finish_workout';
export const ACTION_STILL_TRAINING = 'still_training';

export interface NotificationTap {
  action: 'open' | 'finish' | 'still_training';
  url: string | null;
  sessionId: number | null;
}

let ready: Promise<void> | null = null;

/** Channels, action buttons and foreground behaviour. Safe to call many times. */
export function setupNotifications(): Promise<void> {
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      // With the app open the screen itself shows the timer and the advice; reminders still pop up.
      handleNotification: async (n) => {
        const kind = n.request.content.data?.kind;
        const show = AppState.currentState !== 'active' || kind === 'reminder' || kind === 'test';
        return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
      },
    });
    for (const [id, c] of Object.entries(CHANNELS)) {
      await Notifications.setNotificationChannelAsync(id, {
        name: c.name,
        description: c.description,
        importance: c.importance,
        vibrationPattern: c.vibration,
        lightColor: colors.primary,
      });
    }
    await Notifications.setNotificationCategoryAsync(IDLE_CATEGORY, [
      { identifier: ACTION_STILL_TRAINING, buttonTitle: 'Still training', options: { opensAppToForeground: false } },
      { identifier: ACTION_FINISH, buttonTitle: 'Finish workout', options: { opensAppToForeground: true } },
    ]);
  })().catch(() => {
    ready = null;
  });
  return ready;
}

export async function notificationsAllowed(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Shows the system question the first time; returns whether notifications are allowed. */
export async function askForNotifications(): Promise<boolean> {
  await setupNotifications();
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export interface OutgoingNotification {
  id: string;
  kind: NotificationKind | 'test';
  title: string;
  body: string;
  /** Epoch ms; now when missing. */
  at?: number;
  /** Has to arrive on the second: uses an alarm that battery savers do not delay. */
  precise?: boolean;
  url?: string;
  sessionId?: number;
  category?: string;
}

/** Schedules (or replaces) a notification. Never throws: a workout must go on without it. */
export async function notify(n: OutgoingNotification): Promise<void> {
  try {
    await setupNotifications();
    await cancel(n.id);
    const channelId = n.kind === 'test' ? 'reminder' : n.kind;
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: {
        title: n.title,
        body: n.body,
        color: colors.primary,
        data: { kind: n.kind, url: n.url ?? null, sessionId: n.sessionId ?? null },
        categoryIdentifier: n.category,
        vibrate: CHANNELS[channelId].vibration,
      },
      trigger:
        n.at === undefined || n.at <= Date.now() + 500
          ? { channelId }
          : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at, channelId, delivery: n.precise ? 'alarmClock' : 'bestEffort' },
    });
  } catch {
    // Permission missing or the system refused: nothing to do.
  }
}

/** Removes a notification whether it is still scheduled or already on the screen. */
export async function cancel(...ids: string[]): Promise<void> {
  for (const id of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
      await Notifications.dismissNotificationAsync(id);
    } catch {
      // It was not there.
    }
  }
}

export async function scheduledIds(): Promise<string[]> {
  try {
    return (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier);
  } catch {
    return [];
  }
}

function toTap(response: Notifications.NotificationResponse): NotificationTap {
  const data = response.notification.request.content.data ?? {};
  const action =
    response.actionIdentifier === ACTION_FINISH ? 'finish' : response.actionIdentifier === ACTION_STILL_TRAINING ? 'still_training' : 'open';
  return {
    action,
    url: typeof data.url === 'string' ? data.url : null,
    sessionId: typeof data.sessionId === 'number' ? data.sessionId : null,
  };
}

/** Calls back for every tap, including the one that launched the app. */
export function onNotificationTap(callback: (tap: NotificationTap) => void): () => void {
  let handled: string | null = null;
  const deliver = (response: Notifications.NotificationResponse) => {
    const key = `${response.notification.request.identifier}:${response.notification.date}:${response.actionIdentifier}`;
    if (key === handled) return;
    handled = key;
    callback(toTap(response));
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(deliver);
  void Notifications.getLastNotificationResponseAsync().then((response) => {
    if (!response) return;
    deliver(response);
    void Notifications.clearLastNotificationResponseAsync();
  }, () => undefined);
  return () => subscription.remove();
}
