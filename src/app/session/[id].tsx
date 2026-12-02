import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Modal, View, useWindowDimensions } from 'react-native';

import { RoomScene } from '@/components/RoomScene';
import { Badge, Button, Card, Coin, FadeIn, Icon, Loading, ProgressBar, Screen, T } from '@/components/ui';
import { useAccount } from '@/lib/account';
import { errorCode, errorMessage } from '@/lib/errors';
import { serverNow, syncServerClock } from '@/lib/serverClock';
import { supabase } from '@/lib/supabase';
import type { FlagReason, PoolSummary, StudySession } from '@/lib/types';
import { color, radius, space } from '@/theme/tokens';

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


  if (!session) return <Loading />;

  if (!active) return <Result session={session} pool={pool} />;

  const progress = 1 - Math.max(0, remaining) / (session.duration_min * 60_000);
  const checkinLeft = checkin ? Math.max(0, Math.ceil((checkin.dueAt - now) / 1000)) : 0;
  const sceneWidth = Math.min(width, 560) - space.xl * 2;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll={false} contentStyle={{ justifyContent: 'space-between' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T variant="overline">{session.duration_min}-minute session</T>
        {session.stake ? <Coin amount={`${session.stake} staked`} size="sm" tint={color.textSecondary} /> : <Badge label="Practice" />}
      </View>

      <View style={{ alignItems: 'center', gap: space.xl }}>
        <View style={{ width: sceneWidth, borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: color.border }}>
          <RoomScene roomId={session.room_id} outfitId={equipped?.outfit_id} focused />
        </View>
        <View style={{ alignItems: 'center', gap: space.md, width: '100%' }}>
          <T variant="timer" accessibilityLabel={`Time remaining ${fmt(remaining)}`}>{fmt(remaining)}</T>
          <View style={{ width: '70%' }}>
            <ProgressBar value={progress} height={3} />
          </View>
          <T variant="caption" style={{ textAlign: 'center' }}>
            Stay in Study Stake until the timer ends.{'\n'}Check-ins appear at random moments.
          </T>
          {pool && pool.members > 1 && (
            <T variant="caption" style={{ color: color.textMuted }}>
              {pool.members} in your pool · {pool.active} studying · {pool.forfeit_total} forfeited
            </T>
          )}
        </View>
      </View>

      <Button title={session.stake ? 'End early and forfeit' : 'End practice'} variant="danger" onPress={confirmGiveUp} loading={busy} />

      <Modal visible={!!checkin} transparent animationType="fade" statusBarTranslucent onRequestClose={answerCheckin}>
        <View style={{ flex: 1, backgroundColor: color.overlay, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
          <FadeIn style={{ width: '100%', maxWidth: 360 }}>
            <Card raised style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="bell" size={20} tint={color.accent} />
              </View>
              <T variant="heading">Still with us?</T>
              <T variant="caption">Confirm within {checkinLeft} seconds to keep your session.</T>
              <Button title="I'm here" icon="check" onPress={answerCheckin} style={{ alignSelf: 'stretch', marginTop: space.sm }} />
            </Card>
          </FadeIn>
        </View>
      </Modal>
    </Screen>
  );
}

function Line({ left, right, muted, strong }: { left: string; right: string; muted?: boolean; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md }}>
      <T variant={strong ? 'label' : 'body'} style={[{ flex: 1 }, muted && { color: color.textSecondary, fontSize: 14 }]}>{left}</T>
      <T variant={strong ? 'label' : 'body'} style={muted ? { color: color.textSecondary, fontSize: 14 } : undefined}>{right}</T>
    </View>
  );
}

function Result({ session, pool }: { session: StudySession; pool: PoolSummary | null }) {
  const settled = !session.pool_id || pool?.status === 'settled';
  const share = settled && session.payout !== null ? session.payout - session.stake : null;
  const houseFee = pool && pool.share_per_winner !== null ? pool.forfeit_total - pool.share_per_winner * pool.finished : null;

  const view = {
    success: {
      icon: 'check' as const,
      tint: color.success,
      bg: color.successSoft,
      title: 'Session complete',
      body: session.stake
        ? settled
          ? 'You stayed with it to the end.'
          : 'Your stake is back. Your share of the pool arrives once everyone in it has finished.'
        : 'Practice complete. Nothing was at stake.',
    },
    forfeit: {
      icon: 'x' as const,
      tint: color.danger,
      bg: color.dangerSoft,
      title: 'Session ended early',
      body: session.stake ? `Your ${session.stake} Focus Coins went to the pool for those who finished.` : 'Practice session ended.',
    },
    cheat: {
      icon: 'flag' as const,
      tint: color.textSecondary,
      bg: color.sageSoft,
      title: session.flag_reason === 'missed_checkin' ? 'Missed a check-in' : 'Session flagged',
      body: `${session.flag_reason ? FLAG_TEXT[session.flag_reason] : ''} ${
        session.stake
          ? `Your ${session.stake} Focus Coins were refunded in full and a strike was added. If this was a mistake, appeal it from Profile.`
          : 'Practice sessions never add strikes.'
      }`,
    },
    active: { icon: 'clock' as const, tint: color.accent, bg: color.accentSoft, title: '', body: '' },
  }[session.status];

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} contentStyle={{ paddingTop: space.xxxl }}>
      <FadeIn style={{ alignItems: 'center', gap: space.md }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: view.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={view.icon} size={26} tint={view.tint} />
        </View>
        <T variant="title" style={{ textAlign: 'center' }}>{view.title}</T>
        <T variant="body" style={{ textAlign: 'center', color: color.textSecondary }}>{view.body}</T>
      </FadeIn>

      {session.status === 'success' && session.stake > 0 && (
        <FadeIn delay={120}>
          <Card style={{ gap: space.md }}>
            <Line left="Stake returned" right={`${session.stake}`} />
            {settled && pool ? (
              <>
                <Line left={`Pool share · ${pool.finished} finished, ${pool.forfeited} ended early`} right={`+${share ?? 0}`} />
                {houseFee !== null && houseFee > 0 && <Line muted left="House fee, from forfeits only" right={`${houseFee}`} />}
                <View style={{ height: 1, backgroundColor: color.border }} />
                <Line strong left="Total returned" right={`${session.payout ?? session.stake}`} />
              </>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Icon name="clock" size={14} tint={color.textMuted} />
                <T variant="caption">
                  {pool && pool.active > 0
                    ? `Waiting on ${pool.active} ${pool.active === 1 ? 'person' : 'people'} still studying`
                    : 'Your pool is open to latecomers for a moment before it settles'}
                </T>
              </View>
            )}
          </Card>
        </FadeIn>
      )}

      <Button title="Back to Focus" onPress={() => router.replace('/')} style={{ marginTop: space.md }} />
    </Screen>
  );
}
