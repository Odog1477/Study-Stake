import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Button, Card, Choice, H1, H2, Muted, Screen, colors, styles } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { StudySession } from '@/lib/types';

export default function Home() {
  const { wallet, config, catalog, owned, equipped, activeSession, refresh } = useAccount();
  const [duration, setDuration] = useState<number | null>(null);
  const [stake, setStake] = useState<number>(0);
  const [room, setRoom] = useState<string>('library');
  const [busy, setBusy] = useState(false);

  const durations = config?.allowed_durations ?? [];
  const paused = !!wallet?.staked_paused;
  const stakes = useMemo(() => [0, ...(config?.allowed_stakes ?? [])], [config]);
  const rooms = catalog.filter((c) => c.item_type === 'room' && owned.has(ownedKey('room', c.item_id)));

  useEffect(() => {
    if (duration === null && durations.length) setDuration(durations.includes(25) ? 25 : durations[0]);
  }, [durations, duration]);
  useEffect(() => {
    if (equipped) setRoom(equipped.room_id);
  }, [equipped]);
  useEffect(() => {
    if (paused) setStake(0);
  }, [paused]);

  function confirmStart() {
    if (!duration) return;
    const what = stake === 0 ? 'a practice session (no coins at stake)' : `${stake} coins`;
    Alert.alert(
      `Start ${duration} minutes?`,
      `You are putting up ${what}.\n\nKeep StudyStake open the whole time. Leaving the app or missing a check-in flags the session.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start', onPress: start },
      ],
    );
  }

  async function start() {
    setBusy(true);
    const { data, error } = await supabase.rpc('start_session', {
      p_duration_min: duration,
      p_stake: stake,
      p_room_id: room,
    });
    setBusy(false);
    if (error) {
      Alert.alert('Could not start', errorMessage(error));
      return;
    }
    await refresh();
    router.push(`/session/${(data as StudySession).id}`);
  }

  return (
    <Screen>
      <H1>Study</H1>
      <Card>
        <View style={styles.row}>
          <View>
            <Muted>Balance</Muted>
            <Text style={{ fontSize: 32, fontWeight: '700', color: colors.text }}>{wallet?.balance ?? '–'} coins</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Muted>Strikes</Muted>
            <Text style={{ fontSize: 24, fontWeight: '700', color: wallet?.strikes ? colors.warn : colors.text }}>
              {wallet?.strikes ?? 0} / {config?.strike_limit ?? 3}
            </Text>
          </View>
        </View>
        {paused && (
          <Text style={{ color: colors.danger }}>
            Staked sessions are paused on this account. Practice mode is still available, and you can appeal a flag
            from your Profile.
          </Text>
        )}
      </Card>

      {activeSession ? (
        <Card>
          <H2>Session in progress</H2>
          <Muted>
            {activeSession.duration_min} min · {activeSession.stake ? `${activeSession.stake} coins` : 'practice'}
          </Muted>
          <Button title="Return to session" onPress={() => router.push(`/session/${activeSession.id}`)} />
        </Card>
      ) : (
        <Card>
          <H2>New session</H2>
          <Muted>Length</Muted>
          {duration !== null && (
            <Choice options={durations} value={duration} onChange={setDuration} format={(d) => `${d} min`} />
          )}
          <Muted>Stake</Muted>
          <Choice
            options={paused ? [0] : stakes}
            value={stake}
            onChange={setStake}
            format={(s) => (s === 0 ? 'Practice' : `${s} coins`)}
          />
          {rooms.length > 1 && (
            <>
              <Muted>Room</Muted>
              <Choice
                options={rooms.map((r) => r.item_id)}
                value={room}
                onChange={setRoom}
                format={(id) => rooms.find((r) => r.item_id === id)?.name ?? id}
              />
            </>
          )}
          <Button
            title="Start session"
            onPress={confirmStart}
            loading={busy}
            disabled={!duration || (stake > 0 && (wallet?.balance ?? 0) < stake)}
          />
        </Card>
      )}

      <Card>
        <H2>How it works</H2>
        <Muted>• Finish with the app open the whole time: your stake comes back, plus an even share of what others in your pool forfeited (minus a small house cut from the forfeits only).</Muted>
        <Muted>• Give up early: you lose your stake to the pool.</Muted>
        <Muted>• Leave the app or miss a check-in: full refund, no winnings, and a strike. Three strikes pauses staked sessions.</Muted>
      </Card>
    </Screen>
  );
}
