import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { createExercise, listExercises } from '../db/equipment';
import { addExerciseToSession } from '../db/sessions';
import { MUSCLES, labelize, type Muscle } from '../domain/types';
import { useAction, useFocusQuery } from '../lib/hooks';
import { Button, Card, ChipGroup, ErrorBox, Field, Loading, Screen, SectionTitle, Small, Title } from '../ui/components';

const DEFAULT_TARGET = { targetSets: 3, targetRepMin: 8, targetRepMax: 12, restSeconds: 90 };

export default function ExercisePickerScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { data, error, reload, db } = useFocusQuery((d) => listExercises(d));
  const action = useAction();
  const [query, setQuery] = useState('');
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
      if (!query.trim()) throw new Error('Type the exercise name in the search box first.');
      const exerciseId = await createExercise(db, { name: query, primaryMuscle: newMuscle, equipmentId: null });
      await addExerciseToSession(db, id, { exerciseId, ...DEFAULT_TARGET });
      router.back();
    });

  const q = query.trim().toLowerCase();
  const filtered = (data ?? []).filter(
    (e) => !q || e.name.toLowerCase().includes(q) || (e.equipmentName ?? '').toLowerCase().includes(q) || e.primaryMuscle.includes(q),
  );

  return (
    <Screen>
      <Field placeholder="Search exercises, equipment or muscle" value={query} onChangeText={setQuery} autoFocus />
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {action.error ? <ErrorBox message={action.error} /> : null}
      {!data && !error ? <Loading /> : null}

      {filtered.map((e) => (
        <Card key={e.id} onPress={() => void add(e.id)} style={{ paddingVertical: 12 }}>
          <Title>{e.name}</Title>
          <Small>
            {labelize(e.primaryMuscle)} · {e.equipmentName ?? 'Bodyweight / no equipment'}
          </Small>
        </Card>
      ))}
      {data && filtered.length === 0 ? <Small>No match in your gym.</Small> : null}

      <SectionTitle title="Create a new exercise" />
      <Small>Uses the name typed in the search box{query.trim() ? `: “${query.trim()}”` : ''}.</Small>
      <ChipGroup options={MUSCLES} value={newMuscle} onChange={setNewMuscle} />
      <Button title="Create and add" icon="add" variant="secondary" onPress={createAndAdd} loading={action.busy} />
    </Screen>
  );
}
