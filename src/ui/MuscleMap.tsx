import { Image as ExpoImage } from 'expo-image';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { fullPartName, LEVEL_NAMES, LEVELS_DOWN, MUSCLE_VIEWS, PART_KEYS, partInfo, partsAt, partsWorked, viewsFor, type Level, type MuscleView, type Part, type PartLevels } from '../domain/anatomy';
import { placeLabels } from '../domain/labelLayout';
import type { Muscle } from '../domain/types';
import { Row, Small } from './components';
import { MUSCLE_IMAGES } from './muscleImages';
import { Text } from './Text';
import { colors, levelColors, radius } from './theme';

const LABEL_HEIGHT = 26;

/** The body with one coloured layer per working part. With `only`, the other parts fade. */
function Layers({ view, levels, only }: { view: MuscleView; levels: PartLevels; only?: Part | null }) {
  const { body, parts } = MUSCLE_IMAGES[view];
  return (
    <>
      <ExpoImage source={body as never} style={StyleSheet.absoluteFill} contentFit="contain" />
      {PART_KEYS.map((part) => {
        const layer = parts[part];
        const level = levels[part];
        if (!layer || !level) return null;
        return <ExpoImage key={part} source={layer[level] as never} style={[StyleSheet.absoluteFill, { opacity: only && only !== part ? 0.22 : 1 }]} contentFit="contain" />;
      })}
    </>
  );
}

/** Close-up of one muscle group with the name of every working part beside it. */
function LabelledPicture({ view, levels, picked, onPick }: { view: MuscleView; levels: PartLevels; picked: Part | null; onPick: (part: Part) => void }) {
  const [size, setSize] = useState(0);
  const shown = PART_KEYS.filter((p) => levels[p] && MUSCLE_IMAGES[view].parts[p]);
  const only = picked && shown.includes(picked) ? picked : null;
  const labels = size
    ? placeLabels(
        shown.map((p) => ({ id: p, spots: MUSCLE_IMAGES[view].parts[p]?.spots ?? [], width: 30 + partInfo(p).name.length * 6.8 })),
        size,
        LABEL_HEIGHT,
      )
    : [];
  return (
    <View
      accessibilityLabel={`${MUSCLE_VIEWS[view]}: ${shown.map((p) => `${partInfo(p).name} ${LEVEL_NAMES[levels[p] as Level].toLowerCase()}`).join(', ')}`}
      style={{ alignSelf: 'stretch', aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface }}
      onLayout={(e) => setSize(e.nativeEvent.layout.width)}
    >
      <Layers view={view} levels={levels} only={only} />
      {size ? (
        <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
          {labels.map((l) => {
            const faded = only !== null && only !== l.id;
            return [
              <Line key={`${l.id}-line`} x1={l.from.x} y1={l.from.y} x2={l.spot.x} y2={l.spot.y} stroke={colors.text} strokeWidth={1.25} opacity={faded ? 0.15 : 0.75} />,
              <Circle key={`${l.id}-dot`} cx={l.spot.x} cy={l.spot.y} r={3.5} fill="#FFFFFF" stroke={colors.text} strokeWidth={1.5} opacity={faded ? 0.15 : 1} />,
            ];
          })}
        </Svg>
      ) : null}
      {labels.map((l) => {
        const part = l.id as Part;
        const { name } = partInfo(part);
        return (
          <Pressable
            key={part}
            accessibilityRole="button"
            accessibilityLabel={`${fullPartName(part)}, ${LEVEL_NAMES[levels[part] as Level].toLowerCase()}`}
            hitSlop={3}
            onPress={() => onPick(part)}
            style={{
              position: 'absolute',
              top: l.y,
              left: l.side === 'left' ? l.x : undefined,
              right: l.side === 'right' ? 8 : undefined,
              height: LABEL_HEIGHT,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 8,
              borderRadius: radius.sm,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: only === part ? colors.text : colors.border,
              opacity: only && only !== part ? 0.5 : 1,
            }}
          >
            <Swatch level={levels[part] as Level} size={10} />
            <Text style={{ fontSize: 13, fontWeight: '600' }}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Swatch({ level, size = 12 }: { level: Level; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: 3, backgroundColor: levelColors[level] }} />;
}

/** Three plates, filled up to the level. */
function Meter({ level }: { level: Level }) {
  return (
    <Row style={{ gap: 3 }}>
      {([1, 2, 3] as const).map((n) => (
        <View key={n} style={{ width: 14, height: 8, borderRadius: 2, backgroundColor: n <= level ? levelColors[level] : colors.surfaceAlt }} />
      ))}
    </Row>
  );
}

/**
 * Which part of which muscle an exercise works, and how hard: a close-up with the parts in red, orange and yellow,
 * the other muscle groups to switch to, and a list with every part. Shows nothing when the parts are not known.
 */
export function MuscleMap({ name, muscle }: { name: string; muscle: Muscle }) {
  const worked = useMemo(() => partsWorked(name, muscle), [name, muscle]);
  const views = useMemo(() => (worked ? viewsFor(worked.levels) : []), [worked]);
  const [chosen, setChosen] = useState<MuscleView | null>(null);
  const [picked, setPicked] = useState<Part | null>(null);
  if (!worked) return null;
  const { levels, exact } = worked;
  const view = chosen ?? views[0];

  const pick = (part: Part) => {
    if (picked === part) return setPicked(null);
    setPicked(part);
    if (!MUSCLE_IMAGES[view].parts[part]) setChosen(partInfo(part).views[0]);
  };

  return (
    <View style={{ gap: 12 }}>
      <Row style={{ gap: 16 }}>
        {LEVELS_DOWN.map((level) => (
          <Row key={level} style={{ gap: 6 }}>
            <Swatch level={level} />
            <Text style={{ color: colors.textDim, fontSize: 14 }}>{LEVEL_NAMES[level]}</Text>
          </Row>
        ))}
      </Row>

      <LabelledPicture view={view} levels={levels} picked={picked} onPick={pick} />

      {views.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {views.map((v) => (
            <Pressable
              key={v}
              accessibilityRole="button"
              accessibilityState={{ selected: v === view }}
              accessibilityLabel={`Show ${MUSCLE_VIEWS[v]}`}
              onPress={() => {
                setChosen(v);
                setPicked(null);
              }}
              style={{ width: 92, gap: 4 }}
            >
              <View style={{ width: 92, height: 92, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 2, borderColor: v === view ? colors.text : colors.border }}>
                <Layers view={v} levels={levels} />
              </View>
              <Text style={{ fontSize: 13, lineHeight: 16, fontWeight: v === view ? '700' : '500', textAlign: 'center' }}>{MUSCLE_VIEWS[v]}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 6 }}>
        {LEVELS_DOWN.flatMap((level) => partsAt(levels, level).map((part) => ({ part, level }))).map(({ part, level }, i) => (
          <Pressable
            key={part}
            accessibilityRole="button"
            accessibilityState={{ selected: picked === part }}
            accessibilityLabel={`${fullPartName(part)}, ${partInfo(part).where}, ${LEVEL_NAMES[level].toLowerCase()}`}
            onPress={() => pick(part)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderTopColor: colors.border }}
          >
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: picked === part ? '700' : '600' }}>{fullPartName(part)}</Text>
              <Small>{partInfo(part).where}</Small>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={{ fontSize: 14, fontWeight: '600' }}>{LEVEL_NAMES[level]}</Text>
              <Meter level={level} />
            </View>
          </Pressable>
        ))}
      </View>
      <Small>
        {exact ? '' : 'Taken from a similar exercise. '}The levels are an estimate from how the muscles pull. All parts of a muscle always work together; the colours show where the focus is.
      </Small>
    </View>
  );
}
