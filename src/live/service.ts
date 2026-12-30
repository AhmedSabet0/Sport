import { WorkoutLive, type LiveOptions } from '../../modules/workout-live';

/** The ongoing notification that keeps the workout (and the watch connection) alive. Android only. */
export function showLive(options: LiveOptions): void {
  try {
    WorkoutLive?.show(options);
  } catch {
    // The workout works without it.
  }
}

export function hideLive(): void {
  try {
    WorkoutLive?.hide();
  } catch {
    // Nothing was shown.
  }
}
