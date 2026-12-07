import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { generateWorkout } from '../ai/services';
import type { Db } from '../db/db';
import { listEquipment, listExercises } from '../db/equipment';
import { getActivePlan, getNextPlanDay } from '../db/plans';
import { getActiveSession, startPlannedWorkout, startSessionFromPlanDay } from '../db/sessions';
import { getProfile } from '../db/settings';
import { getExerciseSeries, getMuscleSetRows } from '../db/stats';
import { DAY_MS } from '../domain/analysis';
import { formatSet } from '../domain/strength';
import { labelize } from '../domain/types';
import {
  ENERGY_LEVELS,
  FOCUSES,
  buildQuickWorkout,
  focusFatigue,
  getFocus,
  recentlyTrained,
  type Energy,
  type FocusKey,
  type WorkoutDraft,
} from '../domain/workout';
import { loadAiContext } from '../lib/ai';
import { useAction, useFocusQuery } from '../lib/hooks';
import { exerciseImageQuery, openHowToVideo, openImageSearch } from '../lib/links';
import {
  Badge,
  Body,
  Button,
  Card,
  ChipGroup,
  ErrorBox,
  Field,
  IconButton,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Title,
} from '../ui/components';
import { colors, radius } from '../ui/theme';

const MINUTES = ['30', '45', '60', '75', '90'] as const;
type MinutesOption = (typeof MINUTES)[number];
const ENERGY_LABEL: Record<Energy, string> = { low: 'Tired', normal: 'Normal', high: 'Full of energy' };

async function loadStart(db: Db) {
  const now = Date.now();
  const [profile, equipment, exercises, active, plan, muscleRows, series] = await Promise.all([
    getProfile(db),
    listEquipment(db),
    listExercises(db),
    getActiveSession(db),
    getActivePlan(db),
    getMuscleSetRows(db, now - 3 * DAY_MS),
    getExerciseSeries(db, now - 21 * DAY_MS),
  ]);
  const nextDay = plan ? await getNextPlanDay(db, plan) : null;
  const lastDone = new Map<number, { at: number; sets: string }>();
  for (const s of series) {
    const last = s.sessions[s.sessions.length - 1];
    if (last) lastDone.set(s.exerciseId, { at: last.startedAt, sets: last.sets.map(formatSet).join(', ') });
  }
  return { now, profile, equipment, exercises, active, plan, nextDay, recent: recentlyTrained(muscleRows, now), lastDone };
}

function nearestMinutes(value: number): MinutesOption {
  return MINUTES.reduce((best, m) => (Math.abs(Number(m) - value) < Math.abs(Number(best) - value) ? m : best), MINUTES[2]);
}

export default function StartScreen() {
  const { data, error, reload, db } = useFocusQuery(loadStart);
  const action = useAction();
  const [focusKey, setFocusKey] = useState<FocusKey | null>(null);
  const [custom, setCustom] = useState('');
  const [minutesDraft, setMinutes] = useState<MinutesOption | null>(null);
  const [energy, setEnergy] = useState<Energy>('normal');
  const [draft, setDraft] = useState<(WorkoutDraft & { source: string }) | null>(null);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;

  const { now, profile, equipment, exercises, active, nextDay, recent, lastDone } = data;
  const minutes = minutesDraft ?? nearestMinutes(profile.sessionMinutes);
  const focus = focusKey ? getFocus(focusKey) : null;
  const knownIds = new Set(exercises.map((e) => e.id));

  if (active) {
    return (
      <Screen>
        <Card style={{ borderColor: colors.primary }}>
          <Title>Workout in progress</Title>
          <Small>Finish or delete “{active.name}” before starting a new one.</Small>
          <Button title="Resume workout" icon="play" onPress={() => router.replace(`/workout/${active.id}`)} />
        </Card>
      </Screen>
    );
  }

  const choose = (key: FocusKey) => {
    setFocusKey(key === focusKey ? null : key);
    setDraft(null);
  };

  const buildWithAi = () =>
    action.run(async () => {
      if (!focus && !custom.trim()) throw new Error('Pick what you want to train, or describe it.');
      const ctx = await loadAiContext(db);
      const result = await generateWorkout(ctx, {
        profile,
        focus: focus ? { label: focus.label, muscles: focus.muscles } : { label: custom.trim(), muscles: [] },
        request: focus ? custom : undefined,
        minutes: Number(minutes),
        energy,
        equipment: equipment.map((e) => ({ id: e.id, name: e.name, category: e.category })),
        exercises: exercises.map((e) => ({ id: e.id, name: e.name, equipmentId: e.equipmentId, primaryMuscle: e.primaryMuscle })),
        recentMuscles: recent,
        recentExercises: Array.from(lastDone.entries())
          .map(([id, v]) => ({
            id,
            name: exercises.find((e) => e.id === id)?.name ?? `#${id}`,
            daysAgo: Math.floor((now - v.at) / DAY_MS),
            lastSets: v.sets,
          }))
          .sort((a, b) => a.daysAgo - b.daysAgo),
      });
      setDraft({ ...result, source: result.model });
    });

  const quickBuild = () =>
    action.run(async () => {
      if (!focus) throw new Error('Pick one of the workouts above for a quick build.');
      const result = buildQuickWorkout(
        focus,
        exercises.map((e) => ({
          id: e.id,
          name: e.name,
          primaryMuscle: e.primaryMuscle,
          isCompound: e.isCompound,
          equipmentId: e.equipmentId,
          lastDoneAt: lastDone.get(e.id)?.at ?? null,
        })),
        { minutes: Number(minutes), goal: profile.goal, energy },
      );
      if (result.exercises.length === 0) throw new Error(result.notes);
      setDraft({ ...result, source: 'quick build (no AI)' });
    });

  const start = () =>
    action.run(async () => {
      if (!draft) return;
      const id = await startPlannedWorkout(db, draft);
      router.replace(`/workout/${id}`);
    });

  const startPlanDay = () =>
    action.run(async () => {
      if (!nextDay) return;
      const id = await startSessionFromPlanDay(db, nextDay);
      router.replace(`/workout/${id}`);
    });

  const removeExercise = (index: number) =>
    setDraft((d) => (d ? { ...d, exercises: d.exercises.filter((_, i) => i !== index) } : d));

  const recentLine = recent
    .slice(0, 4)
    .map((r) => `${labelize(r.muscle)} (${r.daysAgo === 0 ? 'today' : r.daysAgo === 1 ? 'yesterday' : `${r.daysAgo} days ago`})`)
    .join(' · ');

  return (
    <Screen
      footer={
        draft ? (
          <Row>
            <Button title="Rebuild" icon="refresh" variant="secondary" style={{ flex: 1 }} onPress={() => setDraft(null)} disabled={action.busy} />
            <Button title="Start workout" icon="play" style={{ flex: 1.4 }} onPress={start} loading={action.busy} disabled={draft.exercises.length === 0} />
          </Row>
        ) : (
          <Row>
            <Button title="Quick build" icon="flash-outline" variant="secondary" style={{ flex: 1 }} onPress={quickBuild} disabled={action.busy || !focus} />
            <Button title="Build with AI" icon="sparkles" style={{ flex: 1.4 }} onPress={buildWithAi} loading={action.busy} />
          </Row>
        )
      }
    >
      {draft ? (
        <>
          <SectionTitle title={draft.name} />
          {draft.notes ? <Body dim>{draft.notes}</Body> : null}
          {draft.exercises.map((e, i) => (
            <Card key={`${e.name}-${i}`} style={{ paddingVertical: 12 }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Title>{e.name}</Title>
                  <Small>
                    {e.sets} × {e.repMin === e.repMax ? e.repMin : `${e.repMin}-${e.repMax}`} · rest {e.restSeconds}s · {labelize(e.primaryMuscle)}
                  </Small>
                  {e.exerciseId && lastDone.get(e.exerciseId) ? (
                    <Small color={colors.textFaint}>Last time: {lastDone.get(e.exerciseId)!.sets}</Small>
                  ) : null}
                  {e.notes ? <Small color={colors.info}>{e.notes}</Small> : null}
                </View>
                {e.exerciseId && knownIds.has(e.exerciseId) ? null : <Badge label="new" color={colors.info} background={colors.infoDim} />}
                <IconButton icon="images-outline" accessibilityLabel={`Pictures of ${e.name}`} onPress={() => openImageSearch(exerciseImageQuery(e.name))} />
                <IconButton icon="logo-youtube" accessibilityLabel={`How to do ${e.name}`} onPress={() => openHowToVideo(e.name)} />
                <IconButton icon="close" accessibilityLabel={`Remove ${e.name}`} onPress={() => removeExercise(i)} />
              </Row>
            </Card>
          ))}
          <Small color={colors.textFaint}>Built by {draft.source}. Weights are suggested per set once you start, from your history.</Small>
        </>
      ) : (
        <>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }}>What are you training today?</Text>
          {recentLine ? <Small>Last 3 days: {recentLine}</Small> : null}
          {equipment.length === 0 ? (
            <Card style={{ borderColor: colors.warning }}>
              <Small>No equipment saved yet, so workouts will be bodyweight only.</Small>
              <Button title="Set up my gym" compact variant="secondary" onPress={() => router.push('/catalog')} />
            </Card>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {FOCUSES.map((f) => {
              const selected = f.key === focusKey;
              const tired = focusFatigue(f, recent) >= 0.5;
              return (
                <Pressable
                  key={f.key}
                  onPress={() => choose(f.key)}
                  style={({ pressed }) => ({
                    width: '31%',
                    flexGrow: 1,
                    minHeight: 78,
                    borderRadius: radius.md,
                    borderWidth: 1.5,
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.primaryDim : colors.surface,
                    padding: 10,
                    justifyContent: 'center',
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={{ fontSize: 22 }}>{f.emoji}</Text>
                  <Text style={{ color: selected ? colors.primary : colors.text, fontWeight: '700', fontSize: 14 }}>{f.label}</Text>
                  {tired ? <Text style={{ color: colors.warning, fontSize: 11 }}>trained recently</Text> : null}
                </Pressable>
              );
            })}
          </View>

          <Field
            label={focus ? 'Anything to add? (optional)' : 'Or describe it'}
            placeholder={focus ? 'e.g. heavy bench today, no overhead work' : 'e.g. chest and back supersets, 40 minutes'}
            value={custom}
            onChangeText={(t) => {
              setCustom(t);
              setDraft(null);
            }}
          />

          <Small>Time</Small>
          <ChipGroup options={MINUTES} value={minutes} onChange={setMinutes} format={(m) => `${m} min`} />
          <Small>How do you feel?</Small>
          <ChipGroup options={ENERGY_LEVELS} value={energy} onChange={setEnergy} format={(e) => ENERGY_LABEL[e]} />

          {nextDay ? (
            <Card style={{ marginTop: 8 }}>
              <Small>Following your plan instead?</Small>
              <Title>Next: {nextDay.name}</Title>
              <Button title={`Start ${nextDay.name}`} compact variant="secondary" icon="calendar-outline" onPress={startPlanDay} />
            </Card>
          ) : null}
        </>
      )}

      {action.busy && !draft ? <Loading label="Building your workout…" /> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Screen>
  );
}
