import { Image, type ImageStyle, type StyleProp } from 'react-native';
import type { EquipmentCategory } from '../domain/types';
import { EquipmentPicture } from './EquipmentPicture';
import { MACHINE_IMAGES } from './machineImages';
import { radius } from './theme';

export function hasMachineImage(catalogKey: string | null | undefined): boolean {
  return !!catalogKey && !!MACHINE_IMAGES[catalogKey];
}

/**
 * Picture of a machine, bundled in the app: the AI picture or line drawing from assets/machines,
 * falling back to the built-in pictogram.
 */
export function MachinePicture({
  catalogKey,
  category,
  height = 220,
  width,
  style,
}: {
  catalogKey?: string | null;
  category?: EquipmentCategory;
  height?: number;
  width?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const image = catalogKey ? MACHINE_IMAGES[catalogKey] : undefined;
  if (image) {
    return (
      <Image
        source={image.source}
        resizeMode="contain"
        style={[
          { height, borderRadius: radius.md, backgroundColor: '#FFFFFF' },
          width ? { width } : { width: '100%' },
          style,
        ]}
      />
    );
  }
  return <EquipmentPicture catalogKey={catalogKey} category={category} height={height} width={width} />;
}
