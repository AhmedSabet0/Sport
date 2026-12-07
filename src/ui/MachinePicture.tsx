import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { machineImageQuery, openExternal, openImageSearch } from '../lib/links';
import { MACHINE_IMAGES, type MachineImage } from './machineImages';
import { colors, radius } from './theme';

export function machineImage(catalogKey: string | null | undefined): MachineImage | undefined {
  return catalogKey ? MACHINE_IMAGES[catalogKey] : undefined;
}

export function hasMachineImage(catalogKey: string | null | undefined): boolean {
  return !!machineImage(catalogKey);
}

/**
 * Picture of a machine, bundled in the app: a web photo, an AI picture or a line drawing from
 * assets/machines. Machines without one get a plain box, never a look-alike; when `name` is given
 * the box opens photos of it on the web.
 * With `width` it is a fixed-size thumbnail; without it, it fills the width at 4:3.
 */
export function MachinePicture({
  catalogKey,
  name,
  width,
  height,
  showCredit,
  style,
}: {
  catalogKey?: string | null;
  name?: string;
  width?: number;
  height?: number;
  showCredit?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const image = machineImage(catalogKey);
  const thumb = width !== undefined;
  const box: StyleProp<ViewStyle> = [
    { borderRadius: thumb ? radius.sm : radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    thumb ? { width, height: height ?? Math.round((width * 3) / 4) } : { alignSelf: 'stretch', aspectRatio: 4 / 3 },
    style,
  ];

  if (!image) {
    if (name && !thumb) {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`See photos of ${name} on the web`}
          onPress={() => openImageSearch(machineImageQuery(name))}
          style={({ pressed }) => [box, { backgroundColor: colors.surfaceAlt, gap: 6, opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="globe-outline" size={40} color={colors.info} />
          <Text style={{ color: colors.info, fontSize: 15, fontWeight: '700' }}>See photos on the web</Text>
          <Text style={{ color: colors.textFaint, fontSize: 12 }}>No picture in the app for this one yet</Text>
        </Pressable>
      );
    }
    return (
      <View style={[box, { backgroundColor: colors.surfaceAlt, gap: 4 }]} accessibilityLabel="No picture yet">
        <Ionicons name="image-outline" size={thumb ? 20 : 40} color={colors.textFaint} />
        {thumb ? null : <Text style={{ color: colors.textFaint, fontSize: 13 }}>No picture yet</Text>}
      </View>
    );
  }

  const credit = image.credit;
  return (
    <View style={[box, { backgroundColor: image.kind === 'photo' ? colors.surfaceAlt : '#FFFFFF' }]}>
      <Image source={image.source} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      {credit && (showCredit ?? !thumb) ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Photo by ${credit.creator}, ${credit.license}. Open the source page.`}
          onPress={() => openExternal(credit.sourceUrl)}
          hitSlop={6}
          style={{
            position: 'absolute',
            right: 6,
            bottom: 6,
            maxWidth: '85%',
            backgroundColor: 'rgba(11,15,20,0.72)',
            borderRadius: radius.sm,
            paddingHorizontal: 6,
            paddingVertical: 2,
          }}
        >
          <Text numberOfLines={1} style={{ color: '#E8EEF5', fontSize: 10 }}>
            📷 {credit.creator} · {credit.license}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
