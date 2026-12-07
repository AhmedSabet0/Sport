import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { answerCatalogItem, getCatalogState, type CatalogAnswer } from '../db/catalog';
import { CATALOG_IN_ORDER, CATALOG_SECTIONS, EQUIPMENT_CATALOG, type CatalogItem } from '../domain/catalog';
import { labelize } from '../domain/types';
import { useAction, useFocusQuery } from '../lib/hooks';
import { deletePhoto } from '../lib/images';
import { machineImageQuery, openImageSearch } from '../lib/links';
import { Button, Card, Chip, ErrorBox, Loading, Row, Screen, SectionTitle, Small, Title } from '../ui/components';
import { MachinePicture } from '../ui/MachinePicture';
import { colors, radius } from '../ui/theme';

type Status = CatalogAnswer | 'unanswered';

function Details({ item }: { item: CatalogItem }) {
  return (
    <>
      <Text style={{ color: colors.textDim, fontSize: 15, lineHeight: 21 }}>{item.hint}</Text>
      <Small>Trains: {item.muscles.map(labelize).join(', ')}</Small>
      <Small color={colors.textFaint}>e.g. {item.exercises.slice(0, 3).map((e) => e.name).join(' · ')}</Small>
      <Button
        title="More pictures (web)"
        icon="images-outline"
        variant="ghost"
        compact
        onPress={() => openImageSearch(machineImageQuery(item.name))}
      />
    </>
  );
}

export default function CatalogScreen() {
  const { data, error, reload, db } = useFocusQuery(getCatalogState);
  const action = useAction();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;

  const status = (key: string): Status => (data.have.has(key) ? 'have' : data.declined.has(key) ? 'no' : 'unanswered');
  const queue = CATALOG_IN_ORDER.filter((i) => status(i.key) === 'unanswered' && !skipped.includes(i.key));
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
          <MachinePicture catalogKey={current.key} name={current.name} />
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>{current.name}</Text>
          <Details item={current} />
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
              ? `You skipped ${skipped.length}. They are marked “?” in the list below — tap one to see its picture.`
              : 'Your gym is set up. You can change any answer below.'}
          </Small>
          <Button title="Build today's workout" icon="flash" onPress={() => router.push('/start')} />
        </Card>
      )}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <Pressable accessibilityRole="link" onPress={() => router.push('/credits')}>
        <Small color={colors.textFaint}>
          Drawings: Everkinetic, CC BY-SA 4.0 · Photos: openly licensed, credited on each picture. Tap for all picture credits.
        </Small>
      </Pressable>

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
            const open = expanded === item.key;
            return (
              <View key={item.key} style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: 8, gap: 8 }}>
                <Row>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Show ${item.name}`}
                    onPress={() => setExpanded(open ? null : item.key)}
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    <MachinePicture catalogKey={item.key} width={72} />
                    <Text style={{ color: s === 'no' ? colors.textFaint : colors.text, fontSize: 15, flex: 1 }}>
                      {s === 'unanswered' ? '? ' : ''}
                      {item.name}
                    </Text>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textFaint} />
                  </Pressable>
                  <Chip label="Have" selected={s === 'have'} onPress={s === 'have' ? undefined : () => void answer(item, 'have')} />
                  <Chip label="No" selected={s === 'no'} onPress={s === 'no' ? undefined : () => void answer(item, 'no')} />
                </Row>
                {open ? (
                  <View style={{ gap: 8 }}>
                    <MachinePicture catalogKey={item.key} name={item.name} />
                    <Details item={item} />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
