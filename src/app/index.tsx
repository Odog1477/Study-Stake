import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Banner, Button, Card, Coin, Dim, SectionTitle, Screen, colors, styles } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { supabase } from '@/lib/supabase';
import type { StudySession } from '@/lib/types';

function outcome(s: StudySession): { label: string; delta: number; color: string } {
  if (s.status === 'success') {
    return { label: 'Completed', delta: (s.payout ?? s.stake) - s.stake, color: colors.mint };
  }
  if (s.status === 'cheat') return { label: 'Flagged — refunded', delta: 0, color: colors.accent };
  if (s.status === 'forfeit') return { label: 'Forfeited', delta: -s.stake, color: colors.coral };
  return { label: 'In progress', delta: 0, color: colors.dim };
}

export default function Home() {
  const { wallet, catalog, activeSession } = useAccount();
  const [recent, setRecent] = useState<StudySession[] | null>(null);
  const roomName = (id: string) => catalog.find((c) => c.item_type === 'room' && c.item_id === id)?.name ?? id;

  useFocusEffect(
    useCallback(() => {
      supabase
        .from('sessions')
        .select('*')
        .neq('status', 'active')
        .order('started_at', { ascending: false })
        .limit(6)
        .then(({ data }) => setRecent(data ?? []));
      // Re-run when the balance changes so settled pool winnings show up.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wallet?.balance]),
  );

  return (
    <Screen>
      <Text style={{ fontSize: 36, fontWeight: '700', color: colors.text }}>Welcome to Study Stake!</Text>

      {wallet?.staked_paused && (
        <Banner tone="coral">
          Staked sessions are paused (3 strikes). Practice sessions still work, and you can appeal a flag from your
          account page.
        </Banner>
      )}

      <View
        style={{
          backgroundImage: `linear-gradient(155deg, ${colors.accentSoft}, ${colors.surface})`,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 24,
          paddingVertical: 24,
          paddingHorizontal: 20,
          marginBottom: 6,
        }}>
        <Text style={{ color: colors.dim, fontSize: 13, fontWeight: '600', marginBottom: 4 }}>Your balance</Text>
        <Coin amount={` ${wallet?.balance ?? 0}`} style={{ fontSize: 38, fontWeight: '700', color: colors.text }} />
      </View>

      {activeSession ? (
        <Button title="Return to your session" onPress={() => router.push(`/session/${activeSession.id}`)} />
      ) : (
        <Button title="Start a study session" onPress={() => router.push('/setup')} />
      )}
      <Button title="Shop — outfits & rooms" variant="ghost" onPress={() => router.push('/shop')} />

      <SectionTitle>How it works</SectionTitle>
      <Card style={{ gap: 8 }}>
        <Text style={{ color: colors.text }}>🎯 Stake coins on finishing a focused session, phone-down, start to end.</Text>
        <Text style={{ color: colors.text }}>✅ Finish clean → get your stake back plus a share of what others forfeited.</Text>
        <Text style={{ color: colors.text }}>🚪 Leave early → you forfeit your stake, split among everyone who finished.</Text>
        <Text style={{ color: colors.text }}>
          🚩 Flagged for cheating → full refund, no winnings, and a strike. 3 strikes pauses staked sessions.
        </Text>
      </Card>

      <SectionTitle>Recent sessions</SectionTitle>
      {recent?.length === 0 && (
        <Card>
          <Dim>No sessions yet — your first one shows up here.</Dim>
        </Card>
      )}
      {recent?.map((s) => {
        const o = outcome(s);
        return (
          <Card key={s.id}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600', color: colors.text }}>
                  {s.duration_min} min · {roomName(s.room_id)}
                </Text>
                <Dim style={{ fontSize: 13 }}>{s.stake === 0 ? `Practice · ${o.label}` : o.label}</Dim>
              </View>
              <Text style={{ fontWeight: '700', color: o.color }}>
                {o.delta >= 0 ? '+' : ''}
                {o.delta}
              </Text>
            </View>
          </Card>
        );
      })}

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
        <Button title="Full history" variant="ghost" onPress={() => router.push('/history')} style={{ flex: 1 }} />
        <Button title="Account" variant="ghost" onPress={() => router.push('/profile')} style={{ flex: 1 }} />
      </View>
      <Dim style={{ fontSize: 12, textAlign: 'center', marginTop: 8 }}>Coins only — no real money yet.</Dim>
    </Screen>
  );
}
