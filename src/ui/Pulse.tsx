import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ZONES, zoneOf, type HeartProfile, type HeartSummary } from '../domain/heart';
import { useStore } from '../lib/store';
import { watchStore } from '../watch/manager';
import { Button, Row, Small } from './components';
import { NumberStepper } from './NumberStepper';
import { Sheet } from './Sheet';
import { Display, Text } from './Text';
import { colors, radius } from './theme';

export const ZONE_COLORS = ['#A9B4C2', '#6FA8DC', '#2FB56A', '#F2A33A', colors.work] as const;

/** Live pulse for the top of the workout. Without a connected watch it opens manual entry. */
export function PulseBadge({ profile, hasWatch, onPress }: { profile: HeartProfile | null; hasWatch: boolean; onPress: () => void }) {
  const { bpm, phase } = useStore(watchStore);
  const zone = bpm && profile ? zoneOf(bpm, profile) : null;
  const color = zone ? ZONE_COLORS[ZONES.indexOf(zone)] : colors.textFaint;
  const text = phase === 'connecting' ? 'Connecting' : phase === 'waiting' ? 'Waiting' : phase === 'lost' ? 'Lost' : hasWatch ? 'Off' : 'Pulse';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={bpm ? `Pulse ${bpm}, ${zone?.label ?? ''}` : `Pulse: ${text}`}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons name={bpm ? 'heart' : 'heart-outline'} size={22} color={color} />
      {bpm ? (
        <View>
          <Display size={26}>{bpm}</Display>
          <Text style={{ fontSize: 13, lineHeight: 15, color: colors.textDim }}>{zone?.label ?? 'bpm'}</Text>
        </View>
      ) : (
        <Text style={{ fontSize: 15, color: colors.textDim }}>{text}</Text>
      )}
    </Pressable>
  );
}

export function ManualPulseSheet({ visible, onClose, onSave, onConnect }: { visible: boolean; onClose: () => void; onSave: (bpm: number) => void; onConnect: () => void }) {
  const [value, setValue] = useState(120);
  return (
    <Sheet visible={visible} title="Pulse" onClose={onClose}>
      <Text style={{ fontSize: 16, lineHeight: 22 }}>Read the number on your watch right after a set. The coach uses it for your rest time.</Text>
      <NumberStepper label="Beats per minute" value={value} step={5} min={35} max={230} onChange={setValue} />
      <Button title="Save pulse" onPress={() => onSave(value)} />
      <Button title="Watch connection" icon="watch-outline" variant="secondary" onPress={onConnect} />
    </Sheet>
  );
}

export function ZoneBars({ summary }: { summary: HeartSummary }) {
  const total = summary.minutes.reduce((a, b) => a + b, 0) || 1;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', height: 14, borderRadius: radius.sm, overflow: 'hidden', gap: 2 }}>
        {summary.minutes.map((m, i) => (m > 0 ? <View key={ZONES[i].key} style={{ flex: m / total, backgroundColor: ZONE_COLORS[i] }} /> : null))}
      </View>
      <Row style={{ flexWrap: 'wrap', columnGap: 14, rowGap: 4 }}>
        {summary.minutes.map((m, i) =>
          m >= 0.5 ? (
            <Row key={ZONES[i].key} style={{ gap: 6 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: ZONE_COLORS[i] }} />
              <Small>
                {ZONES[i].label} {Math.round(m)} min
              </Small>
            </Row>
          ) : null,
        )}
      </Row>
    </View>
  );
}
