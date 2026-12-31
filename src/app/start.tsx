import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { generateWorkout } from '../ai/services';
import type { Db } from '../db/db';
import { listEquipment, listExercises, setExerciseAvoided } from '../db/equipment';
import { getActivePlan, getNextPlanDay } from '../db/plans';
import { getActiveSession, startPlannedWorkout, startSessionFromPlanDay } from '../db/sessions';
import { getProfile } from '../db/settings';
import { getExerciseSeries, getMuscleSetRows } from '../db/stats';
import type { SwapCandidate, SwapSource } from '../domain/alternatives';
import { DAY_MS } from '../domain/analysis';
import { formatSet } from '../domain/strength';
import type { Muscle } from '../domain/types';
import {
  ENERGY_LEVELS,
  FOCUSES,
  buildQuickWorkout,
  focusFatigue,
  getFocus,
  recentlyTrained,
  repScheme,
  type Energy,
  type FocusKey,
  type WorkoutDraft,
  type WorkoutExercise,
} from '../domain/workout';
import { loadAiContext } from '../lib/ai';
import { useAction, useFocusQuery } from '../lib/hooks';
import { askForNotifications } from '../lib/notify';
import { getApiKey } from '../lib/secure';
import { refreshLive } from '../live/engine';
import { Button, Card, ChipGroup, ErrorBox, Field, IconButton, Loading, Row, Screen, SectionTitle, Small, Title } from '../ui/components';
import { HowTo, Target, type HowToTab } from '../ui/HowTo';
import { BodyFigure, ExercisePicture } from '../ui/Pictures';
import { Sheet } from '../ui/Sheet';
import { SwapSheet } from '../ui/SwapSheet';
import { Display, Text } from '../ui/Text';
import { colors, radius } from '../ui/theme';

const MINUTES = ['30', '45', '60', '75', '90'] as const;
type MinutesOption = (typeof MINUTES)[number];
const ENERGY_LABEL: Record<Energy, string> = { low: 'Tired', normal: 'Normal', high: 'Strong' };

async function loadStart(db: Db) {
  const now = Date.now();
  const [profile, equipment, exercises, active, plan, muscleRows, series, apiKey] = await Promise.all([
    getProfile(db),
    listEquipment(db),
    listExercises(db),
    getActiveSession(db),
    getActivePlan(db),
    getMuscleSetRows(db, now - 3 * DAY_MS),
    getExerciseSeries(db, now - 21 * DAY_MS),
    getApiKey(),
  ]);
  const nextDay = plan ? await getNextPlanDay(db, plan) : null;
  const lastDone = new Map<number, { at: number; sets: string }>();
  for (const s of series) {
    const last = s.sessions[s.sessions.length - 1];
    if (last) lastDone.set(s.exerciseId, { at: last.startedAt, sets: last.sets.map(formatSet).join(', ') });
  }
  const candidates: SwapCandidate[] = exercises.map((e) => ({ ...e, lastDoneAt: lastDone.get(e.id)?.at ?? null }));
  return { now, profile, equipment, exercises, candidates, active, nextDay, recent: recentlyTrained(muscleRows, now), lastDone, hasKey: !!apiKey };
}

function nearestMinutes(value: number): MinutesOption {
  return MINUTES.reduce((best, m) => (Math.abs(Number(m) - value) < Math.abs(Number(best) - value) ? m : best), MINUTES[2]);
}

function repText(e: { repMin: number; repMax: number }): string {
  return e.repMin === e.repMax ? String(e.repMin) : `${e.repMin}-${e.repMax}`;
}

export default function StartScreen() {
  const params = useLocalSearchParams<{ focus?: string }>();
  const { data, error, reload, db } = useFocusQuery(loadStart);
  const action = useAction();
  const [focusKey, setFocusKey] = useState<FocusKey | null>(() => (params.focus ? (getFocus(params.focus)?.key ?? null) : null));
  const [custom, setCustom] = useState('');
  const [minutesDraft, setMinutes] = useState<MinutesOption | null>(null);
  const [energy, setEnergy] = useState<Energy>('normal');
  const [draft, setDraft] = useState<(WorkoutDraft & { source: string }) | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [showing, setShowing] = useState<{ name: string; muscle: Muscle; tab?: HowToTab } | null>(null);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;

  const { now, profile, equipment, exercises, candidates, active, nextDay, recent, lastDone, hasKey } = data;
  const minutes = minutesDraft ?? nearestMinutes(profile.sessionMinutes);
  const focus = focusKey ? getFocus(focusKey) : null;

  if (active) {
    return (
      <Screen>
        <Card>
          <Title>“{active.name}” is still open</Title>
          <Small>Finish or delete it before you start a new one.</Small>
          <Button title="Continue workout" icon="play" variant="work" onPress={() => router.replace(`/workout/${active.id}`)} />
        </Card>
      </Screen>
    );
  }

  const buildWithAi = () =>
    action.run(async () => {
      if (!focus && !custom.trim()) throw new Error('Choose what you want to train, or describe it.');
      const ctx = await loadAiContext(db);
      const result = await generateWorkout(ctx, {
        profile,
        focus: focus ? { label: focus.label, muscles: focus.muscles } : { label: custom.trim(), muscles: [] },
        request: focus ? custom : undefined,
        minutes: Number(minutes),
        energy,
        equipment: equipment.map((e) => ({ id: e.id, name: e.name, category: e.category })),
        exercises: exercises.filter((e) => !e.avoided).map((e) => ({ id: e.id, name: e.name, equipmentId: e.equipmentId, primaryMuscle: e.primaryMuscle })),
        avoid: exercises.filter((e) => e.avoided).map((e) => e.name),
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
      setDraft({ ...result, source: 'ai' });
    });

  const quickBuild = () =>
    action.run(async () => {
      if (!focus) throw new Error('Choose one of the workouts above.');
      const result = buildQuickWorkout(
        focus,
        candidates.map((e) => ({ ...e, lastDoneAt: e.lastDoneAt ?? null })),
        { minutes: Number(minutes), goal: profile.goal, energy },
      );
      if (result.exercises.length === 0) throw new Error(result.notes);
      setDraft({ ...result, source: 'quick' });
    });

  const open = async (id: number) => {
    // First workout: ask for notifications now, when the rest timer makes it clear why.
    await askForNotifications();
    await refreshLive(db);
    router.replace(`/workout/${id}`);
  };
  const start = () =>
    action.run(async () => {
      if (draft) await open(await startPlannedWorkout(db, draft));
    });
  const startPlanDay = () =>
    action.run(async () => {
      if (nextDay) await open(await startSessionFromPlanDay(db, nextDay));
    });

  const removeExercise = (index: number) => setDraft((d) => (d ? { ...d, exercises: d.exercises.filter((_, i) => i !== index) } : d));

  const toSource = (e: WorkoutExercise): SwapSource => {
    const known = e.exerciseId ? exercises.find((x) => x.id === e.exerciseId) : undefined;
    return known ?? { id: null, name: e.name, primaryMuscle: e.primaryMuscle, equipmentId: e.equipmentId };
  };

  const swap = (pick: SwapCandidate, never: boolean) => {
    const index = swapping;
    setSwapping(null);
    if (index === null || !draft) return;
    const old = draft.exercises[index];
    const scheme = repScheme(profile.goal, pick.isCompound);
    const wasCompound = exercises.find((x) => x.id === old.exerciseId)?.isCompound;
    const sameKind = wasCompound === undefined || wasCompound === pick.isCompound;
    setDraft({
      ...draft,
      exercises: draft.exercises.map((e, i) =>
        i === index
          ? {
              ...e,
              exerciseId: pick.id,
              name: pick.name,
              primaryMuscle: pick.primaryMuscle,
              equipmentId: pick.equipmentId,
              repMin: sameKind ? e.repMin : scheme.repMin,
              repMax: sameKind ? e.repMax : scheme.repMax,
              restSeconds: sameKind ? e.restSeconds : scheme.rest,
              notes: '',
            }
          : e,
      ),
    });
    if (never && old.exerciseId) {
      void action.run(async () => {
        await setExerciseAvoided(db, old.exerciseId as number, true);
        await reload();
      });
    }
  };

  if (draft) {
    const totalSets = draft.exercises.reduce((n, e) => n + e.sets, 0);
    return (
      <Screen
        footer={
          <Row>
            <Button title="Back" variant="secondary" style={{ flex: 1 }} onPress={() => setDraft(null)} disabled={action.busy} />
            <Button title="Start workout" icon="play" variant="work" style={{ flex: 2 }} onPress={start} loading={action.busy} disabled={draft.exercises.length === 0} />
          </Row>
        }
      >
        <Stack.Screen options={{ title: 'Your workout' }} />
        <View style={{ gap: 4 }}>
          <Display size={32}>{draft.name}</Display>
          <Text style={{ color: colors.textDim, fontSize: 16, lineHeight: 22 }}>
            {draft.exercises.length} exercises, {totalSets} sets, about {minutes} minutes. {draft.notes}
          </Text>
        </View>
        {draft.exercises.map((e, i) => (
          <View key={`${e.name}-${i}`} style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: 10, gap: 8 }}>
            <Row style={{ gap: 14 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${e.name}`} onPress={() => setShowing({ name: e.name, muscle: e.primaryMuscle })}>
                <ExercisePicture name={e.name} muscle={e.primaryMuscle} size={104} />
              </Pressable>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 17, fontWeight: '600', lineHeight: 21 }}>{e.name}</Text>
                <Display size={22}>
                  {e.sets} × {repText(e)}
                </Display>
                <Small>{e.exerciseId && lastDone.get(e.exerciseId) ? `Last time ${lastDone.get(e.exerciseId)?.sets}` : `Rest ${e.restSeconds} s`}</Small>
                <Target name={e.name} muscle={e.primaryMuscle} onPress={() => setShowing({ name: e.name, muscle: e.primaryMuscle, tab: 'muscles' })} />
              </View>
            </Row>
            {e.notes ? <Small color={colors.info}>{e.notes}</Small> : null}
            <Row style={{ justifyContent: 'space-between' }}>
              <Button title="Swap" icon="swap-horizontal" compact variant="secondary" onPress={() => setSwapping(i)} />
              <Button title="How to" icon="help-circle-outline" compact variant="ghost" onPress={() => setShowing({ name: e.name, muscle: e.primaryMuscle })} />
              <View style={{ flex: 1 }} />
              <IconButton icon="trash-outline" accessibilityLabel={`Remove ${e.name}`} onPress={() => removeExercise(i)} />
            </Row>
          </View>
        ))}
        {action.error ? <ErrorBox message={action.error} /> : null}

        <SwapSheet
          source={swapping === null ? null : toSource(draft.exercises[swapping])}
          candidates={candidates}
          exclude={draft.exercises.map((e) => e.exerciseId).filter((id): id is number => id !== null)}
          onPick={swap}
          onClose={() => setSwapping(null)}
        />
        <Sheet visible={showing !== null} title={showing?.name ?? ''} onClose={() => setShowing(null)}>
          {showing ? <HowTo key={showing.name} name={showing.name} muscle={showing.muscle} initial={showing.tab} /> : null}
        </Sheet>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        hasKey ? (
          <Row>
            <Button title="Quick build" variant="secondary" style={{ flex: 1 }} onPress={quickBuild} disabled={action.busy || !focus} />
            <Button title="Build with AI" icon="sparkles" style={{ flex: 1.4 }} onPress={buildWithAi} loading={action.busy} />
          </Row>
        ) : (
          <Button title="Build my workout" onPress={quickBuild} disabled={action.busy || !focus} />
        )
      }
    >
      <Display size={32}>What do you want to train?</Display>
      {equipment.length === 0 ? (
        <Card>
          <Title>Your gym is empty</Title>
          <Small>Tick your machines first, so the workout only uses what you have.</Small>
          <Button title="Choose my machines" variant="secondary" onPress={() => router.push('/catalog')} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
        {FOCUSES.map((f) => {
          const selected = f.key === focusKey;
          const tired = focusFatigue(f, recent) >= 0.5;
          return (
            <Pressable
              key={f.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={f.label}
              onPress={() => setFocusKey(selected ? null : f.key)}
              style={({ pressed }) => ({
                width: '31.8%',
                borderRadius: radius.lg,
                overflow: 'hidden',
                backgroundColor: colors.surface,
                borderWidth: 2.5,
                borderColor: selected ? colors.work : colors.surface,
                opacity: pressed ? 0.75 : 1,
                alignItems: 'center',
                paddingBottom: 8,
              })}
            >
              <BodyFigure of={f.key === 'core' ? 'abs' : f.key} size={104} />
              <Text style={{ fontWeight: '600', fontSize: 16 }}>{f.label}</Text>
              <Text style={{ fontSize: 13, lineHeight: 16, color: colors.warning }}>{tired ? 'Still tired' : ' '}</Text>
              {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.work} style={{ position: 'absolute', top: 6, right: 6 }} /> : null}
            </Pressable>
          );
        })}
        {FOCUSES.length % 3 === 2 ? <View style={{ width: '31.8%' }} /> : null}
      </View>

      <SectionTitle title="How long?" />
      <ChipGroup options={MINUTES} value={minutes} onChange={setMinutes} format={(m) => `${m} min`} />
      <SectionTitle title="How do you feel?" />
      <ChipGroup options={ENERGY_LEVELS} value={energy} onChange={setEnergy} format={(e) => ENERGY_LABEL[e]} />
      {hasKey ? (
        <Field
          label={focus ? 'Anything to add for the AI? (optional)' : 'Or describe the workout for the AI'}
          placeholder={focus ? 'Heavy bench today, nothing overhead' : 'Chest and back supersets'}
          value={custom}
          onChangeText={setCustom}
        />
      ) : null}
      {nextDay ? <Button title={`Follow my plan: ${nextDay.name}`} icon="calendar-outline" variant="secondary" onPress={startPlanDay} /> : null}
      {action.busy ? <Loading label="Building your workout" /> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Screen>
  );
}
