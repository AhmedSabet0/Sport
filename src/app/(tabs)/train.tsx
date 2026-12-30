import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import type { Db } from '../../db/db';
import { activatePlan, deletePlan, getActivePlan, getNextPlanDay, listPlans, type PlanDayDetail } from '../../db/plans';
import { getActiveSession, listSessions, startSession, startSessionFromPlanDay } from '../../db/sessions';
import { formatDate, formatDuration } from '../../lib/dates';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { askForNotifications } from '../../lib/notify';
import { refreshLive } from '../../live/engine';
import { Badge, Button, ErrorBox, Group, IconButton, ListRow, Loading, Row, Screen, SectionTitle, Small } from '../../ui/components';
import { ExercisePicture } from '../../ui/Pictures';
import { Display, Text } from '../../ui/Text';
import { colors, radius } from '../../ui/theme';

async function loadTrain(db: Db) {
  const [plan, plans, active, sessions] = await Promise.all([getActivePlan(db), listPlans(db), getActiveSession(db), listSessions(db, 40)]);
  const nextDay = plan ? await getNextPlanDay(db, plan) : null;
  return { plan, plans, active, sessions, nextDay };
}

function PlanDay({ day, isNext, open, onToggle, onStart }: { day: PlanDayDetail; isNext: boolean; open: boolean; onToggle: () => void; onStart: () => void }) {
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
      <ListRow
        first
        title={day.name}
        detail={`${day.exercises.length} exercises${day.focus ? `, ${day.focus}` : ''}`}
        onPress={onToggle}
        right={isNext ? <Badge label="Next" color="#FFFFFF" background={colors.work} /> : undefined}
      />
      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
          {day.exercises.map((e) => (
            <Row key={e.id} style={{ gap: 12 }}>
              <ExercisePicture name={e.exerciseName} muscle={e.primaryMuscle} size={52} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600' }}>{e.exerciseName}</Text>
                <Small>
                  {e.sets} × {e.repMin === e.repMax ? e.repMin : `${e.repMin}-${e.repMax}`}
                </Small>
              </View>
            </Row>
          ))}
          <Button title={`Start ${day.name}`} icon="play" variant={isNext ? 'work' : 'secondary'} onPress={onStart} />
        </View>
      ) : null}
    </View>
  );
}

export default function TrainScreen() {
  const { data, error, loading, reload, db } = useFocusQuery(loadTrain);
  const action = useAction();
  const [openDay, setOpenDay] = useState<number | null>(null);

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { plan, plans, active, sessions, nextDay } = data;

  const begin = (create: () => Promise<number>) => {
    if (active) {
      Alert.alert(`“${active.name}” is still open`, 'Finish or delete it first.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open it', onPress: () => router.push(`/workout/${active.id}`) },
      ]);
      return;
    }
    void action.run(async () => {
      const id = await create();
      await askForNotifications();
      await refreshLive(db);
      router.push(`/workout/${id}`);
    });
  };

  const otherPlans = plans.filter((p) => !p.isActive);
  const past = sessions.filter((s) => s.finishedAt !== null);

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      {active ? (
        <Button title={`Continue ${active.name}`} icon="play" variant="work" onPress={() => router.push(`/workout/${active.id}`)} />
      ) : (
        <Button title="Start workout" icon="play" variant="work" onPress={() => router.push('/start')} />
      )}
      <Row>
        <Button title="Empty workout" variant="secondary" style={{ flex: 1 }} onPress={() => begin(() => startSession(db, { name: 'Free workout', exercises: [] }))} />
        <Button title={plan ? 'New weekly plan' : 'Weekly plan'} icon="sparkles" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/plan/generate')} />
      </Row>
      {action.error ? <ErrorBox message={action.error} /> : null}

      {plan ? (
        <>
          <SectionTitle title={plan.name} />
          {plan.notes ? <Small>{plan.notes}</Small> : null}
          {plan.days.map((day) => {
            const isNext = nextDay?.id === day.id;
            const open = openDay === null ? isNext : openDay === day.id;
            return <PlanDay key={day.id} day={day} isNext={isNext} open={open} onToggle={() => setOpenDay(open ? -1 : day.id)} onStart={() => begin(() => startSessionFromPlanDay(db, day))} />;
          })}
        </>
      ) : null}

      {otherPlans.length ? (
        <>
          <SectionTitle title="Other plans" />
          <Group>
            {otherPlans.map((p, i) => (
              <ListRow
                key={p.id}
                first={i === 0}
                title={p.name}
                detail={`Made on ${formatDate(p.createdAt)}`}
                right={
                  <Row>
                    <Button title="Use" compact variant="secondary" onPress={() => void action.run(async () => { await activatePlan(db, p.id); await reload(); })} />
                    <IconButton
                      icon="trash-outline"
                      accessibilityLabel={`Delete ${p.name}`}
                      onPress={() =>
                        Alert.alert('Delete plan?', p.name, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => void action.run(async () => { await deletePlan(db, p.id); await reload(); }) },
                        ])
                      }
                    />
                  </Row>
                }
              />
            ))}
          </Group>
        </>
      ) : null}

      <SectionTitle title="Past workouts" />
      {past.length === 0 ? <Small>Your finished workouts will be here.</Small> : null}
      {past.length ? (
        <Group>
          {past.map((s, i) => (
            <ListRow
              key={s.id}
              first={i === 0}
              title={s.name}
              detail={`${formatDate(s.startedAt)}, ${formatDuration((s.finishedAt ?? s.startedAt) - s.startedAt)}, ${s.setCount} sets`}
              right={
                <View style={{ alignItems: 'flex-end' }}>
                  <Display size={22}>{Math.round(s.volume).toLocaleString()}</Display>
                  <Text style={{ fontSize: 13, lineHeight: 15, color: colors.textDim }}>kg lifted</Text>
                </View>
              }
              onPress={() => router.push(`/workout/${s.id}`)}
            />
          ))}
        </Group>
      ) : null}
    </Screen>
  );
}
