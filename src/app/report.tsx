import { useState } from 'react';
import { Text, View } from 'react-native';
import type { CoachReport } from '../ai/schemas';
import { generateCoachReport } from '../ai/services';
import type { Db } from '../db/db';
import { listReports, saveReport } from '../db/reports';
import type { AiReport, TrendStatus } from '../domain/types';
import { loadAiContext } from '../lib/ai';
import { formatDate, formatTime } from '../lib/dates';
import { useAction, useFocusQuery } from '../lib/hooks';
import { loadProgress } from '../lib/progress';
import { Body, Button, Card, Chip, ErrorBox, Loading, Row, Screen, SectionTitle, Small, StatusBadge, Title } from '../ui/components';
import { colors } from '../ui/theme';

function parse(report: AiReport): CoachReport | null {
  try {
    return JSON.parse(report.content) as CoachReport;
  } catch {
    return null;
  }
}

async function loadReports(db: Db) {
  return listReports(db, 'coach', 10);
}

function ReportView({ report }: { report: AiReport }) {
  const content = parse(report);
  if (!content) return <ErrorBox message="This report could not be read." />;
  const isRtl = /[؀-ۿ]/.test(content.summary + content.headline);
  const align = isRtl ? ({ textAlign: 'right', writingDirection: 'rtl' } as const) : undefined;
  return (
    <>
      <Card style={{ borderColor: colors.info }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Small>
            {formatDate(report.createdAt)} {formatTime(report.createdAt)}
          </Small>
          <StatusBadge status={(report.status ?? 'insufficient_data') as TrendStatus} />
        </Row>
        {content.headline ? <Text style={[{ color: colors.text, fontSize: 20, fontWeight: '800' }, align]}>{content.headline}</Text> : null}
        {content.summary ? <Text style={[{ color: colors.text, fontSize: 15, lineHeight: 22 }, align]}>{content.summary}</Text> : null}
      </Card>

      {content.wins.length ? (
        <Card>
          <Title>✅ Wins</Title>
          {content.wins.map((w, i) => (
            <Text key={i} style={[{ color: colors.text, fontSize: 15, lineHeight: 21 }, align]}>• {w}</Text>
          ))}
        </Card>
      ) : null}

      {content.concerns.length ? (
        <Card>
          <Title>⚠️ Watch out</Title>
          {content.concerns.map((c, i) => (
            <Text key={i} style={[{ color: colors.text, fontSize: 15, lineHeight: 21 }, align]}>• {c}</Text>
          ))}
        </Card>
      ) : null}

      {content.recommendations.length ? (
        <Card>
          <Title>🎯 Do this next week</Title>
          {content.recommendations.map((r, i) => (
            <View key={i} style={{ gap: 2 }}>
              <Text style={[{ color: colors.primary, fontSize: 15, fontWeight: '700' }, align]}>{r.title}</Text>
              {r.detail ? <Text style={[{ color: colors.textDim, fontSize: 14, lineHeight: 20 }, align]}>{r.detail}</Text> : null}
            </View>
          ))}
        </Card>
      ) : null}

      {content.next_week_focus ? (
        <Card>
          <Title>Focus</Title>
          <Text style={[{ color: colors.text, fontSize: 15, lineHeight: 21 }, align]}>{content.next_week_focus}</Text>
        </Card>
      ) : null}
      {report.model ? <Small color={colors.textFaint}>Written by {report.model}</Small> : null}
    </>
  );
}

export default function ReportScreen() {
  const { data, error, reload, db } = useFocusQuery(loadReports);
  const action = useAction();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const generate = () =>
    action.run(async () => {
      const ctx = await loadAiContext(db);
      const { profile, snapshot } = await loadProgress(db);
      if (snapshot.exercises.length === 0) {
        throw new Error('Log a few workouts first: the coach needs data to review.');
      }
      const result = await generateCoachReport(ctx, { profile, snapshot });
      const { model, ...content } = result;
      const id = await saveReport(db, { kind: 'coach', status: content.overall_status, content, model });
      setSelectedId(id);
      await reload();
    });

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const current = data.find((r) => r.id === selectedId) ?? data[0];

  return (
    <Screen footer={<Button title={data.length ? 'New review' : 'Review my progress'} icon="sparkles" onPress={generate} loading={action.busy} />}>
      <Body dim>
        The app measures your progress (estimated 1RM trend per exercise, weekly sets, consistency, body weight). The AI reads
        those numbers and coaches you on what to change.
      </Body>
      {action.busy ? <Loading label="Your coach is reviewing your training…" /> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
      {current ? <ReportView report={current} /> : null}

      {data.length > 1 ? (
        <>
          <SectionTitle title="Earlier reviews" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {data.map((r) => (
              <Chip key={r.id} label={formatDate(r.createdAt)} selected={r.id === current?.id} onPress={() => setSelectedId(r.id)} />
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
