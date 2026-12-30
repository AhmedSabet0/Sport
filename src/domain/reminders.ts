import { DAY_MS } from './analysis';

export interface NotificationPrefs {
  /** Rest timer is over. */
  rest: boolean;
  /** You forgot to finish a workout. */
  forgotten: boolean;
  /** Pulse and fatigue advice while training. */
  coach: boolean;
  /** Reminder on the chosen training days. */
  trainingDays: boolean;
  /** 0 = Sunday ... 6 = Saturday. */
  days: number[];
  /** Minutes after midnight. */
  time: number;
  /** A nudge after a few days without training. */
  comeback: boolean;
  /** Friday evening summary of the week. */
  weekly: boolean;
}

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  rest: true,
  forgotten: true,
  coach: true,
  trainingDays: false,
  days: [],
  time: 18 * 60,
  comeback: true,
  weekly: true,
};

export function sanitizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const flag = (key: keyof NotificationPrefs) => (typeof r[key] === 'boolean' ? (r[key] as boolean) : (DEFAULT_NOTIFICATIONS[key] as boolean));
  const days = Array.isArray(r.days) ? r.days.filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) : [];
  const time = typeof r.time === 'number' && r.time >= 0 && r.time < 1440 ? Math.round(r.time) : DEFAULT_NOTIFICATIONS.time;
  return {
    rest: flag('rest'),
    forgotten: flag('forgotten'),
    coach: flag('coach'),
    trainingDays: flag('trainingDays'),
    days: Array.from(new Set(days)).sort(),
    time,
    comeback: flag('comeback'),
    weekly: flag('weekly'),
  };
}

export interface PlannedNotification {
  id: string;
  at: number;
  title: string;
  body: string;
}

export interface ReminderFacts {
  now: number;
  lastWorkoutAt: number | null;
  /** Start times of workouts since the last weekly summary. */
  weekWorkouts: number;
  weekSets: number;
  weekGoal: number;
  /** The focus whose muscles have rested longest, e.g. "Legs". */
  suggestion: { label: string; restDays: number | null } | null;
  workoutOpen: boolean;
}

export const HORIZON_DAYS = 14;
export const COMEBACK_DAYS = 3;
const SUMMARY_WEEKDAY = 5;
const SUMMARY_TIME = 19 * 60;

function atTime(dayMs: number, minutes: number): number {
  const d = new Date(dayMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60).getTime();
}

function sameDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

/**
 * Everything to schedule for the next two weeks. It is rebuilt whenever the app opens or a workout ends,
 * so the numbers in the texts are always the real ones at the moment they show up.
 */
export function planReminders(prefs: NotificationPrefs, f: ReminderFacts): PlannedNotification[] {
  const out: PlannedNotification[] = [];
  const trainedToday = f.lastWorkoutAt !== null && sameDay(f.lastWorkoutAt, f.now);
  const rested =
    f.suggestion && f.suggestion.restDays !== null
      ? `${f.suggestion.label} had ${f.suggestion.restDays} day${f.suggestion.restDays === 1 ? '' : 's'} of rest.`
      : f.suggestion
        ? `${f.suggestion.label} is a good place to start.`
        : 'Your workout is two taps away.';

  if (prefs.trainingDays) {
    let first = true;
    for (let i = 0; i < HORIZON_DAYS; i++) {
      const at = atTime(f.now + i * DAY_MS, prefs.time);
      if (at <= f.now || !prefs.days.includes(new Date(at).getDay())) continue;
      if (i === 0 && (trainedToday || f.workoutOpen)) continue;
      // Rest days change every day, so only the next reminder can name the muscle.
      out.push({ id: `train-${i}`, at, title: 'Training day', body: first && i <= 1 ? rested : 'Your workout is two taps away.' });
      first = false;
    }
  }

  if (prefs.comeback && f.lastWorkoutAt !== null && !f.workoutOpen) {
    for (const days of [COMEBACK_DAYS, 7]) {
      const at = atTime(f.lastWorkoutAt + days * DAY_MS, prefs.time);
      if (at <= f.now || out.some((n) => sameDay(n.at, at))) continue;
      out.push({
        id: `comeback-${days}`,
        at,
        title: days === 7 ? 'One week without training' : `${days} days since your last workout`,
        body: days === 7 ? 'A short 30-minute session is enough to get back.' : 'A good day to train again. Even 30 minutes count.',
      });
    }
  }

  if (prefs.weekly && f.weekWorkouts > 0) {
    for (let i = 0; i < 7; i++) {
      const at = atTime(f.now + i * DAY_MS, SUMMARY_TIME);
      if (at <= f.now || new Date(at).getDay() !== SUMMARY_WEEKDAY) continue;
      const done = f.weekWorkouts >= f.weekGoal;
      out.push({
        id: 'weekly',
        at,
        title: done ? 'Weekly goal reached' : 'Your week in the gym',
        body: `${f.weekWorkouts} of ${f.weekGoal} workouts, ${f.weekSets} sets. ${done ? 'Well done.' : 'Open the app to see your progress.'}`,
      });
      break;
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Start of the summary week: the last Friday 19:00. */
export function weekStart(now: number): number {
  for (let i = 0; i < 8; i++) {
    const at = atTime(now - i * DAY_MS, SUMMARY_TIME);
    if (at <= now && new Date(at).getDay() === SUMMARY_WEEKDAY) return at;
  }
  return now - 7 * DAY_MS;
}
