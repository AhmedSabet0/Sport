import type { Db } from './db';

/**
 * Workouts that were left running for hours (the longest real one is 4 h) get their end moved back to
 * the last logged set. Also runs after restoring a backup from an older version.
 */
export const REPAIR_DURATIONS = `
  UPDATE sessions SET
    auto_finished = 1,
    finished_at = COALESCE(
      (SELECT MAX(sl.completed_at) + 60000
       FROM set_logs sl JOIN session_exercises se ON se.id = sl.session_exercise_id
       WHERE se.session_id = sessions.id AND sl.completed_at BETWEEN sessions.started_at AND sessions.started_at + 14400000),
      started_at)
  WHERE finished_at IS NOT NULL AND finished_at - started_at > 14400000;
`;

/** Each entry upgrades the schema by one version. Never edit a shipped migration; append a new one. */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );

  CREATE TABLE equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    muscles TEXT NOT NULL DEFAULT '[]',
    notes TEXT,
    photo_uri TEXT,
    source TEXT NOT NULL DEFAULT 'manual',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    primary_muscle TEXT NOT NULL DEFAULT 'other',
    secondary_muscles TEXT NOT NULL DEFAULT '[]',
    equipment_id INTEGER REFERENCES equipment(id) ON DELETE SET NULL,
    is_compound INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX idx_exercises_equipment ON exercises(equipment_id);

  CREATE TABLE plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    goal TEXT,
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'ai',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE plan_days (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
    day_index INTEGER NOT NULL,
    name TEXT NOT NULL,
    focus TEXT
  );
  CREATE INDEX idx_plan_days_plan ON plan_days(plan_id);

  CREATE TABLE plan_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_day_id INTEGER NOT NULL REFERENCES plan_days(id) ON DELETE CASCADE,
    exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    sets INTEGER NOT NULL,
    rep_min INTEGER NOT NULL,
    rep_max INTEGER NOT NULL,
    rest_seconds INTEGER NOT NULL DEFAULT 90,
    notes TEXT
  );
  CREATE INDEX idx_plan_exercises_day ON plan_exercises(plan_day_id);

  CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_day_id INTEGER REFERENCES plan_days(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    notes TEXT
  );
  CREATE INDEX idx_sessions_started ON sessions(started_at);

  CREATE TABLE session_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    target_sets INTEGER,
    target_rep_min INTEGER,
    target_rep_max INTEGER,
    rest_seconds INTEGER
  );
  CREATE INDEX idx_session_exercises_session ON session_exercises(session_id);
  CREATE INDEX idx_session_exercises_exercise ON session_exercises(exercise_id);

  CREATE TABLE set_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_exercise_id INTEGER NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
    set_index INTEGER NOT NULL,
    weight REAL NOT NULL,
    reps INTEGER NOT NULL,
    rpe REAL,
    completed_at INTEGER NOT NULL
  );
  CREATE INDEX idx_set_logs_session_exercise ON set_logs(session_exercise_id);
  CREATE INDEX idx_set_logs_completed ON set_logs(completed_at);

  CREATE TABLE body_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    weight REAL NOT NULL,
    body_fat REAL,
    waist REAL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE ai_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    status TEXT,
    content TEXT NOT NULL,
    model TEXT,
    created_at INTEGER NOT NULL
  );
  `,
  // v2: equipment checklist (catalog answers) and coaching notes on workout exercises.
  `
  ALTER TABLE equipment ADD COLUMN catalog_key TEXT;
  CREATE INDEX idx_equipment_catalog_key ON equipment(catalog_key);

  CREATE TABLE catalog_declined (
    key TEXT PRIMARY KEY NOT NULL,
    declined_at INTEGER NOT NULL
  );

  ALTER TABLE session_exercises ADD COLUMN notes TEXT;

  UPDATE equipment SET catalog_key = CASE name
      WHEN 'Dumbbells' THEN 'dumbbells'
      WHEN 'Barbell & Plates' THEN 'barbell'
      WHEN 'Adjustable Bench' THEN 'adjustable_bench'
      WHEN 'Pull-up Bar' THEN 'pullup_bar'
      WHEN 'Dip Station' THEN 'dip_station'
      WHEN 'Bodyweight (floor)' THEN 'floor'
      WHEN 'Cable Station' THEN 'cable_station'
      WHEN 'Leg Press Machine' THEN 'leg_press'
      WHEN 'Treadmill' THEN 'treadmill'
    END
  WHERE source = 'preset' AND catalog_key IS NULL;
  `,
  // v3: workouts that end by themselves, swapped-out exercises, heart rate.
  `
  ALTER TABLE sessions ADD COLUMN last_activity_at INTEGER;
  ALTER TABLE sessions ADD COLUMN auto_finished INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE exercises ADD COLUMN avoided INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE set_logs ADD COLUMN hr_start INTEGER;
  ALTER TABLE set_logs ADD COLUMN hr_peak INTEGER;
  ALTER TABLE set_logs ADD COLUMN hr_drop INTEGER;

  CREATE TABLE hr_samples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    at INTEGER NOT NULL,
    bpm INTEGER NOT NULL
  );
  CREATE INDEX idx_hr_samples_session ON hr_samples(session_id, at);

  ${REPAIR_DURATIONS}
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Opens the connection-level settings and applies any pending migrations. Safe to call on every launch. */
export async function migrate(db: Db): Promise<number> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
  return MIGRATIONS.length;
}
