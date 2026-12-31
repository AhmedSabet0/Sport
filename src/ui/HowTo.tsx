import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { mainTarget, partsWorked } from '../domain/anatomy';
import { guideFor } from '../domain/guide';
import { labelize, type Muscle } from '../domain/types';
import { openHowToVideo } from '../lib/links';
import { Button, Chip, Row } from './components';
import { MuscleMap } from './MuscleMap';
import { ExercisePicture, exerciseImage } from './Pictures';
import { Text } from './Text';
import { colors, radius } from './theme';

const STEP_TITLES = ['Get ready', 'Move', 'Watch out'] as const;

export type HowToTab = 'how' | 'muscles';

/** Everything about one exercise: how to do it (moving picture and three short steps) and which parts of the muscles it works. */
export function HowTo({ name, muscle, secondary = [], video = true, initial = 'how' }: { name: string; muscle: Muscle; secondary?: Muscle[]; video?: boolean; initial?: HowToTab }) {
  const [tab, setTab] = useState<HowToTab>(initial);
  const guide = guideFor(name);
  const known = partsWorked(name, muscle) !== null;
  return (
    <View style={{ gap: 14 }}>
      {known ? (
        <Row>
          <Chip label="How to do it" selected={tab === 'how'} onPress={() => setTab('how')} />
          <Chip label="Muscles it works" selected={tab === 'muscles'} onPress={() => setTab('muscles')} />
        </Row>
      ) : null}
      {known && tab === 'muscles' ? (
        <MuscleMap key={name} name={name} muscle={muscle} />
      ) : (
        <>
          <ExercisePicture name={name} muscle={muscle} moving />
          <Row style={{ flexWrap: 'wrap', gap: 14 }}>
            <Legend color={colors.work} text={labelize(muscle)} />
            {secondary.length ? <Legend color="#F59A84" text={secondary.map(labelize).join(', ')} /> : null}
            {exerciseImage(name, muscle)?.grip ? <Legend color="#2FB56A" text="Where to hold" /> : null}
          </Row>
          {guide ? (
            <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, gap: 12 }}>
              {guide.steps.map((step, i) => (
                <View key={STEP_TITLES[i]} style={{ gap: 2 }}>
                  <Text style={{ fontWeight: '700', fontSize: 15, color: i === 2 ? colors.work : colors.text }}>{STEP_TITLES[i]}</Text>
                  <Text style={{ fontSize: 16, lineHeight: 23 }}>{step}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {video ? <Button title="Watch a video" icon="logo-youtube" variant="secondary" onPress={() => openHowToVideo(name)} /> : null}
        </>
      )}
    </View>
  );
}

/** The part an exercise is mainly for, in one line. With `onPress` it opens the muscle map. */
export function Target({ name, muscle, onPress }: { name: string; muscle: Muscle; onPress?: () => void }) {
  const main = mainTarget(name, muscle);
  const text = <Text style={{ fontSize: 14, lineHeight: 19, fontWeight: '600', color: colors.work, flexShrink: 1 }}>{main ?? labelize(muscle)}</Text>;
  if (!main || !onPress) return text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${main}. Show the muscles of ${name}`} hitSlop={{ top: 6, bottom: 10, left: 4, right: 20 }} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.6 : 1 })}>
      {text}
      <Ionicons name="chevron-forward" size={14} color={colors.work} />
    </Pressable>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ color: colors.textDim, fontSize: 14 }}>{text}</Text>
    </Row>
  );
}
