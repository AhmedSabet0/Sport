import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Vibration } from 'react-native';
import { useDb } from '../lib/hooks';
import { onNotificationTap, setupNotifications } from '../lib/notify';
import { useStore } from '../lib/store';
import { keepAlive, onPulse } from '../watch/manager';
import { endWorkout, pulse, refreshLive, restFinished, stillTraining } from './engine';
import { liveStore } from './store';

/** Invisible: connects the running workout with the app's life cycle, the watch and the notifications. */
export function LiveHost() {
  const db = useDb();
  const { rest, advice, sessionId } = useStore(liveStore);
  const restEnd = rest?.end ?? null;
  const adviceAt = advice?.at ?? null;

  useEffect(() => {
    void setupNotifications();
    void refreshLive(db).catch(() => undefined);
    const offPulse = onPulse((bpm, at) => void pulse(bpm, at).catch(() => undefined));
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshLive(db).catch(() => undefined);
    });
    const offTap = onNotificationTap((tap) => {
      void (async () => {
        if (tap.action === 'still_training' && tap.sessionId !== null) return stillTraining(db, tap.sessionId);
        if (tap.action === 'finish' && tap.sessionId !== null) {
          await endWorkout(db, tap.sessionId);
          router.navigate(`/workout/${tap.sessionId}`);
          return;
        }
        if (tap.url) router.navigate(tap.url.replace(/^sport:\/\//, '/') as never);
      })().catch(() => undefined);
    });
    return () => {
      offPulse();
      offTap();
      app.remove();
    };
  }, [db]);

  // The system notification covers the time when the app is closed; this is the timer with the app open.
  useEffect(() => {
    if (restEnd === null) return;
    const timer = setTimeout(() => {
      restFinished();
      if (AppState.currentState !== 'active') return;
      Vibration.vibrate([0, 250, 120, 250]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, Math.max(0, restEnd - Date.now()));
    return () => clearTimeout(timer);
  }, [restEnd]);

  useEffect(() => {
    if (adviceAt !== null) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }, [adviceAt]);

  useEffect(() => {
    if (sessionId === null) return;
    const timer = setInterval(() => {
      keepAlive();
      void refreshLive(db).catch(() => undefined);
    }, 30_000);
    return () => clearInterval(timer);
  }, [sessionId, db]);

  return null;
}
