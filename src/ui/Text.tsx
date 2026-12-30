import { StyleSheet, Text as NativeText, TextInput as NativeTextInput, type TextInputProps, type TextProps } from 'react-native';
import { colors, fonts } from './theme';

/** Text in the app's typeface. Use this instead of the one from react-native. */
export function Text({ style, ...rest }: TextProps) {
  return <NativeText style={[base.text, style]} {...rest} />;
}

/** Big condensed type for headings, weights, reps and timers. */
export function Display({ size = 30, color = colors.text, style, ...rest }: TextProps & { size?: number; color?: string }) {
  return <NativeText style={[base.display, { fontSize: size, lineHeight: Math.round(size * 1.12), color }, style]} {...rest} />;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  return <NativeTextInput style={[base.text, style]} {...rest} />;
}

const base = StyleSheet.create({
  text: { fontFamily: fonts.body, color: colors.text, fontWeight: '400' },
  display: { fontFamily: fonts.display, fontWeight: '700', includeFontPadding: false },
});
