// Study Stake component library. Screens compose these; they never style
// raw primitives with ad-hoc colours or sizes.
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { color, motion, radius, space, type } from '@/theme/tokens';

export type IconName = ComponentProps<typeof Feather>['name'];

export function Icon({ name, size = 18, tint = color.textSecondary }: { name: IconName; size?: number; tint?: string }) {
  return <Feather name={name} size={size} color={tint} />;
}

export function T({
  variant = 'body',
  style,
  children,
  numberOfLines,
  accessibilityLabel,
}: {
  variant?: keyof typeof type;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  accessibilityLabel?: string;
}) {
  return (
    <Text style={[type[variant], style]} numberOfLines={numberOfLines} accessibilityLabel={accessibilityLabel}>
      {children}
    </Text>
  );
}

/** Fades and lifts its content in on mount. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: motion.slow, delay, useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export function Screen({
  children,
  scroll = true,
  edges = ['top', 'left', 'right'],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView style={s.screen} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={[s.content, contentStyle]} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[s.content, { flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Title row for pushed (non-tab) screens, with a back control. */
export function ScreenHeader({ title, subtitle, onBack }: { title: string; subtitle?: string; onBack?: () => void }) {
  return (
    <View style={{ gap: space.md, marginBottom: space.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        hitSlop={12}
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
        style={s.back}>
        <Icon name="chevron-left" size={22} tint={color.text} />
      </Pressable>
      <T variant="title">{title}</T>
      {subtitle ? <T variant="caption">{subtitle}</T> : null}
    </View>
  );
}

export function Card({
  children,
  style,
  raised,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  raised?: boolean;
  onPress?: () => void;
}) {
  const body = [s.card, raised && { backgroundColor: color.surfaceRaised }, style];
  if (!onPress) return <View style={body}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [body, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const BTN: Record<Variant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: color.accent, fg: color.accentText },
  secondary: { bg: color.surfaceRaised, fg: color.text, border: color.borderStrong },
  ghost: { bg: 'transparent', fg: color.textSecondary },
  danger: { bg: color.dangerSoft, fg: color.danger },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'md',
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
}) {
  const v = BTN[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        size === 'sm' && s.btnSm,
        { backgroundColor: v.bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] },
        v.border && { borderWidth: 1, borderColor: v.border },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} tint={v.fg} />}
          <Text style={[type.label, { color: v.fg, fontSize: size === 'sm' ? 13 : 15 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** A coin amount: small amber disc + number. */
export function Coin({ amount, size = 'md', tint = color.text }: { amount: number | string; size?: 'sm' | 'md' | 'lg'; tint?: string }) {
  const d = size === 'lg' ? 14 : size === 'md' ? 10 : 8;
  const t = size === 'lg' ? type.number : size === 'md' ? type.label : type.caption;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size === 'lg' ? 10 : 6 }}>
      <View style={{ width: d, height: d, borderRadius: d / 2, backgroundColor: color.accent }} />
      <Text style={[t, { color: tint }]}>{amount}</Text>
    </View>
  );
}

/** Single-select pills. */
export function Choice<V extends string | number>({
  options,
  value,
  onChange,
  label = String,
  equal,
}: {
  options: readonly V[];
  value: V | null;
  onChange: (v: V) => void;
  label?: (v: V) => string;
  equal?: boolean;
}) {
  return (
    <View style={s.choiceRow}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={String(o)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o)}
            style={[s.choice, equal && { flex: 1 }, on && s.choiceOn]}>
            <Text style={[type.label, { color: on ? color.text : color.textSecondary, textAlign: 'center' }]}>{label(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.sectionHeader}>
      <T variant="overline">{title}</T>
      {action && onAction ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onAction}>
          <T variant="caption" style={{ color: color.accent }}>
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Stat({ label, value, icon, style }: { label: string; value: ReactNode; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.stat, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {icon && <Icon name={icon} size={13} tint={color.textMuted} />}
        <T variant="overline">{label}</T>
      </View>
      {typeof value === 'string' || typeof value === 'number' ? <T variant="number">{value}</T> : value}
    </View>
  );
}

export function Row({
  icon,
  iconTint = color.textSecondary,
  title,
  subtitle,
  right,
  onPress,
  last,
}: {
  icon?: IconName;
  iconTint?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const content = (
    <View style={[s.row, !last && s.rowDivider]}>
      {icon && (
        <View style={s.rowIcon}>
          <Icon name={icon} size={16} tint={iconTint} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="bodyMedium" numberOfLines={1}>
          {title}
        </T>
        {subtitle ? <T variant="caption" numberOfLines={1}>{subtitle}</T> : null}
      </View>
      {right}
      {onPress && <Icon name="chevron-right" size={18} tint={color.textMuted} />}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {content}
    </Pressable>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'danger' | 'accent' }) {
  const map = {
    neutral: [color.sageSoft, color.textSecondary],
    success: [color.successSoft, color.success],
    danger: [color.dangerSoft, color.danger],
    accent: [color.accentSoft, color.accent],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <Text style={[type.caption, { color: fg, fontSize: 12 }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, height = 4 }: { value: number; height?: number }) {
  return (
    <View style={{ height, borderRadius: height, backgroundColor: color.border, overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.max(0, Math.min(1, value)) * 100}%`, backgroundColor: color.accent }} />
    </View>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.sm }}>
      <View style={s.emptyIcon}>
        <Icon name={icon} size={20} tint={color.sage} />
      </View>
      <T variant="label" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T variant="caption" style={{ textAlign: 'center', maxWidth: 280 }}>
        {body}
      </T>
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={color.accent} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.lg, paddingBottom: space.xxxl, gap: space.lg, width: '100%', maxWidth: 560, alignSelf: 'center' },
  back: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.border,
  },
  card: { backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, padding: space.lg },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: 52,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
  },
  btnSm: { minHeight: 38, paddingHorizontal: space.lg, borderRadius: radius.sm },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: {
    minHeight: 44,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
  },
  choiceOn: { borderColor: color.accent, backgroundColor: color.accentSoft },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm },
  stat: { flex: 1, gap: space.sm, backgroundColor: color.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, padding: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: color.border },
  rowIcon: { width: 34, height: 34, borderRadius: radius.sm, backgroundColor: color.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: color.sageSoft, alignItems: 'center', justifyContent: 'center' },
});
