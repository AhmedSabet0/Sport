import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from './Text';
import { colors, fonts, radius } from './theme';

function format(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return '';
  const fixed = value.toFixed(decimals);
  return decimals > 0 ? fixed.replace(/\.?0+$/, '') : fixed;
}

export function NumberStepper({
  value,
  onChange,
  step,
  min = 0,
  max = 9999,
  decimals = 0,
  label,
  unit,
}: {
  value: number;
  onChange: (value: number) => void;
  step: number;
  min?: number;
  max?: number;
  decimals?: number;
  label?: string;
  unit?: string;
}) {
  // While the user types, show their raw text ("62." is valid mid-typing); otherwise show the value.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? format(value, decimals);

  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const bump = (delta: number) => {
    setDraft(null);
    onChange(clamp(Math.round((value + delta) * 1000) / 1000));
  };

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable accessibilityLabel={`Decrease ${label ?? 'value'}`} onPress={() => bump(-step)} style={styles.btn} hitSlop={6}>
          <Text style={styles.btnText}>−</Text>
        </Pressable>
        <TextInput
          value={text}
          onChangeText={(t) => {
            setDraft(t);
            const n = Number(t.replace(',', '.'));
            if (t.trim() !== '' && Number.isFinite(n)) onChange(clamp(n));
          }}
          onBlur={() => setDraft(null)}
          keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'}
          selectTextOnFocus
          style={styles.input}
        />
        <Pressable accessibilityLabel={`Increase ${label ?? 'value'}`} onPress={() => bump(step)} style={styles.btn} hitSlop={6}>
          <Text style={styles.btnText}>+</Text>
        </Pressable>
      </View>
      {unit ? <Text style={styles.unit}>{unit}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: 4, flex: 1 },
  label: { color: colors.textDim, fontSize: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    alignSelf: 'stretch',
  },
  btn: { width: 44, height: 54, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: colors.text, fontSize: 26, fontWeight: '500' },
  input: { flex: 1, minWidth: 0, fontFamily: fonts.display, fontSize: 28, fontWeight: '700', textAlign: 'center', paddingVertical: 4, paddingHorizontal: 0 },
  unit: { color: colors.textFaint, fontSize: 11 },
});
