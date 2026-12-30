import { Image as ExpoImage } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { closestCatalogExercise, machineSlugs, pictureSlug } from '../domain/pictures';
import type { Muscle } from '../domain/types';
import { BODY_IMAGES, EXERCISE_IMAGES, type ExerciseImage } from './exerciseImages';
import { colors, radius } from './theme';

export function exerciseImage(name: string, muscle: Muscle): ExerciseImage | null {
  const exact = EXERCISE_IMAGES[pictureSlug(name)];
  if (exact) return exact;
  const close = closestCatalogExercise(name, muscle);
  return close ? (EXERCISE_IMAGES[pictureSlug(close)] ?? null) : null;
}

export function machineImage(catalogKey: string | null | undefined): ExerciseImage | null {
  if (!catalogKey) return null;
  for (const slug of machineSlugs(catalogKey)) if (EXERCISE_IMAGES[slug]) return EXERCISE_IMAGES[slug];
  return null;
}

/** A person with the given muscle or workout in red, e.g. "chest" or "push". */
export function BodyFigure({ of, size, style }: { of: string; size: number; style?: StyleProp<ViewStyle> }) {
  const source = BODY_IMAGES[of.replace('_', '-')] ?? BODY_IMAGES.other;
  return (
    <View style={[{ width: size, height: size }, style]} pointerEvents="none">
      <ExpoImage source={source as never} style={StyleSheet.absoluteFill} contentFit="contain" />
    </View>
  );
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);
  return reduced;
}

/** Start and end position fading into each other, so you see the movement. */
function MovingPicture({ image }: { image: ExerciseImage }) {
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const step = (toValue: number) =>
      Animated.timing(phase, { toValue, duration: 420, delay: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [phase]);
  return (
    <>
      <ExpoImage source={image.a as never} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: phase }]}>
        <ExpoImage source={image.b as never} style={StyleSheet.absoluteFill} contentFit="cover" />
      </Animated.View>
    </>
  );
}

interface PictureProps {
  /** Fixed square size; without it the picture fills the width as a square. */
  size?: number;
  /** Show the movement. Only for the big picture, never in lists. */
  moving?: boolean;
  style?: StyleProp<ViewStyle>;
}

function Picture({ image, photoUri, muscle, size, moving, style }: PictureProps & { image: ExerciseImage | null; photoUri?: string | null; muscle: Muscle }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(size ?? 0);
  const box: StyleProp<ViewStyle> = [
    { overflow: 'hidden', borderRadius: size ? radius.md : radius.lg, backgroundColor: colors.surfaceAlt },
    size ? { width: size, height: size } : { alignSelf: 'stretch', aspectRatio: 1 },
    style,
  ];
  let content;
  if (photoUri) content = <ExpoImage source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" />;
  else if (image) {
    content =
      moving && !reduced ? <MovingPicture image={image} /> : <ExpoImage source={image[image.cover] as never} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={undefined} />;
  } else content = <BodyFigure of={muscle} size={width} />;
  return (
    <View style={box} onLayout={size ? undefined : (e) => setWidth(e.nativeEvent.layout.width)}>
      {content}
    </View>
  );
}

export function ExercisePicture({ name, muscle, ...rest }: PictureProps & { name: string; muscle: Muscle }) {
  return <Picture image={exerciseImage(name, muscle)} muscle={muscle} {...rest} />;
}

/** The user's own photo when there is one, otherwise the picture of that kind of machine. */
export function MachinePicture({ catalogKey, photoUri, muscle = 'other', ...rest }: PictureProps & { catalogKey: string | null; photoUri?: string | null; muscle?: Muscle }) {
  return <Picture image={machineImage(catalogKey)} photoUri={photoUri} muscle={muscle} {...rest} />;
}

export type { ImageSourcePropType };
