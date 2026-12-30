import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { getCatalogState } from '../../db/catalog';
import type { Db } from '../../db/db';
import { listEquipment } from '../../db/equipment';
import { EQUIPMENT_CATALOG } from '../../domain/catalog';
import type { EquipmentCategory } from '../../domain/types';
import { useFocusQuery } from '../../lib/hooks';
import { Button, Chip, EmptyState, ErrorBox, Field, Group, ListRow, Loading, Screen, Small } from '../../ui/components';
import { MachinePicture } from '../../ui/Pictures';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { colors } from '../../ui/theme';

async function loadGym(db: Db) {
  const [equipment, catalog] = await Promise.all([listEquipment(db), getCatalogState(db)]);
  const answered = EQUIPMENT_CATALOG.filter((i) => catalog.have.has(i.key) || catalog.declined.has(i.key)).length;
  return { equipment, answered, total: EQUIPMENT_CATALOG.length };
}

const FILTERS: { key: string; label: string; categories: EquipmentCategory[] }[] = [
  { key: 'machines', label: 'Machines', categories: ['machine'] },
  { key: 'cables', label: 'Cables', categories: ['cable'] },
  { key: 'free', label: 'Free weights', categories: ['free_weight', 'bench', 'rack'] },
  { key: 'bodyweight', label: 'Bodyweight', categories: ['bodyweight'] },
  { key: 'cardio', label: 'Cardio', categories: ['cardio'] },
  { key: 'other', label: 'Other', categories: ['accessory', 'other'] },
];

export default function GymScreen() {
  const { data, error, loading, reload } = useFocusQuery(loadGym);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { equipment, answered, total } = data;
  const left = total - answered;

  const present = FILTERS.filter((f) => equipment.some((e) => f.categories.includes(e.category)));
  const categories = FILTERS.find((f) => f.key === filter)?.categories;
  const q = query.trim().toLowerCase();
  const shown = equipment
    .filter((e) => (!categories || categories.includes(e.category)) && (!q || e.name.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));

  const scan = (source: 'camera' | 'library', mode: 'machine' | 'label') => {
    setAdding(false);
    router.push({ pathname: '/scan', params: { source, mode } });
  };

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      <Group>
        <ListRow
          first
          left={<Ionicons name="checkbox-outline" size={22} color={left ? colors.work : colors.good} />}
          title={left ? 'Choose the machines in your gym' : 'Machines in your gym'}
          detail={left ? `${left} of ${total} not answered yet` : 'All answered. You can change it any time.'}
          onPress={() => router.push('/catalog')}
        />
        <ListRow
          left={<Ionicons name="camera-outline" size={22} color={colors.textDim} />}
          title="Add a machine that is not in the list"
          detail="From a photo of it or of its label"
          onPress={() => setAdding(true)}
        />
      </Group>

      {equipment.length > 6 ? (
        <>
          <Field placeholder="Search your equipment" value={query} onChangeText={setQuery} autoCorrect={false} accessibilityLabel="Search your equipment" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label={`All ${equipment.length}`} selected={filter === null} onPress={() => setFilter(null)} />
            {present.map((f) => (
              <Chip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(filter === f.key ? null : f.key)} />
            ))}
          </ScrollView>
        </>
      ) : null}

      {equipment.length === 0 ? (
        <EmptyState icon="barbell-outline" title="Your gym is empty" body="Tick the machines you have. Every workout is then built only from those." />
      ) : null}
      {equipment.length > 0 && shown.length === 0 ? <Small>Nothing matches.</Small> : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 }}>
        {shown.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={e.name}
            onPress={() => router.push(`/equipment/${e.id}`)}
            style={({ pressed }) => ({ width: '48.5%', gap: 8, opacity: pressed ? 0.7 : 1 })}
          >
            <MachinePicture catalogKey={e.catalogKey} photoUri={e.photoUri} muscle={e.muscles[0]} />
            <View>
              <Text style={{ fontSize: 16, fontWeight: '600', lineHeight: 20 }}>{e.name}</Text>
              <Small>{e.exerciseCount === 1 ? '1 exercise' : `${e.exerciseCount} exercises`}</Small>
            </View>
          </Pressable>
        ))}
      </View>

      <Sheet visible={adding} title="Add a machine" onClose={() => setAdding(false)}>
        <Small>The AI reads the photo, names the machine and adds its exercises. The label with the drawing works best.</Small>
        <Button title="Photograph the label" icon="pricetag-outline" onPress={() => scan('camera', 'label')} />
        <Button title="Photograph the machine" icon="camera-outline" variant="secondary" onPress={() => scan('camera', 'machine')} />
        <Button title="Choose a photo" icon="images-outline" variant="secondary" onPress={() => scan('library', 'label')} />
        <Button
          title="Type it in"
          icon="create-outline"
          variant="ghost"
          onPress={() => {
            setAdding(false);
            router.push('/equipment/new');
          }}
        />
      </Sheet>
    </Screen>
  );
}
