import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button, Header, Screen, Tabs, colors } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { outfitColor, roomGradient } from '@/lib/cosmetics';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { CatalogItem, ItemType } from '@/lib/types';

const TABS: ItemType[] = ['outfit', 'room'];

export default function Shop() {
  const { catalog, owned, equipped, wallet, refresh } = useAccount();
  const [tab, setTab] = useState<ItemType>('outfit');
  const [busy, setBusy] = useState<string | null>(null);

  async function equip(item: CatalogItem) {
    const { error } = await supabase.rpc('equip_cosmetic', { p_item_type: item.item_type, p_item_id: item.item_id });
    if (error) Alert.alert('Could not equip', errorMessage(error));
  }

  async function buy(item: CatalogItem) {
    if ((wallet?.balance ?? 0) < item.price) {
      Alert.alert('Not enough coins yet', 'Finish a session to earn more.');
      return;
    }
    const { error } = await supabase.rpc('purchase_cosmetic', { p_item_type: item.item_type, p_item_id: item.item_id });
    if (error) {
      Alert.alert('Could not buy', errorMessage(error));
      return;
    }
    await equip(item); // like the prototype: a new purchase is put on straight away
  }

  async function run(item: CatalogItem, fn: (i: CatalogItem) => Promise<void>) {
    setBusy(ownedKey(item.item_type, item.item_id));
    await fn(item);
    await refresh();
    setBusy(null);
  }

  const items = catalog.filter((c) => c.item_type === tab);

  return (
    <Screen>
      <Header title="Shop" onBack={() => router.back()} />
      <Tabs options={TABS} value={tab} onChange={setTab} label={(t) => (t === 'outfit' ? 'Outfits' : 'Rooms')} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {items.map((it) => {
          const key = ownedKey(it.item_type, it.item_id);
          const isOwned = owned.has(key);
          const isEquipped = tab === 'room' ? equipped?.room_id === it.item_id : equipped?.outfit_id === it.item_id;
          return (
            <View
              key={key}
              style={{
                width: '48%',
                flexGrow: 1,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                padding: 12,
                gap: 8,
                alignItems: 'center',
              }}>
              <View
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  ...(tab === 'outfit'
                    ? { backgroundColor: outfitColor(it.item_id) }
                    : { backgroundImage: roomGradient(it.item_id) }),
                }}
              />
              <Text style={{ fontWeight: '600', fontSize: 14, color: colors.text }}>{it.name}</Text>
              <Text style={{ fontSize: 13, color: colors.dim }}>{it.price === 0 ? 'Free' : `●${it.price}`}</Text>
              {isEquipped ? (
                <View style={{ backgroundColor: colors.mintSoft, borderRadius: 10, paddingVertical: 8, width: '100%', alignItems: 'center' }}>
                  <Text style={{ color: colors.mint, fontWeight: '600', fontSize: 13 }}>Equipped</Text>
                </View>
              ) : isOwned ? (
                <Button title="Equip" variant="ghost" small loading={busy === key} onPress={() => run(it, equip)} style={{ width: '100%' }} />
              ) : (
                <Button title="Buy" small loading={busy === key} onPress={() => run(it, buy)} style={{ width: '100%' }} />
              )}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
