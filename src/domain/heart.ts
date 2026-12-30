import { roundTo } from './strength';

/**
 * Heart-rate coaching. It first learns what is normal for this person (how high the pulse goes on a set,
 * how fast it falls while resting), then compares every set with that. Until enough sets are known it uses
 * the usual age formula and only gives the general advice. It is training guidance, not medical advice.
 */

export interface HrSample {
  at: number;
  bpm: number;
}

/** What the pulse did around one logged set. */
export interface SetHeart {
  /** Pulse just before the set began. */
  start: number | null;
  /** Highest pulse of the set, including the seconds right after it. */
  peak: number;
  /** How far it fell in the first minute of rest. */
  drop: number | null;
}

export interface SetHeartRecord extends SetHeart {
  sessionId: number;
}

export const LEARN_WORKOUTS = 3;
export const LEARN_SETS = 20;
export const DEFAULT_RESTING = 70;
const DEFAULT_AGE = 30;

export interface HeartProfile {
  resting: number;
  restingKnown: boolean;
  max: number;
  maxSource: 'manual' | 'observed' | 'age' | 'default';
  typicalPeak: number | null;
  typicalDrop: number | null;
  typicalStart: number | null;
  workouts: number;
  sets: number;
  learned: boolean;
}

export function isPlausibleBpm(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 35 && value <= 230;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Tanaka, Monahan & Seals (2001): 208 - 0.7 x age. */
export function maxHrForAge(age: number): number {
  return Math.round(208 - 0.7 * age);
}

export function buildHeartProfile(input: {
  age: number | null;
  resting?: number | null;
  manualMax?: number | null;
  observedMax?: number | null;
  history: SetHeartRecord[];
}): HeartProfile {
  const byAge = maxHrForAge(input.age ?? DEFAULT_AGE);
  let max = byAge;
  let maxSource: HeartProfile['maxSource'] = input.age === null ? 'default' : 'age';
  if (isPlausibleBpm(input.observedMax) && input.observedMax > max) {
    max = Math.min(220, Math.round(input.observedMax));
    maxSource = 'observed';
  }
  if (isPlausibleBpm(input.manualMax)) {
    max = Math.round(input.manualMax);
    maxSource = 'manual';
  }
  const restingKnown = isPlausibleBpm(input.resting);
  const resting = Math.min(restingKnown ? Math.round(input.resting as number) : DEFAULT_RESTING, max - 40);
  const workouts = new Set(input.history.map((h) => h.sessionId)).size;
  const sets = input.history.length;
  const pick = (get: (h: SetHeartRecord) => number | null) => median(input.history.map(get).filter((v): v is number => v !== null));
  return {
    resting,
    restingKnown,
    max,
    maxSource,
    typicalPeak: pick((h) => h.peak),
    typicalDrop: pick((h) => h.drop),
    typicalStart: pick((h) => h.start),
    workouts,
    sets,
    learned: workouts >= LEARN_WORKOUTS && sets >= LEARN_SETS,
  };
}

/** Share of the range between resting and maximum pulse, 0-1. */
export function effort(bpm: number, profile: HeartProfile): number {
  return Math.max(0, Math.min(1, (bpm - profile.resting) / Math.max(1, profile.max - profile.resting)));
}

export const ZONES = [
  { key: 'easy', label: 'Easy', from: 0 },
  { key: 'light', label: 'Light', from: 0.4 },
  { key: 'moderate', label: 'Moderate', from: 0.55 },
  { key: 'hard', label: 'Hard', from: 0.7 },
  { key: 'max', label: 'Very hard', from: 0.88 },
] as const;
export type Zone = (typeof ZONES)[number];

export function zoneOf(bpm: number, profile: HeartProfile): Zone {
  const e = effort(bpm, profile);
  return [...ZONES].reverse().find((z) => e >= z.from) ?? ZONES[0];
}

/** Pulse to come down to before the next set: your usual one once learned, otherwise 45 % of your range. */
export function readyBpm(profile: HeartProfile): number {
  const range = profile.max - profile.resting;
  if (profile.learned && profile.typicalStart !== null) {
    const usual = profile.typicalStart + 5;
    return Math.round(Math.max(profile.resting + 0.35 * range, Math.min(profile.resting + 0.65 * range, usual)));
  }
  return Math.round(profile.resting + 0.45 * range);
}

function between(samples: HrSample[], from: number, to: number): number[] {
  return samples.filter((s) => s.at >= from && s.at <= to).map((s) => s.bpm);
}

/** Current pulse: median of the last few seconds, or null when the signal is old. */
export function currentBpm(samples: HrSample[], now: number, maxAge = 20_000): number | null {
  const recent = between(samples, now - maxAge, now).slice(-5);
  const value = median(recent);
  return value === null ? null : Math.round(value);
}

/** Reads one set out of the pulse curve. `setAt` is the moment the set was logged, right after it ended. */
export function setHeart(samples: HrSample[], setAt: number, nextSetAt: number | null = null): SetHeart | null {
  const around = between(samples, setAt - 60_000, setAt + 15_000);
  if (around.length < 2) return null;
  const peak = Math.max(...around);
  const before = between(samples, setAt - 100_000, setAt - 30_000);
  const start = before.length ? Math.min(...before) : null;
  const rested = nextSetAt !== null && nextSetAt < setAt + 75_000 ? null : median(between(samples, setAt + 50_000, setAt + 80_000));
  return { start, peak, drop: rested === null ? null : Math.max(0, Math.round(peak - rested)) };
}

export type AdviceKind = 'stop' | 'rest_more' | 'ready' | 'lighten' | 'high_start';

export interface Advice {
  kind: AdviceKind;
  title: string;
  /** What was noticed. */
  body: string;
  /** What to do about it; left out when the coach already did it. */
  todo?: string;
  /** Seconds to add to the rest timer. */
  addRest?: number;
  /** Multiply the next working weight by this. */
  weightFactor?: number;
}

export const REST_STEP = 30;
export const MAX_EXTRA_REST = 90;
export const LIGHTEN_FACTOR = 0.9;

export function lighterWeight(weight: number, factor = LIGHTEN_FACTOR): number {
  if (!(weight > 0)) return 0;
  const step = weight >= 20 ? 2.5 : weight >= 8 ? 1 : 0.5;
  return Math.min(weight, Math.max(step, roundTo(weight * factor, step)));
}

export interface LiveState {
  now: number;
  samples: HrSample[];
  profile: HeartProfile;
  lastSetAt: number | null;
  /** Rest timer, if running or just finished. */
  restEnd: number | null;
  /** Seconds the coach already added to this rest. */
  extraRest: number;
  /** Pulse around the sets of this workout, oldest first; empty until the latest set is measured. */
  sets: SetHeart[];
  /** Advice already given since the last set. */
  given: AdviceKind[];
}

/** The one thing worth saying right now, or null. Called on every new pulse value. */
export function liveAdvice(s: LiveState): Advice | null {
  const bpm = currentBpm(s.samples, s.now);
  if (bpm === null) return null;
  const { profile } = s;
  const said = (kind: AdviceKind) => s.given.includes(kind);

  const last15 = between(s.samples, s.now - 15_000, s.now);
  if (!said('stop') && last15.length >= 2 && Math.min(...last15) >= 0.95 * profile.max) {
    return {
      kind: 'stop',
      title: 'Stop and breathe',
      body: `Pulse ${bpm}, almost your maximum. Rest until it is under ${readyBpm(profile)}. If you feel dizzy or have chest pain, stop training and get help.`,
      addRest: 60,
    };
  }

  if (s.lastSetAt === null || s.now < s.lastSetAt) return null;
  const sinceSet = s.now - s.lastSetAt;
  const ready = readyBpm(profile);

  const tired = !said('lighten') && sinceSet >= 80_000 ? fatigue(s.sets, profile) : null;
  if (tired) return tired;

  if (s.restEnd !== null) {
    const left = s.restEnd - s.now;
    if (left <= 3_000 && left > -20_000 && bpm > ready + 5 && s.extraRest < MAX_EXTRA_REST) {
      return {
        kind: 'rest_more',
        title: 'Not recovered yet',
        body: profile.learned ? `Pulse ${bpm}. You usually start the next set at about ${ready}.` : `Pulse ${bpm}. Around ${ready} is a good moment for the next set.`,
        todo: `Rest ${REST_STEP} seconds more.`,
        addRest: REST_STEP,
      };
    }
    if (!said('ready') && left > 10_000 && sinceSet >= 60_000 && bpm <= ready - 5) {
      return { kind: 'ready', title: 'You have recovered', body: `Pulse ${bpm}. You can start the next set now if you want.` };
    }
  }
  return null;
}

/**
 * Fatigue compared with your own normal: the pulse goes higher than usual or comes down much slower.
 * Needs a learned profile; one odd set is not enough.
 */
export function fatigue(sets: SetHeart[], profile: HeartProfile): Advice | null {
  if (!profile.learned || profile.typicalPeak === null || profile.typicalDrop === null || profile.typicalDrop < 8) return null;
  const last = sets[sets.length - 1];
  const previous = sets[sets.length - 2];
  if (!last || last.drop === null) return null;
  const slow = (h: SetHeart, share: number) => h.drop !== null && h.drop < share * (profile.typicalDrop as number);
  const high = last.peak >= profile.typicalPeak + 12;
  const twice = !!previous && slow(last, 0.65) && slow(previous, 0.65);
  if (!twice && !(high && slow(last, 0.75))) return null;
  return {
    kind: 'lighten',
    title: 'You are getting tired',
    body: `Your pulse fell only ${last.drop} beats in a minute, usually it is about ${Math.round(profile.typicalDrop)}.`,
    todo: 'Take about 10% off the next set.',
    weightFactor: LIGHTEN_FACTOR,
    addRest: REST_STEP,
  };
}

/** Works without a watch: reps that fall apart say the weight is too heavy or the rest too short. */
export function repsAdvice(sets: { weight: number; reps: number }[], repMin: number | null): Advice | null {
  const last = sets[sets.length - 1];
  if (!last || !(last.weight > 0)) return null;
  if (repMin !== null && last.reps <= repMin - 2) {
    return {
      kind: 'lighten',
      title: 'Too heavy right now',
      body: `${last.reps} reps, the target starts at ${repMin}.`,
      todo: 'Go about 10% lighter on the next set.',
      weightFactor: LIGHTEN_FACTOR,
    };
  }
  const first = sets.find((s) => s.weight === last.weight);
  if (first && first !== last && first.reps >= 6 && last.reps <= first.reps * 0.7) {
    return {
      kind: 'rest_more',
      title: 'Rest a little longer',
      body: `You went from ${first.reps} to ${last.reps} reps at the same weight.`,
      todo: `Rest ${REST_STEP} seconds more.`,
      addRest: REST_STEP,
    };
  }
  return null;
}

/** Before the first set: a pulse well above your usual start means you came in tired, stressed or ill. */
export function startAdvice(bpm: number, usualStarts: number[]): Advice | null {
  if (usualStarts.length < LEARN_WORKOUTS) return null;
  const usual = median(usualStarts) as number;
  if (bpm < usual + 12) return null;
  return {
    kind: 'high_start',
    title: 'Take it easier today',
    body: `Your pulse is ${bpm} before the first set, usually it is about ${Math.round(usual)}.`,
    todo: 'Warm up longer and stop each set 2-3 reps early.',
  };
}

export interface HeartSummary {
  avg: number;
  max: number;
  /** Minutes spent in each zone, in the order of ZONES. */
  minutes: number[];
  /** Training load: minutes weighted 1-5 by zone (Edwards). */
  load: number;
}

/** Totals for one workout. Gaps longer than 30 s in the signal are not counted. */
export function summarizeHeart(samples: HrSample[], profile: HeartProfile): HeartSummary | null {
  if (samples.length < 5) return null;
  const sorted = [...samples].sort((a, b) => a.at - b.at);
  const minutes = ZONES.map(() => 0);
  let weighted = 0;
  let total = 0;
  for (let i = 0; i < sorted.length - 1; i++) {
    const ms = sorted[i + 1].at - sorted[i].at;
    if (ms <= 0 || ms > 30_000) continue;
    const zone = ZONES.indexOf(zoneOf(sorted[i].bpm, profile));
    minutes[zone] += ms / 60_000;
    weighted += sorted[i].bpm * ms;
    total += ms;
  }
  if (total === 0) return null;
  return {
    avg: Math.round(weighted / total),
    max: Math.max(...sorted.map((s) => s.bpm)),
    minutes,
    load: Math.round(minutes.reduce((sum, m, i) => sum + m * (i + 1), 0)),
  };
}

/** Lowest calm stretch of a sitting-still measurement: the lowest 10-sample average. */
export function restingFrom(samples: HrSample[]): number | null {
  if (samples.length < 10) return null;
  let best = Infinity;
  for (let i = 0; i + 10 <= samples.length; i++) {
    const avg = samples.slice(i, i + 10).reduce((sum, s) => sum + s.bpm, 0) / 10;
    best = Math.min(best, avg);
  }
  return Math.round(best);
}
