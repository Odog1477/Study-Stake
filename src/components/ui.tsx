// Building blocks matching the CSS in StudyStake.html.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGame } from '@/lib/game';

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

/** Top bar + a scrolling screen + the prototype footer note. */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <TopBar />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.content}>{children}</View>
        <Text style={styles.footer}>
          Prototype — pool payouts and verification are still simulated. Real money and camera-based checks aren't
          included.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function TopBar() {
  const { state } = useGame();
  return (
    <View style={styles.topbar}>
      <View style={styles.pill}>
        <Text style={styles.coin}>●</Text>
        <Text style={styles.pillText}>{state.balance}</Text>
      </View>
      <Text style={styles.brand}>StudyStake</Text>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.strikeDot, i < state.strikes && { backgroundColor: colors.coral }]} />
        ))}
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function H2({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}

export function Dim({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[{ color: colors.dim, fontSize: 16, lineHeight: 23 }, style]}>{children}</Text>;
}

export function Banner({ children, warn }: { children: ReactNode; warn?: boolean }) {
  return (
    <View style={[styles.banner, { backgroundColor: warn ? colors.coralSoft : colors.mintSoft }]}>
      <Text style={{ color: warn ? colors.coral : colors.mint, fontSize: 14, fontWeight: '600' }}>{children}</Text>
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
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  style?: ViewStyle;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: v.bg, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      <Text style={[styles.btnText, { color: v.fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && { borderColor: colors.accent, backgroundColor: colors.accentSoft }]}>
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

/** The result / paused screens' round emoji badge. */
export function Badge({ emoji, bg }: { emoji: string; bg: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={{ fontSize: 32 }}>{emoji}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 32, width: '100%', maxWidth: 480, alignSelf: 'center' },
  footer: { color: colors.dim, fontSize: 12, textAlign: 'center', paddingTop: 14, paddingHorizontal: 18, paddingBottom: 6 },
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface2, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12 },
  pillText: { fontWeight: '600', fontSize: 14, color: colors.text },
  brand: { fontWeight: '600', fontSize: 16, color: colors.text },
  coin: { color: colors.accent },
  strikeDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.border },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 16 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.dim, marginTop: 22, marginBottom: 10 },
  h2: { fontSize: 24, fontWeight: '700', color: colors.text },
  banner: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 14 },
  btn: { borderRadius: 14, paddingVertical: 15, paddingHorizontal: 18, alignItems: 'center', width: '100%' },
  btnText: { fontSize: 16, fontWeight: '600' },
  stack: { gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: colors.surface2, borderWidth: 2, borderColor: 'transparent', borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  chipText: { fontWeight: '600', fontSize: 14, color: colors.text },
  badge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 14 },
});
