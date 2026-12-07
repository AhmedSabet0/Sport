import {
  AI_LANGUAGES,
  DEFAULT_AI_CONFIG,
  DEFAULT_PROFILE,
  GOALS,
  LEVELS,
  SEXES,
  type AiConfig,
  type Profile,
} from '../domain/types';
import type { Db } from './db';

export async function getSetting<T>(db: Db, key: string): Promise<T | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function setSetting(db: Db, key: string, value: unknown): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
}

function pick<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function intOrNull(value: unknown, min: number, max: number): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return null;
  return Math.round(Math.min(max, Math.max(min, n)));
}

export function sanitizeProfile(raw: Partial<Record<keyof Profile, unknown>> | null | undefined): Profile {
  const p = raw ?? {};
  return {
    name: typeof p.name === 'string' ? p.name.slice(0, 60) : DEFAULT_PROFILE.name,
    goal: pick(GOALS, p.goal, DEFAULT_PROFILE.goal),
    level: pick(LEVELS, p.level, DEFAULT_PROFILE.level),
    daysPerWeek: intOrNull(p.daysPerWeek, 1, 7) ?? DEFAULT_PROFILE.daysPerWeek,
    sessionMinutes: intOrNull(p.sessionMinutes, 15, 180) ?? DEFAULT_PROFILE.sessionMinutes,
    heightCm: intOrNull(p.heightCm, 100, 250),
    age: intOrNull(p.age, 10, 100),
    sex: pick(SEXES, p.sex, DEFAULT_PROFILE.sex),
    notes: typeof p.notes === 'string' ? p.notes.slice(0, 500) : DEFAULT_PROFILE.notes,
  };
}

export function sanitizeAiConfig(raw: Partial<Record<keyof AiConfig, unknown>> | null | undefined): AiConfig {
  const c = raw ?? {};
  const text = (value: unknown, fallback: string) =>
    typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return {
    baseUrl: text(c.baseUrl, DEFAULT_AI_CONFIG.baseUrl).replace(/\/+$/, ''),
    visionModel: text(c.visionModel, DEFAULT_AI_CONFIG.visionModel),
    textModel: text(c.textModel, DEFAULT_AI_CONFIG.textModel),
    language: pick(AI_LANGUAGES, c.language, DEFAULT_AI_CONFIG.language),
  };
}

export async function getProfile(db: Db): Promise<Profile> {
  return sanitizeProfile(await getSetting<Partial<Profile>>(db, 'profile'));
}

export async function saveProfile(db: Db, profile: Profile): Promise<Profile> {
  const clean = sanitizeProfile(profile);
  await setSetting(db, 'profile', clean);
  return clean;
}

export async function getAiConfig(db: Db): Promise<AiConfig> {
  return sanitizeAiConfig(await getSetting<Partial<AiConfig>>(db, 'ai_config'));
}

export async function saveAiConfig(db: Db, config: AiConfig): Promise<AiConfig> {
  const clean = sanitizeAiConfig(config);
  await setSetting(db, 'ai_config', clean);
  return clean;
}
