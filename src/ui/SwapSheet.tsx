import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { findAlternatives, type SwapCandidate, type SwapMatch, type SwapSource } from '../domain/alternatives';
import { labelize } from '../domain/types';
import { Button, Chip, Row, Small } from './components';
import { Target } from './HowTo';
import { ExercisePicture } from './Pictures';
import { Sheet } from './Sheet';
import { Display, Text } from './Text';
import { colors, radius } from './theme';

const GROUPS: { match: SwapMatch[]; title: string }[] = [
  { match: ['same_movement', 'similar'], title: 'Does the same job' },
  { match: ['same_muscle'], title: 'Same muscle, another way' },
];

/**
 * Replacements for one exercise, taken only from the user's own equipment.
 * `never` also stops the old exercise from being suggested in future workouts.
 */
export function SwapSheet({
  source,
  candidates,
  exclude,
  onPick,
  onClose,
  onBrowse,
}: {
  /** null = closed */
  source: SwapSource | null;
  candidates: SwapCandidate[];
  /** Exercises already in the workout. */
  exclude: number[];
  onPick: (exercise: SwapCandidate, never: boolean) => void;
  onClose: () => void;
  /** Pick from the whole library instead. */
  onBrowse?: () => void;
}) {
  return (
    <Sheet visible={source !== null} title="Swap exercise" onClose={onClose}>
      {source ? (
        <Content key={`${source.id}-${source.name}`} source={source} candidates={candidates} exclude={exclude} onPick={onPick} onBrowse={onBrowse} />
      ) : null}
    </Sheet>
  );
}

function Content({
  source,
  candidates,
  exclude,
  onPick,
  onBrowse,
}: {
  source: SwapSource;
  candidates: SwapCandidate[];
  exclude: number[];
  onPick: (exercise: SwapCandidate, never: boolean) => void;
  onBrowse?: () => void;
}) {
  const [never, setNever] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const alternatives = useMemo(() => findAlternatives(source, candidates, exclude), [source, candidates, exclude]);

  return (
    <>
      <Row style={{ gap: 14, alignItems: 'center' }}>
        <ExercisePicture name={source.name} muscle={source.primaryMuscle} size={72} style={{ opacity: 0.6 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Small>Instead of</Small>
          <Text style={{ fontSize: 17, fontWeight: '600' }}>{source.name}</Text>
          <Target name={source.name} muscle={source.primaryMuscle} />
        </View>
      </Row>
      {source.id !== null ? (
        <Row>
          <Chip label="Only today" selected={!never} onPress={() => setNever(false)} />
          <Chip label="Never suggest it again" selected={never} onPress={() => setNever(true)} />
        </Row>
      ) : null}

      {alternatives.length === 0 ? (
        <Small>Nothing else for {labelize(source.primaryMuscle).toLowerCase()} in your gym yet. Tick more machines under My Gym.</Small>
      ) : null}
      {GROUPS.map((group) => {
        const all = alternatives.filter((a) => group.match.includes(a.match));
        const items = showAll ? all : all.slice(0, group.match[0] === 'same_muscle' ? 4 : 6);
        if (items.length === 0) return null;
        return (
          <View key={group.title} style={{ gap: 10 }}>
            <Display size={22}>{group.title}</Display>
            {items.map(({ exercise, reason }) => (
              <Pressable
                key={exercise.id}
                accessibilityRole="button"
                accessibilityLabel={`Use ${exercise.name}`}
                onPress={() => onPick(exercise, never)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                  borderRadius: radius.lg,
                  padding: 10,
                })}
              >
                <ExercisePicture name={exercise.name} muscle={exercise.primaryMuscle} size={92} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 17, fontWeight: '600', lineHeight: 21 }}>{exercise.name}</Text>
                  <Small>{exercise.equipmentName ?? 'No equipment'}</Small>
                  <Target name={exercise.name} muscle={exercise.primaryMuscle} />
                  <Small color={colors.good}>{exercise.lastDoneAt ? `${reason}. You did it before.` : reason}</Small>
                </View>
              </Pressable>
            ))}
          </View>
        );
      })}
      {!showAll && alternatives.length > 10 ? <Button title={`Show all ${alternatives.length}`} variant="secondary" onPress={() => setShowAll(true)} /> : null}
      {onBrowse ? <Button title="Choose from all exercises" variant="ghost" onPress={onBrowse} /> : null}
    </>
  );
}
