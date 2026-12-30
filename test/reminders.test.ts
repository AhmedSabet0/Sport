import { DEFAULT_NOTIFICATIONS, planReminders, sanitizeNotificationPrefs, weekStart, type ReminderFacts } from '../src/domain/reminders';

// A Wednesday, 10:00 local time.
const NOW = new Date(2026, 11, 30, 10, 0).getTime();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const facts = (patch: Partial<ReminderFacts> = {}): ReminderFacts => ({
  now: NOW,
  lastWorkoutAt: NOW - DAY,
  weekWorkouts: 3,
  weekSets: 41,
  weekGoal: 4,
  suggestion: { label: 'Legs', restDays: 5 },
  workoutOpen: false,
  ...patch,
});
const off = { ...DEFAULT_NOTIFICATIONS, comeback: false, weekly: false };

describe('reminders', () => {
  it('reminds on the chosen days at the chosen time', () => {
    const plan = planReminders({ ...off, trainingDays: true, days: [3, 6], time: 18 * 60 + 30 }, facts());
    expect(plan.map((p) => new Date(p.at).getDay())).toEqual([3, 6, 3, 6]);
    expect(new Date(plan[0].at).getHours()).toBe(18);
    expect(plan[0].body).toBe('Legs had 5 days of rest.');
    // The rest days of later reminders are not known yet, so they are not claimed.
    expect(plan[1].body).not.toContain('Legs');
  });

  it('skips today when you already trained or are training', () => {
    const prefs = { ...off, trainingDays: true, days: [3] };
    expect(planReminders(prefs, facts({ lastWorkoutAt: NOW - HOUR }))).toHaveLength(1);
    expect(planReminders(prefs, facts({ workoutOpen: true }))).toHaveLength(1);
    expect(planReminders(prefs, facts())).toHaveLength(2);
  });

  it('nudges after three and seven days without training', () => {
    const plan = planReminders({ ...off, comeback: true }, facts());
    expect(plan.map((p) => p.id)).toEqual(['comeback-3', 'comeback-7']);
    expect(plan[0].at).toBe(new Date(2027, 0, 1, 18, 0).getTime());
    expect(planReminders({ ...off, comeback: true }, facts({ lastWorkoutAt: null }))).toEqual([]);
  });

  it('sums up the week on Friday evening with the real numbers', () => {
    const [weekly] = planReminders({ ...off, weekly: true }, facts());
    expect(new Date(weekly.at).getDay()).toBe(5);
    expect(weekly.body).toContain('3 of 4 workouts, 41 sets');
    expect(planReminders({ ...off, weekly: true }, facts({ weekWorkouts: 4 }))[0].title).toBe('Weekly goal reached');
    expect(planReminders({ ...off, weekly: true }, facts({ weekWorkouts: 0 }))).toEqual([]);
    expect(weekStart(NOW)).toBe(new Date(2026, 11, 25, 19, 0).getTime());
  });

  it('survives broken settings', () => {
    expect(sanitizeNotificationPrefs(null)).toEqual(DEFAULT_NOTIFICATIONS);
    expect(sanitizeNotificationPrefs({ days: [1, 1, 9, 'x'], time: 5000, rest: 'no' })).toEqual({ ...DEFAULT_NOTIFICATIONS, days: [1] });
  });
});
