/**
 * Rules for a workout nobody finished. The clock follows logged work, not wall time:
 * it pauses after 20 idle minutes and the workout ends by itself after 60, at the last set.
 */
export const IDLE_REMIND_MS = 20 * 60 * 1000;
export const IDLE_FINISH_MS = 60 * 60 * 1000;
export const MAX_SESSION_MS = 4 * 60 * 60 * 1000;
/** Time added after the last set: racking the weight and leaving. */
export const TAIL_MS = 60 * 1000;

export interface ClockInput {
  startedAt: number;
  finishedAt: number | null;
  lastActivityAt: number | null;
  lastSetAt: number | null;
}

export type ClockState = 'running' | 'idle' | 'expired' | 'finished';

export function lastActivity(s: ClockInput): number {
  return Math.max(s.startedAt, s.lastActivityAt ?? 0, s.lastSetAt ?? 0);
}

export function clockState(s: ClockInput, now: number): ClockState {
  if (s.finishedAt !== null) return 'finished';
  if (now - lastActivity(s) >= IDLE_FINISH_MS || now - s.startedAt >= MAX_SESSION_MS) return 'expired';
  return now - lastActivity(s) >= IDLE_REMIND_MS ? 'idle' : 'running';
}

/** When the workout really ended: now if you were still busy, otherwise just after the last set. */
export function endTime(s: ClockInput, now: number): number {
  if (clockState(s, now) === 'running') return now;
  const last = s.lastSetAt === null ? lastActivity(s) : s.lastSetAt + TAIL_MS;
  return Math.max(s.startedAt, Math.min(now, last, s.startedAt + MAX_SESSION_MS));
}

/** Duration to show. While a workout sits idle the clock stands still at the pause point. */
export function elapsedMs(s: ClockInput, now: number): number {
  if (s.finishedAt !== null) return Math.max(0, s.finishedAt - s.startedAt);
  return Math.max(0, Math.min(now, lastActivity(s) + IDLE_REMIND_MS, s.startedAt + MAX_SESSION_MS) - s.startedAt);
}
