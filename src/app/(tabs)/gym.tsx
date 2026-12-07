import { router } from 'expo-router';
import { Image, Text, View } from 'react-native';
import { createEquipment, listEquipment } from '../../db/equipment';
import { EQUIPMENT_PRESETS } from '../../domain/presets';
import { labelize } from '../../domain/types';
import { useAction, useFocusQuery } from '../../lib/hooks';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorBox,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Small,
  Title,
} from '../../ui/components';
import { colors, radius } from '../../ui/theme';

export default function GymScreen() {
  const { data, error, loading, reload, db } = useFocusQuery(listEquipment);
  const action = useAction();
  const equipment = data ?? [];
  const existing = new Set(equipment.map((e) => e.name.toLowerCase()));
  const presets = EQUIPMENT_PRESETS.filter((p) => !existing.has(p.name.toLowerCase()));

  const addPreset = (key: string) =>
    action.run(async () => {
      const preset = EQUIPMENT_PRESETS.find((p) => p.key === key);
      if (!preset) return;
      await createEquipment(db, {
        name: preset.name,
        category: preset.category,
        muscles: preset.muscles,
        source: 'preset',
        exercises: preset.exercises,
      });
      await reload();
    });

  return (
    <Screen bottomInset={false} refreshing={loading && !!data} onRefresh={reload}>
      <Card>
        <Title>Teach the AI your gym</Title>
        <Small>
          Photograph each machine or area. The AI identifies the equipment and the exercises you can do with it. Plans
          only use what is in this list.
        </Small>
        <Row>
          <Button
            title="Camera"
            icon="camera"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/scan', params: { source: 'camera' } })}
          />
          <Button
            title="Gallery"
            icon="images"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/scan', params: { source: 'library' } })}
          />
        </Row>
        <Button title="Add manually" icon="create-outline" variant="ghost" onPress={() => router.push('/equipment/new')} />
      </Card>

      {presets.length ? (
        <>
          <SectionTitle title="Quick add" />
          <Small>Common basics, no photo needed. Tap to add with typical exercises.</Small>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {presets.map((p) => (
              <Chip key={p.key} label={`+ ${p.name}`} onPress={() => addPreset(p.key)} />
            ))}
          </View>
        </>
      ) : null}
      {action.error ? <ErrorBox message={action.error} /> : null}

      <SectionTitle title={`Equipment (${equipment.length})`} />
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data && equipment.length === 0 ? (
        <EmptyState icon="barbell-outline" title="No equipment yet" body="Scan your gym or use Quick add to get started." />
      ) : null}
      {equipment.map((e) => (
        <Card key={e.id} onPress={() => router.push(`/equipment/${e.id}`)}>
          <Row style={{ alignItems: 'flex-start' }}>
            {e.photoUri ? (
              <Image source={{ uri: e.photoUri }} style={{ width: 64, height: 64, borderRadius: radius.md }} />
            ) : (
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 26 }}>🏋️</Text>
              </View>
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Title>{e.name}</Title>
              <Small>
                {labelize(e.category)} · {e.exerciseCount} exercise{e.exerciseCount === 1 ? '' : 's'}
              </Small>
              {e.muscles.length ? <Small color={colors.textFaint}>{e.muscles.map(labelize).join(', ')}</Small> : null}
            </View>
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
