import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deleteBodyMetric, listBodyMetrics, upsertBodyMetric } from '../db/body';
import type { Db } from '../db/db';
import { bodyWeightTrend, movingAverage } from '../domain/analysis';
import { dateKeyToMs, isValidDateKey, toDateKey } from '../lib/dates';
import { useAction, useFocusQuery } from '../lib/hooks';
import { Button, Card, ErrorBox, Field, Group, IconButton, ListRow, Loading, Row, Screen, SectionTitle, Small, Stat, Title } from '../ui/components';
import { LineChart } from '../ui/LineChart';
import { NumberStepper } from '../ui/NumberStepper';
import { colors } from '../ui/theme';

function optionalNumber(text: string): number | null {
  const n = Number(text.replace(',', '.'));
  return text.trim() && Number.isFinite(n) ? n : null;
}

async function loadBody(db: Db) {
  return { metrics: await listBodyMetrics(db), now: Date.now() };
}

export default function BodyScreen() {
  const { data, error, reload, db } = useFocusQuery(loadBody);
  const action = useAction();
  const [date, setDate] = useState(toDateKey());
  const [weightDraft, setWeight] = useState<number | null>(null);
  const [bodyFat, setBodyFat] = useState('');
  const [waist, setWaist] = useState('');

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;

  const { metrics, now } = data;
  const weight = weightDraft ?? (metrics.length ? metrics[metrics.length - 1].weight : 75);
  const points = metrics.map((m) => ({ t: dateKeyToMs(m.date), v: m.weight }));
  const trend = bodyWeightTrend(points, now);

  const save = () =>
    action.run(async () => {
      if (!isValidDateKey(date)) throw new Error('Date must look like 2026-12-07.');
      await upsertBodyMetric(db, { date, weight, bodyFat: optionalNumber(bodyFat), waist: optionalNumber(waist) });
      setBodyFat('');
      setWaist('');
      await reload();
    });

  const remove = (id: number, label: string) =>
    Alert.alert('Delete entry?', label, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            await deleteBodyMetric(db, id);
            await reload();
          }),
      },
    ]);

  return (
    <Screen>
      <Card style={{ gap: 12 }}>
        <Title>Today’s weight</Title>
        <Small>Best in the morning, before eating. Saving the same date again replaces it.</Small>
        <NumberStepper label="kg" value={weight} step={0.1} decimals={1} min={20} max={400} onChange={setWeight} />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Body fat %" value={bodyFat} onChangeText={setBodyFat} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Waist cm" value={waist} onChangeText={setWaist} keyboardType="decimal-pad" />
          </View>
        </Row>
        <Button title="Save weight" onPress={save} loading={action.busy} />
        {action.error ? <ErrorBox message={action.error} /> : null}
      </Card>

      {metrics.length ? (
        <>
          <Card style={{ gap: 14 }}>
            <Row style={{ alignItems: 'flex-start' }}>
              <Stat label="7-day average" value={trend.average7 !== null ? `${trend.average7.toFixed(1)} kg` : '–'} />
              <Stat
                label={trend.direction === 'insufficient_data' ? 'Needs 3 entries in a week' : 'Per week'}
                value={trend.direction === 'insufficient_data' ? '–' : `${trend.kgPerWeek >= 0 ? '+' : ''}${trend.kgPerWeek.toFixed(2)} kg`}
              />
            </Row>
            <LineChart
              series={[
                { points, color: colors.textFaint },
                { points: movingAverage(points), color: colors.info, dots: false },
              ]}
              formatY={(v) => v.toFixed(1)}
            />
            <Small color={colors.textFaint}>Dots are your weigh-ins, the blue line is the 7-day average.</Small>
          </Card>
        </>
      ) : null}

      <SectionTitle title="Entries" />
      {metrics.length === 0 ? <Small>No entries yet.</Small> : null}
      {metrics.length ? (
        <Group>
          {[...metrics].reverse().map((m, i) => (
            <ListRow
              key={m.id}
              first={i === 0}
              title={`${m.weight} kg`}
              detail={[m.date, m.bodyFat !== null ? `${m.bodyFat}% fat` : null, m.waist !== null ? `waist ${m.waist} cm` : null].filter(Boolean).join(', ')}
              right={<IconButton icon="trash-outline" size={18} accessibilityLabel={`Delete ${m.date}`} onPress={() => remove(m.id, `${m.date}: ${m.weight} kg`)} />}
            />
          ))}
        </Group>
      ) : null}
    </Screen>
  );
}
