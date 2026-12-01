import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { Badge, Button, Card, Dim, H2, Screen, colors, styles } from '@/components/ui';
import { useGame } from '@/lib/game';

function Line({ left, right, bold, dim }: { left: string; right: string; bold?: boolean; dim?: boolean }) {
  const s = { color: dim ? colors.dim : colors.text, fontSize: dim ? 13 : 16, fontWeight: bold ? ('700' as const) : undefined };
  return (
    <View style={styles.row}>
      <Text style={[s, { flex: 1 }]}>{left}</Text>
      <Text style={[s, { fontWeight: dim ? undefined : '700' }]}>{right}</Text>
    </View>
  );
}

export default function Result() {
  const { result: r, state } = useGame();

  function home() {
    if (state.banned) router.replace('/paused');
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <Screen>
      {r?.type === 'success' && (
        <>
          <Badge emoji="✅" bg={colors.mintSoft} />
          <H2 style={{ textAlign: 'center', marginVertical: 4 }}>Session complete</H2>
          <Dim style={{ textAlign: 'center' }}>You stayed focused the whole way.</Dim>
          <Card style={{ marginTop: 14, gap: 4 }}>
            <Line left="Stake returned" right={`●${r.stake}`} />
            <Line left={`${r.completedCount} people finished, ${r.failedCount} forfeited`} right={`●${r.share} share`} />
            <Line dim left="House fee (10% of forfeits)" right={`−●${r.houseCut}`} />
            <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 10 }} />
            <Line bold left="Total back" right={`●${r.payout}`} />
          </Card>
        </>
      )}
      {r?.type === 'forfeit' && (
        <>
          <Badge emoji="🚪" bg={colors.coralSoft} />
          <H2 style={{ textAlign: 'center', marginVertical: 4 }}>Left early</H2>
          <Dim style={{ textAlign: 'center' }}>
            Your stake of ●{r.stake} was forfeited and split among everyone who finished their session.
          </Dim>
        </>
      )}
      {r?.type === 'cheat' && (
        <>
          <Badge emoji="🚩" bg={colors.accentSoft} />
          <H2 style={{ textAlign: 'center', marginVertical: 4 }}>Flagged for leaving the app</H2>
          <Dim style={{ textAlign: 'center' }}>
            Your stake of ●{r.stake} was fully refunded. No winnings this time, and a strike was added ({r.strikes}/3).
          </Dim>
        </>
      )}
      <View style={{ marginTop: 18 }}>
        <Button title="Back to home" onPress={home} />
      </View>
    </Screen>
  );
}
