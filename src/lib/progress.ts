import { listBodyMetrics } from '../db/body';
import type { Db } from '../db/db';
import { getLatestReport } from '../db/reports';
import { getSetHeartsSince } from '../db/sessions';
import { getProfile } from '../db/settings';
import { getExerciseSeries, getMuscleSetRows, getSessionStartTimes } from '../db/stats';
import { DAY_MS } from '../domain/analysis';
import { SNAPSHOT_WINDOW_MS, buildSnapshot } from '../domain/snapshot';
import { dateKeyToMs } from './dates';

/** Everything the Progress tab and the AI coach need, computed on-device from the local database. */
export async function loadProgress(db: Db, now = Date.now()) {
  const [profile, series, muscleRows, sessionTimes, body, report, setHearts] = await Promise.all([
    getProfile(db),
    getExerciseSeries(db, now - SNAPSHOT_WINDOW_MS),
    getMuscleSetRows(db, now - 28 * DAY_MS),
    getSessionStartTimes(db, now - 28 * DAY_MS),
    listBodyMetrics(db),
    getLatestReport(db, 'coach'),
    getSetHeartsSince(db, now - SNAPSHOT_WINDOW_MS),
  ]);
  const bodyPoints = body.map((b) => ({ t: dateKeyToMs(b.date), v: b.weight }));
  const snapshot = buildSnapshot({
    now,
    daysPerWeek: profile.daysPerWeek,
    series,
    muscleRows,
    sessionTimes,
    bodyPoints,
    setHearts,
  });
  return { profile, snapshot, bodyPoints, report, now };
}
