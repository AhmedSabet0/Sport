import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Text, View } from 'react-native';
import type { Db } from '../../db/db';
import {
  createEquipment,
  createExercise,
  deleteEquipment,
  getEquipment,
  isPhotoInUse,
  listExercises,
  setExerciseArchived,
  updateEquipment,
} from '../../db/equipment';
import { EQUIPMENT_CATEGORIES, MUSCLES, labelize, type EquipmentCategory, type Muscle } from '../../domain/types';
import { useAction, useDb, useFocusQuery } from '../../lib/hooks';
import { deletePhoto } from '../../lib/images';
import { exerciseImageQuery, machineImageQuery, openHowToVideo, openImageSearch } from '../../lib/links';
import { MachinePicture } from '../../ui/MachinePicture';
import {
  Button,
  Card,
  ChipGroup,
  ErrorBox,
  Field,
  IconButton,
  Loading,
  MultiChipGroup,
  Row,
  Screen,
  SectionTitle,
  Small,
  Title,
} from '../../ui/components';
import { colors, radius } from '../../ui/theme';

function NewEquipmentForm() {
  const db = useDb();
  const action = useAction();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<EquipmentCategory>('machine');
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [exercisesText, setExercisesText] = useState('');

  const save = () =>
    action.run(async () => {
      if (!name.trim()) throw new Error('Give the equipment a name.');
      const primary = muscles[0] ?? 'other';
      await createEquipment(db, {
        name,
        category,
        muscles,
        source: 'manual',
        exercises: exercisesText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => ({ name: line, primaryMuscle: primary })),
      });
      router.back();
    });

  return (
    <Screen footer={<Button title="Save equipment" icon="checkmark" onPress={save} loading={action.busy} />}>
      <Stack.Screen options={{ title: 'Add equipment' }} />
      <Field label="Name" placeholder="e.g. Chest Press Machine" value={name} onChangeText={setName} autoFocus />
      <Small>Category</Small>
      <ChipGroup options={EQUIPMENT_CATEGORIES} value={category} onChange={setCategory} />
      <Small>Muscles worked (first one is used for the exercises below)</Small>
      <MultiChipGroup options={MUSCLES} values={muscles} onChange={setMuscles} />
      <Field
        label="Exercises (one per line)"
        placeholder={'Machine Chest Press\nIncline Machine Press'}
        value={exercisesText}
        onChangeText={setExercisesText}
        multiline
        style={{ minHeight: 100, textAlignVertical: 'top' }}
      />
      {action.error ? <ErrorBox message={action.error} /> : null}
    </Screen>
  );
}

async function loadDetail(db: Db, id: number) {
  const [equipment, exercises] = await Promise.all([getEquipment(db, id), listExercises(db, { equipmentId: id })]);
  return { equipment, exercises };
}

function EquipmentDetail({ id }: { id: number }) {
  const { data, error, reload, db } = useFocusQuery((d) => loadDetail(d, id));
  const action = useAction();
  const [draft, setDraft] = useState<{ name?: string; category?: EquipmentCategory; muscles?: Muscle[] }>({});
  const [newExercise, setNewExercise] = useState('');
  const [newMuscleDraft, setNewMuscle] = useState<Muscle | null>(null);

  if (error) return <Screen><ErrorBox message={error} onRetry={reload} /></Screen>;
  if (!data) return <Screen><Loading /></Screen>;
  const equipment = data.equipment;
  if (!equipment) return <Screen><ErrorBox message="This equipment no longer exists." /></Screen>;

  const name = draft.name ?? equipment.name;
  const category = draft.category ?? equipment.category;
  const muscles = draft.muscles ?? equipment.muscles;
  const newMuscle = newMuscleDraft ?? equipment.muscles[0] ?? 'other';
  const setName = (value: string) => setDraft((d) => ({ ...d, name: value }));
  const setCategory = (value: EquipmentCategory) => setDraft((d) => ({ ...d, category: value }));
  const setMuscles = (value: Muscle[]) => setDraft((d) => ({ ...d, muscles: value }));

  const dirty = name !== equipment.name || category !== equipment.category || muscles.join() !== equipment.muscles.join();

  const saveChanges = () =>
    action.run(async () => {
      await updateEquipment(db, id, { name, category, muscles });
      setDraft({});
      await reload();
    });

  const addExercise = () =>
    action.run(async () => {
      if (!newExercise.trim()) throw new Error('Type an exercise name first.');
      await createExercise(db, { name: newExercise, primaryMuscle: newMuscle, equipmentId: id });
      setNewExercise('');
      await reload();
    });

  const removeExercise = (exerciseId: number, exerciseName: string) =>
    Alert.alert('Remove exercise?', `${exerciseName} will no longer be used in new plans. Your logged history stays.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            await setExerciseArchived(db, exerciseId, true);
            await reload();
          }),
      },
    ]);

  const remove = () =>
    Alert.alert('Delete equipment?', 'Its exercises are hidden from new plans; your workout history is kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void action.run(async () => {
            const photo = await deleteEquipment(db, id);
            if (photo && !(await isPhotoInUse(db, photo))) deletePhoto(photo);
            router.back();
          }),
      },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: equipment.name }} />
      {equipment.photoUri ? (
        <Image source={{ uri: equipment.photoUri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg }} />
      ) : (
        <MachinePicture catalogKey={equipment.catalogKey} name={equipment.name} />
      )}
      <Button
        title="More pictures (web)"
        icon="images-outline"
        variant="ghost"
        compact
        onPress={() => openImageSearch(machineImageQuery(equipment.name))}
      />
      {equipment.notes ? <Small>{equipment.notes}</Small> : null}

      <Field label="Name" value={name} onChangeText={setName} />
      <Small>Category</Small>
      <ChipGroup options={EQUIPMENT_CATEGORIES} value={category} onChange={setCategory} />
      <Small>Muscles</Small>
      <MultiChipGroup options={MUSCLES} values={muscles} onChange={setMuscles} />
      {dirty ? <Button title="Save changes" icon="save-outline" onPress={saveChanges} loading={action.busy} /> : null}

      <SectionTitle title={`Exercises (${data.exercises.length})`} />
      {data.exercises.map((e) => (
        <Card key={e.id} style={{ paddingVertical: 12 }}>
          <Row>
            <View style={{ flex: 1 }}>
              <Title>{e.name}</Title>
              <Small>
                {labelize(e.primaryMuscle)}
                {e.secondaryMuscles.length ? ` + ${e.secondaryMuscles.map(labelize).join(', ')}` : ''}
                {e.isCompound ? ' · compound' : ''}
              </Small>
            </View>
            <IconButton icon="images-outline" accessibilityLabel={`Pictures of ${e.name}`} onPress={() => openImageSearch(exerciseImageQuery(e.name))} />
            <IconButton icon="logo-youtube" accessibilityLabel={`How to do ${e.name}`} onPress={() => openHowToVideo(e.name)} />
            <IconButton icon="stats-chart" accessibilityLabel={`Progress for ${e.name}`} onPress={() => router.push(`/exercise/${e.id}`)} />
            <IconButton icon="trash-outline" color={colors.danger} accessibilityLabel={`Remove ${e.name}`} onPress={() => removeExercise(e.id, e.name)} />
          </Row>
        </Card>
      ))}

      <Card>
        <Title>Add an exercise</Title>
        <Field placeholder="Exercise name" value={newExercise} onChangeText={setNewExercise} />
        <Text style={{ color: colors.textDim, fontSize: 13 }}>Main muscle</Text>
        <ChipGroup options={MUSCLES} value={newMuscle} onChange={setNewMuscle} />
        <Button title="Add exercise" icon="add" variant="secondary" onPress={addExercise} />
      </Card>

      {action.error ? <ErrorBox message={action.error} /> : null}
      <Button title="Delete equipment" icon="trash" variant="danger" onPress={remove} />
    </Screen>
  );
}

export default function EquipmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === 'new') return <NewEquipmentForm />;
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) return <Screen><ErrorBox message="Unknown equipment." /></Screen>;
  return <EquipmentDetail id={numericId} />;
}
