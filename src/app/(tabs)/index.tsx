import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { listBodyMetrics } from '../../db/body';
import type { Db } from '../../db/db';
import { listEquipment } from '../../db/equipment';
import { getActivePlan, getNextPlanDay } from '../../db/plans';
import { getLatestReport } from '../../db/reports';
import { getActiveSession, startSessionFromPlanDay } from '../../db/sessions';
import { getSetting } from '../../db/settings';
import { getSessionStartTimes } from '../../db/stats';
import { DAY_MS } from '../../domain/analysis';
import { labelize, type TrendStatus } from '../../domain/types';
import { formatTime, relativeDay } from '../../lib/dates';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { getApiKey } from '../../lib/secure';
import {
  Badge,
  Button,
  Card,
  ErrorBox,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Stat,
  StatusBadge,
  Title,
} from '../../ui/components';
import { colors } from '../../ui/theme';

async function loadHome(db: Db) {
  const now = Date.now();
  const [profile, equipment, plan, active, recent, body, report, apiKey] = await Promise.all([
    getSetting<{ name?: string; daysPerWeek?: number }>(db, 'profile'),
    listEquipment(db),
    getActivePlan(db),
    getActiveSession(db),
    getSessionStartTimes(db, now - 7 * DAY_MS),
    listBodyMetrics(db),
    getLatestReport(db, 'coach'),
    getApiKey(),
  ]);
  const nextDay = plan ? await getNextPlanDay(db, plan) : null;
  const allSessions = await getSessionStartTimes(db, 0);
  return { profile, equipment, plan, nextDay, active, recent, body, report, apiKey, totalWorkouts: allSessions.length, now };
}

function Step({ done, title, onPress }: { done: boolean; title: string; onPress: () => void }) {
  return (
    <Card onPress={done ? undefined : onPress} style={{ paddingVertical: 12 }}>
      <Row>
        <Ionicons
          name={done ? 'checkmark-circle' : 'ellipse-outline'}
          size={22}
          color={done ? colors.primary : colors.textFaint}
        />
        <Text style={{ color: done ? colors.textDim : colors.text, fontSize: 15, flex: 1 }}>{title}</Text>
        {done ? null : <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />}
      </Row>
    </Card>
  );
}

export default function HomeScreen() {
  const { data, error, loading, reload, db } = useFocusQuery(loadHome);
  const action = useAction();

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;

  const { profile, equipment, plan, nextDay, active, recent, body, report, apiKey, totalWorkouts, now } = data;
  const target = profile?.daysPerWeek ?? 4;
  const latestWeight = body.length ? body[body.length - 1] : null;
  const steps = [
    { done: !!profile, title: 'Set your goal and training days', onPress: () => router.push('/settings') },
    { done: !!apiKey, title: 'Add your OpenRouter API key', onPress: () => router.push('/settings') },
    { done: equipment.length > 0, title: 'Scan your gym equipment', onPress: () => router.push('/gym') },
    { done: !!plan, title: 'Generate your AI training plan', onPress: () => router.push('/plan/generate') },
    { done: totalWorkouts > 0, title: 'Log your first workout', onPress: () => router.push('/train') },
  ];
  const setupDone = steps.every((s) => s.done);

  const start = () =>
    action.run(async () => {
      if (!nextDay) return;
      const id = await startSessionFromPlanDay(db, nextDay);
      router.push(`/workout/${id}`);
    });

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800' }}>
        {profile?.name ? `Hi ${profile.name}` : 'Welcome'} 👋
      </Text>

      {active ? (
        <Card onPress={() => router.push(`/workout/${active.id}`)} style={{ borderColor: colors.primary }}>
          <Badge label="IN PROGRESS" color={colors.onPrimary} background={colors.primary} />
          <Title>{active.name}</Title>
          <Small>Started {relativeDay(active.startedAt, now).toLowerCase()} at {formatTime(active.startedAt)}</Small>
          <Button title="Resume workout" icon="play" onPress={() => router.push(`/workout/${active.id}`)} />
        </Card>
      ) : plan && nextDay ? (
        <Card>
          <Small>Next workout · {plan.name}</Small>
          <Title>{nextDay.name}</Title>
          {nextDay.focus ? <Small>{nextDay.focus}</Small> : null}
          <Small>
            {nextDay.exercises.length} exercises ·{' '}
            {nextDay.exercises.slice(0, 4).map((e) => e.exerciseName).join(', ')}
            {nextDay.exercises.length > 4 ? '…' : ''}
          </Small>
          <Button title="Start workout" icon="play" onPress={start} loading={action.busy} />
        </Card>
      ) : null}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <SectionTitle title="This week" />
      <Row style={{ alignItems: 'stretch' }}>
        <Stat label="Workouts" value={`${recent.length}/${target}`} sub="last 7 days" />
        <Stat
          label="Body weight"
          value={latestWeight ? `${latestWeight.weight} kg` : '—'}
          sub={latestWeight ? latestWeight.date : 'not logged'}
        />
      </Row>

      <Card onPress={() => router.push('/report')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Title>AI coach</Title>
          {report?.status ? <StatusBadge status={report.status as TrendStatus} /> : null}
        </Row>
        <Small>
          {report
            ? `Last review ${relativeDay(report.createdAt, now).toLowerCase()}. Tap to see it or get a fresh one.`
            : 'Get an AI review of your progress once you have logged a few workouts.'}
        </Small>
      </Card>

      {!setupDone ? (
        <>
          <SectionTitle title="Get set up" />
          <View style={{ gap: 8 }}>
            {steps.map((s) => (
              <Step key={s.title} {...s} />
            ))}
          </View>
        </>
      ) : null}

      {plan ? (
        <Small>
          Active plan: {plan.name} · {plan.days.length} days · goal {labelize(plan.goal ?? 'general_fitness')}
        </Small>
      ) : null}
    </Screen>
  );
}
