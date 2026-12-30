import type { ClosedSession } from '../db/sessions';
import type { Advice } from '../domain/heart';
import { createStore } from '../lib/store';

export interface RestTimer {
  /** Epoch ms. */
  end: number;
  /** Seconds, including what was added. */
  total: number;
  /** Seconds the coach added. */
  extra: number;
}

export interface GivenAdvice extends Advice {
  at: number;
  /** The coach already changed the rest or the weight; false = waiting for a tap on Apply. */
  applied: boolean;
}

/** What is going on in the workout right now, shared by every screen. */
export interface LiveState {
  sessionId: number | null;
  rest: RestTimer | null;
  advice: GivenAdvice | null;
  /** Multiply the weight of the next set of this exercise by `factor`. */
  lighter: { sessionExerciseId: number; factor: number; at: number } | null;
  /** Workouts the app ended by itself, until the user has seen the message. */
  closed: ClosedSession[];
}

export const liveStore = createStore<LiveState>({ sessionId: null, rest: null, advice: null, lighter: null, closed: [] });
