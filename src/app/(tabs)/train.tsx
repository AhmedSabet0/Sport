import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import type { Db } from '../../db/db';
import { activatePlan, deletePlan, getActivePlan, getNextPlanDay, listPlans, type PlanDayDetail } from '../../db/plans';
import { getActiveSession, listSessions, startSession, startSessionFromPlanDay } from '../../db/sessions';
import { formatDate, formatDuration } from '../../lib/dates';
import { useAction, useFocusQuery } from '../../lib/hooks';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Title,
} from '../../ui/components';
import { colors } from '../../ui/theme';

async function loadTrain(db: Db) {
  const [plan, plans, active, sessions] = await Promise.all([
    getActivePlan(db),
    listPlans(db),
    getActiveSession(db),
    listSessions(db, 15),
  ]);
  const nextDay = plan ? await getNextPlanDay(db, plan) : null;
  return { plan, plans, active, sessions, nextDay, now: Date.now() };
}

export default function TrainScreen() {
  const { data, error, loading, reload, db } = useFocusQuery(loadTrain);
  const action = useAction();

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { plan, plans, active, sessions, nextDay, now } = data;

  const guardActive = (then: () => void) => {
    if (!active) return then();
    Alert.alert('Workout in progress', `Finish or discard "${active.name}" first.`, [
      { text: 'Open it', onPress: () => router.push(`/workout/${active.id}`) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const startDay = (day: PlanDayDetail) =>
    guardActive(() =>
      void action.run(async () => {
        const id = await startSessionFromPlanDay(db, day);
        router.push(`/workout/${id}`);
      }),
    );

  const startEmpty = () =>
    guardActive(() =>
      void action.run(async () => {
        const id = await startSession(db, { name: 'Free workout', exercises: [] });
        router.push(`/workout/${id}`);
      }),
    );

  const otherPlans = plans.filter((p) => !p.isActive);

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      {active ? (
        <Card onPress={() => router.push(`/workout/${active.id}`)} style={{ borderColor: colors.primary }}>
          <Badge label="IN PROGRESS" color={colors.onPrimary} background={colors.primary} />
          <Title>{active.name}</Title>
          <Small>Running for {formatDuration(now - active.startedAt)} · tap to resume</Small>
        </Card>
      ) : null}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <Button title="Start workout" icon="play" onPress={() => guardActive(() => router.push('/start'))} />
      <Row>
        <Button title="Weekly AI plan" icon="sparkles" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/plan/generate')} />
        <Button title="Empty workout" icon="add" variant="ghost" style={{ flex: 1 }} onPress={startEmpty} />
      </Row>

      {plan ? (
        <>
          <SectionTitle title={plan.name} />
          {plan.notes ? <Small>{plan.notes}</Small> : null}
          {plan.days.map((day) => {
            const isNext = nextDay?.id === day.id;
            return (
              <Card key={day.id} style={isNext ? { borderColor: colors.primary } : undefined}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Title>{day.name}</Title>
                    {day.focus ? <Small>{day.focus}</Small> : null}
                  </View>
                  {isNext ? <Badge label="NEXT" color={colors.primary} background={colors.primaryDim} /> : null}
                </Row>
                {day.exercises.map((e) => (
                  <Small key={e.id}>
                    • {e.exerciseName} — {e.sets}×{e.repMin === e.repMax ? e.repMin : `${e.repMin}-${e.repMax}`}, rest{' '}
                    {e.restSeconds}s
                  </Small>
                ))}
                <Button
                  title={`Start ${day.name}`}
                  icon="play"
                  variant={isNext ? 'primary' : 'secondary'}
                  compact
                  onPress={() => startDay(day)}
                />
              </Card>
            );
          })}
        </>
      ) : (
        <EmptyState
          icon="calendar-outline"
          title="No weekly plan (optional)"
          body="You can pick a workout each time with Start, or let the AI build a fixed weekly plan from your gym, goal and schedule."
        />
      )}

      {otherPlans.length ? (
        <>
          <SectionTitle title="Other plans" />
          {otherPlans.map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Title>{p.name}</Title>
                  <Small>Created {formatDate(p.createdAt)}</Small>
                </View>
                <Button title="Use" compact variant="secondary" onPress={() => void action.run(async () => { await activatePlan(db, p.id); await reload(); })} />
                <Button
                  title="Delete"
                  compact
                  variant="danger"
                  onPress={() =>
                    Alert.alert('Delete plan?', p.name, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => void action.run(async () => { await deletePlan(db, p.id); await reload(); }) },
                    ])
                  }
                />
              </Row>
            </Card>
          ))}
        </>
      ) : null}

      <SectionTitle title="History" />
      {sessions.length === 0 ? <Small>No workouts logged yet.</Small> : null}
      {sessions.map((s) => (
        <Card key={s.id} onPress={() => router.push(`/workout/${s.id}`)} style={{ paddingVertical: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Title>{s.name}</Title>
            {s.finishedAt ? null : <Badge label="OPEN" color={colors.warning} background={colors.warningDim} />}
          </Row>
          <Small>
            {formatDate(s.startedAt)}
            {s.finishedAt ? ` · ${formatDuration(s.finishedAt - s.startedAt)}` : ''} · {s.setCount} sets ·{' '}
            {Math.round(s.volume).toLocaleString()} kg volume
          </Small>
        </Card>
      ))}
    </Screen>
  );
}
