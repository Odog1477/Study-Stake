import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button, Card, H1, H2, Muted, Screen, colors, styles } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { CatalogItem, ItemType } from '@/lib/types';

export default function Shop() {
  const { catalog, owned, equipped, wallet, refresh } = useAccount();
  const [busy, setBusy] = useState<string | null>(null);

  async function act(item: CatalogItem, action: 'purchase_cosmetic' | 'equip_cosmetic') {
    setBusy(ownedKey(item.item_type, item.item_id));
    const { error } = await supabase.rpc(action, { p_item_type: item.item_type, p_item_id: item.item_id });
    setBusy(null);
    if (error) Alert.alert('Could not do that', errorMessage(error));
    await refresh();
  }

  function buy(item: CatalogItem) {
    Alert.alert(`Buy ${item.name}?`, `This costs ${item.price} coins.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Buy', onPress: () => act(item, 'purchase_cosmetic') },
    ]);
  }

  const section = (type: ItemType, label: string) => (
    <Card>
      <H2>{label}</H2>
      {catalog
        .filter((c) => c.item_type === type)
        .map((item) => {
          const key = ownedKey(item.item_type, item.item_id);
          const isOwned = owned.has(key);
          const isEquipped = type === 'room' ? equipped?.room_id === item.item_id : equipped?.outfit_id === item.item_id;
          return (
            <View key={key} style={[styles.row, { paddingVertical: 6 }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: colors.text }}>{item.name}</Text>
                <Muted>{item.price === 0 ? 'Free' : `${item.price} coins`}</Muted>
              </View>
              <View style={{ width: 120 }}>
                {isEquipped ? (
                  <Muted>Equipped</Muted>
                ) : isOwned ? (
                  <Button title="Equip" variant="secondary" onPress={() => act(item, 'equip_cosmetic')} loading={busy === key} />
                ) : (
                  <Button
                    title="Buy"
                    onPress={() => buy(item)}
                    loading={busy === key}
                    disabled={(wallet?.balance ?? 0) < item.price}
                  />
                )}
              </View>
            </View>
          );
        })}
    </Card>
  );

  return (
    <Screen>
      <H1>Shop</H1>
      <Muted>Balance: {wallet?.balance ?? '–'} coins</Muted>
      {section('room', 'Rooms')}
      {section('outfit', 'Outfits')}
    </Screen>
  );
}
