import { useState } from 'react';
import { Alert, View } from 'react-native';

import { RoomScene } from '@/components/RoomScene';
import { Button, Choice, Coin, Screen, ScreenHeader, T } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { outfitColor } from '@/lib/cosmetics';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { CatalogItem, ItemType } from '@/lib/types';
import { color, radius, space } from '@/theme/tokens';

const TABS = ['Rooms', 'Outfits'] as const;

export default function Shop() {
  const { catalog, owned, equipped, wallet, refresh } = useAccount();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Rooms');
  const [busy, setBusy] = useState<string | null>(null);
  const type: ItemType = tab === 'Rooms' ? 'room' : 'outfit';
  const items = catalog.filter((c) => c.item_type === type);
  const balance = wallet?.balance ?? 0;

  async function act(item: CatalogItem, buyFirst: boolean) {
    setBusy(ownedKey(item.item_type, item.item_id));
    if (buyFirst) {
      const { error } = await supabase.rpc('purchase_cosmetic', { p_item_type: item.item_type, p_item_id: item.item_id });
      if (error) {
        Alert.alert('Could not buy', errorMessage(error));
        setBusy(null);
        return;
      }
    }
    const { error } = await supabase.rpc('equip_cosmetic', { p_item_type: item.item_type, p_item_id: item.item_id });
    if (error) Alert.alert('Could not equip', errorMessage(error));
    await refresh();
    setBusy(null);
  }

  function buy(item: CatalogItem) {
    if (balance < item.price) {
      Alert.alert('Not enough Focus Coins', `${item.name} costs ${item.price}. Complete staked sessions to earn more.`);
      return;
    }
    Alert.alert(`Buy ${item.name}?`, `${item.price} Focus Coins. It will be equipped straight away.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Buy', onPress: () => act(item, true) },
    ]);
  }

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="Shop" subtitle="Rooms and outfits, bought with Focus Coins you earn by studying." />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T variant="overline">Your balance</T>
        <Coin amount={balance} />
      </View>
      <Choice options={TABS} value={tab} onChange={setTab} equal />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md }}>
        {items.map((it) => {
          const key = ownedKey(it.item_type, it.item_id);
          const has = owned.has(key);
          const on = type === 'room' ? equipped?.room_id === it.item_id : equipped?.outfit_id === it.item_id;
          return (
            <View
              key={key}
              style={{
                width: '48.5%',
                backgroundColor: color.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: on ? color.accent : color.border,
                overflow: 'hidden',
              }}>
              {type === 'room' ? (
                <RoomScene roomId={it.item_id} outfitId={equipped?.outfit_id} animated={false} />
              ) : (
                <View style={{ aspectRatio: 4 / 3, backgroundColor: color.surfaceHigh, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: outfitColor(it.item_id), borderWidth: 3, borderColor: color.surfaceRaised }} />
                </View>
              )}
              <View style={{ padding: space.md, gap: space.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <T variant="label" numberOfLines={1} style={{ flex: 1 }}>{it.name}</T>
                  {!has && (it.price === 0 ? <T variant="caption">Free</T> : <Coin amount={it.price} size="sm" tint={color.textSecondary} />)}
                </View>
                {on ? (
                  <Button title="Equipped" size="sm" variant="ghost" icon="check" onPress={() => {}} disabled />
                ) : has ? (
                  <Button title="Equip" size="sm" variant="secondary" loading={busy === key} onPress={() => act(it, false)} />
                ) : (
                  <Button title="Buy" size="sm" loading={busy === key} onPress={() => buy(it)} />
                )}
              </View>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
