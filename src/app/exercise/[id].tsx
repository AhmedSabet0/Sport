import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import type { Db } from '../../db/db';
import { getExercise } from '../../db/equipment';
import { getExerciseHistory } from '../../db/sessions';
import { analyzeExercise } from '../../domain/analysis';
import { formatSet } from '../../domain/strength';
import { labelize } from '../../domain/types';
import { formatDate } from '../../lib/dates';
import { exerciseImageQuery, openHowToVideo, openImageSearch } from '../../lib/links';
import { useFocusQuery } from '../../lib/hooks';
import { Button, Card, ErrorBox, Loading, Row, Screen, SectionTitle, Small, Stat, StatusBadge, Title } from '../../ui/components';
import { LineChart } from '../../ui/LineChart';
import { colors } from '../../ui/theme';

async function loadExercise(db: Db, id: number) {
  const [exercise, history] = await Promise.all([getExercise(db, id), getExerciseHistory(db, id, { limit: 500 })]);
  return { exercise, history, analysis: analyzeExercise(history) };
}

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = Number(id);
  const { data, error, reload } = useFocusQuery((d) => loadExercise(d, exerciseId));

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const { exercise, history, analysis } = data;
  if (!exercise) return <Screen><ErrorBox message="Exercise not found." /></Screen>;

  const metric = analysis.kind === 'e1rm' ? 'Estimated 1RM (kg)' : 'Best reps';
  const trend = analysis.trend;

  return (
    <Screen>
      <Stack.Screen options={{ title: exercise.name }} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Small>
          {labelize(exercise.primaryMuscle)}
          {exercise.equipmentName ? ` · ${exercise.equipmentName}` : ''}
        </Small>
        <StatusBadge status={trend.status} />
      </Row>

      <Row>
        <Button
          title="Pictures"
          icon="images-outline"
          variant="secondary"
          compact
          style={{ flex: 1 }}
          onPress={() => openImageSearch(exerciseImageQuery(exercise.name))}
        />
        <Button title="Video" icon="logo-youtube" variant="secondary" compact style={{ flex: 1 }} onPress={() => openHowToVideo(exercise.name)} />
      </Row>

      <Row style={{ alignItems: 'stretch' }}>
        <Stat label="Best" value={analysis.best ? formatSet(analysis.best) : '—'} sub={analysis.kind === 'e1rm' ? `${analysis.bestValue.toFixed(1)} kg e1RM` : undefined} />
        <Stat
          label="Per week"
          value={trend.status === 'insufficient_data' ? '—' : `${trend.pctPerWeek >= 0 ? '+' : ''}${trend.pctPerWeek.toFixed(1)}%`}
          sub={`${analysis.sessions} workouts`}
        />
      </Row>

      <Card>
        <Title>{metric}</Title>
        <LineChart series={[{ points: analysis.points, color: colors.primary }]} formatY={(v) => v.toFixed(0)} />
        <Small color={colors.textFaint}>
          {trend.status === 'insufficient_data'
            ? 'Log at least 3 workouts over 10+ days to see a trend.'
            : `From ${trend.first.toFixed(1)} to ${trend.last.toFixed(1)} (${trend.changePct >= 0 ? '+' : ''}${trend.changePct.toFixed(1)}%).`}
        </Small>
      </Card>

      <SectionTitle title="History" />
      {history.length === 0 ? <Small>No sets logged yet.</Small> : null}
      {history.map((h) => (
        <View key={h.sessionId} style={{ gap: 2 }}>
          <Small color={colors.textFaint}>{formatDate(h.startedAt)}</Small>
          <Small>{h.sets.map(formatSet).join('  ·  ')}</Small>
        </View>
      ))}
    </Screen>
  );
}
