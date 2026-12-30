import { AppState } from 'react-native';
import type { Db } from '../db/db';
import {
  addHrSamples,
  closeForgottenSessions,
  finishSession,
  getActiveClock,
  getObservedMaxHr,
  getSetHeartHistory,
  pruneHrSamples,
  saveSetHeart,
  touchSession,
} from '../db/sessions';
import { getHeartSettings, getNotificationPrefs, getProfile, getSavedWatch, saveHeartSettings } from '../db/settings';
import { getExerciseSeries, getMuscleSetRows, getSessionStartTimes } from '../db/stats';
import { DAY_MS } from '../domain/analysis';
import {
  buildHeartProfile,
  effort,
  liveAdvice,
  median,
  repsAdvice,
  setHeart,
  startAdvice,
  type Advice,
  type AdviceKind,
  type HeartProfile,
  type HrSample,
  type SetHeart,
} from '../domain/heart';
import { planReminders, weekStart, type NotificationPrefs } from '../domain/reminders';
import { endTime, IDLE_FINISH_MS, IDLE_REMIND_MS, lastActivity } from '../domain/sessionClock';
import { FOCUSES, suggestFocus } from '../domain/workout';
import { formatDuration, formatTime } from '../lib/dates';
import { cancel, IDLE_CATEGORY, notificationsAllowed, notify, scheduledIds } from '../lib/notify';
import * as watch from '../watch/manager';
import { hideLive, showLive } from './service';
import { liveStore } from './store';

const RING_MS = 15 * 60_000;
const SAMPLE_EVERY_MS = 4_000;
const FLUSH_AT = 10;
const KEEP_CURVES_MS = 90 * DAY_MS;

interface Workout {
  id: number;
  name: string;
  startedAt: number;
}

/** Everything that belongs to the running workout and must survive leaving the screen. */
let db: Db | null = null;
let workout: Workout | null = null;
let prefs: NotificationPrefs | null = null;
let auto = true;
let profile: HeartProfile | null = null;
let usualStarts: number[] = [];

let samples: HrSample[] = [];
let unsaved: HrSample[] = [];
let sets: SetHeart[] = [];
let pending: { setId: number; at: number } | null = null;
let given: AdviceKind[] = [];
let currentExercise: number | null = null;
let nextLabel = '';
let startChecked = false;
let lastTouch = 0;
let lastSetAt: number | null = null;
/** True once the pulse of the latest set is in `sets`. */
let settled = false;
/** When the open workout ends by itself unless something happens. */
let expiresAt = Infinity;
let remindersAt = 0;

function url(id: number): string {
  return `sport://workout/${id}`;
}

let refreshing: Promise<void> = Promise.resolve();

/** Runs when the app starts, comes back to the front, and after anything that opens or ends a workout. */
export function refreshLive(database: Db, now = Date.now()): Promise<void> {
  // One at a time: the timer, the app state and a button can all ask for it in the same moment.
  const next = refreshing.catch(() => undefined).then(() => refresh(database, now));
  refreshing = next;
  return next;
}

async function refresh(database: Db, now: number): Promise<void> {
  db = database;
  prefs = await getNotificationPrefs(db);
  const closed = await closeForgottenSessions(db, now);
  if (closed.length) liveStore.set({ closed: [...liveStore.get().closed, ...closed] });
  const clock = await getActiveClock(db);
  if (!clock) {
    if (workout) await leaveWorkout();
    else hideLive();
    await cancel('idle', 'auto-finish');
  } else {
    if (workout?.id !== clock.id) await enterWorkout(database, { id: clock.id, name: clock.name, startedAt: clock.startedAt });
    await scheduleIdle();
  }
  // The texts only change with the day or with a workout, so not on every glance at the app.
  if (closed.length || now - remindersAt > 30 * 60_000) await scheduleReminders(now);
}

async function enterWorkout(database: Db, next: Workout): Promise<void> {
  workout = next;
  samples = [];
  unsaved = [];
  sets = [];
  pending = null;
  given = [];
  currentExercise = null;
  nextLabel = '';
  startChecked = false;
  lastSetAt = null;
  settled = false;
  liveStore.set({ sessionId: next.id, rest: null, advice: null, lighter: null });
  await loadHeartProfile(database, next.id);
  showWorkout();
  const saved = await getSavedWatch(database);
  if (saved && !watch.isConnected()) void watch.connect(saved);
}

async function leaveWorkout(): Promise<void> {
  await flush();
  workout = null;
  pending = null;
  liveStore.set({ sessionId: null, rest: null, advice: null, lighter: null });
  hideLive();
  await cancel('rest', 'coach');
  await watch.disconnect();
}

export async function loadHeartProfile(database: Db, excludeSessionId?: number): Promise<HeartProfile> {
  const [settings, person, history, observedMax] = await Promise.all([
    getHeartSettings(database),
    getProfile(database),
    getSetHeartHistory(database, { excludeSessionId }),
    getObservedMaxHr(database),
  ]);
  auto = settings.auto;
  usualStarts = settings.starts;
  profile = buildHeartProfile({ age: person.age, resting: settings.resting, manualMax: settings.max, observedMax, history });
  return profile;
}

/** Ends the running workout; returns the end time that was stored. */
export async function endWorkout(database: Db, sessionId: number): Promise<number> {
  if (workout?.id === sessionId) {
    await settleSet(Date.now(), true);
    await flush();
  }
  const end = await finishSession(database, sessionId);
  await pruneHrSamples(database, end - KEEP_CURVES_MS);
  remindersAt = 0;
  await refreshLive(database);
  return end;
}

export async function stillTraining(database: Db, sessionId: number): Promise<void> {
  await touchSession(database, sessionId);
  await scheduleIdle(database);
}

/* ---------------------------------------------------------------- rest timer */

function showWorkout(): void {
  if (!workout) return;
  const { rest } = liveStore.get();
  const base = { url: url(workout.id), expiresAt: Date.now() + IDLE_FINISH_MS, withDevice: watch.watchStore.get().device !== null };
  if (rest && rest.end > Date.now()) {
    showLive({
      ...base,
      title: 'Rest',
      text: nextLabel || workout.name,
      clockAt: rest.end,
      countDown: true,
      thenTitle: 'Rest is over',
      thenText: nextLabel || workout.name,
      thenClockAt: workout.startedAt,
    });
  } else {
    showLive({
      ...base,
      title: workout.name,
      text: nextLabel || 'Workout in progress',
      clockAt: workout.startedAt,
      countDown: false,
      thenTitle: '',
      thenText: '',
      thenClockAt: 0,
    });
  }
}

function setRest(end: number, total: number, extra: number): void {
  liveStore.set({ rest: { end, total, extra } });
  if (prefs?.rest !== false && workout) {
    void notify({ id: 'rest', kind: 'rest', at: end, precise: true, title: 'Rest is over', body: nextLabel || 'Time for the next set.', url: url(workout.id) });
  }
  showWorkout();
}

export function addRest(seconds: number, byCoach = false): void {
  const now = Date.now();
  const { rest } = liveStore.get();
  const from = rest ? Math.max(rest.end, now) : now;
  setRest(from + seconds * 1000, (rest?.total ?? 0) + seconds, (rest?.extra ?? 0) + (byCoach ? seconds : 0));
}

export function skipRest(): void {
  liveStore.set({ rest: null });
  void cancel('rest');
  showWorkout();
}

/** The timer reached zero while the app is open. Keeps `rest` for a moment so the coach can still extend it. */
export function restFinished(): void {
  liveStore.set({ rest: null });
  showWorkout();
}

/* ---------------------------------------------------------------- sets */

export interface LoggedSet {
  setId: number;
  sessionExerciseId: number;
  /** 0 after the last set of the workout. */
  restSeconds: number;
  repMin: number | null;
  /** Sets of this exercise in this workout, including the new one. */
  sets: { weight: number; reps: number }[];
  /** What comes next, e.g. "Set 3 of 4 · Lat Pulldown". */
  next: string;
}

export async function setLogged(database: Db, s: LoggedSet, now = Date.now()): Promise<void> {
  db = database;
  await settleSet(now, true);
  pending = { setId: s.setId, at: now };
  lastSetAt = now;
  settled = false;
  given = [];
  nextLabel = s.next;
  currentExercise = s.sessionExerciseId;
  // The next suggestion starts from the weight just used, so an old reduction must not count twice.
  liveStore.set({ advice: null, lighter: null });
  if (s.restSeconds > 0) setRest(now + s.restSeconds * 1000, s.restSeconds, 0);
  else skipRest();
  await scheduleIdle();
  const advice = repsAdvice(s.sets, s.repMin);
  if (advice) give(advice);
}

/** Works out what the pulse did on the last set, once its first minute of rest is over (or the next set began). */
async function settleSet(now: number, force = false): Promise<void> {
  const set = pending;
  if (!set || !db || (!force && now < set.at + 80_000)) return;
  pending = null;
  const heart = setHeart(samples, set.at, force ? now : null);
  if (!heart) return;
  sets.push(heart);
  settled = !force;
  await saveSetHeart(db, set.setId, heart);
}

/* ---------------------------------------------------------------- pulse */

/** Every pulse value lands here, also with the screen off: Bluetooth events keep the app running. */
export async function pulse(bpm: number, at: number): Promise<void> {
  if (!workout) return;
  if (at >= expiresAt && db) return refreshLive(db, at);
  samples.push({ at, bpm });
  if (samples[0].at < at - RING_MS) samples = samples.filter((s) => s.at >= at - RING_MS);
  const last = unsaved[unsaved.length - 1];
  if (!last || at - last.at >= SAMPLE_EVERY_MS) unsaved.push({ at, bpm });
  if (unsaved.length >= FLUSH_AT) await flush();
  if (!profile || !db) return;

  // A working heart counts as activity, so a long set of something nobody logs does not end the workout.
  if (effort(bpm, profile) >= 0.45 && at - lastTouch > 5 * 60_000) {
    lastTouch = at;
    await touchSession(db, workout.id, at);
    await scheduleIdle();
  }

  if (!startChecked && lastSetAt === null && at - samples[0].at >= 60_000) {
    startChecked = true;
    const start = Math.round(median(samples.map((s) => s.bpm)) ?? bpm);
    const advice = startAdvice(start, usualStarts);
    await saveHeartSettings(db, { starts: [...usualStarts, start].slice(-20) });
    if (advice) give(advice);
  }

  await settleSet(at);
  const { rest } = liveStore.get();
  const advice = liveAdvice({
    now: at,
    samples,
    profile,
    lastSetAt,
    restEnd: rest?.end ?? null,
    extraRest: rest?.extra ?? 0,
    sets: settled ? sets : [],
    given,
  });
  if (advice) give(advice);
}

/** Pulse typed in by hand, for watches that cannot be connected. Counts like a short measurement. */
export async function manualPulse(bpm: number, now = Date.now()): Promise<void> {
  await pulse(bpm, now - 1_000);
  await pulse(bpm, now);
}

async function flush(): Promise<void> {
  if (!db || !workout || unsaved.length === 0) return;
  const batch = unsaved;
  unsaved = [];
  try {
    await addHrSamples(db, workout.id, batch);
  } catch {
    // The workout was deleted in the meantime.
  }
}

/* ---------------------------------------------------------------- advice */

function give(advice: Advice): void {
  if (!given.includes(advice.kind)) given.push(advice.kind);
  const acts = advice.addRest !== undefined || advice.weightFactor !== undefined;
  const applied = acts && (auto || advice.kind === 'stop');
  liveStore.set({ advice: { ...advice, at: Date.now(), applied } });
  if (applied) apply(advice);
  if (AppState.currentState !== 'active' && prefs?.coach !== false && workout) {
    void notify({ id: 'coach', kind: 'coach', title: advice.title, body: [advice.body, applied ? doneText(advice) : advice.todo].filter(Boolean).join(' '), url: url(workout.id) });
  }
}

/** What the coach changed by itself, in words. */
export function doneText(advice: Advice): string {
  const done = [advice.addRest ? `added ${advice.addRest} seconds of rest` : null, advice.weightFactor ? 'lowered the next weight by 10%' : null].filter(Boolean).join(' and ');
  return done ? `I ${done}.` : '';
}

function apply(advice: Advice): void {
  if (advice.addRest) addRest(advice.addRest, true);
  if (advice.weightFactor && currentExercise !== null) {
    liveStore.set({ lighter: { sessionExerciseId: currentExercise, factor: advice.weightFactor, at: Date.now() } });
  }
}

export function applyAdvice(): void {
  const { advice } = liveStore.get();
  if (!advice || advice.applied) return;
  apply(advice);
  liveStore.set({ advice: { ...advice, applied: true } });
}

/** Undo keeps the message away but gives the normal weight back; extra rest can simply be skipped. */
export function dismissAdvice(undo = false): void {
  liveStore.set(undo ? { advice: null, lighter: null } : { advice: null });
}

/* ---------------------------------------------------------------- scheduled notifications */

async function scheduleIdle(database: Db | null = db): Promise<void> {
  if (!database) return;
  const clock = await getActiveClock(database);
  const wanted = prefs ?? (await getNotificationPrefs(database));
  expiresAt = clock ? lastActivity(clock) + IDLE_FINISH_MS : Infinity;
  if (!clock || !wanted.forgotten) return cancel('idle', 'auto-finish');
  const last = lastActivity(clock);
  await notify({
    id: 'idle',
    kind: 'workout',
    at: last + IDLE_REMIND_MS,
    title: 'Still training?',
    body: `No set for 20 minutes in “${clock.name}”. The clock is paused.`,
    url: url(clock.id),
    sessionId: clock.id,
    category: IDLE_CATEGORY,
  });
  const endsAt = last + IDLE_FINISH_MS;
  const end = endTime(clock, endsAt);
  await notify({
    id: 'auto-finish',
    kind: 'workout',
    at: endsAt,
    title: clock.setCount ? `“${clock.name}” is saved` : `“${clock.name}” was removed`,
    body: clock.setCount
      ? `You did not press Finish, so it ends at your last set, ${formatTime(end)}: ${formatDuration(end - clock.startedAt)}, ${clock.setCount} sets.`
      : 'Nothing was logged in it for an hour.',
    url: clock.setCount ? url(clock.id) : 'sport://',
    sessionId: clock.id,
  });
}

/** After a change in the notification settings. */
export async function applyNotificationPrefs(database: Db): Promise<void> {
  db = database;
  prefs = await getNotificationPrefs(database);
  if (!prefs.rest) await cancel('rest');
  if (!prefs.coach) await cancel('coach');
  await scheduleIdle();
  await scheduleReminders();
}

export async function scheduleReminders(now = Date.now()): Promise<void> {
  if (!db || !(await notificationsAllowed())) return;
  remindersAt = now;
  prefs = await getNotificationPrefs(db);
  const [person, series, muscleRows, starts, clock] = await Promise.all([
    getProfile(db),
    getExerciseSeries(db, weekStart(now)),
    getMuscleSetRows(db, now - 14 * DAY_MS),
    getSessionStartTimes(db, 0),
    getActiveClock(db),
  ]);
  const suggestion = suggestFocus(muscleRows, now);
  const plan = planReminders(prefs, {
    now,
    lastWorkoutAt: starts.length ? starts[starts.length - 1] : null,
    weekWorkouts: starts.filter((s) => s >= weekStart(now)).length,
    weekSets: series.reduce((sum, e) => sum + e.sessions.reduce((n, s) => n + s.sets.length, 0), 0),
    weekGoal: person.daysPerWeek,
    suggestion: suggestion ? { label: FOCUSES.find((f) => f.key === suggestion.key)?.label ?? '', restDays: suggestion.restDays } : null,
    workoutOpen: clock !== null,
  });
  const stale = (await scheduledIds()).filter((id) => /^(train|comeback|weekly)/.test(id) && !plan.some((p) => p.id === id));
  await cancel(...stale);
  for (const p of plan) await notify({ id: p.id, kind: 'reminder', at: p.at, title: p.title, body: p.body, url: p.id === 'weekly' ? 'sport://progress' : 'sport://start' });
}
