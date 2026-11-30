import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Modal, Text, View } from 'react-native';

import { Button, Card, H1, H2, Muted, Screen, colors } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { errorCode, errorMessage } from '@/lib/errors';
import { serverNow, syncServerClock } from '@/lib/serverClock';
import { supabase } from '@/lib/supabase';
import type { FlagReason, PoolSummary, StudySession } from '@/lib/types';

const POLL_MS = 3000;
const POOL_POLL_MS = 15000;
const leftAppKey = (id: string) => `studystake:left-app:${id}`;

const FLAG_TEXT: Record<FlagReason, string> = {
  left_app: 'You left the app during the session.',
  missed_checkin: 'A check-in was not answered in time.',
  no_completion: 'The session was never claimed after the timer ended.',
};

function fmt(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refresh } = useAccount();
  const [session, setSession] = useState<StudySession | null>(null);
  const [checkin, setCheckin] = useState<{ id: string; dueAt: number } | null>(null);
  const [pool, setPool] = useState<PoolSummary | null>(null);
  const [now, setNow] = useState(serverNow());
  const [busy, setBusy] = useState(false);
  const completing = useRef(false);

  // Keep the screen on: an auto-lock would background the app and flag the session.
  useKeepAwake();

  const active = session?.status === 'active';

  const loadSession = useCallback(async () => {
    const { data } = await supabase.from('sessions').select('*').eq('id', id).maybeSingle();
    if (data) setSession(data);
    return data as StudySession | null;
  }, [id]);

  // Foreground lock. If the app gets backgrounded, report it. The request may
  // not make it out before the OS suspends us, so we also persist a marker and
  // re-report on return / next launch. Server check-ins are the backstop.
  const reportLeftApp = useCallback(async () => {
    await AsyncStorage.setItem(leftAppKey(id), '1');
    const { data, error } = await supabase.rpc('report_left_app', { p_session: id });
    if (!error) {
      await AsyncStorage.removeItem(leftAppKey(id));
      setSession(data as StudySession);
    }
  }, [id]);

  useEffect(() => {
    (async () => {
      await syncServerClock();
      const s = await loadSession();
      if (s?.status === 'active' && (await AsyncStorage.getItem(leftAppKey(id)))) await reportLeftApp();
    })();
  }, [id, loadSession, reportLeftApp]);

  useEffect(() => {
    if (!active) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') reportLeftApp();
      if (state === 'active') {
        AsyncStorage.getItem(leftAppKey(id)).then((v) => {
          if (v) reportLeftApp();
        });
      }
    });
    // Android hardware back: ask instead of silently leaving.
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmGiveUp();
      return true;
    });
    return () => {
      sub.remove();
      back.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, id, reportLeftApp]);

  // Display tick.
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(t);
  }, [active]);

  // Ask the server whether a check-in is due (the schedule is hidden from us).
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const poll = async () => {
      const { data, error } = await supabase.rpc('get_due_checkin', { p_session: id });
      if (cancelled || error || !data) return;
      if (data.status !== 'active') {
        setCheckin(null);
        loadSession();
        return;
      }
      setCheckin(data.checkin_id ? { id: data.checkin_id, dueAt: new Date(data.checkin_due_at).getTime() } : null);
    };
    poll();
    const t = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [active, id, loadSession]);

  // Pool numbers (live-ish), and keep polling after the end until the pool settles.
  useEffect(() => {
    if (!session?.pool_id) return;
    let cancelled = false;
    const poll = async () => {
      const { data } = await supabase.rpc('get_pool_summary', { p_pool: session.pool_id });
      if (cancelled || !data) return;
      setPool(data as PoolSummary);
      if ((data as PoolSummary).status === 'settled' && session.status !== 'active') {
        loadSession();
        refresh();
      }
    };
    poll();
    const t = setInterval(poll, POOL_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [session?.pool_id, session?.status, loadSession, refresh]);

  const endsAt = session ? new Date(session.ends_at).getTime() : 0;
  const remaining = endsAt - now;

  // When the server's timer is up, claim the session. The server re-checks.
  useEffect(() => {
    if (!active || remaining > 0 || completing.current) return;
    completing.current = true;
    const claim = async (attempt = 0): Promise<void> => {
      const { data, error } = await supabase.rpc('complete_session', { p_session: id });
      if (error && errorCode(error) === 'session_not_finished' && attempt < 10) {
        await new Promise((r) => setTimeout(r, 1000));
        return claim(attempt + 1);
      }
      if (error) {
        completing.current = false;
        Alert.alert('Could not claim session', errorMessage(error));
        return;
      }
      setSession(data as StudySession);
      refresh();
    };
    claim();
  }, [active, remaining, id, refresh]);

  async function answerCheckin() {
    if (!checkin) return;
    const { data, error } = await supabase.rpc('answer_checkin', { p_checkin: checkin.id });
    setCheckin(null);
    if (error) Alert.alert('Check-in failed', errorMessage(error));
    else if (data.status !== 'active') loadSession();
  }

  function confirmGiveUp() {
    Alert.alert(
      'Give up?',
      session?.stake ? `You will lose your ${session.stake} coin stake to the pool.` : 'This ends your practice session.',
      [
        { text: 'Keep studying', style: 'cancel' },
        { text: 'Give up', style: 'destructive', onPress: giveUp },
      ],
    );
  }

  async function giveUp() {
    setBusy(true);
    const { data, error } = await supabase.rpc('forfeit_session', { p_session: id });
    setBusy(false);
    if (error) Alert.alert('Could not give up', errorMessage(error));
    else {
      setSession(data as StudySession);
      refresh();
    }
  }

  if (!session) {
    return (
      <Screen>
        <Muted>Loading session…</Muted>
      </Screen>
    );
  }

  if (!active) return <Result session={session} pool={pool} />;

  const progress = 1 - Math.max(0, remaining) / (session.duration_min * 60_000);
  const checkinLeft = checkin ? Math.max(0, Math.ceil((checkin.dueAt - now) / 1000)) : 0;

  return (
    <Screen scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
        <Muted>
          {session.duration_min} min · {session.stake ? `${session.stake} coins staked` : 'practice'} · {session.room_id}
        </Muted>
        <Text style={{ fontSize: 72, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] }}>
          {fmt(remaining)}
        </Text>
        <View style={{ width: '100%', height: 8, backgroundColor: colors.border, borderRadius: 4 }}>
          <View
            style={{ width: `${progress * 100}%`, height: 8, backgroundColor: colors.primary, borderRadius: 4 }}
          />
        </View>
        {pool && (
          <Muted>
            Pool: {pool.members} in · {pool.active} studying · {pool.forfeited} gave up · {pool.forfeit_total} coins
            forfeited
          </Muted>
        )}
        <Muted>Keep this screen open. Check-ins will pop up at random times.</Muted>
      </View>
      <Button title="Give up" variant="secondary" onPress={confirmGiveUp} loading={busy} />

      <Modal visible={!!checkin} transparent animationType="fade" onRequestClose={answerCheckin}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 }}>
          <Card style={{ alignItems: 'center', gap: 12 }}>
            <H2>Still there?</H2>
            <Muted>Tap within {checkinLeft}s to keep your session.</Muted>
            <Button title="I'm here" onPress={answerCheckin} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

function Result({ session, pool }: { session: StudySession; pool: PoolSummary | null }) {
  const settled = !session.pool_id || pool?.status === 'settled';
  const winnings = settled && session.payout !== null ? session.payout - session.stake : null;

  let title = '';
  let body = '';
  if (session.status === 'success') {
    title = 'Session complete';
    if (!session.stake) body = 'Nice work. Practice sessions have no coins at stake.';
    else if (!settled) body = `Your ${session.stake} coins are back. Winnings land when everyone in your pool has finished.`;
    else body = `Your ${session.stake} coins are back, plus ${winnings ?? 0} coins from the pool.`;
  } else if (session.status === 'forfeit') {
    title = 'Session ended early';
    body = session.stake ? `Your ${session.stake} coin stake went to the pool.` : 'Practice session ended.';
  } else {
    title = 'Session flagged';
    body = `${session.flag_reason ? FLAG_TEXT[session.flag_reason] : ''} ${
      session.stake
        ? `Your ${session.stake} coins were refunded and a strike was added. If this was a mistake you can appeal from your Profile.`
        : 'Practice sessions do not add strikes.'
    }`;
  }

  return (
    <Screen>
      <H1>{title}</H1>
      <Card>
        <Text style={{ fontSize: 16, color: colors.text }}>{body}</Text>
        {pool && (
          <Muted>
            Pool {pool.status}: {pool.finished} finished, {pool.forfeited} gave up, {pool.flagged} flagged,{' '}
            {pool.active} still studying.
          </Muted>
        )}
      </Card>
      <Button title="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
