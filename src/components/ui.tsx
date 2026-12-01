// Visual building blocks, styled after the original StudyStake prototype.
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccount } from '@/lib/account';

export const colors = {
  bg: '#f4f6fb',
  surface: '#ffffff',
  surface2: '#eef1f9',
  text: '#161b26',
  dim: '#5b6475',
  border: '#dde2ee',
  accent: '#e08a2c',
  accentSoft: '#fdeedc',
  onAccent: '#1b1206',
  mint: '#15855e',
  mintSoft: '#def6ec',
  coral: '#d1465a',
  coralSoft: '#fde3e7',
};

/** Page wrapper: safe area, optional top bar, scrolling content. */
export function Screen({
  children,
  scroll = true,
  topBar = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  topBar?: boolean;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      {topBar && <TopBar />}
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Balance pill · app name · strike dots. */
export function TopBar() {
  const { wallet, config } = useAccount();
  const limit = config?.strike_limit ?? 3;
  return (
    <View style={styles.topbar}>
      <View style={styles.pill}>
        <Text style={styles.coin}>●</Text>
        <Text style={styles.pillText}>{wallet?.balance ?? 0}</Text>
      </View>
      <Text style={styles.brand}>StudyStake</Text>
      <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`${wallet?.strikes ?? 0} of ${limit} strikes`}>
        {Array.from({ length: limit }, (_, i) => (
          <View key={i} style={[styles.strikeDot, i < (wallet?.strikes ?? 0) && { backgroundColor: colors.coral }]} />
        ))}
      </View>
    </View>
  );
}

export function Coin({ amount, style }: { amount: number | string; style?: TextStyle }) {
  return (
    <Text style={style}>
      <Text style={styles.coin}>●</Text>
      {amount}
    </Text>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function Dim({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[styles.dim, style]}>{children}</Text>;
}

export function Banner({ children, tone = 'mint' }: { children: ReactNode; tone?: 'mint' | 'coral' }) {
  const bg = tone === 'mint' ? colors.mintSoft : colors.coralSoft;
  const fg = tone === 'mint' ? colors.mint : colors.coral;
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 14, fontWeight: '600' }}>{children}</Text>
    </View>
  );
}

type Variant = 'primary' | 'ghost' | 'mint' | 'coral';
const VARIANTS: Record<Variant, { bg: string; fg: string }> = {
  primary: { bg: colors.accent, fg: colors.onAccent },
  ghost: { bg: colors.surface2, fg: colors.text },
  mint: { bg: colors.mint, fg: '#fff' },
  coral: { bg: colors.coral, fg: '#fff' },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  small,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        small ? styles.buttonSmall : styles.button,
        { backgroundColor: v.bg, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[small ? styles.buttonTextSmall : styles.buttonText, { color: v.fg }]}>{title}</Text>
      )}
    </Pressable>
  );
}

/** A wrapping row of selectable chips. */
export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  label = String,
}: {
  options: readonly T[];
  value: T | null;
  onChange: (v: T) => void;
  label?: (v: T) => string;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const selected = opt === value;
        return (
          <Pressable
            key={String(opt)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt)}
            style={[styles.chip, selected && styles.chipSelected]}>
            <Text style={styles.chipText}>{label(opt)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Segmented tabs (Outfits / Rooms, Sessions / Coins). */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label = String,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label?: (v: T) => string;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {options.map((opt) => {
        const on = opt === value;
        return (
          <Pressable
            key={opt}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(opt)}
            style={[styles.tab, on && { backgroundColor: colors.accent }]}>
            <Text style={{ fontWeight: '600', color: on ? colors.onAccent : colors.dim }}>{label(opt)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Title row with a small "Done"/"Back" button on the right. */
export function Header({ title, onBack, backLabel = 'Done' }: { title: string; onBack: () => void; backLabel?: string }) {
  return (
    <View style={styles.row}>
      <Title>{title}</Title>
      <Button title={backLabel} variant="ghost" small onPress={onBack} style={{ paddingHorizontal: 14 }} />
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 18, paddingTop: 20, paddingBottom: 32, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 18,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface2,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  pillText: { fontWeight: '600', fontSize: 14, color: colors.text },
  brand: { fontWeight: '700', fontSize: 17, color: colors.text },
  coin: { color: colors.accent },
  strikeDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.border },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.dim, marginTop: 10 },
  dim: { fontSize: 14, color: colors.dim, lineHeight: 20 },
  banner: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  button: { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 18, alignItems: 'center' },
  buttonSmall: { borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
  buttonTextSmall: { fontSize: 13, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.surface2,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  chipSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { fontWeight: '600', fontSize: 14, color: colors.text },
  tab: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center' },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    color: colors.text,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
