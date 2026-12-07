import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { answerCatalogItem, getCatalogState, type CatalogAnswer } from '../db/catalog';
import { CATALOG_SECTIONS, EQUIPMENT_CATALOG, type CatalogItem } from '../domain/catalog';
import { labelize } from '../domain/types';
import { useAction, useFocusQuery } from '../lib/hooks';
import { deletePhoto } from '../lib/images';
import { Button, Card, Chip, ErrorBox, Loading, Row, Screen, SectionTitle, Small, Title } from '../ui/components';
import { colors, radius } from '../ui/theme';

type Status = CatalogAnswer | 'unanswered';

export default function CatalogScreen() {
  const { data, error, reload, db } = useFocusQuery(getCatalogState);
  const action = useAction();
  const [skipped, setSkipped] = useState<string[]>([]);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;

  const status = (key: string): Status => (data.have.has(key) ? 'have' : data.declined.has(key) ? 'no' : 'unanswered');
  const queue = EQUIPMENT_CATALOG.filter((i) => status(i.key) === 'unanswered' && !skipped.includes(i.key));
  const current = queue[0];
  const answered = EQUIPMENT_CATALOG.filter((i) => status(i.key) !== 'unanswered').length;
  const haveCount = EQUIPMENT_CATALOG.filter((i) => status(i.key) === 'have').length;
  const total = EQUIPMENT_CATALOG.length;

  const answer = (item: CatalogItem, value: CatalogAnswer) =>
    action.run(async () => {
      const orphanPhotos = await answerCatalogItem(db, item, value);
      orphanPhotos.forEach(deletePhoto);
      await reload();
    });

  const scanLabel = () => router.push({ pathname: '/scan', params: { source: 'camera', mode: 'label' } });

  return (
    <Screen>
      <View style={{ gap: 6 }}>
        <Small>
          {answered} of {total} answered · {haveCount} in your gym
        </Small>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
          <View style={{ height: 6, backgroundColor: colors.primary, width: `${(answered / total) * 100}%` }} />
        </View>
      </View>

      {current ? (
        <Card style={{ borderColor: colors.primary, gap: 10 }}>
          <Small color={colors.textFaint}>DO YOU HAVE THIS? · {current.section.toUpperCase()}</Small>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>{current.name}</Text>
          <Text style={{ color: colors.textDim, fontSize: 15, lineHeight: 21 }}>{current.hint}</Text>
          <Small>Trains: {current.muscles.map(labelize).join(', ')}</Small>
          <Small color={colors.textFaint}>e.g. {current.exercises.slice(0, 3).map((e) => e.name).join(' · ')}</Small>
          <Row>
            <Button
              title="Don't have"
              icon="close"
              variant="secondary"
              style={{ flex: 1 }}
              onPress={() => void answer(current, 'no')}
              disabled={action.busy}
            />
            <Button title="I have it" icon="checkmark" style={{ flex: 1 }} onPress={() => void answer(current, 'have')} disabled={action.busy} />
          </Row>
          <Button title="Not sure — ask me later" variant="ghost" compact onPress={() => setSkipped((s) => [...s, current.key])} />
        </Card>
      ) : (
        <Card style={{ borderColor: colors.primary }}>
          <Title>{answered === total ? 'Checklist done ✅' : 'Nothing left to ask right now'}</Title>
          <Small>
            {skipped.length
              ? `You skipped ${skipped.length}. They are marked “?” in the list below.`
              : 'Your gym is set up. You can change any answer below.'}
          </Small>
          <Button title="Build today's workout" icon="flash" onPress={() => router.push('/start')} />
        </Card>
      )}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <Card>
        <Title>Machine not in the list?</Title>
        <Small>Photograph the sticker or instruction placard on it — the AI reads it and adds the machine.</Small>
        <Button title="Photograph a label" icon="pricetag-outline" variant="secondary" onPress={scanLabel} />
      </Card>

      {CATALOG_SECTIONS.map((section) => (
        <View key={section} style={{ gap: 6 }}>
          <SectionTitle title={section} />
          {EQUIPMENT_CATALOG.filter((i) => i.section === section).map((item) => {
            const s = status(item.key);
            return (
              <Row
                key={item.key}
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: radius.md,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ color: s === 'no' ? colors.textFaint : colors.text, fontSize: 15, flex: 1 }}>
                  {s === 'unanswered' ? '? ' : ''}
                  {item.name}
                </Text>
                <Chip label="Have" selected={s === 'have'} onPress={s === 'have' ? undefined : () => void answer(item, 'have')} />
                <Chip label="No" selected={s === 'no'} onPress={s === 'no' ? undefined : () => void answer(item, 'no')} />
              </Row>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
