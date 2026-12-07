import { Pressable, View } from 'react-native';
import { getCatalogItem } from '../domain/catalog';
import { openExternal } from '../lib/links';
import { Card, Row, Screen, SectionTitle, Small, Title } from '../ui/components';
import { MachinePicture } from '../ui/MachinePicture';
import { MACHINE_IMAGES } from '../ui/machineImages';
import { colors } from '../ui/theme';

const entries = Object.entries(MACHINE_IMAGES).sort(([a], [b]) =>
  (getCatalogItem(a)?.name ?? a).localeCompare(getCatalogItem(b)?.name ?? b),
);
const photos = entries.filter(([, image]) => image.kind === 'photo' && image.credit);
const drawings = entries.filter(([, image]) => image.kind === 'drawing');

export default function CreditsScreen() {
  return (
    <Screen>
      <Card>
        <Title>Line drawings</Title>
        <Small>
          {drawings.length} machine drawings from Everkinetic (everkinetic.com) by Greg Priday, licensed CC BY-SA 4.0.
          Changes: cropped, padded, resized and made greyscale.
        </Small>
        <Pressable accessibilityRole="link" onPress={() => openExternal('https://creativecommons.org/licenses/by-sa/4.0/')}>
          <Small color={colors.info}>CC BY-SA 4.0 license</Small>
        </Pressable>
      </Card>

      <SectionTitle title={`Photos (${photos.length})`} />
      <Small color={colors.textFaint}>
        Openly licensed photos from Wikimedia Commons and Openverse, cropped and resized for the app. Tap one to open its source
        page.
      </Small>
      {photos.map(([key, image]) => {
        const credit = image.credit!;
        return (
          <Card key={key} onPress={() => openExternal(credit.sourceUrl)} style={{ paddingVertical: 10 }}>
            <Row style={{ alignItems: 'flex-start' }}>
              <MachinePicture catalogKey={key} width={64} />
              <View style={{ flex: 1, gap: 2 }}>
                <Title>{getCatalogItem(key)?.name ?? key}</Title>
                <Small>
                  {credit.title ? `“${credit.title}” by ` : 'By '}
                  {credit.creator}
                </Small>
                <Small color={colors.textFaint}>{credit.license}</Small>
              </View>
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
