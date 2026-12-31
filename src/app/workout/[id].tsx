import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import type { Db } from '../../db/db';
import { listExercises, setExerciseAvoided } from '../../db/equipment';
import {
  deleteSession,
  deleteSet,
  getExerciseHistory,
  getHrSamples,
  getSessionDetail,
  logSet,
  removeSessionExercise,
  reopenSession,
  swapSessionExercise,
  type SessionExerciseDetail,
} from '../../db/sessions';
import { getSavedWatch } from '../../db/settings';
import type { SwapCandidate } from '../../domain/alternatives';
import { detectPR, type ExerciseSession } from '../../domain/analysis';
import { lighterWeight, summarizeHeart, type HeartProfile } from '../../domain/heart';
import { suggestNext, type Suggestion } from '../../domain/progression';
import { clockState, elapsedMs, lastActivity, type ClockInput } from '../../domain/sessionClock';
import { estimate1RM, formatSet, metricKindFor, performanceValue, totalVolume } from '../../domain/strength';
import { formatClock, formatDate, formatDuration, formatTime } from '../../lib/dates';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { useStore } from '../../lib/store';
import {
  addRest,
  applyAdvice,
  dismissAdvice,
  doneText,
  endWorkout,
  loadHeartProfile,
  manualPulse,
  refreshLive,
  setLogged,
  skipRest,
  stillTraining,
} from '../../live/engine';
import { liveStore, type GivenAdvice } from '../../live/store';
import { Badge, Button, Card, EmptyState, ErrorBox, IconButton, Loading, Row, Screen, SetPlates, Small, Stat, Title } from '../../ui/components';
import { HowTo, Target, type HowToTab } from '../../ui/HowTo';
import { LineChart } from '../../ui/LineChart';
import { NumberStepper } from '../../ui/NumberStepper';
import { ExercisePicture } from '../../ui/Pictures';
import { ManualPulseSheet, PulseBadge, ZoneBars } from '../../ui/Pulse';
import { Sheet } from '../../ui/Sheet';
import { SwapSheet } from '../../ui/SwapSheet';
import { Display, Text } from '../../ui/Text';
import { colors, radius } from '../../ui/theme';

const REOPEN_WITHIN_MS = 3 * 60 * 60 * 1000;

interface ExerciseContext {
  history: ExerciseSession[];
  suggestion: Suggestion;
  previousBest: number;
}

interface Input {
  weight: number;
  reps: number;
  /** When the user last touched it; newer coach advice wins over it. */
  at: number;
}

async function loadWorkout(db: Db, sessionId: number) {
  const detail = await getSessionDetail(db, sessionId);
  if (!detail) return null;
  const contexts: Record<number, ExerciseContext> = {};
  for (const ex of detail.exercises) {
    const history = await getExerciseHistory(db, ex.exerciseId, {
      limit: 200,
      excludeSessionId: sessionId,
      before: detail.session.startedAt,
    });
    const previousSets = history.flatMap((h) => h.sets);
    const kind = metricKindFor([...previousSets, ...ex.sets]);
    contexts[ex.id] = {
      history,
      suggestion: suggestNext(
        { sets: ex.targetSets ?? 3, repMin: ex.targetRepMin ?? 8, repMax: ex.targetRepMax ?? 12 },
        history.map((h) => h.sets),
      ),
      previousBest: performanceValue(previousSets, kind),
    };
  }
  const finished = detail.session.finishedAt !== null;
  const [library, savedWatch, heart, pulse] = await Promise.all([
    listExercises(db),
    getSavedWatch(db),
    loadHeartProfile(db, sessionId),
    finished ? getHrSamples(db, sessionId) : Promise.resolve([]),
  ]);
  return { ...detail, contexts, library, savedWatch, heart, pulse };
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

function targetText(ex: SessionExerciseDetail): string | null {
  if (!ex.targetSets || !ex.targetRepMin) return null;
  const reps = !ex.targetRepMax || ex.targetRepMin === ex.targetRepMax ? ex.targetRepMin : `${ex.targetRepMin}-${ex.targetRepMax}`;
  return `${ex.targetSets} × ${reps}`;
}

function isDone(ex: SessionExerciseDetail): boolean {
  return ex.targetSets ? ex.sets.length >= ex.targetSets : false;
}

function defaultInput(ex: SessionExerciseDetail, ctx: ExerciseContext | undefined): Omit<Input, 'at'> {
  const lastLogged = ex.sets[ex.sets.length - 1];
  if (lastLogged) return { weight: lastLogged.weight, reps: lastLogged.reps };
  const lastSession = ctx?.history[0]?.sets;
  const fallbackWeight = lastSession?.length ? Math.max(...lastSession.map((s) => s.weight)) : 0;
  return { weight: ctx?.suggestion.weight ?? fallbackWeight, reps: ctx?.suggestion.reps ?? ex.targetRepMin ?? 8 };
}

function SetLine({ index, set, pr, onDelete }: { index: number; set: SessionExerciseDetail['sets'][number]; pr: boolean; onDelete: () => void }) {
  return (
    <Row style={{ minHeight: 36 }}>
      <Text style={{ color: colors.textFaint, width: 20, fontSize: 15 }}>{index + 1}</Text>
      <Display size={22} style={{ flex: 1 }}>
        {set.weight > 0 ? `${set.weight} kg` : 'Bodyweight'} × {set.reps}
      </Display>
      {set.hrPeak ? (
        <Row style={{ gap: 4 }}>
          <Ionicons name="heart" size={14} color={colors.textFaint} />
          <Small>{set.hrPeak}</Small>
        </Row>
      ) : null}
      {pr ? <Badge label="Record" color={colors.good} background={colors.goodDim} /> : null}
      <IconButton icon="close" size={18} accessibilityLabel={`Delete set ${index + 1}`} onPress={onDelete} />
    </Row>
  );
}

function OpenExercise({
  ex,
  ctx,
  input,
  lowered,
  active,
  busy,
  onInput,
  onLog,
  onDeleteSet,
  onSwap,
  onShow,
  onMenu,
}: {
  ex: SessionExerciseDetail;
  ctx: ExerciseContext | undefined;
  input: Omit<Input, 'at'>;
  lowered: boolean;
  active: boolean;
  busy: boolean;
  onInput: (value: Omit<Input, 'at'>) => void;
  onLog: () => void;
  onDeleteSet: (setId: number) => void;
  onSwap: () => void;
  onShow: (tab: HowToTab) => void;
  onMenu: () => void;
}) {
  const last = ctx?.history[0];
  const kind = metricKindFor([...(ctx?.history.flatMap((h) => h.sets) ?? []), ...ex.sets]);
  const target = targetText(ex);
  return (
    <Card style={{ gap: 12, padding: 14 }}>
      <Row style={{ gap: 14, alignItems: 'flex-start' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`How to do ${ex.exerciseName}`} onPress={() => onShow('how')}>
          <ExercisePicture name={ex.exerciseName} muscle={ex.primaryMuscle} size={124} moving={active} />
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ fontSize: 19, fontWeight: '700', lineHeight: 23 }}>{ex.exerciseName}</Text>
          {ex.equipmentName ? <Small>{ex.equipmentName}</Small> : null}
          <Target name={ex.exerciseName} muscle={ex.primaryMuscle} onPress={() => onShow('muscles')} />
          {target ? <Display size={24}>{target}</Display> : null}
        </View>
        <IconButton icon="ellipsis-vertical" accessibilityLabel={`More for ${ex.exerciseName}`} onPress={onMenu} />
      </Row>
      {ex.targetSets ? <SetPlates done={ex.sets.length} total={ex.targetSets} size="large" /> : null}
      {active ? (
        <Row>
          <Button title="Swap" icon="swap-horizontal" compact variant="secondary" onPress={onSwap} />
          <Button title="How to" icon="help-circle-outline" compact variant="secondary" onPress={() => onShow('how')} />
        </Row>
      ) : null}

      {active && ctx && ex.sets.length === 0 ? <Text style={{ fontSize: 15, lineHeight: 21, color: colors.info }}>{ctx.suggestion.message}</Text> : null}
      {last ? <Small>Last time: {last.sets.map(formatSet).join(', ')}</Small> : null}
      {ex.notes ? <Small>{ex.notes}</Small> : null}

      {ex.sets.map((s, i) => {
        const value = kind === 'reps' ? s.reps : estimate1RM(s.weight, s.reps);
        const best = ctx?.previousBest ?? 0;
        return <SetLine key={s.id} index={i} set={s} pr={best > 0 && value > best} onDelete={() => onDeleteSet(s.id)} />;
      })}

      <Row style={{ gap: 10 }}>
        <NumberStepper label={lowered ? 'kg, lowered' : 'kg'} value={input.weight} step={2.5} decimals={2} max={1000} onChange={(weight) => onInput({ ...input, weight })} />
        <NumberStepper label="Reps" value={input.reps} step={1} min={1} max={100} onChange={(reps) => onInput({ ...input, reps })} />
      </Row>
      <Button title={`Log set ${ex.sets.length + 1}`} icon="checkmark" variant={active ? 'work' : 'secondary'} onPress={onLog} disabled={busy} />
    </Card>
  );
}

function ClosedExercise({ ex, onPress }: { ex: SessionExerciseDetail; onPress: () => void }) {
  const done = isDone(ex);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${ex.exerciseName}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
        borderRadius: radius.lg,
        padding: 10,
      })}
    >
      <ExercisePicture name={ex.exerciseName} muscle={ex.primaryMuscle} size={64} style={{ opacity: done ? 0.55 : 1 }} />
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={{ fontSize: 17, fontWeight: '600', lineHeight: 21, color: done ? colors.textDim : colors.text }}>{ex.exerciseName}</Text>
        {ex.targetSets ? <SetPlates done={ex.sets.length} total={ex.targetSets} /> : <Small>{ex.sets.length} sets</Small>}
      </View>
      {done ? <Ionicons name="checkmark-circle" size={24} color={colors.good} /> : <Small>{targetText(ex) ?? ''}</Small>}
    </Pressable>
  );
}

const ADVICE_ICON = { stop: 'hand-left', rest_more: 'timer', ready: 'flash', lighten: 'trending-down', high_start: 'thermometer' } as const;

function AdviceBanner({ advice }: { advice: GivenAdvice }) {
  const good = advice.kind === 'ready';
  const tone = good ? { fg: colors.good, bg: colors.goodDim } : advice.kind === 'stop' ? { fg: '#FFFFFF', bg: colors.work } : { fg: colors.warning, bg: colors.warningDim };
  const text = advice.kind === 'stop' ? '#FFFFFF' : colors.text;
  const acts = advice.addRest !== undefined || advice.weightFactor !== undefined;
  const action = advice.applied ? doneText(advice) : advice.todo;
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: tone.bg, borderRadius: radius.lg, padding: 14, gap: 8 }}>
      <Row style={{ alignItems: 'flex-start', gap: 12 }}>
        <Ionicons name={ADVICE_ICON[advice.kind]} size={24} color={tone.fg} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: text }}>{advice.title}</Text>
          <Text style={{ fontSize: 15, lineHeight: 21, color: text }}>
            {advice.body}
            {action ? ` ${action}` : ''}
          </Text>
        </View>
        <IconButton icon="close" color={text} accessibilityLabel="Close advice" onPress={() => dismissAdvice()} />
      </Row>
      {acts && !advice.applied ? <Button title="Do it" compact onPress={applyAdvice} /> : null}
      {advice.applied && advice.weightFactor ? <Button title="Keep my weight" compact variant="secondary" onPress={() => dismissAdvice(true)} /> : null}
    </View>
  );
}

function RestBar({ now, next }: { now: number; next: string }) {
  const { rest } = useStore(liveStore);
  if (!rest) return null;
  const left = Math.max(0, (rest.end - now) / 1000);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
        <View style={{ height: 6, backgroundColor: colors.work, width: `${Math.min(100, (left / Math.max(1, rest.total)) * 100)}%` }} />
      </View>
      <Row style={{ gap: 12 }}>
        <Display size={44} style={{ minWidth: 92 }}>
          {formatClock(left)}
        </Display>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '600', fontSize: 16 }}>Rest</Text>
          <Small>{next}</Small>
        </View>
        <Button title="+30 s" compact variant="secondary" onPress={() => addRest(30)} />
        <Button title="Skip" compact onPress={skipRest} />
      </Row>
    </View>
  );
}

function Summary({
  exercises,
  contexts,
  pulse,
  heart,
}: {
  exercises: SessionExerciseDetail[];
  contexts: Record<number, ExerciseContext>;
  pulse: { at: number; bpm: number }[];
  heart: HeartProfile;
}) {
  const summary = useMemo(() => summarizeHeart(pulse, heart), [pulse, heart]);
  const records = exercises.flatMap((ex) => {
    const pr = detectPR(contexts[ex.id]?.history.flatMap((h) => h.sets) ?? [], ex.sets);
    return pr ? [{ name: ex.exerciseName, ...pr }] : [];
  });
  return (
    <>
      <Card>
        <Title>{records.length ? (records.length === 1 ? 'One new record' : `${records.length} new records`) : 'Workout saved'}</Title>
        {records.map((p) => (
          <Row key={p.name} style={{ alignItems: 'flex-start' }}>
            <Ionicons name="trophy" size={18} color={colors.good} />
            <Text style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>
              {p.name}: {p.kind === 'e1rm' ? `${p.before.toFixed(1)} to ${p.after.toFixed(1)} kg estimated max` : `${p.before} to ${p.after} reps`}
            </Text>
          </Row>
        ))}
        {records.length ? null : <Small>No new record this time. Showing up is what builds them.</Small>}
      </Card>
      {summary ? (
        <Card style={{ gap: 14 }}>
          <Title>Pulse</Title>
          <Row>
            <Stat label="Average" value={String(summary.avg)} />
            <Stat label="Highest" value={String(summary.max)} />
            <Stat label="Load" value={String(summary.load)} />
          </Row>
          <LineChart series={[{ points: pulse.map((p) => ({ t: p.at, v: p.bpm })), color: colors.work, dots: false }]} height={150} formatX={formatTime} />
          <ZoneBars summary={summary} />
        </Card>
      ) : null}
    </>
  );
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const { data, error, reload, db } = useFocusQuery((d) => loadWorkout(d, sessionId));
  const live = useStore(liveStore);
  const action = useAction();
  const [inputs, setInputs] = useState<Record<number, Input>>({});
  const [now, setNow] = useState(() => Date.now());
  const [openDraft, setOpen] = useState<number | null>(null);
  const [swapping, setSwapping] = useState<number | null>(null);
  const [showing, setShowing] = useState<{ id: number; tab: HowToTab } | null>(null);
  const [pulseOpen, setPulseOpen] = useState(false);

  const isActive = !!data && data.session.finishedAt === null;
  const resting = live.rest !== null;

  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => setNow(Date.now()), resting ? 250 : 1000);
    return () => clearInterval(timer);
  }, [isActive, resting]);

  // The engine ended this workout while it was on the screen.
  useEffect(() => {
    if (isActive && live.sessionId === null) void reload();
  }, [isActive, live.sessionId, reload]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (data === undefined) return <Screen><Loading /></Screen>;
  if (data === null) return <Screen><ErrorBox message="This workout no longer exists." /></Screen>;

  const { session, exercises, contexts, library, savedWatch, heart, pulse } = data;
  const allSets = exercises.flatMap((e) => e.sets);
  const clock: ClockInput = {
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    lastActivityAt: session.lastActivityAt,
    lastSetAt: allSets.length ? Math.max(...allSets.map((s) => s.completedAt)) : null,
  };
  const elapsed = elapsedMs(clock, now);
  const paused = clockState(clock, now) === 'idle';
  const planned = exercises.reduce((n, e) => n + (e.targetSets ?? e.sets.length), 0);
  const firstUnfinished = exercises.find((e) => !isDone(e)) ?? null;
  const openId = openDraft ?? (isActive ? (firstUnfinished?.id ?? null) : null);

  const inputFor = (ex: SessionExerciseDetail): { value: Omit<Input, 'at'>; lowered: boolean } => {
    const own = inputs[ex.id];
    const base = own ?? defaultInput(ex, contexts[ex.id]);
    const lighter = live.lighter?.sessionExerciseId === ex.id && (!own || own.at < live.lighter.at) ? live.lighter : null;
    return lighter && base.weight > 0
      ? { value: { weight: lighterWeight(base.weight, lighter.factor), reps: Math.max(base.reps, ex.targetRepMin ?? 0) }, lowered: true }
      : { value: base, lowered: false };
  };

  const nextAfter = (ex: SessionExerciseDetail, done: number): string => {
    if (ex.targetSets && done < ex.targetSets) return `Set ${done + 1} of ${ex.targetSets}, ${ex.exerciseName}`;
    const next = exercises.find((e) => e.id !== ex.id && !isDone(e));
    return next ? `Next: ${next.exerciseName}` : 'That was the last set of the plan';
  };

  const log = (ex: SessionExerciseDetail) =>
    action.run(async () => {
      const { value } = inputFor(ex);
      const setId = await logSet(db, ex.id, value);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const done = ex.sets.length + 1;
      setInputs(({ [ex.id]: _used, ...rest }) => rest);
      if (isActive) {
        const more = exercises.some((e) => (e.id === ex.id ? !ex.targetSets || done < ex.targetSets : !isDone(e)));
        await setLogged(db, {
          setId,
          sessionExerciseId: ex.id,
          restSeconds: more ? (ex.restSeconds ?? 90) : 0,
          repMin: ex.targetRepMin,
          sets: [...ex.sets, value],
          next: nextAfter(ex, done),
        });
        // Move on by itself once the planned sets are done.
        if (ex.targetSets && done === ex.targetSets) setOpen(null);
      }
      await reload();
    });

  const removeSet = (setId: number) =>
    action.run(async () => {
      await deleteSet(db, setId);
      await reload();
    });

  const swap = (pick: SwapCandidate, never: boolean) => {
    const target = exercises.find((e) => e.id === swapping);
    setSwapping(null);
    if (!target) return;
    void action.run(async () => {
      const newId = await swapSessionExercise(db, target.id, pick.id);
      if (never) await setExerciseAvoided(db, target.exerciseId, true);
      setInputs(({ [target.id]: _old, ...rest }) => rest);
      setOpen(newId);
      await reload();
    });
  };

  const menu = (ex: SessionExerciseDetail) =>
    Alert.alert(ex.exerciseName, undefined, [
      { text: 'Progress and history', onPress: () => router.push(`/exercise/${ex.exerciseId}`) },
      {
        text: 'Remove from workout',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            await removeSessionExercise(db, ex.id);
            await reload();
          }),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const finishNow = () =>
    void action.run(async () => {
      if (allSets.length === 0) {
        await deleteSession(db, session.id);
        await refreshLive(db);
        router.back();
        return;
      }
      await endWorkout(db, session.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setOpen(null);
      await reload();
    });

  const finish = () => {
    const left = planned - allSets.length;
    if (allSets.length > 0 && left <= 0) return finishNow();
    Alert.alert(allSets.length ? 'Finish workout?' : 'Nothing logged yet', allSets.length ? `${left} planned ${left === 1 ? 'set is' : 'sets are'} left.` : 'The empty workout will be removed.', [
      { text: 'Keep going', style: 'cancel' },
      { text: allSets.length ? 'Finish' : 'Remove', style: allSets.length ? 'default' : 'destructive', onPress: finishNow },
    ]);
  };

  const discard = () =>
    Alert.alert('Delete this workout?', 'All sets logged in it will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            await deleteSession(db, session.id);
            await refreshLive(db);
            router.back();
          }),
      },
    ]);

  const reopen = () =>
    void action.run(async () => {
      await reopenSession(db, session.id);
      await refreshLive(db);
      await reload();
    });

  const addExercise = () => router.push({ pathname: '/exercise-picker', params: { sessionId: String(session.id) } });
  const shown = exercises.find((e) => e.id === showing?.id) ?? null;
  const swapped = exercises.find((e) => e.id === swapping) ?? null;
  const restNext = live.rest && firstUnfinished ? `Next: ${firstUnfinished.exerciseName}` : 'Last set done';
  const canReopen = !isActive && session.finishedAt !== null && now - session.finishedAt < REOPEN_WITHIN_MS && live.sessionId === null;

  return (
    <Screen
      header={
        isActive ? (
          <Row style={{ paddingHorizontal: 18, paddingVertical: 10, backgroundColor: colors.surface, gap: 22, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View>
              <Display size={26} color={paused ? colors.textFaint : colors.text}>
                {formatDuration(elapsed)}
              </Display>
              <Text style={{ fontSize: 13, lineHeight: 15, color: colors.textDim }}>{paused ? 'Paused' : 'Time'}</Text>
            </View>
            <View>
              <Display size={26}>
                {allSets.length}/{planned}
              </Display>
              <Text style={{ fontSize: 13, lineHeight: 15, color: colors.textDim }}>Sets</Text>
            </View>
            <View style={{ flex: 1 }} />
            <PulseBadge profile={heart} hasWatch={savedWatch !== null} onPress={() => (savedWatch ? router.push('/watch') : setPulseOpen(true))} />
          </Row>
        ) : null
      }
      footer={
        isActive ? (
          <>
            <RestBar now={now} next={restNext} />
            {live.rest ? null : (
              <Row>
                <Button title="Add exercise" icon="add" variant="secondary" style={{ flex: 1 }} onPress={addExercise} />
                <Button title="Finish" icon="flag-outline" style={{ flex: 1 }} onPress={finish} disabled={action.busy} />
              </Row>
            )}
          </>
        ) : null
      }
    >
      <Stack.Screen
        options={{
          title: session.name,
          headerRight: isActive
            ? () => (
                <Pressable accessibilityRole="button" onPress={finish} hitSlop={10} style={{ paddingHorizontal: 8, paddingVertical: 6 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: colors.work }}>Finish</Text>
                </Pressable>
              )
            : undefined,
        }}
      />
      {isActive ? <KeepAwake /> : null}

      {isActive && paused ? (
        <Card>
          <Title>Still training?</Title>
          <Small>No set for {formatDuration(now - lastActivity(clock))}. The clock is paused, and the workout ends by itself after an hour.</Small>
          <Row>
            <Button
              title="Still training"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() =>
                void action.run(async () => {
                  await stillTraining(db, session.id);
                  await reload();
                })
              }
            />
            <Button title="Finish" style={{ flex: 1 }} onPress={finishNow} />
          </Row>
        </Card>
      ) : null}
      {isActive && live.advice ? <AdviceBanner advice={live.advice} /> : null}

      {!isActive ? (
        <>
          <Row style={{ paddingVertical: 4 }}>
            <Stat label="Time" value={formatDuration(elapsed)} />
            <Stat label="Sets" value={String(allSets.length)} />
            <Stat label="Lifted" value={`${Math.round(totalVolume(allSets)).toLocaleString()} kg`} />
          </Row>
          <Small>
            {formatDate(session.startedAt)}, {formatTime(session.startedAt)} to {formatTime(session.finishedAt ?? now)}.
            {session.autoFinished ? ' You did not press Finish, so it ended at your last set.' : ''}
          </Small>
          {canReopen ? <Button title="Continue this workout" icon="play" variant="secondary" onPress={reopen} disabled={action.busy} /> : null}
          <Summary exercises={exercises} contexts={contexts} pulse={pulse} heart={heart} />
        </>
      ) : session.notes ? (
        <Text style={{ fontSize: 16, lineHeight: 23, color: colors.textDim }}>{session.notes}</Text>
      ) : null}

      {action.error ? <ErrorBox message={action.error} /> : null}
      {exercises.length === 0 ? <EmptyState icon="barbell-outline" title="No exercises yet" body="Add the first one to start logging sets." /> : null}

      {exercises.map((ex) => {
        if (ex.id !== openId) return <ClosedExercise key={ex.id} ex={ex} onPress={() => setOpen(ex.id)} />;
        const { value, lowered } = inputFor(ex);
        return (
          <OpenExercise
            key={ex.id}
            ex={ex}
            ctx={contexts[ex.id]}
            input={value}
            lowered={lowered}
            active={isActive}
            busy={action.busy}
            onInput={(v) => setInputs((current) => ({ ...current, [ex.id]: { ...v, at: Date.now() } }))}
            onLog={() => void log(ex)}
            onDeleteSet={(setId) => void removeSet(setId)}
            onSwap={() => setSwapping(ex.id)}
            onShow={(tab) => setShowing({ id: ex.id, tab })}
            onMenu={() => menu(ex)}
          />
        );
      })}

      <Button title="Delete workout" variant="ghost" compact onPress={discard} />

      <SwapSheet
        source={swapped ? { id: swapped.exerciseId, name: swapped.exerciseName, primaryMuscle: swapped.primaryMuscle, secondaryMuscles: swapped.secondaryMuscles, isCompound: swapped.isCompound, equipmentId: swapped.equipmentId } : null}
        candidates={library}
        exclude={exercises.map((e) => e.exerciseId)}
        onPick={swap}
        onClose={() => setSwapping(null)}
      />
      <Sheet visible={shown !== null} title={shown?.exerciseName ?? ''} onClose={() => setShowing(null)}>
        {shown ? <HowTo key={shown.id} initial={showing?.tab} name={shown.exerciseName} muscle={shown.primaryMuscle} secondary={shown.secondaryMuscles} /> : null}
      </Sheet>
      <ManualPulseSheet
        visible={pulseOpen}
        onClose={() => setPulseOpen(false)}
        onSave={(bpm) => {
          setPulseOpen(false);
          void manualPulse(bpm);
        }}
        onConnect={() => {
          setPulseOpen(false);
          router.push('/watch');
        }}
      />
    </Screen>
  );
}
