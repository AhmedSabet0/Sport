import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Switch } from 'react-native';
import type { Db } from '../../db/db';
import { getExercise, setExerciseAvoided } from '../../db/equipment';
import { getExerciseHistory } from '../../db/sessions';
import { analyzeExercise } from '../../domain/analysis';
import { formatSet } from '../../domain/strength';
import { formatDate } from '../../lib/dates';
import { useAction, useFocusQuery } from '../../lib/hooks';
import { Card, ErrorBox, Group, ListRow, Loading, Row, Screen, SectionTitle, Small, Stat, StatusBadge, Title } from '../../ui/components';
import { HowTo } from '../../ui/HowTo';
import { LineChart } from '../../ui/LineChart';
import { colors } from '../../ui/theme';

async function loadExercise(db: Db, id: number) {
  const [exercise, history] = await Promise.all([getExercise(db, id), getExerciseHistory(db, id, { limit: 500 })]);
  return { exercise, history, analysis: analyzeExercise(history) };
}

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = Number(id);
  const { data, error, reload, db } = useFocusQuery((d) => loadExercise(d, exerciseId));
  const action = useAction();

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const { exercise, history, analysis } = data;
  if (!exercise) return <Screen><ErrorBox message="Exercise not found." /></Screen>;
  const trend = analysis.trend;

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise.name }} />
      <HowTo name={exercise.name} muscle={exercise.primaryMuscle} secondary={exercise.secondaryMuscles} />

      {history.length ? (
        <>
          <SectionTitle title="Your progress" action={<StatusBadge status={trend.status} />} />
          <Card style={{ gap: 14 }}>
            <Row>
              <Stat label="Best set" value={analysis.best ? formatSet(analysis.best) : '–'} />
              <Stat label="Per week" value={trend.status === 'insufficient_data' ? '–' : `${trend.pctPerWeek >= 0 ? '+' : ''}${trend.pctPerWeek.toFixed(1)}%`} />
              <Stat label="Workouts" value={String(analysis.sessions)} />
            </Row>
            <Title>{analysis.kind === 'e1rm' ? 'Estimated one-rep max, kg' : 'Best reps'}</Title>
            <LineChart series={[{ points: analysis.points, color: colors.work }]} formatY={(v) => v.toFixed(0)} />
            <Small>
              {trend.status === 'insufficient_data'
                ? 'Log at least 3 workouts over 10 days to see a trend.'
                : `From ${trend.first.toFixed(1)} to ${trend.last.toFixed(1)} (${trend.changePct >= 0 ? '+' : ''}${trend.changePct.toFixed(1)}%).`}
            </Small>
          </Card>
        </>
      ) : null}

      <Group>
        <ListRow
          first
          title="Suggest this exercise"
          detail={exercise.avoided ? 'Off: new workouts leave it out' : 'Turn off if you never want to do it'}
          right={
            <Switch
              accessibilityLabel="Suggest this exercise"
              value={!exercise.avoided}
              onValueChange={(on) =>
                void action.run(async () => {
                  await setExerciseAvoided(db, exercise.id, !on);
                  await reload();
                })
              }
              trackColor={{ true: colors.good, false: colors.border }}
              thumbColor={colors.surface}
            />
          }
        />
        {exercise.equipmentId !== null ? <ListRow title={exercise.equipmentName ?? 'Equipment'} detail="Equipment" onPress={() => router.push(`/equipment/${exercise.equipmentId}`)} /> : null}
      </Group>

      {history.length ? (
        <>
          <SectionTitle title="History" />
          <Group>
            {history.slice(0, 30).map((h, i) => (
              <ListRow key={h.sessionId} first={i === 0} title={h.sets.map(formatSet).join(', ')} detail={formatDate(h.startedAt)} onPress={() => router.push(`/workout/${h.sessionId}`)} />
            ))}
          </Group>
        </>
      ) : null}
    </Screen>
  );
}
