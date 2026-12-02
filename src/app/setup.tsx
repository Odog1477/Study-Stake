import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, View } from 'react-native';

import { Button, Card, Choice, Coin, Row, Screen, ScreenHeader, SectionHeader, T } from '@/components/ui';
import { ownedKey, useAccount } from '@/lib/account';
import { errorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { StudySession } from '@/lib/types';
import { color, space } from '@/theme/tokens';

export default function Setup() {
  const { wallet, config, catalog, owned, equipped, refresh } = useAccount();
  const paused = !!wallet?.staked_paused;
  const durations = config?.allowed_durations ?? [];
  const stakes = useMemo(() => (paused ? [0] : [0, ...(config?.allowed_stakes ?? [])]), [paused, config]);
  const rooms = catalog.filter((c) => c.item_type === 'room' && owned.has(ownedKey('room', c.item_id)));

  const [dur, setDur] = useState<number | null>(null);
  const [stake, setStake] = useState<number | null>(null);
  const [room, setRoom] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (dur === null && durations.length) setDur(durations.includes(25) ? 25 : durations[0]);
  }, [durations, dur]);
  useEffect(() => {
    if (room === null && equipped) setRoom(equipped.room_id);
  }, [equipped, room]);
  // Default to the smallest real stake (or practice when paused); keep the
  // user's pick unless it stops being allowed.
  const picked = useRef(false);
  useEffect(() => {
    setStake((s) => (picked.current && s !== null && stakes.includes(s) ? s : stakes[Math.min(1, stakes.length - 1)]));
  }, [stakes]);

  const balance = wallet?.balance ?? 0;
  const amount = stake ?? 0;
  const tooPoor = amount > balance;

  async function start() {
    if (!dur || !room) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('start_session', { p_duration_min: dur, p_stake: amount, p_room_id: room });
    setBusy(false);
    if (error) {
      Alert.alert('Could not start', errorMessage(error));
      return;
    }
    await refresh();
    router.replace(`/session/${(data as StudySession).id}`);
  }

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title="New session" subtitle="Choose how long you'll focus and what you'll commit. Both lock in when you begin." />

      {paused && (
        <Card style={{ flexDirection: 'row', gap: space.md }}>
          <T variant="caption" style={{ color: color.danger, flex: 1 }}>
            Staked sessions are paused on this account. Practice sessions are still available.
          </T>
        </Card>
      )}

      <SectionHeader title="Length" />
      <Choice options={durations} value={dur} onChange={setDur} label={(d) => `${d} min`} equal />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.sm }}>
        <T variant="overline">Stake</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T variant="caption">Balance</T>
          <Coin amount={balance} size="sm" tint={color.textSecondary} />
        </View>
      </View>
      <Choice
        options={stakes}
        value={stake}
        onChange={(s) => {
          picked.current = true;
          setStake(s);
        }}
        label={(s) => (s === 0 ? 'Practice' : `${s}`)}
        equal
      />

      {rooms.length > 1 && (
        <>
          <SectionHeader title="Room" />
          <Choice options={rooms.map((r) => r.item_id)} value={room} onChange={setRoom} label={(id) => rooms.find((r) => r.item_id === id)?.name ?? id} />
        </>
      )}

      <SectionHeader title="What's at stake" />
      <Card style={{ paddingVertical: space.xs }}>
        {amount === 0 ? (
          <Row icon="feather" title="Practice session" subtitle="Nothing at stake, no winnings, and no strikes." last />
        ) : (
          <>
            <Row icon="check-circle" iconTint={color.success} title="Finish" subtitle={`Your ${amount} back, plus a share of forfeits`} />
            <Row icon="x-circle" iconTint={color.danger} title="End early" subtitle={`You forfeit ${amount} to the pool`} />
            <Row icon="flag" title="Leave the app or miss a check-in" subtitle={`${amount} refunded, no winnings, one strike`} last />
          </>
        )}
      </Card>

      {tooPoor && <T variant="caption" style={{ color: color.danger }}>That stake is more than your balance.</T>}

      <Button
        title={amount === 0 ? 'Begin practice' : `Commit ${amount} and begin`}
        icon="play"
        onPress={start}
        loading={busy}
        disabled={!dur || !room || stake === null || tooPoor}
        style={{ marginTop: space.sm }}
      />
    </Screen>
  );
}
