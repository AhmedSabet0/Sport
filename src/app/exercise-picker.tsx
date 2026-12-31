import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createExercise, listExercises } from '../db/equipment';
import { addExerciseToSession } from '../db/sessions';
import { MUSCLES, labelize, type Muscle } from '../domain/types';
import { useAction, useFocusQuery } from '../lib/hooks';
import { Button, Card, Chip, ChipGroup, ErrorBox, Field, Loading, Screen, Small, Title } from '../ui/components';
import { Target } from '../ui/HowTo';
import { ExercisePicture } from '../ui/Pictures';
import { Text } from '../ui/Text';
import { colors, radius } from '../ui/theme';

const DEFAULT_TARGET = { targetSets: 3, targetRepMin: 8, targetRepMax: 12, restSeconds: 90 };

export default function ExercisePickerScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { data, error, reload, db } = useFocusQuery((d) => listExercises(d));
  const action = useAction();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [newMuscle, setNewMuscle] = useState<Muscle>('chest');

  const id = Number(sessionId);
  if (!Number.isInteger(id)) return <Screen><ErrorBox message="Missing workout." /></Screen>;

  const add = (exerciseId: number) =>
    action.run(async () => {
      await addExerciseToSession(db, id, { exerciseId, ...DEFAULT_TARGET });
      router.back();
    });

  const createAndAdd = () =>
    action.run(async () => {
      const exerciseId = await createExercise(db, { name: query, primaryMuscle: newMuscle, equipmentId: null });
      await addExerciseToSession(db, id, { exerciseId, ...DEFAULT_TARGET });
      router.back();
    });

  const all = data ?? [];
  const present = MUSCLES.filter((m) => all.some((e) => e.primaryMuscle === m));
  const q = query.trim().toLowerCase();
  const filtered = all.filter(
    (e) =>
      (!muscle || e.primaryMuscle === muscle) &&
      (!q || e.name.toLowerCase().includes(q) || (e.equipmentName ?? '').toLowerCase().includes(q) || e.primaryMuscle.includes(q)),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ padding: 16, paddingBottom: 10, gap: 10 }}>
        <Field placeholder="Search exercises or machines" value={query} onChangeText={setQuery} autoCorrect={false} accessibilityLabel="Search exercises or machines" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          <Chip label="All" selected={muscle === null} onPress={() => setMuscle(null)} />
          {present.map((m) => (
            <Chip key={m} label={labelize(m)} selected={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} />
          ))}
        </ScrollView>
        {error ? <ErrorBox message={error} onRetry={reload} /> : null}
        {action.error ? <ErrorBox message={action.error} /> : null}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(e) => String(e.id)}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24, gap: 10 }}
        ListEmptyComponent={data ? <Small>No match in your gym.</Small> : <Loading />}
        renderItem={({ item: e }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add ${e.name}`}
            disabled={action.busy}
            onPress={() => void add(e.id)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              padding: 10,
              borderRadius: radius.lg,
              backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
            })}
          >
            <ExercisePicture name={e.name} muscle={e.primaryMuscle} size={76} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 17, fontWeight: '600', lineHeight: 21 }}>{e.name}</Text>
              <Small>{e.equipmentName ?? 'No equipment'}</Small>
              <Target name={e.name} muscle={e.primaryMuscle} />
            </View>
          </Pressable>
        )}
        ListFooterComponent={
          q ? (
            <Card style={{ marginTop: 10, gap: 12 }}>
              <Title>Add “{query.trim()}” as a new exercise</Title>
              <Small>Which muscle does it train most?</Small>
              <ChipGroup options={MUSCLES} value={newMuscle} onChange={setNewMuscle} />
              <Button title="Create and add" variant="secondary" onPress={createAndAdd} loading={action.busy} />
            </Card>
          ) : undefined
        }
      />
    </View>
  );
}
