import type { z } from 'zod';
import type { NewPlan } from '../db/plans';
import { EQUIPMENT_CATALOG } from '../domain/catalog';
import { snapshotForAi, type ProgressSnapshot } from '../domain/snapshot';
import type { WorkoutDraft } from '../domain/workout';
import type { AiConfig, Profile } from '../domain/types';
import { extractJson } from './json';
import { AiError, chatCompletion, type ChatMessage } from './openrouter';
import {
  coachReportMessages,
  equipmentScanMessages,
  planMessages,
  workoutMessages,
  type PlanPromptInput,
  type ScanMode,
  type WorkoutPromptInput,
} from './prompts';
import {
  CoachReportSchema,
  EquipmentScanSchema,
  PlanSchema,
  WorkoutSchema,
  type CoachReport,
  type EquipmentScan,
  type GeneratedPlan,
} from './schemas';

export interface AiContext {
  apiKey: string;
  config: AiConfig;
  fetchImpl?: typeof fetch;
}

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

function parseReply<T>(schema: z.ZodType<T>, content: string): Parsed<T> {
  let raw: unknown;
  try {
    raw = extractJson(content);
  } catch {
    return { ok: false, error: 'the reply was not valid JSON' };
  }
  const result = schema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  const issues = result.error.issues
    .slice(0, 3)
    .map((i) => `${i.path.join('.') || 'reply'}: ${i.message}`)
    .join('; ');
  return { ok: false, error: issues };
}

/** Asks for JSON, validates it, and gives the model one chance to fix a malformed reply. */
async function requestJson<T>(
  ctx: AiContext,
  model: string,
  messages: ChatMessage[],
  schema: z.ZodType<T>,
  maxTokens: number,
): Promise<{ data: T; model: string }> {
  const base = {
    apiKey: ctx.apiKey,
    baseUrl: ctx.config.baseUrl,
    model,
    maxTokens,
    jsonMode: true,
    fetchImpl: ctx.fetchImpl,
  };
  const first = await chatCompletion({ ...base, messages });
  const parsed = parseReply(schema, first.content);
  if (parsed.ok) return { data: parsed.data, model: first.model };

  const retry = await chatCompletion({
    ...base,
    messages: [
      ...messages,
      { role: 'assistant', content: first.content },
      {
        role: 'user',
        content: `Your reply could not be used (${parsed.error}). Reply again with ONLY valid JSON in the exact shape requested.`,
      },
    ],
  });
  const second = parseReply(schema, retry.content);
  if (second.ok) return { data: second.data, model: retry.model };
  throw new AiError('bad_response', `The AI reply was not in the expected format (${second.error}). Try again or pick another model.`);
}

export async function scanEquipmentPhoto(
  ctx: AiContext,
  imageBase64: string,
  options: { hint?: string; mode?: ScanMode } = {},
): Promise<EquipmentScan & { model: string }> {
  const { data, model } = await requestJson(
    ctx,
    ctx.config.visionModel,
    equipmentScanMessages(imageBase64, ctx.config.language, {
      ...options,
      catalog: EQUIPMENT_CATALOG.map((c) => ({ key: c.key, name: c.name })),
    }),
    EquipmentScanSchema,
    4096,
  );
  return { ...data, model };
}

/** One workout for today, built around a focus, the time you have and what you trained recently. */
export async function generateWorkout(
  ctx: AiContext,
  input: Omit<WorkoutPromptInput, 'language'>,
): Promise<WorkoutDraft & { model: string }> {
  const { data, model } = await requestJson(
    ctx,
    ctx.config.textModel,
    workoutMessages({ ...input, language: ctx.config.language }),
    WorkoutSchema,
    6144,
  );
  return {
    name: data.name,
    notes: data.notes,
    model,
    exercises: data.exercises.map((e) => ({
      exerciseId: e.exercise_id,
      name: e.name,
      primaryMuscle: e.primary_muscle,
      equipmentId: e.equipment_id,
      sets: e.sets,
      repMin: e.rep_min,
      repMax: e.rep_max,
      restSeconds: e.rest_seconds,
      notes: e.notes,
    })),
  };
}

export async function generatePlan(
  ctx: AiContext,
  input: Omit<PlanPromptInput, 'language'>,
): Promise<GeneratedPlan & { model: string }> {
  const { data, model } = await requestJson(
    ctx,
    ctx.config.textModel,
    planMessages({ ...input, language: ctx.config.language }),
    PlanSchema,
    8192,
  );
  return { ...data, model };
}

export async function generateCoachReport(
  ctx: AiContext,
  input: { profile: Profile; snapshot: ProgressSnapshot },
): Promise<CoachReport & { model: string }> {
  const { data, model } = await requestJson(
    ctx,
    ctx.config.textModel,
    coachReportMessages(snapshotForAi(input.snapshot, input.profile), ctx.config.language),
    CoachReportSchema,
    4096,
  );
  return { ...data, model };
}

export async function testConnection(ctx: AiContext): Promise<string> {
  const reply = await chatCompletion({
    apiKey: ctx.apiKey,
    baseUrl: ctx.config.baseUrl,
    model: ctx.config.textModel,
    messages: [{ role: 'user', content: 'Reply with the single word OK.' }],
    fetchImpl: ctx.fetchImpl,
    timeoutMs: 45_000,
  });
  return `${reply.model}: ${reply.content.slice(0, 40)}`;
}

/** Converts an AI plan into the shape the database stores. */
export function planToNewPlan(plan: GeneratedPlan, goal: string): NewPlan {
  return {
    name: plan.name,
    notes: plan.notes || null,
    goal,
    source: 'ai',
    days: plan.days.map((d) => ({
      name: d.name,
      focus: d.focus || null,
      exercises: d.exercises.map((e) => ({
        exerciseId: e.exercise_id,
        name: e.name,
        primaryMuscle: e.primary_muscle,
        equipmentId: e.equipment_id,
        sets: e.sets,
        repMin: e.rep_min,
        repMax: e.rep_max,
        restSeconds: e.rest_seconds,
        notes: e.notes || null,
      })),
    })),
  };
}
