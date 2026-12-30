import Ionicons from '@expo/vector-icons/Ionicons';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { labelize, type TrendStatus } from '../domain/types';
import { Display, Text, TextInput } from './Text';
import { colors, radius, spacing, statusStyle } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  footer,
  header,
  bottomInset = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  footer?: ReactNode;
  /** Stays in place above the scrolling content. */
  header?: ReactNode;
  /** Stack screens need the home-indicator inset; tab screens already sit above the tab bar. */
  bottomInset?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const paddingBottom = (bottomInset ? insets.bottom : 0) + spacing.xl;
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={headerHeight}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, { paddingBottom: footer ? spacing.lg : paddingBottom }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.content]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

/** `work` is the one red button of a screen: it starts or logs training. */
type ButtonVariant = 'work' | 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  compact,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    work: { bg: colors.work, fg: '#FFFFFF', border: colors.work },
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.surface, fg: colors.text, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.text, border: 'transparent' },
    danger: { bg: colors.dangerDim, fg: colors.danger, border: colors.dangerDim },
  }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: palette.bg, borderColor: palette.border },
        pressed && styles.pressed,
        inactive && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={palette.fg} /> : null}
          <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: palette.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color = colors.textDim,
  size = 20,
  accessibilityLabel,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  size?: number;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Field({ label, hint, style, ...input }: TextInputProps & { label?: string; hint?: string }) {
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.textFaint} style={[styles.input, style]} {...input} />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  format = labelize,
}: {
  options: readonly T[];
  value: T | null;
  onChange: (value: T) => void;
  format?: (value: T) => string;
}) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Chip key={o} label={format(o)} selected={o === value} onPress={() => onChange(o)} />
      ))}
    </View>
  );
}

export function MultiChipGroup<T extends string>({
  options,
  values,
  onChange,
  format = labelize,
}: {
  options: readonly T[];
  values: T[];
  onChange: (values: T[]) => void;
  format?: (value: T) => string;
}) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => {
        const selected = values.includes(o);
        return (
          <Chip
            key={o}
            label={format(o)}
            selected={selected}
            onPress={() => onChange(selected ? values.filter((v) => v !== o) : [...values, o])}
          />
        );
      })}
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Display size={22} style={{ flex: 1 }}>
        {title}
      </Display>
      {action}
    </View>
  );
}

/** White sheet that holds rows; the rows are separated by hairlines, not by cards. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.group, style]}>{children}</View>;
}

/** One line of a Group: something on the left, title and detail, a value or control on the right. */
export function ListRow({
  title,
  detail,
  detailColor,
  left,
  right,
  onPress,
  first,
  accessibilityLabel,
}: {
  title: string;
  detail?: string | null;
  detailColor?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  /** Leaves out the line above. */
  first?: boolean;
  accessibilityLabel?: string;
}) {
  const content = (
    <>
      {left}
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={[styles.small, detailColor ? { color: detailColor } : null]}>{detail}</Text> : null}
      </View>
      {right}
      {onPress && right === undefined ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null}
    </>
  );
  const rowStyle = [styles.listRow, first ? null : styles.listRowLine];
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, pressed && { backgroundColor: colors.surfaceAlt }]}
    >
      {content}
    </Pressable>
  );
}

/**
 * Sets as plates on a weight stack: done ones are solid, the next one is red, the rest are empty.
 */
export function SetPlates({ done, total, size = 'small' }: { done: number; total: number; size?: 'small' | 'large' }) {
  const count = Math.max(total, done, 1);
  const height = size === 'large' ? 10 : 6;
  return (
    <View accessibilityLabel={`${done} of ${total} sets done`} style={{ flexDirection: 'row', gap: 3 }}>
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            flex: size === 'large' ? 1 : undefined,
            width: size === 'large' ? undefined : 16,
            height,
            borderRadius: 2,
            backgroundColor: i < done ? colors.text : i === done ? colors.work : colors.border,
          }}
        />
      ))}
    </View>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children, dim, style }: { children: ReactNode; dim?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text style={[styles.body, dim && styles.dim]}>{children}</Text>
    </View>
  );
}

export function Small({ children, color }: { children: ReactNode; color?: string }) {
  return <Text style={[styles.small, color ? { color } : null]}>{children}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Badge({ label, color = colors.textDim, background = colors.surfaceAlt }: { label: string; color?: string; background?: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: TrendStatus }) {
  const s = statusStyle[status];
  return <Badge label={s.label} color={s.fg} background={s.bg} />;
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.stat}>
      <Display size={26}>{value}</Display>
      <Text style={styles.statLabel}>{label}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={36} color={colors.textFaint} />
      <Display size={22} style={{ textAlign: 'center' }}>
        {title}
      </Display>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.error}>
      <Ionicons name="alert-circle" size={18} color={colors.danger} />
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? <Button title="Retry" variant="ghost" compact onPress={onRetry} /> : null}
    </View>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
      {label ? <Text style={styles.dimText}>{label}</Text> : null}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

/** Horizontal bar with an optional target band, e.g. weekly sets per muscle vs 10-20. */
export function BarRow({
  label,
  value,
  max,
  bandFrom,
  bandTo,
  valueLabel,
}: {
  label: string;
  value: number;
  max: number;
  bandFrom?: number;
  bandTo?: number;
  valueLabel?: string;
}) {
  const pct = (n: number) => `${Math.max(0, Math.min(100, (n / Math.max(max, 1)) * 100))}%` as const;
  const inBand = bandFrom === undefined || bandTo === undefined || (value >= bandFrom && value <= bandTo);
  return (
    <View style={styles.barRow}>
      <Text style={styles.barLabel} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.barTrack}>
        {bandFrom !== undefined && bandTo !== undefined ? (
          <View style={[styles.barBand, { left: pct(bandFrom), width: pct(bandTo - bandFrom) }]} />
        ) : null}
        <View style={[styles.barFill, { width: pct(value), backgroundColor: inBand ? colors.good : colors.warning }]} />
      </View>
      <Text style={styles.barValue}>{valueLabel ?? String(Math.round(value))}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.md },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: spacing.sm,
  },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  group: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, minHeight: 56 },
  listRowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonCompact: { minHeight: 36, paddingHorizontal: spacing.md },
  buttonText: { fontSize: 17, fontWeight: '600' },
  buttonTextCompact: { fontSize: 14 },
  iconButton: { padding: spacing.xs },
  field: { gap: spacing.xs },
  label: { color: colors.textDim, fontSize: 13, fontWeight: '600' },
  hint: { color: colors.textFaint, fontSize: 12 },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  chipTextSelected: { color: colors.onPrimary },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: 18, fontWeight: '600' },
  body: { color: colors.text, fontSize: 16, lineHeight: 23 },
  dim: { color: colors.textDim },
  dimText: { color: colors.textDim, fontSize: 14 },
  small: { color: colors.textDim, fontSize: 14, lineHeight: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  stat: { flex: 1, gap: 0 },
  statLabel: { color: colors.textDim, fontSize: 14 },
  statSub: { color: colors.textFaint, fontSize: 13 },
  empty: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  emptyBody: { color: colors.textDim, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  emptyAction: { marginTop: spacing.sm, alignSelf: 'stretch' },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerDim,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, flex: 1, fontSize: 14 },
  loading: { padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { color: colors.textDim, width: 90, fontSize: 13 },
  barTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  barBand: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.border },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 5 },
  barValue: { color: colors.text, width: 36, textAlign: 'right', fontSize: 13, fontWeight: '700' },
});
