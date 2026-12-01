import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button, H2, Screen, colors } from '@/components/ui';
import { OUTFITS, ROOMS, roomGradient, useGame, type ItemType, type Outfit, type Room } from '@/lib/game';

export default function Shop() {
  const { state, buy, equip } = useGame();
  const [tab, setTab] = useState<ItemType>('outfit');
  const items: (Outfit | Room)[] = tab === 'outfit' ? OUTFITS : ROOMS;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <H2>Shop</H2>
        <Button title="Done" variant="ghost" onPress={() => router.back()} style={{ width: undefined, paddingVertical: 9, paddingHorizontal: 14 }} />
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        {(['outfit', 'room'] as const).map((t) => {
          const on = tab === t;
          return (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setTab(t)}
              style={{ flex: 1, padding: 10, borderRadius: 12, alignItems: 'center', backgroundColor: on ? colors.accent : colors.surface2 }}>
              <Text style={{ fontWeight: '600', color: on ? colors.onAccent : colors.dim }}>{t === 'outfit' ? 'Outfits' : 'Rooms'}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
        {items.map((it) => {
          const owned = state.owned[tab].includes(it.id);
          const equipped = state.equipped[tab] === it.id;
          const swatch = 'color' in it ? { backgroundColor: it.color } : { backgroundImage: roomGradient(it) };
          let btn = { label: 'Buy', bg: colors.accent, fg: colors.onAccent, onPress: () => {
            if (!buy(tab, it.id)) Alert.alert('', 'Not enough coins yet — finish a session to earn more.');
          } };
          if (equipped) btn = { label: 'Equipped', bg: colors.mintSoft, fg: colors.mint, onPress: () => {} };
          else if (owned) btn = { label: 'Equip', bg: colors.surface2, fg: colors.text, onPress: () => equip(tab, it.id) };
          return (
            <View
              key={it.id}
              style={{
                width: '48.5%',
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                padding: 12,
                gap: 8,
                alignItems: 'center',
              }}>
              <View style={[{ width: 52, height: 52, borderRadius: 14 }, swatch]} />
              <Text style={{ fontWeight: '600', fontSize: 14, color: colors.text }}>{it.name}</Text>
              <Text style={{ fontSize: 13, color: colors.dim }}>{it.price === 0 ? 'Free' : `●${it.price}`}</Text>
              <Pressable
                accessibilityRole="button"
                disabled={equipped}
                onPress={btn.onPress}
                style={{ width: '100%', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, alignItems: 'center', backgroundColor: btn.bg }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: btn.fg }}>{btn.label}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
