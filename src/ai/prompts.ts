import { EQUIPMENT_CATEGORIES, MUSCLES, type AiLanguage, type Profile } from '../domain/types';
import type { ChatMessage } from './openrouter';

export function languageInstruction(language: AiLanguage): string {
  return language === 'Arabic (Egyptian)' ? 'colloquial Egyptian Arabic' : 'English';
}

const MUSCLE_LIST = MUSCLES.join(', ');
const CATEGORY_LIST = EQUIPMENT_CATEGORIES.join(', ');

export function equipmentScanMessages(imageBase64: string, language: AiLanguage, hint?: string): ChatMessage[] {
  const system = `You are an expert strength coach and gym equipment specialist.
Identify every distinct piece of gym training equipment visible in the photo.
Rules:
- Name equipment the way gym-goers do, e.g. "Lat Pulldown Machine", "Adjustable Dumbbells", "Smith Machine", "Seated Leg Curl".
- If the same kind of equipment appears several times (a dumbbell rack, several benches), list it once.
- Ignore people, mirrors, decoration and anything that is not training equipment.
- For each item give 2-6 exercises that can be performed with it, most useful first.
- "category" must be one of: ${CATEGORY_LIST}.
- Muscles must be from: ${MUSCLE_LIST}.
- "confidence" is 0-1: how sure you are about the identification.
- If no training equipment is visible, return "items": [] and explain why in "notes".
- Equipment and exercise names in English. Write "description" and "notes" in ${languageInstruction(language)}.
Reply with JSON only, in exactly this shape:
{"items":[{"name":"string","category":"string","primary_muscles":["string"],"description":"string","confidence":0.9,"exercises":[{"name":"string","primary_muscle":"string","secondary_muscles":["string"],"is_compound":true}]}],"notes":"string"}`;

  const userText = hint?.trim()
    ? `Identify the gym equipment in this photo. Extra context from the user: ${hint.trim()}`
    : 'Identify the gym equipment in this photo.';

  return [
    { role: 'system', content: system },
    {
      role: 'user',
      content: [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
      ],
    },
  ];
}

export interface PlanPromptInput {
  profile: Profile;
  language: AiLanguage;
  equipment: { id: number; name: string; category: string }[];
  exercises: { id: number; name: string; equipmentId: number | null; primaryMuscle: string }[];
  request?: string;
}

export function planMessages(input: PlanPromptInput): ChatMessage[] {
  const { profile } = input;
  const system = `You are an evidence-based strength and conditioning coach. Design a weekly training plan.
Hard rules:
- Use ONLY the listed equipment, plus bodyweight exercises that need no equipment. Never use equipment that is not listed.
- Prefer exercises from "available_exercises" and reference them with "exercise_id". You may add a new exercise only if it can be done with listed equipment: then set "exercise_id": null and "equipment_id" to that equipment's id (null for pure bodyweight).
- Create exactly ${profile.daysPerWeek} training days. Each day must fit in about ${profile.sessionMinutes} minutes including rest (rule of thumb: about 3 minutes per working set).
- Goal "${profile.goal}": strength = 3-6 reps and 2-4 min rest on main lifts; hypertrophy = 6-12 reps on compounds, 10-20 on isolation, 60-120 s rest; fat_loss = 8-15 reps and shorter rest; general_fitness = 8-12 reps.
- Level "${profile.level}": beginners get 4-6 exercises per day, mostly compound; advanced lifters can get more volume.
- Balance the week: train chest, back, shoulders, quads, hamstrings and glutes at least twice a week when the schedule allows; aim for roughly 10-20 hard sets per muscle per week for hypertrophy.
- Order each day: big compound lifts first, isolation and core last.
- Respect the athlete's notes (injuries, preferences) and the extra request.
- Muscles must be from: ${MUSCLE_LIST}.
- Names in English. Write "notes" fields in ${languageInstruction(input.language)}.
Reply with JSON only, in exactly this shape:
{"name":"string","notes":"string","days":[{"name":"string","focus":"string","exercises":[{"exercise_id":12,"name":"string","equipment_id":3,"primary_muscle":"string","sets":3,"rep_min":8,"rep_max":12,"rest_seconds":90,"notes":"string"}]}]}`;

  const payload = {
    athlete: {
      goal: profile.goal,
      level: profile.level,
      days_per_week: profile.daysPerWeek,
      session_minutes: profile.sessionMinutes,
      age: profile.age,
      sex: profile.sex,
      height_cm: profile.heightCm,
      notes: profile.notes || undefined,
    },
    equipment: input.equipment,
    available_exercises: input.exercises.slice(0, 200).map((e) => ({
      id: e.id,
      name: e.name,
      equipment_id: e.equipmentId,
      muscle: e.primaryMuscle,
    })),
    extra_request: input.request?.trim() || undefined,
  };

  return [
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify(payload) },
  ];
}

export function coachReportMessages(snapshot: unknown, language: AiLanguage): ChatMessage[] {
  const system = `You are a supportive but honest strength coach reviewing an athlete's training data.
The numbers were computed by the app from logged workouts. Trust them and do not recompute them.
- Decide "overall_status": progressing, plateau, regressing, or insufficient_data (fewer than about 3 workouts per exercise or under 2 weeks of data).
- Be specific: name exercises and numbers. No generic filler.
- "wins": 1-4 concrete positives. "concerns": 0-4 concrete issues (stalled lifts, low adherence, muscles under 10 or over 25 weekly sets, body-weight trend working against the goal).
- "recommendations": 2-5 actionable changes for next week, e.g. "Add one set to Lat Pulldown" or "Deload Bench Press to 55 kg".
- Body weight: for fat_loss a loss of about 0.25-1% of body weight per week is on track; for hypertrophy a slow gain of about 0.1-0.25 kg per week is fine.
- No medical advice. If the notes mention pain or injury, suggest seeing a qualified professional.
- Write every text field in ${languageInstruction(language)}. Keep exercise names in English.
Reply with JSON only, in exactly this shape:
{"overall_status":"progressing","headline":"max 12 words","summary":"2-4 sentences","wins":["string"],"concerns":["string"],"recommendations":[{"title":"string","detail":"string"}],"next_week_focus":"string"}`;

  return [
    { role: 'system', content: system },
    { role: 'user', content: JSON.stringify(snapshot) },
  ];
}
