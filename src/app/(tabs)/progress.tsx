import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { CoachReport } from '../../ai/schemas';
import { DAY_MS, movingAverage } from '../../domain/analysis';
import { labelize, type Muscle, type TrendStatus } from '../../domain/types';
import { relativeDay } from '../../lib/dates';
import { useFocusQuery } from '../../lib/hooks';
import { loadProgress } from '../../lib/progress';
import {
  BarRow,
  Button,
  Card,
  EmptyState,
  ErrorBox,
  Group,
  ListRow,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Stat,
  StatusBadge,
} from '../../ui/components';
import { LineChart } from '../../ui/LineChart';
import { ExercisePicture } from '../../ui/Pictures';
import { Display } from '../../ui/Text';
import { colors } from '../../ui/theme';

const MAIN_MUSCLES: Muscle[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];

function parseReport(content: string | undefined): CoachReport | null {
  if (!content) return null;
  try {
    return JSON.parse(content) as CoachReport;
  } catch {
    return null;
  }
}

export default function ProgressScreen() {
  const { data, error, loading, reload } = useFocusQuery((db) => loadProgress(db));

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { snapshot, bodyPoints, report, now } = data;
  const parsed = parseReport(report?.content);
  const recentBody = bodyPoints.filter((p) => p.t >= now - 90 * DAY_MS);
  const bw = snapshot.bodyWeight;

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      <Card style={{ gap: 14 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Display size={26}>Are you getting stronger?</Display>
          <StatusBadge status={snapshot.overallStatus} />
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <Stat label="Going up" value={String(snapshot.counts.progressing)} />
          <Stat label="Plateau" value={String(snapshot.counts.plateau)} />
          <Stat label="Going down" value={String(snapshot.counts.regressing)} />
        </Row>
        <Small>
          Exercises over the last 8 weeks. {snapshot.counts.insufficient_data ? `${snapshot.counts.insufficient_data} more need a few workouts before they count.` : ''}
        </Small>
      </Card>

      <Group>
        <ListRow
          first
          title="AI coach"
          detail={parsed?.headline ? `${parsed.headline} (${relativeDay(report!.createdAt, now).toLowerCase()})` : 'Get a review of your training and what to change'}
          onPress={() => router.push('/report')}
          right={report?.status ? <StatusBadge status={report.status as TrendStatus} /> : undefined}
        />
        <ListRow title="Workouts in the last 7 days" right={<Display size={24}>{`${snapshot.sessions.last7} of ${snapshot.sessions.targetPerWeek}`}</Display>} />
        {snapshot.recovery ? (
          <ListRow
            title="Recovery between sets"
            detail={`Your pulse falls ${snapshot.recovery.dropNow} beats in a minute. Before it was ${snapshot.recovery.dropBefore}.`}
            right={
              <Ionicons
                name={snapshot.recovery.dropNow >= snapshot.recovery.dropBefore ? 'trending-up' : 'trending-down'}
                size={24}
                color={snapshot.recovery.dropNow >= snapshot.recovery.dropBefore ? colors.good : colors.warning}
              />
            }
          />
        ) : null}
        <ListRow title="Workouts in the last 28 days" right={<Display size={24}>{String(snapshot.sessions.last28)}</Display>} />
      </Group>

      <SectionTitle title="Body weight" action={<Button title="Add" compact variant="secondary" onPress={() => router.push('/body')} />} />
      {bodyPoints.length === 0 ? (
        <Small>No weigh-ins yet. Weigh yourself in the morning, a few times a week.</Small>
      ) : (
        <Card>
          <Row style={{ alignItems: 'flex-start' }}>
            <Stat label="Latest, kg" value={bw.latest !== null ? `${bw.latest}` : '–'} />
            <Stat label="7-day average" value={bw.average7 !== null ? bw.average7.toFixed(1) : '–'} />
            <Stat label="Per week" value={bw.direction === 'insufficient_data' ? '–' : `${bw.kgPerWeek >= 0 ? '+' : ''}${bw.kgPerWeek.toFixed(2)}`} />
          </Row>
          <LineChart
            height={150}
            series={[
              { points: recentBody, color: colors.textFaint },
              { points: movingAverage(recentBody), color: colors.info, dots: false },
            ]}
            formatY={(v) => v.toFixed(1)}
          />
        </Card>
      )}

      <SectionTitle title="Sets per muscle, last 7 days" />
      <Small>The grey band is 10 to 20 sets, a common target for muscle growth.</Small>
      <Card>
        {MAIN_MUSCLES.map((m) => (
          <BarRow key={m} label={labelize(m)} value={snapshot.weeklySets[m]} max={25} bandFrom={10} bandTo={20} />
        ))}
      </Card>

      <SectionTitle title="Exercises" />
      {snapshot.exercises.length === 0 ? (
        <EmptyState icon="stats-chart-outline" title="Nothing logged yet" body="Finish a few workouts and your progress shows up here." />
      ) : null}
      {snapshot.exercises.length ? (
        <Group>
          {snapshot.exercises.map((e, i) => (
            <ListRow
              key={e.exerciseId}
              first={i === 0}
              left={<ExercisePicture name={e.name} muscle={e.primaryMuscle} size={56} />}
              title={e.name}
              detail={e.status !== 'insufficient_data' ? `${e.pctPerWeek >= 0 ? '+' : ''}${e.pctPerWeek.toFixed(1)}% a week, ${e.sessions} workouts` : `${e.sessions} workouts`}
              onPress={() => router.push(`/exercise/${e.exerciseId}`)}
              right={<StatusBadge status={e.status} />}
            />
          ))}
        </Group>
      ) : null}
    </Screen>
  );
}
