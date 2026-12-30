import { View } from 'react-native';
import { guideFor } from '../domain/guide';
import { labelize, type Muscle } from '../domain/types';
import { openHowToVideo } from '../lib/links';
import { Button, Row } from './components';
import { ExercisePicture, exerciseImage } from './Pictures';
import { Text } from './Text';
import { colors, radius } from './theme';

const STEP_TITLES = ['Get ready', 'Move', 'Watch out'] as const;

/** Moving picture plus three short steps. Used wherever someone may not know the exercise. */
export function HowTo({ name, muscle, secondary = [], video = true }: { name: string; muscle: Muscle; secondary?: Muscle[]; video?: boolean }) {
  const guide = guideFor(name);
  return (
    <View style={{ gap: 14 }}>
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
    </View>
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
