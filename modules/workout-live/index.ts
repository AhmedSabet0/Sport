import { requireOptionalNativeModule } from 'expo';

export interface LiveOptions {
  title: string;
  text: string;
  /** Epoch ms the clock counts from, or down to with `countDown`. 0 hides it. */
  clockAt: number;
  countDown: boolean;
  /** Shown once a countdown reaches zero, together with a clock counting up from `thenClockAt`. */
  thenTitle: string;
  thenText: string;
  thenClockAt: number;
  expiresAt: number;
  url: string;
  withDevice: boolean;
}

interface WorkoutLiveNative {
  show(options: LiveOptions): boolean;
  hide(): boolean;
}

/** Android only; null elsewhere. */
export const WorkoutLive = requireOptionalNativeModule<WorkoutLiveNative>('WorkoutLive');
