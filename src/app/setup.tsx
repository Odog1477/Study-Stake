import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { Banner, Button, Card, Chips, Dim, SectionTitle, Screen, Title, colors } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { StudySession } from '@/lib/types';

export default function Setup() {
  const { wallet, config, catalog, owned, equipped, refresh } = useAccount();
  const paused = !!wallet?.staked_paused;
  const durations = config?.allowed_durations ?? [];
  const stakes = paused ? [0] : [0, ...(config?.allowed_stakes ?? [])];
  const rooms = catalog.filter((c) => c.item_type === 'room' && owned.has(ownedKey('room', c.item_id)));

  const [dur, setDur] = useState<number | null>(null);
  const [stake, setStake] = useState<number>(paused ? 0 : 25);
  const [room, setRoom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (dur === null && durations.length) setDur(durations.includes(25) ? 25 : durations[0]);
  }, [durations, dur]);
  useEffect(() => {
    if (room === null && equipped) setRoom(equipped.room_id);
  }, [equipped, room]);
  useEffect(() => {
    if (!stakes.includes(stake)) setStake(stakes[stakes.length > 1 ? 1 : 0]);
  }, [stakes, stake]);

  const tooPoor = stake > (wallet?.balance ?? 0);

  async function start() {
    if (!dur || !room) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('start_session', { p_duration_min: dur, p_stake: stake, p_room_id: room });
    setBusy(false);
    if (error) {
      Alert.alert('Could not start', errorMessage(error));
      return;
    }
    await refresh();
    router.replace(`/session/${(data as StudySession).id}`);
  }

  return (
    <Screen>
      <View>
        <Title>Set up your session</Title>
        <Dim>Pick a length and a stake. Both lock in once you start.</Dim>
      </View>

      {paused && <Banner tone="coral">Staked sessions are paused on this account. Practice is still open.</Banner>}

      <SectionTitle>Length</SectionTitle>
      <Chips options={durations} value={dur} onChange={setDur} label={(d) => `${d} min`} />

      <SectionTitle>Stake</SectionTitle>
      <Chips options={stakes} value={stake} onChange={setStake} label={(s) => (s === 0 ? 'Practice' : `● ${s}`)} />

      <SectionTitle>Room</SectionTitle>
      <Chips
        options={rooms.map((r) => r.item_id)}
        value={room}
        onChange={setRoom}
        label={(id) => rooms.find((r) => r.item_id === id)?.name ?? id}
      />

      <Card style={{ marginVertical: 6 }}>
        {stake === 0 ? (
          <Text style={{ color: colors.text, lineHeight: 21 }}>
            Practice session: nothing at stake, no winnings, and no strikes if you get flagged.
          </Text>
        ) : (
          <Text style={{ color: colors.text, lineHeight: 21 }}>
            If you finish: stake back + a share of what others forfeit.{'\n'}
            If you leave early: you forfeit <Text style={{ fontWeight: '700' }}>●{stake}</Text>, split among everyone
            who finishes.{'\n'}
            If you're flagged: full refund of <Text style={{ fontWeight: '700' }}>●{stake}</Text> + 1 strike.
          </Text>
        )}
        <Dim style={{ fontSize: 13 }}>Keep StudyStake open the whole time. Check-ins pop up at random.</Dim>
      </Card>
      {tooPoor && <Banner tone="coral">That stake is more than your balance.</Banner>}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Back" variant="ghost" onPress={() => router.back()} style={{ flex: 1 }} />
        <Button
          title="Lock in & start"
          onPress={start}
          loading={busy}
          disabled={!dur || !room || tooPoor}
          style={{ flex: 1 }}
        />
      </View>
    </Screen>
  );
}
