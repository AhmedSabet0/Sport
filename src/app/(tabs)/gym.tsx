import { router } from 'expo-router';
import { Image, Text, View } from 'react-native';
import { getCatalogState } from '../../db/catalog';
import type { Db } from '../../db/db';
import { listEquipment } from '../../db/equipment';
import { EQUIPMENT_CATALOG } from '../../domain/catalog';
import { labelize } from '../../domain/types';
import { useFocusQuery } from '../../lib/hooks';
import { Button, Card, EmptyState, ErrorBox, Loading, Row, Screen, SectionTitle, Small, Title } from '../../ui/components';
import { colors, radius } from '../../ui/theme';

async function loadGym(db: Db) {
  const [equipment, catalog] = await Promise.all([listEquipment(db), getCatalogState(db)]);
  const answered = EQUIPMENT_CATALOG.filter((i) => catalog.have.has(i.key) || catalog.declined.has(i.key)).length;
  return { equipment, answered, total: EQUIPMENT_CATALOG.length };
}

export default function GymScreen() {
  const { data, error, loading, reload } = useFocusQuery(loadGym);

  if (!data) return <Screen bottomInset={false}>{error ? <ErrorBox message={error} onRetry={reload} /> : <Loading />}</Screen>;
  const { equipment, answered, total } = data;
  const left = total - answered;

  const scan = (source: 'camera' | 'library', mode: 'machine' | 'label') => router.push({ pathname: '/scan', params: { source, mode } });

  return (
    <Screen bottomInset={false} refreshing={loading} onRefresh={reload}>
      <Card style={{ borderColor: left > 0 ? colors.primary : colors.border }}>
        <Title>Gym checklist</Title>
        <Small>
          I show you common machines one by one — you just answer “I have it” or “Don’t have”. No photos needed.
        </Small>
        <Small color={colors.textFaint}>
          {answered} of {total} answered
        </Small>
        <Button
          title={answered === 0 ? 'Start the checklist' : left > 0 ? `Continue (${left} left)` : 'Review answers'}
          icon="list"
          variant={left > 0 ? 'primary' : 'secondary'}
          onPress={() => router.push('/catalog')}
        />
      </Card>

      <Card>
        <Title>Machine not in the list?</Title>
        <Small>Photograph the sticker or instruction placard on it, or the machine itself. The AI adds it to your gym.</Small>
        <Row>
          <Button title="Label" icon="pricetag-outline" style={{ flex: 1 }} variant="secondary" onPress={() => scan('camera', 'label')} />
          <Button title="Machine" icon="camera-outline" style={{ flex: 1 }} variant="secondary" onPress={() => scan('camera', 'machine')} />
        </Row>
        <Row>
          <Button title="From gallery" icon="images-outline" variant="ghost" style={{ flex: 1 }} onPress={() => scan('library', 'label')} />
          <Button title="Type it in" icon="create-outline" variant="ghost" style={{ flex: 1 }} onPress={() => router.push('/equipment/new')} />
        </Row>
      </Card>

      <SectionTitle title={`My equipment (${equipment.length})`} />
      {equipment.length === 0 ? (
        <EmptyState icon="barbell-outline" title="No equipment yet" body="Run the checklist above — it takes about two minutes." />
      ) : null}
      {equipment.map((e) => (
        <Card key={e.id} onPress={() => router.push(`/equipment/${e.id}`)} style={{ paddingVertical: 12 }}>
          <Row style={{ alignItems: 'flex-start' }}>
            {e.photoUri ? (
              <Image source={{ uri: e.photoUri }} style={{ width: 56, height: 56, borderRadius: radius.md }} />
            ) : (
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 24 }}>🏋️</Text>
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
