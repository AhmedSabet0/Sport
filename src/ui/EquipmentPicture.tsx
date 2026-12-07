import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { EquipmentCategory } from '../domain/types';
import { equipmentPicture } from './illustrations/equipment';
import { colors, radius } from './theme';

/** Placard-style drawing of a machine (person using it, target muscle in green). */
export function EquipmentPicture({
  catalogKey,
  category,
  height = 150,
  width,
  style,
}: {
  catalogKey?: string | null;
  category?: EquipmentCategory;
  height?: number;
  width?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const xml = equipmentPicture(catalogKey, category);
  if (!xml) return null;
  return (
    <View
      style={[
        { backgroundColor: colors.bg, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
        width ? { width } : { alignSelf: 'stretch' },
        { height },
        style,
      ]}
    >
      <SvgXml xml={xml} width={width ?? '100%'} height={height} />
    </View>
  );
}
