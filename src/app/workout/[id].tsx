import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, Vibration, View } from 'react-native';
import type { Db } from '../../db/db';
import {
  deleteSession,
  deleteSet,
  finishSession,
  getExerciseHistory,
  getSessionDetail,
  logSet,
  removeSessionExercise,
  type SessionExerciseDetail,
} from '../../db/sessions';
import { detectPR, type ExerciseSession } from '../../domain/analysis';
import { suggestNext, type Suggestion } from '../../domain/progression';
import { estimate1RM, formatSet, metricKindFor, performanceValue, totalVolume } from '../../domain/strength';
import { labelize } from '../../domain/types';
import { formatClock, formatDate, formatDuration } from '../../lib/dates';
import { exerciseImageQuery, openHowToVideo, openImageSearch } from '../../lib/links';
import { useAction, useFocusQuery } from '../../lib/hooks';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  IconButton,
  Loading,
  Row,
  Screen,
  Small,
  Stat,
  Title,
} from '../../ui/components';
import { NumberStepper } from '../../ui/NumberStepper';
import { colors, radius } from '../../ui/theme';

interface ExerciseContext {
  history: ExerciseSession[];
  suggestion: Suggestion;
  previousBest: number;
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
  return { ...detail, contexts };
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

function defaultInput(ex: SessionExerciseDetail, ctx: ExerciseContext | undefined) {
  const lastLogged = ex.sets[ex.sets.length - 1];
  if (lastLogged) return { weight: lastLogged.weight, reps: lastLogged.reps };
  const lastSession = ctx?.history[0]?.sets;
  const fallbackWeight = lastSession?.length ? Math.max(...lastSession.map((s) => s.weight)) : 0;
  return { weight: ctx?.suggestion.weight ?? fallbackWeight, reps: ctx?.suggestion.reps ?? ex.targetRepMin ?? 8 };
}

function ExerciseBlock({
  ex,
  ctx,
  input,
  onInput,
  onLog,
  onDeleteSet,
  onRemove,
  busy,
}: {
  ex: SessionExerciseDetail;
  ctx: ExerciseContext | undefined;
  input: { weight: number; reps: number };
  onInput: (value: { weight: number; reps: number }) => void;
  onLog: () => void;
  onDeleteSet: (setId: number) => void;
  onRemove: () => void;
  busy: boolean;
}) {
  const target =
    ex.targetSets && ex.targetRepMin
      ? `${ex.targetSets} × ${ex.targetRepMin === ex.targetRepMax || !ex.targetRepMax ? ex.targetRepMin : `${ex.targetRepMin}-${ex.targetRepMax}`}`
      : null;
  const last = ctx?.history[0];
  const kind = metricKindFor([...(ctx?.history.flatMap((h) => h.sets) ?? []), ...ex.sets]);
  const done = ex.targetSets ? ex.sets.length >= ex.targetSets : false;

  return (
    <Card style={done ? { borderColor: colors.primaryDim } : undefined}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Pressable style={{ flex: 1 }} onPress={() => router.push(`/exercise/${ex.exerciseId}`)}>
          <Title>{ex.exerciseName}</Title>
          <Small>
            {labelize(ex.primaryMuscle)}
            {ex.equipmentName ? ` · ${ex.equipmentName}` : ''}
            {target ? ` · ${target}` : ''}
            {ex.restSeconds ? ` · rest ${ex.restSeconds}s` : ''}
          </Small>
        </Pressable>
        {done ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
        <IconButton
          icon="images-outline"
          accessibilityLabel={`Pictures of ${ex.exerciseName}`}
          onPress={() => openImageSearch(exerciseImageQuery(ex.exerciseName))}
        />
        <IconButton icon="logo-youtube" accessibilityLabel={`How to do ${ex.exerciseName}`} onPress={() => openHowToVideo(ex.exerciseName)} />
        <IconButton icon="ellipsis-vertical" accessibilityLabel={`Options for ${ex.exerciseName}`} onPress={onRemove} />
      </Row>

      {ex.notes ? <Small color={colors.info}>🗣 {ex.notes}</Small> : null}
      {last ? <Small color={colors.textFaint}>Last time: {last.sets.map(formatSet).join(', ')}</Small> : null}
      {ctx ? (
        <View style={{ backgroundColor: colors.infoDim, borderRadius: radius.sm, padding: 8 }}>
          <Text style={{ color: colors.info, fontSize: 13 }}>💡 {ctx.suggestion.message}</Text>
        </View>
      ) : null}

      {ex.sets.map((s, i) => {
        const value = kind === 'reps' ? s.reps : estimate1RM(s.weight, s.reps);
        const isPR = (ctx?.previousBest ?? 0) > 0 && value > (ctx?.previousBest ?? 0);
        return (
          <Row key={s.id} style={{ paddingVertical: 2 }}>
            <Text style={{ color: colors.textFaint, width: 24 }}>{i + 1}</Text>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', flex: 1 }}>
              {s.weight > 0 ? `${s.weight} kg` : 'Bodyweight'} × {s.reps}
            </Text>
            {isPR ? <Badge label="PR" color={colors.onPrimary} background={colors.primary} /> : null}
            <IconButton icon="close" size={18} accessibilityLabel="Delete set" onPress={() => onDeleteSet(s.id)} />
          </Row>
        );
      })}

      <Row style={{ alignItems: 'flex-end' }}>
        <NumberStepper
          label="kg"
          value={input.weight}
          step={2.5}
          decimals={2}
          max={1000}
          onChange={(weight) => onInput({ ...input, weight })}
        />
        <NumberStepper label="reps" value={input.reps} step={1} min={1} max={100} onChange={(reps) => onInput({ ...input, reps })} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Log set"
          disabled={busy}
          onPress={onLog}
          style={({ pressed }) => ({
            width: 52,
            height: 46,
            borderRadius: radius.md,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed || busy ? 0.6 : 1,
          })}
        >
          <Ionicons name="checkmark" size={26} color={colors.onPrimary} />
        </Pressable>
      </Row>
    </Card>
  );
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const { data, error, reload, db } = useFocusQuery((d) => loadWorkout(d, sessionId));
  const action = useAction();
  const [inputs, setInputs] = useState<Record<number, { weight: number; reps: number }>>({});
  const [now, setNow] = useState(() => Date.now());
  const [rest, setRestState] = useState<{ end: number; total: number } | null>(null);
  // The interval reads the timer from a ref so it never needs to restart when the timer changes.
  const restRef = useRef<{ end: number; total: number } | null>(null);
  const setRest = (value: { end: number; total: number } | null) => {
    restRef.current = value;
    setRestState(value);
  };

  const isActive = !!data && data.session.finishedAt === null;

  useEffect(() => {
    if (!isActive) return;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const current = restRef.current;
      if (current && t >= current.end) {
        restRef.current = null;
        setRestState(null);
        Vibration.vibrate([0, 250, 120, 250]);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [isActive]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (data === undefined) return <Screen><Loading /></Screen>;
  if (data === null) return <Screen><ErrorBox message="This workout no longer exists." /></Screen>;

  const { session, exercises, contexts } = data;
  const allSets = exercises.flatMap((e) => e.sets);
  const elapsed = (session.finishedAt ?? now) - session.startedAt;

  const log = (ex: SessionExerciseDetail) =>
    action.run(async () => {
      const input = inputs[ex.id] ?? defaultInput(ex, contexts[ex.id]);
      await logSet(db, ex.id, input);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (isActive) {
        const seconds = ex.restSeconds ?? 90;
        setRest({ end: Date.now() + seconds * 1000, total: seconds });
      }
      await reload();
    });

  const removeSet = (setId: number) =>
    action.run(async () => {
      await deleteSet(db, setId);
      await reload();
    });

  const exerciseOptions = (ex: SessionExerciseDetail) =>
    Alert.alert(ex.exerciseName, undefined, [
      { text: 'Pictures of the exercise', onPress: () => openImageSearch(exerciseImageQuery(ex.exerciseName)) },
      { text: 'How to do it (video)', onPress: () => openHowToVideo(ex.exerciseName) },
      { text: 'View progress', onPress: () => router.push(`/exercise/${ex.exerciseId}`) },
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

  const finish = () =>
    Alert.alert('Finish workout?', `${allSets.length} sets logged in ${formatDuration(elapsed)}.`, [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Finish',
        onPress: () =>
          void action.run(async () => {
            await finishSession(db, session.id);
            setRest(null);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            await reload();
          }),
      },
    ]);

  const discard = () =>
    Alert.alert('Delete this workout?', 'All sets logged in it will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            await deleteSession(db, session.id);
            router.back();
          }),
      },
    ]);

  const prs = exercises.flatMap((ex) => {
    const previous = contexts[ex.id]?.history.flatMap((h) => h.sets) ?? [];
    const pr = detectPR(previous, ex.sets);
    return pr ? [{ name: ex.exerciseName, ...pr }] : [];
  });

  const restLeft = rest ? Math.max(0, (rest.end - now) / 1000) : 0;

  return (
    <Screen
      footer={
        isActive ? (
          <Row>
            <Button title="Add exercise" icon="add" variant="secondary" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/exercise-picker', params: { sessionId: String(session.id) } })} />
            <Button title="Finish" icon="flag" style={{ flex: 1 }} onPress={finish} disabled={action.busy} />
          </Row>
        ) : null
      }
    >
      <Stack.Screen options={{ title: session.name }} />
      {isActive ? <KeepAwake /> : null}

      {rest ? (
        <Card style={{ borderColor: colors.info, flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="timer-outline" size={24} color={colors.info} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }}>Rest {formatClock(restLeft)}</Text>
            <View style={{ height: 4, backgroundColor: colors.surfaceAlt, borderRadius: 2, marginTop: 6 }}>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.info, width: `${Math.min(100, (restLeft / rest.total) * 100)}%` }} />
            </View>
          </View>
          <Button title="+30s" compact variant="secondary" onPress={() => setRest({ end: rest.end + 30000, total: rest.total + 30 })} />
          <Button title="Skip" compact variant="ghost" onPress={() => setRest(null)} />
        </Card>
      ) : null}

      <Row style={{ alignItems: 'stretch' }}>
        <Stat label={isActive ? 'Elapsed' : 'Duration'} value={formatDuration(elapsed)} sub={formatDate(session.startedAt)} />
        <Stat label="Sets" value={String(allSets.length)} />
        <Stat label="Volume" value={`${Math.round(totalVolume(allSets)).toLocaleString()}`} sub="kg" />
      </Row>

      {session.notes ? (
        <Card style={{ borderColor: colors.info }}>
          <Small color={colors.info}>Coach</Small>
          <Text style={{ color: colors.text, fontSize: 15, lineHeight: 21 }}>{session.notes}</Text>
        </Card>
      ) : null}

      {!isActive ? (
        <Card style={{ borderColor: colors.primary }}>
          <Title>Workout complete 🎉</Title>
          {prs.length ? (
            prs.map((p) => (
              <Small key={p.name}>
                🏆 {p.name}: {p.kind === 'e1rm' ? `est. 1RM ${p.before.toFixed(1)} → ${p.after.toFixed(1)} kg` : `${p.before} → ${p.after} reps`}
              </Small>
            ))
          ) : (
            <Small>No new records this time. Consistency is what builds them.</Small>
          )}
        </Card>
      ) : null}

      {action.error ? <ErrorBox message={action.error} /> : null}

      {exercises.length === 0 ? (
        <EmptyState icon="barbell-outline" title="No exercises yet" body="Add exercises from your gym to start logging sets." />
      ) : null}

      {exercises.map((ex) => (
        <ExerciseBlock
          key={ex.id}
          ex={ex}
          ctx={contexts[ex.id]}
          input={inputs[ex.id] ?? defaultInput(ex, contexts[ex.id])}
          onInput={(value) => setInputs((current) => ({ ...current, [ex.id]: value }))}
          onLog={() => void log(ex)}
          onDeleteSet={(setId) => void removeSet(setId)}
          onRemove={() => exerciseOptions(ex)}
          busy={action.busy}
        />
      ))}

      {!isActive ? (
        <Button title="Add exercise" icon="add" variant="secondary" onPress={() => router.push({ pathname: '/exercise-picker', params: { sessionId: String(session.id) } })} />
      ) : null}
      <Button title="Delete workout" icon="trash-outline" variant="ghost" onPress={discard} />
    </Screen>
  );
}
