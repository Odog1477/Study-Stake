import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { RoomScene } from '@/components/RoomScene';
import { Button, Card, FadeIn, Icon, Screen, SectionHeader, T, type IconName } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { outfitColor } from '@/lib/cosmetics';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { ItemType } from '@/lib/types';
import { color, radius, space } from '@/theme/tokens';

const LATER: { icon: IconName; title: string; body: string }[] = [
  { icon: 'book-open', title: 'Furniture', body: 'Desks, shelves and reading chairs that unlock as you study.' },
  { icon: 'feather', title: 'Plants', body: 'A small glasshouse corner that grows with your focus hours.' },
  { icon: 'sun', title: 'Lighting', body: 'Lamps and candlelight that follow the time of day.' },
];

export default function Room() {
  const { catalog, owned, equipped, refresh } = useAccount();
  const [busy, setBusy] = useState<string | null>(null);
  const rooms = catalog.filter((c) => c.item_type === 'room');
  const outfits = catalog.filter((c) => c.item_type === 'outfit');

  async function equip(type: ItemType, id: string) {
    setBusy(ownedKey(type, id));
    const { error } = await supabase.rpc('equip_cosmetic', { p_item_type: type, p_item_id: id });
    if (error) Alert.alert('Could not change that', errorMessage(error));
    await refresh();
    setBusy(null);
  }

  return (
    <Screen>
      <FadeIn style={{ gap: 4 }}>
        <T variant="overline">Your space</T>
        <T variant="title">Room</T>
      </FadeIn>

      <FadeIn delay={80}>
        <View style={{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: color.border }}>
          <RoomScene roomId={equipped?.room_id} outfitId={equipped?.outfit_id} />
        </View>
      </FadeIn>

      <SectionHeader title="Room" action="Shop" onAction={() => router.push('/shop')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
        {rooms.map((r) => {
          const has = owned.has(ownedKey('room', r.item_id));
          const on = equipped?.room_id === r.item_id;
          return (
            <Pressable
              key={r.item_id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !has }}
              accessibilityLabel={`${r.name}${has ? '' : ', not owned'}`}
              onPress={() => (has ? !on && equip('room', r.item_id) : router.push('/shop'))}
              style={{
                width: 150,
                borderRadius: radius.lg,
                overflow: 'hidden',
                borderWidth: 1.5,
                borderColor: on ? color.accent : color.border,
                backgroundColor: color.surface,
                opacity: busy === ownedKey('room', r.item_id) ? 0.5 : 1,
              }}>
              <View style={{ opacity: has ? 1 : 0.45 }}>
                <RoomScene roomId={r.item_id} outfitId={equipped?.outfit_id} animated={false} />
              </View>
              <View style={{ padding: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T variant="label" numberOfLines={1} style={{ flex: 1 }}>
                  {r.name}
                </T>
                {on ? <Icon name="check" size={15} tint={color.accent} /> : !has ? <Icon name="lock" size={14} tint={color.textMuted} /> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionHeader title="Outfit" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {outfits.map((o) => {
          const has = owned.has(ownedKey('outfit', o.item_id));
          const on = equipped?.outfit_id === o.item_id;
          return (
            <Pressable
              key={o.item_id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !has }}
              onPress={() => (has ? !on && equip('outfit', o.item_id) : router.push('/shop'))}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                minHeight: 44,
                paddingHorizontal: space.lg,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: on ? color.accent : color.border,
                backgroundColor: on ? color.accentSoft : color.surface,
                opacity: has ? 1 : 0.5,
              }}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: outfitColor(o.item_id) }} />
              <T variant="label" style={{ color: on ? color.text : color.textSecondary }}>{o.name}</T>
              {!has && <Icon name="lock" size={13} tint={color.textMuted} />}
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title="Coming to your room" />
      {LATER.map((l) => (
        <Card key={l.title} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <View style={{ width: 40, height: 40, borderRadius: radius.sm, backgroundColor: color.sageSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={l.icon} size={18} tint={color.sage} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="label">{l.title}</T>
            <T variant="caption">{l.body}</T>
          </View>
        </Card>
      ))}

      <Button title="Visit the shop" variant="secondary" icon="shopping-bag" onPress={() => router.push('/shop')} />
    </Screen>
  );
}
