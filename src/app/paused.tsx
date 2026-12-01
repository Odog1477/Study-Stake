import { router } from 'expo-router';
import { View } from 'react-native';

import { Badge, Button, Dim, H2, Screen, colors } from '@/components/ui';

export default function Paused() {
  return (
    <Screen>
      <View style={{ marginTop: 40 }}>
        <Badge emoji="🚫" bg={colors.coralSoft} />
        <H2 style={{ textAlign: 'center', marginVertical: 12 }}>Staked sessions paused</H2>
        <Dim style={{ textAlign: 'center' }}>
          Three strikes means staked sessions are on hold for this account. Everything you were flagged for was fully
          refunded — no coins were lost.
        </Dim>
        <Button
          title="Back to home"
          variant="ghost"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={{ marginTop: 20 }}
        />
      </View>
    </Screen>
  );
}
