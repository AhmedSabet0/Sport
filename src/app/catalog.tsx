import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { answerCatalogItem, getCatalogState, type CatalogAnswer } from '../db/catalog';
import { mainTarget } from '../domain/anatomy';
import { CATALOG_IN_ORDER, CATALOG_SECTIONS, EQUIPMENT_CATALOG, type CatalogItem } from '../domain/catalog';
import { labelize } from '../domain/types';
import { useAction, useFocusQuery } from '../lib/hooks';
import { deletePhoto } from '../lib/images';
import { Button, Chip, ErrorBox, Loading, Row, Screen, Small } from '../ui/components';
import { ExercisePicture, MachinePicture } from '../ui/Pictures';
import { Sheet } from '../ui/Sheet';
import { Display, Text } from '../ui/Text';
import { colors, radius } from '../ui/theme';

type Status = CatalogAnswer | 'unanswered';

/** How to recognise the machine, and what you would do on it. */
function Details({ item }: { item: CatalogItem }) {
  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontSize: 17, lineHeight: 24 }}>{item.hint}</Text>
      <Small>Trains {item.muscles.map((m) => labelize(m).toLowerCase()).join(', ')}.</Small>
      {item.exercises.length > 1 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontWeight: '600', fontSize: 16 }}>What you can do with it</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {item.exercises.slice(0, 6).map((e) => (
              <View key={e.name} style={{ width: '31%', gap: 4 }}>
                <ExercisePicture name={e.name} muscle={e.primaryMuscle} style={{ borderRadius: radius.md }} />
                <Text style={{ fontSize: 13, lineHeight: 16 }}>{e.name}</Text>
                <Text style={{ fontSize: 12, lineHeight: 15, color: colors.work }}>{mainTarget(e.name, e.primaryMuscle) ?? labelize(e.primaryMuscle)}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** One tap adds or removes the machine; the picture carries the tick. */
const Tile = memo(function Tile({ item, status, onToggle, onInfo }: { item: CatalogItem; status: Status; onToggle: (item: CatalogItem, status: Status) => void; onInfo: (item: CatalogItem) => void }) {
  const have = status === 'have';
  return (
    <View style={{ width: '48.5%', gap: 6 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: have }}
        accessibilityLabel={item.name}
        onPress={() => onToggle(item, status)}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <MachinePicture catalogKey={item.key} style={{ borderWidth: 3, borderColor: have ? colors.good : 'transparent' }} />
        <View
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            width: 30,
            height: 30,
            borderRadius: 15,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: have ? colors.good : 'rgba(255,255,255,0.9)',
            borderWidth: have ? 0 : 2,
            borderColor: colors.border,
          }}
        >
          {have ? <Ionicons name="checkmark" size={20} color="#FFFFFF" /> : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`About ${item.name}`}
        onPress={() => onInfo(item)}
        hitSlop={4}
        style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}
      >
        <Text style={{ flex: 1, fontSize: 16, lineHeight: 20, fontWeight: '600', color: status === 'no' ? colors.textFaint : colors.text }}>{item.name}</Text>
        <Ionicons name="information-circle-outline" size={20} color={colors.textFaint} />
      </Pressable>
    </View>
  );
});

interface PairRow {
  key: string;
  items: CatalogItem[];
}

export default function CatalogScreen() {
  const { data, error, reload, db } = useFocusQuery(getCatalogState);
  const action = useAction();
  const insets = useSafeAreaInsets();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [modeDraft, setMode] = useState<'one' | 'all' | null>(null);
  const [info, setInfo] = useState<CatalogItem | null>(null);
  const [section, setSection] = useState<string | null>(null);

  const run = action.run;
  const answer = useCallback(
    (item: CatalogItem, value: CatalogAnswer) =>
      run(async () => {
        const orphanPhotos = await answerCatalogItem(db, item, value);
        orphanPhotos.forEach(deletePhoto);
        await reload();
      }),
    [run, db, reload],
  );
  const toggle = useCallback((item: CatalogItem, status: Status) => void answer(item, status === 'have' ? 'no' : 'have'), [answer]);

  const sections = useMemo(
    () =>
      CATALOG_SECTIONS.filter((s) => section === null || s === section).map((title) => {
        const items = EQUIPMENT_CATALOG.filter((i) => i.section === title);
        const rows: PairRow[] = [];
        for (let i = 0; i < items.length; i += 2) rows.push({ key: items[i].key, items: items.slice(i, i + 2) });
        return { title, data: rows };
      }),
    [section],
  );

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;

  const status = (key: string): Status => (data.have.has(key) ? 'have' : data.declined.has(key) ? 'no' : 'unanswered');
  const total = EQUIPMENT_CATALOG.length;
  const unanswered = CATALOG_IN_ORDER.filter((i) => status(i.key) === 'unanswered');
  const current = unanswered.find((i) => !skipped.includes(i.key)) ?? null;
  const mode = modeDraft ?? (current ? 'one' : 'all');

  const header = (
    <View style={{ gap: 12 }}>
      <Row>
        <Chip label="One by one" selected={mode === 'one'} onPress={() => setMode('one')} />
        <Chip label="All machines" selected={mode === 'all'} onPress={() => setMode('all')} />
      </Row>
      <View style={{ gap: 6 }}>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' }}>
          <View style={{ height: 8, backgroundColor: colors.text, width: `${((total - unanswered.length) / total) * 100}%` }} />
        </View>
        <Small>
          {unanswered.length ? `${unanswered.length} left to answer.` : 'All answered.'} {data.have.size} in your gym.
        </Small>
      </View>
      {action.error ? <ErrorBox message={action.error} /> : null}
    </View>
  );

  if (mode === 'one') {
    return (
      <Screen
        footer={
          current ? (
            <>
              <Row>
                <Button title="Don’t have it" variant="secondary" style={{ flex: 1 }} onPress={() => void answer(current, 'no')} disabled={action.busy} />
                <Button title="I have it" icon="checkmark" style={{ flex: 1 }} onPress={() => void answer(current, 'have')} disabled={action.busy} />
              </Row>
              <Button title="Not sure, ask me later" variant="ghost" compact onPress={() => setSkipped((s) => [...s, current.key])} />
            </>
          ) : (
            <Button title="Start a workout" variant="work" icon="play" onPress={() => router.push('/start')} />
          )
        }
      >
        {header}
        {current ? (
          <View style={{ gap: 14 }}>
            <MachinePicture key={current.key} catalogKey={current.key} moving />
            <Display size={32}>{current.name}</Display>
            <Details item={current} />
          </View>
        ) : (
          <View style={{ gap: 8, paddingVertical: 16 }}>
            <Display size={30}>{unanswered.length ? 'That’s all for now' : 'Your gym is ready'}</Display>
            <Small>
              {unanswered.length
                ? `You left ${unanswered.length} for later. They are under “All machines”.`
                : 'Workouts are now built only from what you have. Change it any time under “All machines”.'}
            </Small>
          </View>
        )}
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <SectionList
        sections={sections}
        keyExtractor={(row) => row.key}
        initialNumToRender={4}
        windowSize={7}
        removeClippedSubviews
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 18 }}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            {header}
            <Text style={{ fontSize: 16, lineHeight: 22 }}>Tap a picture if your gym has it. Tap the name to see what it is.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label="Everything" selected={section === null} onPress={() => setSection(null)} />
              {CATALOG_SECTIONS.map((s) => (
                <Chip key={s} label={s} selected={section === s} onPress={() => setSection(section === s ? null : s)} />
              ))}
            </View>
          </View>
        }
        renderSectionHeader={({ section: s }) => <Display size={24}>{s.title}</Display>}
        renderItem={({ item: row }) => (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {row.items.map((item) => (
              <Tile key={item.key} item={item} status={status(item.key)} onToggle={toggle} onInfo={setInfo} />
            ))}
          </View>
        )}
        ListFooterComponent={
          <Button title="My machine is not here" icon="camera-outline" variant="secondary" onPress={() => router.push({ pathname: '/scan', params: { source: 'camera', mode: 'label' } })} />
        }
      />
      <Sheet
        visible={info !== null}
        title={info?.name ?? ''}
        onClose={() => setInfo(null)}
        footer={
          info ? (
            <Row>
              <Button
                title="Don’t have it"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  void answer(info, 'no');
                  setInfo(null);
                }}
              />
              <Button
                title="I have it"
                icon="checkmark"
                style={{ flex: 1 }}
                onPress={() => {
                  void answer(info, 'have');
                  setInfo(null);
                }}
              />
            </Row>
          ) : null
        }
      >
        {info ? (
          <>
            <MachinePicture catalogKey={info.key} moving />
            <Details item={info} />
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
