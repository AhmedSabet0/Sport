import { router } from 'expo-router';
import { View } from 'react-native';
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
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Stat,
  StatusBadge,
  Title,
} from '../../ui/components';
import { LineChart } from '../../ui/LineChart';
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
      <Card onPress={() => router.push('/report')} style={{ borderColor: colors.info }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Title>🤖 AI coach</Title>
          {report?.status ? <StatusBadge status={report.status as TrendStatus} /> : null}
        </Row>
        <Small>
          {parsed?.headline
            ? `${parsed.headline} · ${relativeDay(report!.createdAt, now).toLowerCase()}`
            : 'Ask the AI to review your training and tell you if you are progressing.'}
        </Small>
        <Button title={report ? 'Open coach review' : 'Get my first review'} icon="sparkles" compact variant="secondary" onPress={() => router.push('/report')} />
      </Card>

      <SectionTitle title="Overall" action={<StatusBadge status={snapshot.overallStatus} />} />
      <Small>
        Based on the trend of each exercise over the last 8 weeks: {snapshot.counts.progressing} progressing,{' '}
        {snapshot.counts.plateau} on a plateau, {snapshot.counts.regressing} going down, {snapshot.counts.insufficient_data}{' '}
        need more data.
      </Small>
      <Row style={{ alignItems: 'stretch' }}>
        <Stat label="Last 7 days" value={`${snapshot.sessions.last7}/${snapshot.sessions.targetPerWeek}`} sub="workouts" />
        <Stat label="Last 28 days" value={String(snapshot.sessions.last28)} sub="workouts" />
        <Stat label="Adherence" value={`${snapshot.sessions.consistencyPct}%`} sub="of plan" />
      </Row>

      <SectionTitle title="Body weight" action={<Button title="Log" icon="add" compact variant="secondary" onPress={() => router.push('/body')} />} />
      {bodyPoints.length === 0 ? (
        <Small>No weigh-ins yet. Weigh yourself in the morning, a few times a week.</Small>
      ) : (
        <Card>
          <Row style={{ alignItems: 'stretch' }}>
            <Stat label="Latest" value={bw.latest !== null ? `${bw.latest}` : '—'} sub="kg" />
            <Stat label="7-day avg" value={bw.average7 !== null ? bw.average7.toFixed(1) : '—'} sub="kg" />
            <Stat
              label="Trend"
              value={bw.direction === 'insufficient_data' ? '—' : `${bw.kgPerWeek >= 0 ? '+' : ''}${bw.kgPerWeek.toFixed(2)}`}
              sub={bw.direction === 'insufficient_data' ? 'need more data' : `kg/week · ${bw.direction}`}
            />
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

      <SectionTitle title="Sets per muscle (7 days)" />
      <Small>Grey band = 10-20 hard sets per week, a common target for muscle growth.</Small>
      <Card>
        {MAIN_MUSCLES.map((m) => (
          <BarRow key={m} label={labelize(m)} value={snapshot.weeklySets[m]} max={25} bandFrom={10} bandTo={20} />
        ))}
      </Card>

      <SectionTitle title="Exercises" />
      {snapshot.exercises.length === 0 ? (
        <EmptyState icon="stats-chart-outline" title="Nothing logged yet" body="Finish a few workouts and your progress shows up here." />
      ) : null}
      {snapshot.exercises.map((e) => (
        <Card key={e.exerciseId} onPress={() => router.push(`/exercise/${e.exerciseId}`)} style={{ paddingVertical: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Title>{e.name}</Title>
              <Small>
                {labelize(e.primaryMuscle)} · {e.sessions} workouts
                {e.status !== 'insufficient_data' ? ` · ${e.pctPerWeek >= 0 ? '+' : ''}${e.pctPerWeek.toFixed(1)}%/week` : ''}
              </Small>
            </View>
            <StatusBadge status={e.status} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
