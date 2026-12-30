import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, TextInput, View } from 'react-native';
import type { ScanMode } from '../ai/prompts';
import type { EquipmentScan } from '../ai/schemas';
import { scanEquipmentPhoto } from '../ai/services';
import { getCatalogState } from '../db/catalog';
import { createManyEquipment } from '../db/equipment';
import { getCatalogItem } from '../domain/catalog';
import { labelize } from '../domain/types';
import { loadAiContext } from '../lib/ai';
import { errorMessage } from '../lib/errors';
import { useDb, useFocusQuery } from '../lib/hooks';
import {
  persistPhoto,
  pickPhoto,
  preparePhoto,
  type PhotoSource,
  type PickedPhoto,
  type PreparedPhoto,
} from '../lib/images';
import { Body, Button, Card, ErrorBox, Field, Loading, Row, Screen, Small } from '../ui/components';
import { Text } from '../ui/Text';
import { colors, radius } from '../ui/theme';

type Stage = 'idle' | 'analyzing' | 'review' | 'saving';

export default function ScanScreen() {
  const params = useLocalSearchParams<{ source?: string; mode?: string }>();
  const source = params.source;
  const mode: ScanMode = params.mode === 'label' ? 'label' : 'machine';
  const db = useDb();
  const catalogState = useFocusQuery(getCatalogState).data;
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [stage, setStage] = useState<Stage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<(EquipmentScan & { model: string }) | null>(null);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [names, setNames] = useState<string[]>([]);
  const [hint, setHint] = useState('');
  const started = useRef(false);

  const analyze = async (target: PreparedPhoto) => {
    setStage('analyzing');
    setError(null);
    try {
      const ctx = await loadAiContext(db);
      const result = await scanEquipmentPhoto(ctx, target.base64, { hint, mode });
      setScan(result);
      setSelected(result.items.map((i) => i.confidence >= 0.35));
      setNames(result.items.map((i) => i.name));
      setStage('review');
    } catch (e) {
      setError(errorMessage(e));
      setStage('idle');
    }
  };

  const handlePicked = async (picked: PickedPhoto | null) => {
    setError(null);
    if (!picked) {
      if (!photo) router.back();
      return;
    }
    setStage('analyzing');
    const prepared = await preparePhoto(picked);
    setPhoto(prepared);
    setScan(null);
    await analyze(prepared);
  };

  const handleFailure = (e: unknown) => {
    setError(errorMessage(e));
    setStage('idle');
  };

  const pickAndAnalyze = (from: PhotoSource) => {
    pickPhoto(from).then(handlePicked).catch(handleFailure);
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Open the camera/gallery straight away when arriving from the Gym tab.
    if (source === 'camera' || source === 'library') pickPhoto(source).then(handlePicked).catch(handleFailure);
    // Runs once on open; the picker must not re-open on re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    if (!scan || !photo) return;
    const chosen = scan.items.map((item, i) => ({ item, i })).filter(({ i }) => selected[i]);
    if (chosen.length === 0) {
      setError('Select at least one item to save.');
      return;
    }
    setStage('saving');
    setError(null);
    try {
      const photoUri = persistPhoto(photo.uri);
      await createManyEquipment(
        db,
        chosen.map(({ item, i }) => ({
          name: names[i]?.trim() || item.name,
          category: item.category,
          muscles: item.primary_muscles,
          notes: item.description || null,
          photoUri,
          source: 'ai' as const,
          catalogKey: item.catalog_key,
          exercises: item.exercises.map((e) => ({
            name: e.name,
            primaryMuscle: e.primary_muscle,
            secondaryMuscles: e.secondary_muscles,
            isCompound: e.is_compound,
          })),
        })),
      );
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      setStage('review');
    }
  };

  const selectedCount = selected.filter(Boolean).length;

  return (
    <Screen
      footer={
        stage === 'review' && scan && scan.items.length > 0 ? (
          <Button title={`Save ${selectedCount} item${selectedCount === 1 ? '' : 's'}`} icon="checkmark" onPress={save} />
        ) : stage === 'saving' ? (
          <Button title="Saving" onPress={() => {}} loading />
        ) : null
      }
    >
      <Stack.Screen options={{ title: mode === 'label' ? 'Scan machine label' : 'Scan equipment' }} />
      {!photo && stage === 'idle' ? (
        <Card>
          <Small>
            {mode === 'label'
              ? 'Photograph the sticker, brand plate or instruction placard on the machine. The AI reads it and adds the machine to your gym.'
              : 'Photograph a machine or an area of the gym. The AI lists every piece of equipment it sees.'}
          </Small>
        </Card>
      ) : null}
      {photo ? (
        <Image source={{ uri: photo.uri }} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg }} resizeMode="cover" />
      ) : null}

      {stage === 'analyzing' ? <Loading label="Looking at your photo" /> : null}
      {error ? <ErrorBox message={error} /> : null}

      {stage !== 'analyzing' && stage !== 'saving' ? (
        <Row>
          <Button title="Camera" icon="camera" variant="secondary" style={{ flex: 1 }} onPress={() => pickAndAnalyze('camera')} />
          <Button title="Gallery" icon="images" variant="secondary" style={{ flex: 1 }} onPress={() => pickAndAnalyze('library')} />
        </Row>
      ) : null}

      {photo && stage !== 'analyzing' && stage !== 'saving' ? (
        <Card>
          <Field
            label="Hint for the AI (optional)"
            placeholder={mode === 'label' ? 'e.g. the machine is in the leg area' : 'e.g. it is a hack squat, not a leg press'}
            value={hint}
            onChangeText={setHint}
          />
          <Button title="Analyze again" icon="refresh" variant="ghost" onPress={() => analyze(photo)} />
        </Card>
      ) : null}

      {scan && stage !== 'analyzing' ? (
        <>
          {scan.notes ? <Body dim>{scan.notes}</Body> : null}
          {scan.items.length === 0 ? <Body>No equipment recognized. Try a closer, well-lit photo.</Body> : null}
          {scan.items.map((item, i) => (
            <Card key={`${item.name}-${i}`} style={{ borderWidth: 2, borderColor: selected[i] ? colors.good : colors.surface }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !!selected[i] }}
                  onPress={() => setSelected((s) => s.map((v, j) => (j === i ? !v : v)))}
                  hitSlop={8}
                >
                  <Ionicons
                    name={selected[i] ? 'checkbox' : 'square-outline'}
                    size={26}
                    color={selected[i] ? colors.good : colors.textFaint}
                  />
                </Pressable>
                <View style={{ flex: 1, gap: 6 }}>
                  <TextInput
                    value={names[i] ?? ''}
                    onChangeText={(t) => setNames((n) => n.map((v, j) => (j === i ? t : v)))}
                    style={{ color: colors.text, fontSize: 17, fontWeight: '700', padding: 0 }}
                  />
                  {item.catalog_key ? (
                    <Small color={colors.info}>
                      {catalogState?.have.has(item.catalog_key)
                        ? `Already in your gym as “${getCatalogItem(item.catalog_key)?.name}”. New exercises will be added to it.`
                        : `Matches “${getCatalogItem(item.catalog_key)?.name}” in the checklist`}
                    </Small>
                  ) : null}
                  <Small>
                    {labelize(item.category)}, {Math.round(item.confidence * 100)}% sure
                    {item.primary_muscles.length ? `. Trains ${item.primary_muscles.map((m) => labelize(m).toLowerCase()).join(', ')}` : ''}
                  </Small>
                  {item.description ? <Small color={colors.textFaint}>{item.description}</Small> : null}
                  {item.exercises.length ? (
                    <Text style={{ color: colors.textDim, fontSize: 13 }}>
                      Exercises: {item.exercises.map((e) => e.name).join(', ')}
                    </Text>
                  ) : null}
                </View>
              </Row>
            </Card>
          ))}
          <Small color={colors.textFaint}>Recognized by {scan.model}</Small>
        </>
      ) : null}
    </Screen>
  );
}
