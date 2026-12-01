import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Banner, Button, Card, SectionTitle, Screen, colors, styles } from '@/components/ui';
import { STAKE_OPTS, roomById, useGame } from '@/lib/game';

const HOW = [
  '🎯 Stake coins on finishing a focused session, phone-down, start to end.',
  '✅ Finish clean → get your stake back plus a share of what others forfeited.',
  '🚪 Leave early → you forfeit your stake, split among everyone who finished.',
  '🚩 Flagged for cheating → full refund, no winnings, and a strike. 3 strikes pauses staked sessions.',
];

let launchChecked = false;

export default function Home() {
  const { state } = useGame();
  // Like the prototype: a paused account lands on the paused screen at launch (once).
  const [launchPaused] = useState(() => {
    const paused = !launchChecked && state.banned;
    launchChecked = true;
    return paused;
  });
  if (launchPaused) return <Redirect href="/paused" />;

  function start() {
    if (state.banned) {
      router.push('/paused');
      return;
    }
    if (state.balance < STAKE_OPTS[0]) {
      Alert.alert('', "Not enough coins to stake. Visit the shop's earlier sessions or lower your stake next time.");
    }
    router.push('/setup');
  }

  return (
    <Screen>
      <Banner warn>Playing locally on this device only — this device isn't signed in to sync.</Banner>

      <View
        style={{
          backgroundImage: `linear-gradient(155deg, ${colors.accentSoft}, ${colors.surface})`,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 24,
          paddingVertical: 24,
          paddingHorizontal: 20,
          marginBottom: 18,
        }}>
        <Text style={{ color: colors.dim, fontSize: 13, fontWeight: '600', marginBottom: 4 }}>Your balance</Text>
        <Text style={{ fontSize: 38, fontWeight: '600', color: colors.text }}>
          <Text style={{ color: colors.accent }}>●</Text> {state.balance}
        </Text>
      </View>

      <View style={styles.stack}>
        <Button title="Start a study session" onPress={start} />
        <Button title="Shop — outfits & rooms" variant="ghost" onPress={() => router.push('/shop')} />
      </View>

      <SectionTitle>How it works</SectionTitle>
      <Card style={{ gap: 8 }}>
        {HOW.map((line) => (
          <Text key={line} style={{ color: colors.text, fontSize: 16, lineHeight: 23 }}>
            {line}
          </Text>
        ))}
      </Card>

      <SectionTitle>Recent sessions</SectionTitle>
      <View style={styles.stack}>
        {state.history.length === 0 ? (
          <Card>
            <Text style={{ color: colors.dim, fontSize: 16 }}>No sessions yet — your first one shows up here.</Text>
          </Card>
        ) : (
          state.history.slice(0, 6).map((h, i) => {
            const color = h.type === 'success' ? colors.mint : h.type === 'cheat' ? colors.accent : colors.coral;
            const label = h.type === 'success' ? 'Completed' : h.type === 'cheat' ? 'Flagged — refunded' : 'Forfeited';
            return (
              <Card key={i}>
                <View style={styles.row}>
                  <View>
                    <Text style={{ fontWeight: '600', fontSize: 16, color: colors.text }}>
                      {h.dur} min · {roomById(h.room).name}
                    </Text>
                    <Text style={{ color: colors.dim, fontSize: 13 }}>{label}</Text>
                  </View>
                  <Text style={{ fontWeight: '700', fontSize: 16, color }}>
                    {h.delta >= 0 ? '+' : ''}
                    {h.delta}
                  </Text>
                </View>
              </Card>
            );
          })
        )}
      </View>
    </Screen>
  );
}
