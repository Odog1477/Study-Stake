import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Text, View, useWindowDimensions } from 'react-native';

import { Buddy } from '@/components/Buddy';
import { Button, Card, Dim, Screen, Title, colors, styles } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { outfitColor, roomGradient } from '@/lib/cosmetics';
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
  const { refresh, equipped } = useAccount();
  const { width } = useWindowDimensions();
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
        <Dim>Loading session…</Dim>
      </Screen>
    );
  }

  if (!active) return <Result session={session} pool={pool} />;

  const progress = 1 - Math.max(0, remaining) / (session.duration_min * 60_000);
  const checkinLeft = checkin ? Math.max(0, Math.ceil((checkin.dueAt - now) / 1000)) : 0;
  const stageSize = Math.min(width, 480) - 36;

  return (
    <Screen>
      <View
        style={{
          width: stageSize,
          height: stageSize,
          borderRadius: 24,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundImage: roomGradient(session.room_id),
        }}>
        <View style={{ position: 'absolute', top: 16, left: 0, right: 0, alignItems: 'center' }}>
          <View style={{ backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 18 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {fmt(remaining)}
            </Text>
          </View>
        </View>

        <Buddy size={stageSize * 0.46} outfit={outfitColor(equipped?.outfit_id ?? 'hoodie')} />

        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 6, backgroundColor: 'rgba(255,255,255,0.25)' }}>
          <View style={{ height: 6, width: `${progress * 100}%`, backgroundColor: colors.accent }} />
        </View>

        {checkin && (
          <View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(10,12,18,0.72)',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              padding: 20,
            }}>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>Still here? Tap in {checkinLeft}s</Text>
            <Button title="I'm here ✓" onPress={answerCheckin} style={{ paddingHorizontal: 28 }} />
          </View>
        )}
      </View>

      <Text style={{ textAlign: 'center', color: colors.dim, fontSize: 13 }}>
        {session.stake ? (
          <>
            Staked <Text style={{ color: colors.accent }}>●</Text>
            <Text style={{ fontWeight: '700' }}>{session.stake}</Text> · stay in the app the whole time
          </>
        ) : (
          'Practice session · stay in the app the whole time'
        )}
      </Text>
      {pool && (
        <Dim style={{ textAlign: 'center', fontSize: 13 }}>
          Your pool: {pool.members} in · {pool.active} studying · {pool.forfeited} left early
        </Dim>
      )}
      <Button
        title={session.stake ? 'Leave early (forfeit stake)' : 'End practice session'}
        variant="coral"
        onPress={confirmGiveUp}
        loading={busy}
      />
    </Screen>
  );
}

function Line({ left, right, dim }: { left: string; right: string; dim?: boolean }) {
  const style = { color: dim ? colors.dim : colors.text, fontSize: dim ? 13 : 15 };
  return (
    <View style={styles.row}>
      <Text style={[style, { flex: 1 }]}>{left}</Text>
      <Text style={[style, !dim && { fontWeight: '700' }]}>{right}</Text>
    </View>
  );
}

function Result({ session, pool }: { session: StudySession; pool: PoolSummary | null }) {
  const settled = !session.pool_id || pool?.status === 'settled';
  const share = settled && session.payout !== null ? session.payout - session.stake : null;

  let badge = '';
  let badgeBg = '';
  let title = '';
  let body = '';
  if (session.status === 'success') {
    badge = '✅';
    badgeBg = colors.mintSoft;
    title = 'Session complete';
    body = session.stake
      ? settled
        ? 'You stayed focused the whole way.'
        : 'You stayed focused the whole way. Your stake is back; your share of the pool lands when everyone in it has finished.'
      : 'Nice work. Practice sessions have nothing at stake.';
  } else if (session.status === 'forfeit') {
    badge = '🚪';
    badgeBg = colors.coralSoft;
    title = 'Left early';
    body = session.stake
      ? `Your stake of ●${session.stake} was forfeited and split among everyone who finished their session.`
      : 'Practice session ended.';
  } else {
    badge = '🚩';
    badgeBg = colors.accentSoft;
    title = session.flag_reason === 'missed_checkin' ? 'Missed a check-in' : 'Flagged for leaving the app';
    body = `${session.flag_reason ? FLAG_TEXT[session.flag_reason] : ''} ${
      session.stake
        ? `Your stake of ●${session.stake} was fully refunded. No winnings this time, and a strike was added. If this was a mistake you can appeal from your account page.`
        : 'Practice sessions do not add strikes.'
    }`;
  }

  // The house keeps the cut plus any rounding remainder from the forfeits.
  const houseFee = pool && pool.share_per_winner !== null ? pool.forfeit_total - pool.share_per_winner * pool.finished : null;

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: 10, gap: 6 }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: badgeBg,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 8,
          }}>
          <Text style={{ fontSize: 32 }}>{badge}</Text>
        </View>
        <Title>{title}</Title>
        <Dim style={{ textAlign: 'center' }}>{body}</Dim>
      </View>

      {session.status === 'success' && session.stake > 0 && (
        <Card style={{ marginTop: 8 }}>
          <Line left="Stake returned" right={`●${session.stake}`} />
          {settled && pool ? (
            <>
              <Line
                left={`${pool.finished} finished, ${pool.forfeited} forfeited`}
                right={`●${share ?? 0} share`}
              />
              {houseFee !== null && houseFee > 0 && <Line dim left="House fee (from forfeits only)" right={`−●${houseFee}`} />}
              <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
              <Line left="Total back" right={`●${session.payout ?? session.stake}`} />
            </>
          ) : (
            <Dim style={{ fontSize: 13 }}>
              {pool
                ? pool.active > 0 ? `Waiting on ${pool.active} ${pool.active === 1 ? 'person' : 'people'} still studying…` : 'Waiting for latecomers to join your pool…'
                : 'Waiting for your pool to settle…'}
            </Dim>
          )}
        </Card>
      )}

      <Button title="Back to home" onPress={() => router.replace('/')} style={{ marginTop: 10 }} />
    </Screen>
  );
}
